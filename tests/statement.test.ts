import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseStatement} from '../src/statement';
import {confirmBatch,prepareBatch} from '../src/batch';
import {emptyState,totals,csv} from '../src/core';

const header='Data;Descricao;CodTransacao;Identificador;Tipo;Valor;Saldo\n';
const input=header+'12/05/2026;"Loja; ""A""";10;x;D;- R$ 1.200,30;-R$ 200,30\n11/05/2026;Pix;11;y;C;+ R$ 1.000,00;R$ 1.000,00';
test('Sicredi: ordem inversa, centavos, saldo negativo e campos entre aspas',()=>{
 const file={id:'1',name:'sample.csv',...parseStatement(input,'csv:default')};
 assert.equal(file.format,'CSV');
 assert.equal(file.parsed.ledger,-20030);
 assert.equal(file.parsed.transactions[0].description,'Loja; "A"');
 const first=confirmBatch(emptyState(),[file]);
 assert.equal(first.next.accounts[0].opening,0);
 const again=confirmBatch(first.next,[file]);
 assert.equal(again.added,0);
 assert.equal(again.duplicates,2);
 const exported=csv(first.next.transactions,first.next);
 assert.equal(parseStatement(exported,'a').parsed.transactions[0].amount,-120030);
});
test('separadores, datas, colunas de débito/crédito e validação',()=>{
 assert.equal(parseStatement('\ufeffData,Histórico,Valor\n2026-01-01,"A,B","-1,25"','a').parsed.transactions[0].amount,-125);
 assert.equal(parseStatement('Data\tDescrição\tCrédito\tDébito\n01/01/2026\tA\t\t3.45','a').parsed.transactions[0].amount,-345);
 assert.throws(()=>parseStatement('Data;Descrição;Valor\n31/02/2026;A;42','a'));
 assert.throws(()=>parseStatement('Data;Descrição;Valor\n01/02/2026;A;abc','a'));
});
test('lote misto detecta coincidências entre OFX e CSV com identificadores diferentes',()=>{
 const ofx=parseStatement('<OFX><STMTRS><CURDEF>BRL<ACCTID>123<DTSTART>20260501<DTEND>20260531<STMTTRN><DTPOSTED>20260511<TRNAMT>1000<FITID>another<MEMO>Pix</STMTTRN></STMTRS></OFX>','a');
 assert.equal(ofx.format,'OFX');
 const files=[{...ofx,id:'1',name:'a.ofx'},{...parseStatement(input,ofx.parsed.account),id:'2',name:'a.csv'}];
 assert.equal(prepareBatch(emptyState(),files).unresolved,1);
 assert.equal(confirmBatch(emptyState(),files,{'2':'match'}).added,2);
});
test('CSV privado: fechamento e reimportação sem novas linhas',{skip:!process.env.PRIVATE_CSV},()=>{
 const bytes=readFileSync(process.env.PRIVATE_CSV!);
 const text=new TextDecoder(bytes.toString().includes('\ufffd')?'windows-1252':'utf-8').decode(bytes);
 const file={id:'1',name:'test.csv',...parseStatement(text,'csv:default')};
 const first=confirmBatch(emptyState(),[file]);
 const again=confirmBatch(first.next,[file]);
 const p=file.parsed;
 assert.ok(p.ledger!==null&&totals(first.next,p.start,p.end).final===p.ledger);
 assert.equal(again.added,0);
 assert.equal(again.duplicates,first.added);
 console.log('Novos:',first.added,'Repetidos na segunda importação:',again.duplicates);
});
