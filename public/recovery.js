(() => {
 const button=document.getElementById('repair'),status=document.getElementById('repair-status');
 if(!button||!status)return;
 button.addEventListener('click',async()=>{
  button.disabled=true;status.textContent='Verificando conexão e renovando arquivos…';
  try{
   const base=new URL('./',location.href);
   const check=new URL('recuperar.html',base);check.searchParams.set('verify',String(Date.now()));
   const response=await fetch(check.href,{cache:'no-store'});
   if(!response.ok||!(await response.text()).includes('id="repair-status"'))throw new Error('offline');
   if('caches' in window){
    for(const name of await caches.keys()){
     if(!name.startsWith('minhas-financas-'))continue;
     const cache=await caches.open(name),requests=await cache.keys();
     if(requests.length&&requests.every(request=>request.url.startsWith(base.href)))await caches.delete(name);
    }
   }
   if('serviceWorker' in navigator){
    for(const registration of await navigator.serviceWorker.getRegistrations()){
     if(registration.scope===base.href)await registration.unregister();
    }
   }
   status.textContent='Arquivos renovados. Abrindo seu aplicativo…';
   location.replace(base.href);
  }catch{
   status.textContent='Não foi possível renovar agora. Confira sua conexão e tente novamente. Seu cofre não foi apagado.';
   button.disabled=false;
  }
 });
})();
