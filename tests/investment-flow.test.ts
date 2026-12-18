import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,displayTotals,totals,flowTotals,isOperational,type Tx} from '../src/core';
import {effectiveKind} from '../src/investments';

function legacyState(){
 const s=emptyState();s.accounts=[{id:'teste',name:'Fictícia',opening:0,openingDate:'2026-01-01',inferred:false}];
 const tx=(id:string,description:string,amount:number,category='0'):Tx=>({id,description,amount,category,date:'2026-01-10',account:'teste',kind:'operacional',manual:false,fitid:id,sources:[],note:''});
 s.transactions=[tx('receita','Receita fictícia',100000),tx('despesa','Despesa fictícia',10000*-1),tx('aporte','Aplicação RDB',-50000),tx('retorno','Resgate RDB',20000)];
 Object.assign(s.settings,{investmentRuleVersion:1});
 return s;
}
test('Registros antigos operacionais com migração já marcada ficam fora de todos os fluxos',()=>{
 const s=legacyState(),before=JSON.stringify(s);
 const result=totals(s,'2026-01-01','2026-12-31');
 assert.equal(result.incoming,100000);assert.equal(result.outgoing,10000);assert.equal(result.revenue,100000);assert.equal(result.expense,10000);assert.equal(result.flowNet,90000);assert.equal(result.saving,90);assert.equal(result.final,60000);
 assert.deepEqual(result.flowRows.map(r=>r.id),['receita','despesa']);
 const month=flowTotals(s.transactions,s.categories);assert.equal(month.incoming,result.incoming);assert.equal(month.outgoing,result.outgoing);
 assert.equal(s.transactions.filter(r=>isOperational(r,s.categories)&&r.amount<0).reduce((v,r)=>v-r.amount,0),10000);
 assert.equal(JSON.stringify(s),before);
});
test('Categoria de aplicação e categoria pai excluem registros sem palavra aplicação na descrição',()=>{
 const s=legacyState();s.categories.push({id:'invest',name:'Aplicações financeiras',parent:'',color:'#176b60',icon:'○'},{id:'rdb',name:'RDB',parent:'invest',color:'#176b60',icon:'○'});
 s.transactions[2].description='Movimento bancário fictício';s.transactions[2].category='rdb';
 s.transactions[3].description='Movimento bancário fictício';s.transactions[3].category='invest';
 assert.equal(effectiveKind(s.transactions[2],s.categories),'aplicação');assert.equal(effectiveKind(s.transactions[3],s.categories),'resgate');
 for(const end of ['2026-01-31','2026-12-31']){const t=totals(s,'2026-01-01',end);assert.equal(t.incoming,100000);assert.equal(t.outgoing,10000);assert.equal(t.expense,10000);assert.equal(t.final,60000);}
});
test('Regra antiga de categoria não faz aplicação voltar a ser despesa',()=>{
 const s=legacyState();s.transactions[2].kind='transferência';s.transactions[3].kind='estorno';
 s.rules.unshift({id:'regra-antiga',term:'RDB',category:'0',kind:'operacional'});
 assert.equal(totals(s,'2026-01-01','2026-01-31').outgoing,10000);
 assert.equal(totals(s,'2026-01-01','2026-01-31').incoming,100000);
});
test('Compras normais e descrições sem evidência não são removidas do fluxo',()=>{
 const s=legacyState();const row={...s.transactions[1],description:'Compra de curso',category:'0'};
 assert.equal(effectiveKind(row,s.categories),'operacional');assert.equal(flowTotals([row],s.categories).outgoing,10000);
});

test('saldo ajustado mantém aplicações anteriores fora do saldo acumulado',()=>{
 const s=legacyState();
 s.accounts[0].opening=2000000;
 s.transactions[2].amount=-2000000;
 s.transactions[3].date='2026-02-10';
 const january=displayTotals(s,'2026-01-01','2026-01-31');
 assert.equal(january.final,2090000);
 assert.equal(january.netInvested,2000000);
 const february=displayTotals(s,'2026-02-01','2026-02-28');
 assert.equal(february.initial,january.final);
 assert.equal(february.final,january.final);
 assert.equal(february.netInvested,-20000);
 assert.equal(february.balanceRows.length,0);
 assert.equal(displayTotals(s,'2026-02-01','2026-02-28',false).final,0);
 assert.equal(displayTotals(s,'2027-01-01','2027-12-31').initial,2090000);
 s.settings.balanceMode='bank';
 const bank=displayTotals(s,'2026-02-01','2026-02-28');
 assert.equal(bank.initial,90000);
 assert.equal(bank.final,110000);
 assert.equal(bank.balanceRows.length,1);
 assert.equal(bank.flowNet,february.flowNet);
 assert.equal(bank.final,totals(s,'2026-02-01','2026-02-28').final);
});
