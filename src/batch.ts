import {type State,type Parsed,type Plan,planImport,applyImport,validateState,reconcile} from './core';

export type BatchFile={format?:"CSV"|"OFX";id:string;name:string;parsed:Parsed};
export type Decisions=Record<string,'match'|'keep'|''>;
export function prepareBatch(state:State,files:BatchFile[],decisions:Decisions={}){
  let next=structuredClone(state);
  const entries:{file:BatchFile;plan:Plan;logId:string}[]=[];
  let unresolved=0;
  // Chronological processing keeps the inferred opening independent of selection order.
  for(const file of [...files].sort((a,b)=>a.parsed.start.localeCompare(b.parsed.start)||a.parsed.end.localeCompare(b.parsed.end)||a.id.localeCompare(b.id))){
    try{
      const plan=planImport(next,file.parsed);
      if(plan.ambiguous.length&&!decisions[file.id])unresolved++;
      next=applyImport(next,plan,file.name,decisions[file.id]||'match');
      entries.push({file,plan,logId:next.imports.at(-1)!.id});
    }catch(e){throw new Error(`${file.name}: ${e instanceof Error?e.message:'Não foi possível preparar o arquivo.'}`);}
  }
  validateState(next);
  const results=entries.map(entry=>{
    const log=next.imports.find(i=>i.id===entry.logId)!;
    return {...entry,log,balance:reconcile(next,log)};
  });
  return {next,entries:results,unresolved,added:results.reduce((v,e)=>v+e.log.added,0),duplicates:results.reduce((v,e)=>v+e.log.duplicates,0)};
}
export function confirmBatch(state:State,files:BatchFile[],decisions:Decisions={}){
  if(!files.length)throw new Error('Selecione pelo menos um extrato OFX ou CSV.');
  const result=prepareBatch(state,files,decisions);
  if(result.unresolved)throw new Error('Revise as coincidências antes de confirmar o lote.');
  return result;
}
