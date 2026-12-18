import Dexie, { type Table } from 'dexie';
import {type State,validateState,emptyState} from './core';
type Sealed={iv:string;data:string};
export type Envelope={format:'minhas-financas';version:1;auth?:'biometric-only';salt?:string;iterations?:number;wrapped?:Sealed;payload:Sealed;biometric?:{id:string;salt:string;wrapped:Sealed}};
const db=new Dexie('minhas-financas-v1') as Dexie & {vault:Table<{id:string;value:Envelope;localKey?:CryptoKey}>};db.version(1).stores({vault:'id'});
const enc=new TextEncoder(),dec=new TextDecoder();
const bytes=(n:number)=>crypto.getRandomValues(new Uint8Array(n));
export const b64=(a:ArrayBuffer|Uint8Array)=>btoa(Array.from(new Uint8Array(a)).map(x=>String.fromCharCode(x)).join(''));
export const un64=(s:string)=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
const aad=enc.encode('minhas-financas/v1');
const importKey=(raw:Uint8Array)=>crypto.subtle.importKey('raw',raw as BufferSource,'AES-GCM',true,['encrypt','decrypt']);
async function passwordKey(password:string,salt:string,iterations=600000){const base=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt:un64(salt) as BufferSource,iterations,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);}
async function seal(key:CryptoKey,data:Uint8Array):Promise<Sealed>{const iv=bytes(12);return {iv:b64(iv),data:b64(await crypto.subtle.encrypt({name:'AES-GCM',iv:iv as BufferSource,additionalData:aad},key,data as BufferSource))};}
async function open(key:CryptoKey,data:Sealed){return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(data.iv) as BufferSource,additionalData:aad},key,un64(data.data) as BufferSource));}
export async function createVault(s:State,password:string){if(password.length<10)throw Error('Use uma senha ou PIN com pelo menos 10 caracteres.');const raw=bytes(32),key=await importKey(raw),salt=b64(bytes(16));const envelope:Envelope={format:'minhas-financas',version:1,salt,iterations:600000,wrapped:await seal(await passwordKey(password,salt),raw),payload:await seal(key,enc.encode(JSON.stringify(s)))};raw.fill(0);return {key,envelope};}
export async function readVault(){return (await db.vault.get('main'))?.value;}
export async function storeVault(value:Envelope,expected?:Envelope){await db.transaction('rw',db.vault,async()=>{if(expected){const current=await db.vault.get('main');if(JSON.stringify(current?.value)!==JSON.stringify(expected))throw Error('O cofre mudou em outra aba. Bloqueie e abra novamente antes de continuar.');}await db.vault.put({id:'main',value});});}
export async function clearVault(){await db.vault.delete('main');}
function validateEnvelope(e:Envelope){if(e?.format!=='minhas-financas'||e.version!==1||e.iterations!==600000||typeof e.salt!=='string'||!e.wrapped?.iv||!e.payload?.data)throw Error('Arquivo de backup inválido ou incompatível.');}
export async function unlock(e:Envelope,password:string){validateEnvelope(e);try{const key=await importKey(await open(await passwordKey(password,e.salt!,e.iterations),e.wrapped!));const s=JSON.parse(dec.decode(await open(key,e.payload)));validateState(s);return {key,state:s};}catch{throw Error('Senha incorreta ou arquivo corrompido.');}}
export async function saveState(e:Envelope,key:CryptoKey,s:State){return {...e,payload:await seal(key,enc.encode(JSON.stringify(s)))};}
export async function rewrap(e:Envelope,key:CryptoKey,password:string){if(password.length<10)throw Error('Use pelo menos 10 caracteres.');const salt=b64(bytes(16));return {...e,salt,iterations:600000,wrapped:await seal(await passwordKey(password,salt),new Uint8Array(await crypto.subtle.exportKey('raw',key)))};}
async function prfKey(id:string,salt:string){const credential=await navigator.credentials.get({publicKey:{challenge:bytes(32),allowCredentials:[{type:'public-key',id:un64(id) as BufferSource}],userVerification:'required',timeout:60000,extensions:{prf:{eval:{first:un64(salt)}}}} as PublicKeyCredentialRequestOptions}) as PublicKeyCredential|null;
 const ext=credential?.getClientExtensionResults() as {prf?:{results?:{first:ArrayBuffer}}};const result=ext?.prf?.results?.first;
 if(!result)throw Error('Este navegador ou autenticador não suporta o desbloqueio biométrico seguro. O cofre permanece bloqueado.');
 const response=credential!.response as AuthenticatorAssertionResponse;if(!(new Uint8Array(response.authenticatorData)[32]&4))throw Error('Verificação do usuário não confirmada.');
 return importKey(new Uint8Array(await crypto.subtle.digest('SHA-256',result)));
}
export async function enrollBiometric(e:Envelope,key:CryptoKey){if(!window.isSecureContext||!window.PublicKeyCredential)throw Error('Biometria requer HTTPS e navegador compatível.');const credential=await navigator.credentials.create({publicKey:{challenge:bytes(32),rp:{name:'Minhas Finanças'},user:{id:bytes(32),name:'cofre-local',displayName:'Cofre local'},pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{authenticatorAttachment:'platform',residentKey:'required',userVerification:'required'},timeout:60000,extensions:{prf:{}}} as PublicKeyCredentialCreationOptions}) as PublicKeyCredential|null;
 if(!credential)throw Error('Cadastro cancelado.');const id=b64(credential.rawId),salt=b64(bytes(32));const wrapKey=await prfKey(id,salt);return {...e,biometric:{id,salt,wrapped:await seal(wrapKey,new Uint8Array(await crypto.subtle.exportKey('raw',key)))}};
}
export async function unlockBiometric(e:Envelope){if(!e.biometric)throw Error('Biometria não configurada.');const b=e.biometric,key=await importKey(await open(await prfKey(b.id,b.salt),b.wrapped));const state=JSON.parse(dec.decode(await open(key,e.payload)));validateState(state);return {key,state};}
export function biometricOnly(e:Envelope):Envelope {if(!e.biometric)throw Error('Este cofre antigo ainda não possui verificação biométrica. Os dados foram preservados; é necessária migração antes de usar esta versão.');return {format:e.format,version:e.version,auth:'biometric-only',payload:e.payload,biometric:e.biometric};}
export async function createBiometricVault(s:State){validateState(s);const raw=bytes(32),key=await importKey(raw);raw.fill(0);const e:Envelope={format:'minhas-financas',version:1,auth:'biometric-only',payload:await seal(key,enc.encode(JSON.stringify(s)))};const envelope=await enrollBiometric(e,key);await unlockBiometric(envelope);return {key,envelope:biometricOnly(envelope)};}
export function portableBackup(e:Envelope){if(e.auth==='biometric-only')return JSON.stringify(biometricOnly(e));const {biometric,...backup}=e;return JSON.stringify(backup);}


export async function openDesktop(){
 return db.transaction('rw',db.vault,async()=>{
  const row=await db.vault.get('desktop');
  if(row){
   if(!row.localKey)throw Error('Chave local indispon?vel.');
   const state=JSON.parse(dec.decode(await Dexie.waitFor(open(row.localKey,row.value.payload))));
   validateState(state);
   return {state,key:row.localKey,envelope:row.value};
  }
  const state=emptyState();
  const key=await Dexie.waitFor(crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']));
  const payload=await Dexie.waitFor(seal(key,enc.encode(JSON.stringify(state))));
  const envelope:Envelope={format:'minhas-financas',version:1,payload};
  await db.vault.add({id:'desktop',value:envelope,localKey:key});
  return {state,key,envelope};
 });
}
export async function saveDesktop(value:Envelope,previous:Envelope){
 await db.transaction('rw',db.vault,async()=>{
  const row=await db.vault.get('desktop');
  if(!row?.localKey||row.value.payload.data!==previous.payload.data)throw Error('Dados alterados em outra aba. Recarregue a p?gina.');
  await db.vault.put({...row,value});
 });
}
export const clearDesktop=()=>db.vault.delete('desktop');
