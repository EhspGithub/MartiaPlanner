import {initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore,Timestamp} from 'firebase-admin/firestore';
import {getMessaging} from 'firebase-admin/messaging';
import {onRequest} from 'firebase-functions/v2/https';
import {onDocumentUpdated} from 'firebase-functions/v2/firestore';
import {defineSecret} from 'firebase-functions/params';
import {createHash,timingSafeEqual} from 'node:crypto';
import {eligible,newEvent} from './events.mjs';

initializeApp();
const database='martiaplanner-cloud-db';
const db=getFirestore(database);
const devices=db.collection('_parentDevices');
const hash=s=>createHash('sha256').update(s).digest('hex');
const secret=defineSecret('MARTIA_WEBHOOK');
const sbKey=defineSecret('MARTIA_SUPABASE_SERVER_KEY');
const sb='https://lizwseidppdewdgoagxb.supabase.co';
const validId=s=>typeof s==='string' && /^[A-Za-z0-9_-]{6,128}$/.test(s);
const region='us-central1';
async function supabase(path, bearer){
  const headers={apikey:sbKey.value()};
  if(bearer) headers.Authorization='Bearer '+bearer;
  else if(headers.apikey.startsWith('ey')) headers.Authorization='Bearer '+headers.apikey;
  const response=await fetch(sb+path,{headers,signal:AbortSignal.timeout(8000)});
  if(!response.ok) throw new Error('Supabase '+response.status);
  return response.json();
}
async function members(provider,id){
  if(provider==='supabase') return supabase('/rest/v1/martia_workspace_members?select=uid,status,role&workspace_id=eq.'+id);
  const docs=await db.collection('workspaces').doc(id).collection('members').get();
  return docs.docs.map(doc=>({...doc.data(),uid:doc.id}));
}

export const registerParent=onRequest({region,cors:true,secrets:[sbKey],maxInstances:3},async(req,res)=>{
  const {provider,workspaceId,token,binding,project}=req.body||{};
  if(req.method!=='POST'||!validId(workspaceId)||!validId(binding)||typeof token!=='string'||
    token.length<40||token.length>4096||!['firebase','supabase'].includes(provider)||
    project!==(provider==='supabase'?sb:'seventh-pad-7q7xb/'+database)) return res.sendStatus(400);
  const jwt=req.get('authorization')?.match(/^Bearer (\S+)$/)?.[1];
  if(!jwt) return res.sendStatus(401);
  let uid;
  try {
    uid=provider==='firebase'?(await getAuth().verifyIdToken(jwt,true)).uid:(await supabase('/auth/v1/user',jwt)).id;
  }catch{return res.sendStatus(401)}
  if(!uid||!(await members(provider,workspaceId)).some(m=>m.uid===uid&&['parent','counselor'].includes(m.role)&&m.status==='active'))
    return res.sendStatus(403);
  await devices.doc(hash(token)).set({scope:provider+':'+workspaceId,uid,token,binding,
    expires:Timestamp.fromMillis(Date.now()+90*86400000)});
  res.sendStatus(204);
});

async function deliver(provider,id,author,event,recipients){
  if(!validId(id)||!author||!event)return;
  const allowed=new Set(eligible(await members(provider,id),author,recipients));
  if(!allowed.size)return;
  const records=await devices.where('scope','==',provider+':'+id).get();
  await Promise.all(records.docs.map(async doc=>{
    const {uid,token,binding,expires}=doc.data();
    if(expires.toMillis()<Date.now())return;
    if(!allowed.has(uid))return;
    try{
      await getMessaging().send({token,data:{binding,event:hash(id+':'+event)},
        android:{priority:'high',ttl:3600000}});
    }catch(e){
      if(e.code==='messaging/registration-token-not-registered'){
        await doc.ref.delete({lastUpdateTime:doc.updateTime});
      }else throw e;
    }
  }));
}
export const studentUpdate=onDocumentUpdated({document:'workspaces/{id}',database,region,retry:true},async e=>{
  if(!e.data || Date.now()-Date.parse(e.time)>3600000)return;
  const after=e.data.after.data();
  const events=newEvent(e.data.before.data(),after);
  const handled=new Set();
  for(const event of events){
    const recipients=event.recipients.filter(uid=>!handled.has(uid));
    if(recipients.length)await deliver('firebase',e.params.id,after.lastUpdatedByUid,event.id,recipients);
    recipients.forEach(uid=>handled.add(uid));
  }
});

export const studentSupabase=onRequest({region,secrets:[secret,sbKey],maxInstances:3},async(req,res)=>{
  const expected=secret.value();
  if(req.method!=='POST'||!expected||!timingSafeEqual(Buffer.from(hash(expected)),Buffer.from(hash(req.get('x-martia-secret')||''))))return res.sendStatus(403);
  const {workspace,author,event,recipients}=req.body||{};
  if(!validId(workspace)||!author||!event)return res.sendStatus(400);
  await deliver('supabase',workspace,author,event,recipients);
  res.sendStatus(204);
});
