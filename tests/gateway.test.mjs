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
