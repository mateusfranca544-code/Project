import {isOperational,type State} from './core';

export function annualCategoryAverages(state:State,start:string,end:string,account:string){
 const first=start.slice(0,4),last=end.slice(0,4);
 const years=Number(last)-Number(first)+1;
 const amounts=new Map<string,number>();
 for(const row of state.transactions){
  if(account!=='all'&&row.account!==account)continue;
  if(row.date<first+'-01-01'||row.date>last+'-12-31')continue;
  if(row.amount>=0||!isOperational(row,state.categories))continue;
  amounts.set(row.category,(amounts.get(row.category)??0)-row.amount);
 }
 for(const [id,total] of amounts)amounts.set(id,Math.round(total/years));
 return amounts;
}
