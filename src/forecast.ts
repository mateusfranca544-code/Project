import {covered,flowTotals,displayTotals,type State} from './core';

export function forecastMonth(date:string,offset:number){
 const year=Number(date.slice(0,4));
 const index=Number(date.slice(5,7))+offset;
 return ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'][index%12]+'/'+String(year+Math.floor(index/12)).slice(-2);
}

export function forecast(state:State,account:string,date:string){
 const year=Number(date.slice(0,4));
 const month=Number(date.slice(5,7));
 const accounts=state.accounts.filter(a=>account==='all'||a.id===account);
 const rows=state.transactions.filter(t=>t.date<=date&&(account==='all'||t.account===account));
 if(!rows.length)return null;
 // Banks sometimes report only the first and last transaction dates.
 // Count months with activity, plus fully covered months with zero activity.
 const months=new Set(rows.map(t=>t.date.slice(0,7)));
 const candidates=new Set(rows.map(t=>Number(t.date.slice(0,4))));
 const logs=state.imports.filter(i=>account==='all'||i.account===account);
 const importedAccounts=new Set(logs.map(i=>i.account));
 for(const log of logs){
  const last=Math.min(year-1,Number(log.end.slice(0,4)));
  for(let y=last;y>=Number(log.start.slice(0,4));y--)candidates.add(y);
 }
 const hasMonth=(y:number,m:number)=>{
  const prefix=y+'-'+String(m).padStart(2,'0');
  if(months.has(prefix))return true;
  const end=new Date(Date.UTC(y,m,0)).toISOString().slice(0,10);
  return accounts.some(a=>importedAccounts.has(a.id)&&covered(state,prefix+'-01',end,a.id));
 };
 const years:number[]=[];
 for(const y of [...candidates].sort((a,b)=>b-a)){
  if(y>=year)continue;
  if(Array.from({length:12},(_,i)=>i+1).every(m=>hasMonth(y,m)))years.unshift(y);
  if(years.length===2)break;
 }
 let method=years.length===2?'Média dos fluxos mensais de '+years.join(' e '):'Fluxo mensal de '+years[0];
 let projectedFlow:(index:number)=>number;
 if(years.length){
  projectedFlow=index=>{
   const mm=String(index%12+1).padStart(2,'0');
   const matching=rows.filter(t=>years.includes(Number(t.date.slice(0,4)))&&t.date.slice(5,7)===mm);
   return flowTotals(matching,state.categories).flowNet/years.length;
  };
 }else{
  const thisYear=rows.filter(t=>t.date.startsWith(year+'-'));
  if(!thisYear.length)return null;
  const closed=thisYear.filter(t=>t.date.slice(0,7)<date.slice(0,7));
  if(closed.length){
   const count=Array.from({length:month-1},(_,i)=>i+1).filter(m=>hasMonth(year,m)).length;
   const monthly=flowTotals(closed,state.categories).flowNet/count;
   method=count===1?'Resultado de 1 mês encerrado em '+year:'Média de '+count+' meses encerrados em '+year;
   projectedFlow=()=>monthly;
  }else{
   const daily=flowTotals(thisYear,state.categories).flowNet/Number(date.slice(8,10));
   method='Média diária do mês atual até hoje';
   projectedFlow=index=>daily*new Date(Date.UTC(year,index+1,0)).getUTCDate();
  }
 }
 const current=displayTotals(state,date,date,true,account).final;
 const history=years.map(y=>({label:String(y),actual:displayTotals(state,y+'-12-31',y+'-12-31',true,account).final}));
 let balance=current;
 const future=Array.from({length:3},(_,i)=>{
  balance+=projectedFlow(month+i);
  const label=forecastMonth(date,i);
  return {label,estimate:Math.round(balance)};
 });
 return {method,years,current,future,points:[...history,{label:'Hoje',actual:current,estimate:current},...future]};
}
