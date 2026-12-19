import {cents,normalize,parseOFX,validDate,type Parsed} from './core';

function splitRows(text:string,separator:string){
 const rows:string[][]=[];
 let row:string[]=[],field='',quoted=false;
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){
   if(c!=='"')field+=c;
   else if(text[i+1]==='"'){field+='"';i++;}
   else quoted=false;
  }else if(c==='"'&&!field.trim()){quoted=true;field='';}
  else if(c===separator){row.push(field.trim());field='';}
  else if(c==='\n'||c==='\r'){
   row.push(field.trim());
   if(row.some(Boolean))rows.push(row);
   row=[];field='';
   if(c==='\r'&&text[i+1]==='\n')i++;
  }else field+=c;
 }
 if(quoted)throw Error('CSV com aspas não fechadas.');
 row.push(field.trim());
 if(row.some(Boolean))rows.push(row);
 return rows;
}

function readDate(value:string){
 const match=value.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
 const date=match?[match[3],match[2].padStart(2,'0'),match[1].padStart(2,'0')].join('-'):value;
 if(!validDate(date))throw Error('Data inválida. Use DD/MM/AAAA ou AAAA-MM-DD.');
 return date;
}

function readAmount(value:string){
 let v=normalize(value).replace(/\s|R\$/g,'').replace(/^'(?=[+-])/,'');
 const debit=v.endsWith('D')||v.endsWith('-')||/^\(.*\)$/.test(v);
 v=v.replace(/[CD-]$/,'').replace(/^\((.*)\)$/,'$1');
 if(/^[+-]?\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(v))v=v.replaceAll('.','');
 else if(/^[+-]?\d{1,3}(,\d{3})+\.\d{1,2}$/.test(v))v=v.replaceAll(',','');
 const amount=cents(v);
 return debit?-Math.abs(amount):amount;
}

const dateNames=['DATA','DATA LANCAMENTO','DATA DO LANCAMENTO','DATA DA TRANSACAO','DATE'];
const header=(s:string)=>normalize(s).replace(/[().:]/g,'').replace(/\s+/g,' ').trim();
function parseCSV(text:string,account:string):Parsed{
 for(const separator of [';',',','\t']){
  if(!text.split(/\r?\n/,40).some(line=>line.split(separator).some(col=>dateNames.includes(header(col.replaceAll('"',''))))))continue;
  const table=splitRows(text,separator);
  const index=table.findIndex(row=>row.some(col=>dateNames.includes(header(col))));
  if(index<0)continue;
  const columns=table[index].map(header);
  const find=(...names:string[])=>columns.findIndex(col=>names.includes(col));
  const date=find(...dateNames);
  const description=find('DESCRICAO','HISTORICO','LANCAMENTO','DESCRITIVO','MEMO','DESCRIPTION','TITLE');
  const value=find('VALOR','VALOR BRL','VALOR R$','VALOR DA TRANSACAO','AMOUNT');
  const credit=find('CREDITO','CREDITO R$','ENTRADA','ENTRADAS');
  const debit=find('DEBITO','DEBITO R$','SAIDA','SAIDAS');
  const balance=find('SALDO','SALDO R$','BALANCE');
  const balances:(number|null)[]=[];
  const id=find('IDENTIFICADOR','FITID','ID TRANSACAO','ID DA TRANSACAO');
  const direction=find('D/C','C/D','TIPO','NATUREZA');
  if(description<0||value<0&&(credit<0||debit<0))continue;
  const transactions:Parsed['transactions']=[];
  for(let i=index+1;i<table.length;i++){
   const row=table[i];
   try{
    if(row.length!==columns.length)throw Error('Quantidade de colunas diferente do cabeçalho.');
    if(!row[description])throw Error('Descrição vazia.');
    let amount:number;
    if(value>=0){
     amount=readAmount(row[value]);
     const type=normalize(row[direction]||'');
     if(['D','DEBITO','SAIDA'].includes(type))amount=-Math.abs(amount);
     if(['C','CREDITO','ENTRADA'].includes(type))amount=Math.abs(amount);
    }else{
     const incoming=row[credit]?readAmount(row[credit]):0;
     const outgoing=row[debit]?readAmount(row[debit]):0;
     if((incoming&&outgoing)||(!row[credit]&&!row[debit]))throw Error('Confira as colunas de crédito e débito.');
     amount=incoming?Math.abs(incoming):-Math.abs(outgoing);
    }
    balances.push(row[balance]?readAmount(row[balance]):null);
    transactions.push({format:"CSV",account,date:readDate(row[date]),description:row[description],amount,fitid:row[id]||''});
   }catch(error){throw Error('Registro '+(i+1)+': '+(error as Error).message);}
  }
  if(!transactions.length)throw Error('CSV sem movimentações.');
  const dates=transactions.map(t=>t.date).sort();
  const end=dates.at(-1)!;
  let ledger:number|null=null;
  if(balances.every(v=>v!==null)){
   const ascending=transactions.every((t,i)=>!i||(transactions[i-1].date<=t.date&&balances[i-1]!+t.amount===balances[i]));
   const descending=transactions.every((t,i)=>!i||(transactions[i-1].date>=t.date&&balances[i]!+transactions[i-1].amount===balances[i-1]));
   if(ascending&&!descending)ledger=balances.at(-1)!;
   if(descending&&(!ascending||balances[0]===balances.at(-1)))ledger=balances[0];
  }
  return {account,start:dates[0],end,asof:end,ledger,transactions};
 }
 throw Error('CSV não reconhecido. Use Data, Descrição ou Histórico e Valor ou colunas de Crédito e Débito.');
}

export function parseStatement(text:string,account:string){
 const content=text.replace(/^\uFEFF/,'');
 if(/^\s*(?:OFXHEADER\s*:|<\?xml|<\?OFX|<OFX[>\s])/i.test(content)){
  return {format:'OFX' as const,parsed:parseOFX(content)};
 }
 return {format:'CSV' as const,parsed:parseCSV(content,account)};
}
