import {test} from 'node:test';
import assert from 'node:assert/strict';
import {csv,emptyState,linkPerson,parseOFX,personKey,totals,validateState,type State} from '../src/core';
import {confirmBatch} from '../src/batch';

function load(state:State,rows:string[]){
 const body=rows.map((memo,i)=>'<STMTTRN><DTPOSTED>20260410<TRNAMT>-12.00<FITID>'+i+'<MEMO>'+memo+'</STMTTRN>').join('');
 const parsed=parseOFX('<OFX><STMTRS><CURDEF>BRL<ACCTID>123<DTSTART>20260401<DTEND>20260430'+body+'</STMTRS></OFX>');
 return confirmBatch(state,[{id:'a',name:'teste.ofx',parsed}],{}).next;
}

test('vínculo afeta só pendências da mesma pessoa e mantém a natureza e os totais',()=>{
 const s=load(emptyState(),['PIX recebido de João Silva','PIX ENVIADO - JOAO SILVA 10/04','João Silva','João Silva Neto']);
 s.transactions[0].kind='transferência';
 s.transactions[2].category='5';
 const n=linkPerson(s,'JOAO SILVA','2');
 validateState(n);
 assert.deepEqual(n.transactions.map(t=>t.category),['2','2','5','0']);
 assert.equal(s.transactions[0].category,'0');
 assert.equal(n.transactions[0].kind,'transferência');
 const t=totals(n,'2026-04-01','2026-04-30');
 assert.equal(t.final,totals(s,'2026-04-01','2026-04-30').final);
 assert.match(csv(t.rows,n),/Alimentação/);
 assert.throws(()=>linkPerson(n,'JOAO SILVA','0'));
});

test('OFX reutiliza vínculo salvo após restaurar e preserva regras e duplicatas',()=>{
 const rows=['Pix enviado - Ana Costa'];
 const n=linkPerson(load(emptyState(),rows),'ANA COSTA','7');
 n.transactions[0].category='4';
 const saved=JSON.parse(JSON.stringify(n));
 validateState(saved);
 const next=load(saved,[...rows,'PIX RECEBIDO - ANA COSTA','FARMACIA<NAME>Ana Costa','Pix enviado - Ana Costa Lima']);
 assert.deepEqual(next.transactions.map(t=>t.category),['4','7','7','0']);
 next.personLinks![0].category='3';
 const more=load(next,[...rows,'PIX RECEBIDO - ANA COSTA','FARMACIA<NAME>Ana Costa','Pix enviado - Ana Costa Lima','IFOOD<NAME>Ana Costa','PIX<NAME>Ana Costa']);
 assert.deepEqual(more.transactions.slice(-2).map(t=>t.category),['2','3']);
});

test('ignora descrições genéricas e valida vínculos de backup',()=>{
 for(const description of ['PIX','PIX ENVIADO','Sem descrição','123'])assert.equal(personKey({description}),'');
 assert.equal(personKey({description:'PIX RECEBIDO',payee:'José Dias'}),'JOSE DIAS');
 assert.equal(personKey({description:'Pix enviado - José Dias - ***.123.456-** - Banco'}),'JOSE DIAS');
 assert.throws(()=>validateState({...emptyState(),personLinks:[{person:'ANA',category:'0'}]}));
});

test('normaliza variações de PIX com data e identificação bancária',()=>{
 for(const description of ['PIX TRANSF ANA COSTA12/04','Transferência enviada pelo Pix - Ana Costa - CPF 123','Pix recebido de Ana Costa']){
  assert.equal(personKey({description}),'ANA COSTA');
 }
});
