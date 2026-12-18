import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,parseOFX,totals,reconcile,validateState} from '../src/core';
import {prepareBatch,confirmBatch,type BatchFile} from '../src/batch';
import {classifyInvestmentHistory} from '../src/investments';
import {importMonths} from '../src/ImportHistory';

function file(id:string,month='01',fitid=id,amount='20',memo='Exemplo',account='ficticia'):BatchFile{
 const end=month==='02'?'28':'31';
 return {id,name:id+'.ofx',parsed:parseOFX(`<OFX><STMTRS><CURDEF>BRL<BANKID>999<ACCTID>${account}<ACCTTYPE>CHECKING<BANKTRANLIST><DTSTART>2026${month}01<DTEND>2026${month}${end}<STMTTRN><DTPOSTED>2026${month}05<TRNAMT>${amount}${fitid?'<FITID>'+fitid:''}<MEMO>${memo}</STMTTRN></BANKTRANLIST><LEDGERBAL><BALAMT>${month==='01'?'120':'140'}<DTASOF>2026${month}${end}</LEDGERBAL></STMTRS></OFX>`)};
}
test('Lote fora de ordem: deduplica entre arquivos, confere saldos e não altera estado original',()=>{
 const original=emptyState();const result=confirmBatch(original,[file('fev','02'),file('jan'),file('copia','01','jan')]);
 assert.equal(result.added,2);assert.equal(result.duplicates,1);assert.equal(original.imports.length,0);validateState(result.next);
 assert.equal(totals(result.next,'2026-02-01','2026-02-28').final,14000);
 assert.ok(result.next.imports.every(i=>reconcile(result.next,i).difference===0));
 assert.equal(confirmBatch(result.next,[file('jan'),file('fev','02')]).added,0);
});
test('Conflito no último arquivo impede o lote inteiro',()=>{
 const original=emptyState();assert.throws(()=>confirmBatch(original,[file('a'),file('b','01','a','99')]),/b.ofx/);assert.equal(original.transactions.length,0);
});
test('Coincidências entre arquivos exigem decisão explícita',()=>{
 const files=[file('a','01',''),file('b','01','')];assert.equal(prepareBatch(emptyState(),files).unresolved,1);
 assert.throws(()=>confirmBatch(emptyState(),files),/Revise/);
 assert.equal(confirmBatch(emptyState(),files,{b:'match'}).next.transactions.length,1);
 assert.equal(confirmBatch(emptyState(),files,{b:'keep'}).next.transactions.length,2);
});
test('Identificadores iguais em contas diferentes são preservados',()=>{
 assert.equal(confirmBatch(emptyState(),[file('a'),file('b','01','a','20','Exemplo','outra')]).added,2);
});
test('Aplicação e resgate não são despesas nem receitas e preservam saldo bancário',()=>{
 const result=confirmBatch(emptyState(),[file('aporte','01','aporte','-30','Aplicação RDB'),file('retorno','01','retorno','10','Resgate RDB')]);
 assert.deepEqual(result.next.transactions.map(t=>t.kind),['aplicação','resgate']);
 const t=totals(result.next,'2026-01-01','2026-01-31');assert.equal(t.expense,0);assert.equal(t.revenue,0);assert.equal(t.net,-2000);assert.equal(t.saving,null);
});
test('Histórico migra uma vez e preserva edições posteriores',()=>{
 const state=confirmBatch(emptyState(),[file('a','01','a','-30','Aplicação CDB')]).next;state.transactions[0].kind='operacional';
 const migrated=classifyInvestmentHistory(state);assert.equal(migrated.transactions[0].kind,'aplicação');assert.equal(state.transactions[0].kind,'operacional');
 migrated.transactions[0].kind='transferência';assert.equal(classifyInvestmentHistory(migrated).transactions[0].kind,'transferência');
});
test('Meses completos, parciais e ausentes usam cobertura por conta',()=>{
 const state=confirmBatch(emptyState(),[file('jan'),file('fev','02')]).next;state.imports.find(i=>i.start==='2026-02-01')!.end='2026-02-15';
 const months=importMonths(state,state.accounts[0].id,2026);assert.deepEqual(months.slice(0,3).map(m=>m.status),['Completo','Parcial','Sem extrato']);assert.equal(importMonths(state,'outra',2026)[0].status,'Sem extrato');
});

test('Fluxo mensal e anual exclui aplicações e resgates sem alterar conciliação',()=>{
 const state=confirmBatch(emptyState(),[
  file('receita','01','receita','1000','Salário'),
  file('despesa','01','despesa','-100','Mercado'),
  file('aplicacao','01','aplicacao','-500','Aplicação RDB'),
  file('resgate','01','resgate','200','Resgate RDB'),
  file('fevereiro','02','fevereiro','-50','Aplicação RDB'),
 ]).next;
 state.accounts[0].opening=0;state.accounts[0].inferred=false;
 const jan=totals(state,'2026-01-01','2026-01-31');
 assert.equal(jan.incoming,100000);assert.equal(jan.outgoing,10000);assert.equal(jan.flowNet,90000);assert.equal(jan.final,60000);assert.equal(jan.net,60000);
 assert.equal(jan.flowRows.length,2);assert.equal(jan.rows.length,4);
 const feb=totals(state,'2026-02-01','2026-02-28');
 assert.equal(feb.incoming,0);assert.equal(feb.outgoing,0);assert.equal(feb.flowNet,0);assert.equal(feb.initial,60000);assert.equal(feb.final,55000);
 const year=totals(state,'2026-01-01','2026-12-31');
 assert.equal(year.incoming,jan.incoming+feb.incoming);assert.equal(year.outgoing,jan.outgoing+feb.outgoing);assert.equal(year.flowNet,90000);assert.equal(year.final,55000);
 const noCarry=totals(state,'2026-02-01','2026-02-28',false);
 assert.equal(noCarry.flowNet,0);assert.equal(noCarry.net,-5000);
});
