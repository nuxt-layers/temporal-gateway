import test from 'node:test';
import assert from 'node:assert/strict';
import { Gateway, resourceReference } from '../dist/index.js';
const context={scope:{owner:'workflow',tenant:'tenant-a',resource:'execution-a'},revision:1,correlation:'correlation-a',operationId:'op-a'};
const command={kind:'start',handler:'handler',queue:'queue',payloadRef:'opaque-ref',timeoutMs:30000};
function fixture({deny=false,fail=false,recordFail=false}={}){
  let calls=0;const claims=new Map();
  const gateway=new Gateway({async execute(){calls++;if(fail)throw Error('secret');return {};},async observe(){return {status:'RUNNING'};},async readiness(){},async close(){}},{
    async authorise(){return !deny;},now:()=>null,diagnostic(){throw Error('optional sink outage');},
    ledger:{async claim(c,f){const p=claims.get(c.operationId);if(p)return p.f!==f?{state:'conflict'}:p.receipt?{state:'recorded',receipt:p.receipt}:{state:'pending'};claims.set(c.operationId,{f});return {state:'claimed'};},
      async record(c,f,receipt){if(recordFail)throw Error('ledger unavailable');claims.set(c.operationId,{f,receipt});}}
  },{handler:['queue']},['go']);
  return {gateway,calls:()=>calls};
}
test('stable scoped references',()=>{assert.equal(resourceReference(context.scope,'execution'),resourceReference({...context.scope},'execution'));assert.notEqual(resourceReference(context.scope,'execution'),resourceReference({...context.scope,tenant:'tenant-b'},'execution'));});
test('denial prevents provider invocation',async()=>{const f=fixture({deny:true});assert.equal((await f.gateway.execute(context,command)).code,'forbidden');assert.equal(f.calls(),0);});
test('unknown handler cannot dispatch',async()=>{const f=fixture();assert.equal((await f.gateway.execute(context,{...command,handler:'toString'})).code,'unsupported');assert.equal(f.calls(),0);});
test('duplicate accepted operation does not dispatch again',async()=>{const f=fixture();assert.equal((await f.gateway.execute(context,command)).disposition,'accepted');assert.equal((await f.gateway.execute(context,command)).disposition,'accepted');assert.equal(f.calls(),1);assert.equal((await f.gateway.execute(context,{...command,payloadRef:'different'})).code,'conflict');});
test('provider error is unknown and sanitised, not retried',async()=>{const f=fixture({fail:true});const r=await f.gateway.execute(context,command);assert.equal(r.disposition,'unknown');assert(!JSON.stringify(r).includes('secret'));await f.gateway.execute(context,command);assert.equal(f.calls(),1);});
test('record outage leaves pending claim and no unsafe replay',async()=>{const f=fixture({recordFail:true});assert.equal((await f.gateway.execute(context,command)).disposition,'unknown');assert.equal((await f.gateway.execute(context,command)).disposition,'unknown');assert.equal(f.calls(),1);});
test('reconciliation is a technical observation, not business outcome',async()=>{const f=fixture();assert.equal((await f.gateway.reconcile(context,'execution')).status,'RUNNING');await f.gateway.close();assert.equal((await f.gateway.readiness()).state,'closed');});


test('schedule bounds and caller-selected overlap are retained; unsupported timing is rejected', async()=>{
  const context={scope:{owner:'owner',tenant:'tenant',resource:'schedule'},revision:1,correlation:'correlation',operationId:'schedule-op'};
  let observed;
  const gateway=new Gateway({async execute(_reference,operation){observed=operation;return {};},async observe(){return null;},async readiness(){},async close(){}},{authorise:async()=>true,ledger:{async claim(){return {state:'claimed'};},async record(){}},now:()=>null},{handler:['queue']},[]);
  const operation={kind:'schedule-create',handler:'handler',queue:'queue',payloadRef:'opaque',timeoutMs:30000,intervalMs:60000,catchupMs:10000,offsetMs:10000,startAt:'2027-01-01T00:00:00.000Z',endAt:'2027-01-02T00:00:00.000Z',overlap:'BUFFER_ONE'};
  assert.equal((await gateway.execute(context,operation)).disposition,'accepted');assert.deepEqual(observed,operation);
  for(const invalid of [{offsetMs:60000},{startAt:'2027-02-30T00:00:00.000Z'},{overlap:'TERMINATE_OTHER'},{cronExpressions:['* * * * *']}])assert.equal((await gateway.execute(context,{...operation,...invalid})).code,'invalid');
  await gateway.close();
});


test('asynchronous host Clock qualifies observations and never fabricates timestamps',async()=>{
  let instant='2026-12-04T23:30:00.000Z';
  const gateway=new Gateway({async execute(){return {};},async observe(){return {status:'RUNNING'};},async readiness(){},async close(){}},{authorise:async()=>true,ledger:{async claim(){return {state:'claimed'};},async record(){}},now:async()=>instant},{handler:['queue']},[]);
  assert.equal((await gateway.readiness()).observedAt,instant);
  assert.equal((await gateway.reconcile(context,'execution')).observedAt,instant);
  instant=null;assert.equal((await gateway.reconcile(context,'execution')).observedAt,null);
  await gateway.close();
});

// Separate Node entry points retain the same provider implementation.
test('client-only entry point preserves the public desktop provider identity',async()=>{
  const combined=await import('../dist/temporal.js');
  const client=await import('../dist/temporal-client.js');
  assert.equal(client.desktopProvider,combined.desktopProvider);
  assert.equal(typeof combined.DesktopWorker,'function');
  assert(!('DesktopWorker' in client));
  assert(!('credentials' in client));
});
