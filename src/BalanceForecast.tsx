import React,{useMemo} from 'react';
import {AreaChart,Area,ResponsiveContainer,CartesianGrid,Tooltip,XAxis,YAxis} from 'recharts';
import {money,today,totals,type State} from './core';
import {forecast,forecastMonth} from './forecast';

const compact=new Intl.NumberFormat('pt-BR',{notation:'compact',maximumFractionDigits:1});
export default function BalanceForecast({state,account}:{state:State;account:string}){
 const date=today();
 const data=useMemo(()=>forecast(state,account,date),[state,account,date]);

 const hidden=state.settings.hidden;
 const show=(value:number)=>hidden?'••••••':money(value);
 const current=data?.current??totals(state,date,date,true,account).final;
 const future=data?.future??[0,1,2].map(offset=>({label:forecastMonth(date,offset),estimate:null}));
 const hasBalance=state.accounts.some(a=>(account==='all'||a.id===account)&&a.openingDate<=date);
 const points=data?.points??[{label:'Hoje',actual:hasBalance?current:null},...future];
 const last=data?.future[2];
 const change=last?last.estimate-current:0;
 return <section className="panel forecast">
  <div className="panel-heading"><div>
   <h2>Projeção de saldo</h2>
   <p>Próximos 3 meses{data&&<> · {data.years.length===2?'Média dos fluxos mensais de ':'Fluxo mensal de '}{data.years.join(' e ')}</>}</p>
  </div></div>
  <div className="forecast-summary">
   <div><small>Saldo hoje</small><strong>{show(current)}</strong></div>
   {last&&<div><small>Estimativa em {last.label}</small><strong>{show(last.estimate)}</strong>
    {!hidden&&current>0&&<span style={{color:change<0?'var(--debit)':'var(--credit)'}}>{(change/current).toLocaleString('pt-BR',{style:'percent',signDisplay:'exceptZero',maximumFractionDigits:1})}</span>}
   </div>}
  </div>
  <div role="group" aria-label="Gráfico de saldo de hoje e projeção dos próximos três meses">
  <ResponsiveContainer width="100%" height={220}>
   <AreaChart data={points} baseValue="dataMin" margin={{top:14,right:24,left:hidden?24:0,bottom:4}}>
    <defs>
     {['navy','blue'].map(color=><linearGradient key={color} id={'forecast-'+color} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor={'var(--chart-'+color+')'} stopOpacity={0.18}/>
      <stop offset="100%" stopColor={'var(--chart-'+color+')'} stopOpacity={0.01}/>
     </linearGradient>)}
    </defs>
    <CartesianGrid vertical={false} strokeDasharray="3 5"/>
    <XAxis dataKey="label" interval={0} tickLine={false} axisLine={{stroke:"var(--line)"}} fontSize={11} tickMargin={9}/>
    <YAxis hide={hidden} width={data?50:22} tick={!!data} domain={data?['auto','auto']:[Math.min(0,current)-1,Math.max(0,current)+1]} tickFormatter={v=>compact.format(v/100)} tickLine={false} axisLine={{stroke:"var(--line)"}} fontSize={11}/>
    <Tooltip content={({active,payload,label})=>active&&payload?.length?<div className="forecast-tip">{label} · {show(Number(payload[0].value))}</div>:null}/>
    <Area type="monotone" fill="url(#forecast-navy)" fillOpacity={1} activeDot={{r:6}} dataKey="actual" name="Saldo real" stroke="var(--chart-navy)" strokeWidth={2.5} dot={{r:4}} isAnimationActive={false}/>
    {data&&<Area type="monotone" fill="url(#forecast-blue)" fillOpacity={1} activeDot={{r:6}} dataKey="estimate" name="Projeção" stroke="var(--chart-blue)" strokeDasharray="6 5" strokeWidth={2.5} dot={{r:4}} isAnimationActive={false}/>}
   </AreaChart>
  </ResponsiveContainer>
  </div>
  <div className="forecast-key"><span>Saldo real</span><span>Projeção</span></div>
  <div className="forecast-months">{future.map(m=><div key={m.label}><small>{m.label}</small>{m.estimate===null?<strong aria-label="Sem estimativa">—</strong>:<strong>{show(m.estimate)}</strong>}</div>)}</div>
  {data&&<small>Estimativa a partir do saldo de hoje e do resultado de cada mês correspondente, sem aplicações e resgates.</small>}
 </section>;
}
