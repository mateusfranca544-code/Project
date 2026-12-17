import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBiometricVault,unlockBiometric,biometricOnly,portableBackup,unlock} from '../src/vault.ts';
import {emptyState} from '../src/core.ts';
test('Cofre exclusivamente biométrico sem chave alternativa por senha',async()=>{
 const oldWindow=Object.getOwnPropertyDescriptor(globalThis,'window'),oldCredentials=Object.getOwnPropertyDescriptor(navigator,'credentials');
 let available=true;const output=crypto.getRandomValues(new Uint8Array(32));
 Object.defineProperty(globalThis,'window',{configurable:true,value:{isSecureContext:true,PublicKeyCredential:class {}}});
 Object.defineProperty(navigator,'credentials',{configurable:true,value:{create:async()=>({rawId:new Uint8Array([1,2,3]).buffer}),get:async()=>({getClientExtensionResults:()=>available?{prf:{results:{first:output.buffer}}}:{},response:{authenticatorData:Uint8Array.from({length:37},(_,i)=>i===32?4:0).buffer}})}});
 try{const {envelope}=await createBiometricVault(emptyState());assert.equal(envelope.auth,'biometric-only');for(const key of ['salt','wrapped','iterations'])assert.equal(key in envelope,false);assert.equal((await unlockBiometric(envelope)).state.version,1);await assert.rejects(()=>unlock(envelope,'qualquer senha'));const backup=JSON.parse(portableBackup(envelope));assert.equal(backup.biometric.id,envelope.biometric!.id);assert.equal((await unlockBiometric(backup)).state.version,1);available=false;await assert.rejects(()=>unlockBiometric(envelope),/permanece bloqueado/);await assert.rejects(()=>createBiometricVault(emptyState()),/permanece bloqueado/);assert.throws(()=>biometricOnly({format:'minhas-financas',version:1,payload:{iv:'',data:''}}),/preservados/);}finally{if(oldWindow)Object.defineProperty(globalThis,'window',oldWindow);else Reflect.deleteProperty(globalThis,'window');if(oldCredentials)Object.defineProperty(navigator,'credentials',oldCredentials);else Reflect.deleteProperty(navigator,'credentials');}
});
