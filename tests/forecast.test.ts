import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,applyImport,planImport,parseOFX} from '../src/core';
import {forecast} from '../src/forecast';

function sample(year:number,amount:number,end='1231',account='1'){
 const body=[1,2,3].map(m=>'<STMTTRN><DTPOSTED>'+year+'0'+m+'01<TRNAMT>'+amount*m+'<FITID>'+year+m+'<MEMO>Teste</STMTTRN>').join('');
 return parseOFX('<OFX><STMTRS><CURDEF>BRL<ACCTID>'+account+'<DTSTART>'+year+'0101<DTEND>'+year+end+body+'</STMTRS></OFX>');
}
function history(...files:ReturnType<typeof sample>[]){
 return files.reduce((s,p)=>applyImport(s,planImport(s,p),'test.ofx','match'),emptyState());
}
const now='2026-12-18';
test('sem dados atuais nem ano anterior completo, mantém o gráfico vazio',()=>{
 assert.equal(forecast(emptyState(),'all',now),null);
 assert.equal(forecast(history(sample(2025,10,'1230')),'all',now),null);
});
test('one full year, partial prior data and December rollover',()=>{
 const s=history(sample(2024,100,'1101'),sample(2025,10));
 const result=forecast(s,'all',now)!;
 assert.deepEqual(result.years,[2025]);
 assert.deepEqual(result.future.map(m=>m.label),['Jan/27','Fev/27','Mar/27']);
 assert.deepEqual(result.future.map(m=>m.estimate-result.current),[1000,3000,6000]);
});
test('latest two years, real balances, accumulated monthly means and account scope',()=>{
 const s=history(sample(2023,20),sample(2024,-10),sample(2025,30),sample(2025,999,'1231','2'));
 const result=forecast(s,s.accounts[0].id,now)!;
 assert.deepEqual(result.years,[2024,2025]);
 assert.deepEqual(result.points.map(p=>p.label),['2024','2025','Hoje','Jan/27','Fev/27','Mar/27']);
 assert.equal(result.current,24000);
 assert.deepEqual(result.future.map(m=>m.estimate),[25000,27000,30000]);
});
test('uses actual balance but excludes investment outflows from estimates',()=>{
 const s=history(sample(2025,-10));
 s.transactions[0].kind='aplicação';
 const adjusted=forecast(s,'all',now)!;
 assert.equal(adjusted.current,-5000);
 assert.equal(adjusted.future[0].estimate,-5000);
 assert.equal(adjusted.future[1].estimate,-7000);
 s.settings.balanceMode='bank';
 const result=forecast(s,'all',now)!;
 assert.equal(result.current,-6000);
 assert.equal(result.future[0].estimate,-6000);
 assert.equal(result.future[1].estimate,-8000);
});

test('aceita doze meses com movimentações mesmo com lacunas nos extratos e conta sem uso',()=>{
 const s=history(sample(2025,10,'0331'));
 s.imports[0].start='2025-01-02';
 s.accounts[0].openingDate='2025-01-02';
 s.accounts.push({...s.accounts[0],id:'inativa',openingDate:'2024-01-01'});
 for(let month=4;month<=12;month++){
  s.transactions.push({...s.transactions[0],id:String(month),date:'2025-'+String(month).padStart(2,'0')+'-10'});
 }
 assert.deepEqual(forecast(s,'all',now)?.years,[2025]);
 assert.equal(forecast(s,'inativa',now),null);
 s.transactions.pop();
 assert.equal(forecast(s,'all',now),null);
});

test('mostra a seção mesmo sem dados, com três meses sem estimativa e saldo ocultável',async()=>{
 const {createElement}=await import('react');
 const {renderToStaticMarkup}=await import('react-dom/server');
 const {default:BalanceForecast}=await import('../src/BalanceForecast');
 const state=emptyState();
 const render=()=>renderToStaticMarkup(createElement(BalanceForecast,{state,account:'all'}));
 const html=render();
 assert.match(html,/Projeção de saldo/);
 assert.match(html,/Gráfico de saldo de hoje/);
 assert.match(html,/recharts-responsive-container/);
 assert.equal(html.match(/Sem estimativa/g)?.length,3);
 assert.match(html,/R\$\s*0,00/);
 state.settings.hidden=true;
 assert.doesNotMatch(render(),/R\$/);
});

test('só 2026: usa os meses encerrados disponíveis e ignora o mês em curso na média',()=>{
 const s=history(sample(2026,10,'0331'));
 const result=forecast(s,'all','2026-03-15')!;
 assert.equal(result.current,6000);
 assert.match(result.method,/2 meses encerrados/);
 assert.deepEqual(result.future.map(m=>m.estimate),[7500,9000,10500]);
 assert.deepEqual(forecast(s,'all',now)!.future.map(m=>m.estimate),[8000,10000,12000]);
});
test('média diária proporcional aos dias dos próximos meses, sem movimentos futuros',()=>{
 const result=forecast(history(sample(2026,-10)),'all','2026-01-10')!;
 assert.match(result.method,/diária/);
 assert.equal(result.current,-1000);
 assert.deepEqual(result.future.map(m=>m.estimate),[-3800,-6900,-9900]);
});
test('média diária na virada do ano e fevereiro bissexto',()=>{
 const s=history(sample(2027,10));
 s.transactions=[{...s.transactions[0],date:'2027-12-01'}];
 const result=forecast(s,'all','2027-12-10')!;
 assert.deepEqual(result.future.map(m=>m.estimate),[4100,7000,10100]);
});
