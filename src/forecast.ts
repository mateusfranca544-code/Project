import {covered,flowTotals,totals,type State} from './core';

export function forecastMonth(date:string,offset:number){
 const year=Number(date.slice(0,4));
 const index=Number(date.slice(5,7))+offset;
 return ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'][index%12]+'/'+String(year+Math.floor(index/12)).slice(-2);
}

export function forecast(state:State,account:string,date:string){
 const year=Number(date.slice(0,4));
 const month=Number(date.slice(5,7));
 const accounts=state.accounts.filter(a=>account==='all'||a.id===account);
 const rows=state.transactions.filter(t=>account==='all'||t.account===account);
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
 const years:number[]=[];
 for(const y of [...candidates].sort((a,b)=>b-a)){
  if(y>=year)continue;
  const complete=Array.from({length:12},(_,i)=>i+1).every(m=>{
   const prefix=y+'-'+String(m).padStart(2,'0');
   if(months.has(prefix))return true;
   const end=new Date(Date.UTC(y,m,0)).toISOString().slice(0,10);
   return accounts.some(a=>importedAccounts.has(a.id)&&covered(state,prefix+'-01',end,a.id));
  });
  if(complete)years.unshift(y);
  if(years.length===2)break;
 }
 if(!years.length)return null;
 const current=totals(state,date,date,true,account).final;
 const history=years.map(y=>({label:String(y),actual:totals(state,y+'-12-31',y+'-12-31',true,account).final}));
 let balance=current;
 const future=Array.from({length:3},(_,i)=>{
  const index=month+i;
  const mm=String(index%12+1).padStart(2,'0');
  const matching=rows.filter(t=>years.includes(Number(t.date.slice(0,4)))&&t.date.slice(5,7)===mm);
  balance+=flowTotals(matching,state.categories).flowNet/years.length;
  const label=forecastMonth(date,i);
  return {label,estimate:Math.round(balance)};
 });
 return {years,current,future,points:[...history,{label:'Hoje',actual:current,estimate:current},...future]};
}
