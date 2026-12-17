import {type State,covered} from './core';
const names=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
export function importMonths(state:State,account:string,year:number){
 return names.map((name,index)=>{
  const month=`${year}-${String(index+1).padStart(2,'0')}`;
  const start=month+'-01',end=new Date(Date.UTC(year,index+1,0)).toISOString().slice(0,10);
  const files=state.imports.filter(i=>i.account===account&&i.start<=end&&i.end>=start);
  const status=covered(state,start,end,account)?'Completo':files.length?'Parcial':'Sem extrato';
  return {name,month,status,count:files.length};
 });
}
export default function ImportHistory({state}:{state:State}){
 const accounts=state.accounts.filter(a=>state.imports.some(i=>i.account===a.id));
 return <section className="import-history" aria-label="Meses já importados"><h3>Meses já importados</h3><p className="small">Cobertura dos extratos salvos, por conta. “Completo” significa que todos os dias do mês estão cobertos.</p>{!accounts.length?<p className="history-empty">Você ainda não importou extratos.</p>:accounts.map(account=>{
  const imports=state.imports.filter(i=>i.account===account.id);
  const years=new Set<number>();for(const file of imports){for(let y=Number(file.start.slice(0,4));y<=Number(file.end.slice(0,4));y++)years.add(y);}
  return <div className="history-account" key={account.id}><h4>{account.name}</h4>{[...years].sort((a,b)=>b-a).map((year,index)=><details key={year} open={index===0}><summary>{year}</summary><div className="month-grid">{importMonths(state,account.id,year).map(m=><div key={m.month} className={'month-cell '+(m.status==='Completo'?'complete':m.status==='Parcial'?'partial':'missing')} title={`${m.month}: ${m.status}, ${m.count} arquivo(s)`}><strong>{m.name}</strong><span>{m.status}</span></div>)}</div></details>)}</div>;})}</section>;
}
