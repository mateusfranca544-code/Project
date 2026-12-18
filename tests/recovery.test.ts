import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const script=readFileSync(new URL('../public/recovery.js',import.meta.url),'utf8');
async function simulate(online=true){
 let click:()=>Promise<void>=async()=>{};const deleted:string[]=[],unregistered:string[]=[],redirects:string[]=[];
 const base='https://example.test/Project/';
 const button={disabled:false,addEventListener:(_event:string,fn:()=>Promise<void>)=>{click=fn;}};
 const status={textContent:''};
 const caches={keys:async()=>['minhas-financas-own','minhas-financas-other','unrelated'],open:async(name:string)=>({keys:async()=>[{url:name.endsWith('own')?base+'index.html':'https://example.test/other/index.html'}]}),delete:async(name:string)=>{deleted.push(name);return true;}};
 const navigator={serviceWorker:{getRegistrations:async()=>[base,'https://example.test/other/'].map(scope=>({scope,unregister:async()=>{unregistered.push(scope);return true;}}))}};
 const context={URL,Date,document:{getElementById:(id:string)=>id==='repair'?button:status},window:{caches},caches,navigator,location:{href:base+'recuperar.html',replace:(url:string)=>redirects.push(url)},fetch:async()=>{if(!online)throw new Error('offline');return {ok:true,text:async()=>'<p id="repair-status">Conectado</p>'};}};
 Object.defineProperty(context,'indexedDB',{get(){throw new Error('Não acessar o cofre');}});
 vm.runInNewContext(script,context);await click();return {deleted,unregistered,redirects,button,status};
}
test('Recuperação limpa apenas cache e registro do próprio aplicativo, sem acessar o cofre',async()=>{
 const r=await simulate();assert.deepEqual(r.deleted,['minhas-financas-own']);assert.deepEqual(r.unregistered,['https://example.test/Project/']);assert.deepEqual(r.redirects,['https://example.test/Project/']);
});
test('Sem internet, recuperação preserva o cache e permite tentar novamente',async()=>{
 const r=await simulate(false);assert.deepEqual(r.deleted,[]);assert.deepEqual(r.unregistered,[]);assert.deepEqual(r.redirects,[]);assert.equal(r.button.disabled,false);assert.match(r.status.textContent,/cofre não foi apagado/);
});
