import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { QualifiedClock } from './index.js';

export interface DesktopConnection { directory:string; owner:string; role:'Reader'|'Writer'|'Worker'; timeoutMs:number; clock:QualifiedClock }
async function qualifiedEpoch(clock:QualifiedClock):Promise<number>{
  try{
    const value=await clock.now();
    if(typeof value!=='string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?Z$/.test(value))throw new Error();
    const epoch=Date.parse(value);
    if(!Number.isFinite(epoch) || new Date(epoch).toISOString().slice(0,19)!==value.slice(0,19))throw new Error();
    return epoch;
  }catch{throw new Error('Qualified Clock unavailable');}
}
export async function credentials(config:DesktopConnection) {
  if(!config || typeof config.directory!=='string' || !config.directory || !/^[a-z][a-z0-9-]{1,29}[a-z0-9]$/.test(config.owner)
    || !['Reader','Writer','Worker'].includes(config.role) || !Number.isSafeInteger(config.timeoutMs) || config.timeoutMs<1000 || config.timeoutMs>30000) throw new Error('Invalid Temporal configuration');
  const read=(name:string)=>readFile(resolve(config.directory,name));
  const [ca,crt,key,token,manifestBytes]=await Promise.all([read('ca.crt'),read('client.crt'),read('client.key'),read('token.jwt'),read('connection.json')]);
  const manifest=JSON.parse(manifestBytes.toString('utf8').replace(/^\uFEFF/,''));
  const expected={owner:config.owner,role:config.role,namespace:'nl-'+config.owner,address:'127.0.0.1:7233',serverName:'temporal',caFile:'ca.crt',certificateFile:'client.crt',keyFile:'client.key',tokenFile:'token.jwt'};
  if(!manifest || typeof manifest!=='object' || Object.keys(manifest).length!==Object.keys(expected).length
    || Object.entries(expected).some(([k,v])=>manifest[k]!==v)) throw new Error('Temporal consumer manifest mismatch');
  const apiKey=token.toString('utf8').trim();
  if(!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(apiKey)) throw new Error('Invalid Temporal token');
  const payload=JSON.parse(Buffer.from(apiKey.split('.')[1],'base64url').toString('utf8')) as {exp?:number};
  const deadlineMs=await qualifiedEpoch(config.clock)+config.timeoutMs;
  if(!Number.isFinite(payload.exp) || payload.exp! * 1000<=deadlineMs)throw new Error('Expired Temporal token');
  return {deadlineMs,apiKey,address:'127.0.0.1:7233',tls:{serverRootCACertificate:ca,serverNameOverride:'temporal',clientCertPair:{crt,key}}};
}
