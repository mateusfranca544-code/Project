import {investmentKind,effectiveKind} from './investments';
export type Kind = 'operacional'|'transferência'|'aplicação'|'resgate'|'estorno';
export type Category={id:string;name:string;color:string;icon:string;parent:string};
export type Rule={id:string;term:string;category:string;kind:Kind};
export type Tx={payee?:string;id:string;account:string;date:string;amount:number;description:string;fitid:string;category:string;kind:Kind;note:string;manual:boolean;sources:string[]};
export type Account={id:string;name:string;opening:number;openingDate:string;inferred:boolean};
export type ImportLog={id:string;file:string;date:string;account:string;start:string;end:string;ledger:number|null;asof:string;net:number;count:number;added:number;duplicates:number;ambiguous:number};
export type State={personLinks?:{person:string;category:string}[];version:1;accounts:Account[];transactions:Tx[];categories:Category[];rules:Rule[];imports:ImportLog[];settings:{name:string;theme:string;carry:boolean;hidden:boolean;autoCategory:boolean;lockMinutes:number;backupDays:number;lastBackup:string;exportAuth:boolean;initialPeriod:string;lastStart:string;lastEnd:string}};
export const uid=()=>crypto.randomUUID();
export const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
export const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/\s+/g,' ').trim();
export function cents(s:string):number {if(!/^[+-]?\d+(?:[.,]\d{1,2})?$/.test(s.trim()))throw Error('Valor monetário inválido. Use até duas casas decimais.');const v=s.trim().replace(',','.');const [a,b='']=v.replace(/^[+-]/,'').split('.');const n=(Number(a)*100+Number(b.padEnd(2,'0')))*(v.startsWith('-')?-1:1);if(!Number.isSafeInteger(n)||Math.abs(n)>1e13)throw Error('Valor fora do limite seguro.');return n;}
export const money=(n:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format((n||0)/100);
export function safeAmounts(s:State){let absolute=0;for(const n of [...s.transactions.map(t=>t.amount),...s.accounts.map(a=>a.opening)]){absolute+=Math.abs(n);if(!Number.isSafeInteger(absolute))throw Error('O histórico excede o limite de precisão monetária.');}}
export function validDate(s:string){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;}
const ofxDate=(s:string)=>{const a=s.match(/^(\d{4})(\d{2})(\d{2})(?:\d{6}(?:\.\d+)?(?:\[[^\]]+\])?)?$/);if(!a)throw Error('Data OFX inválida.');const d=`${a[1]}-${a[2]}-${a[3]}`;if(!validDate(d))throw Error('Data inexistente no OFX.');return d;};
const decode=(s:string)=>s.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'");
const tag=(s:string,n:string)=>decode(s.match(new RegExp('<'+n+'\\s*>\\s*([^<\\r\\n]*)','i'))?.[1]?.trim()||'');
export type Parsed={account:string;start:string;end:string;asof:string;ledger:number|null;transactions:Omit<Tx,'id'|'sources'|'category'|'kind'|'note'|'manual'>[]};
export function parseOFX(text:string):Parsed {
 if(text.length>10_000_000)throw Error('Arquivo excede 10 MB.');
 if(!/<OFX[>\s]/i.test(text)||/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('Arquivo OFX inválido.');
 if((text.match(/<STMTRS>/gi)||[]).length!==1)throw Error('Importe um único extrato de conta por arquivo. Cartões ainda não são suportados.');
 if(tag(text,'CURDEF')!=='BRL')throw Error('Somente extratos em BRL são suportados.');
 const status=tag(text,'CODE');if(status&&status!=='0')throw Error('O banco retornou um erro no OFX.');
 const acct=tag(text,'ACCTID');if(!acct)throw Error('Conta ausente.');
 const account=[tag(text,'BANKID')||tag(text,'FID'),tag(text,'BRANCHID'),acct,tag(text,'ACCTTYPE')].join(':');
 const start=ofxDate(tag(text,'DTSTART')),end=ofxDate(tag(text,'DTEND'));if(start>end)throw Error('Período inválido.');
 const blocks=[...text.matchAll(/<STMTTRN>([\s\S]*?)<\/STMTTRN>/gi)];
 if(blocks.length!==(text.match(/<STMTTRN>/gi)||[]).length)throw Error('Movimentação truncada. Nenhum registro foi importado.');
 const transactions=blocks.map(b=>{const date=ofxDate(tag(b[1],'DTPOSTED'));if(date<start||date>end)throw Error('Movimentação fora do período declarado.');return {account,date,amount:cents(tag(b[1],'TRNAMT')),payee:tag(b[1],'NAME'),description:tag(b[1],'MEMO')||tag(b[1],'NAME')||'Sem descrição',fitid:tag(b[1],'FITID')};});
 const ledgerBlock=text.match(/<LEDGERBAL>([\s\S]*?)<\/LEDGERBAL>/i)?.[1];
 const ledger=ledgerBlock?cents(tag(ledgerBlock,'BALAMT')):null;const asof=ledgerBlock?ofxDate(tag(ledgerBlock,'DTASOF')):end;
 return {account,start,end,asof,ledger,transactions};
}
export const fingerprint=(t:Pick<Tx,'account'|'date'|'amount'|'description'>)=>JSON.stringify([t.account,t.date,t.amount,normalize(t.description)]);
export function emptyState():State {
 const names=['Sem categoria','Salário','Alimentação','Supermercado','Transporte','Combustível','Moradia','Saúde','Assinaturas','Lazer','Educação','Outros'];
 const colors=['#8b91a7','#20a883','#f09b52','#cf78ab','#6995df','#c2a458','#8b7ce0','#59a6a4','#a67cdd','#e98281','#88a865','#6a859a'];
 const categories=names.map((name,i)=>({id:String(i),name,color:colors[i],icon:['○','💼','🍽','🛒','🚗','⛽','⌂','✚','▣','♫','▤','◇'][i],parent:''}));
 const rules=[['SALARIO','1'],['IFOOD','2'],['RESTAURANTE','2'],['SUPERMERCADO','3'],['UBER','4'],['POSTO','5'],['ALUGUEL','6'],['FARMACIA','7'],['NETFLIX','8']].map(([term,category])=>({id:uid(),term,category,kind:'operacional' as Kind}));
 return {version:1,accounts:[],transactions:[],categories,rules,imports:[],settings:{name:'Minhas Finanças',theme:'auto',carry:true,hidden:false,autoCategory:true,lockMinutes:5,backupDays:7,lastBackup:'',exportAuth:false,initialPeriod:'último',lastStart:'',lastEnd:''}};
}
// Match whole names only. Keep the original description for reconciliation and exports.
export function personKey(row:Pick<Tx,'description'|'payee'>){
 const clean=(value:string)=>normalize(value)
  .replace(/^TRANSFERENCIA (?:ENVIADA|RECEBIDA) (?:PELO|VIA) PIX\b/,'PIX')
  .replace(/^PIX TRANSF\s+(.+?[A-Z])\s*\d{2}\/\d{2}$/,'PIX $1')
  .replace(/^(?:(?:TRANSFERENCIA|PAGAMENTO)\s+)?(?:VIA\s+)?(?:PIX|TED|DOC|TRANSFERENCIA)\b[\s:–-]*(?:(?:ENVIAD[OA]|RECEBID[OA]|REALIZAD[OA]|EFETUAD[OA]|PAGAMENTO|TRANSF)\b[\s:–-]*)?(?:(?:PARA|DE)\b[\s:–-]*)?/,'')
  .replace(/^\d{2}\/\d{2}(?:\/\d{2,4})?\s+/,'')
  .replace(/\s+\d{2}\/\d{2}(?:\/\d{2,4})?$/,'')
  .replace(/\s+[-–]\s+(?:CPF|CNPJ|\*{3}\.|\d{3}\.\d{3}\.\d{3}-|\d{2}\.\d{3}\.\d{3}\/).*$/,'')
  .trim();
 const usable=(v:string)=>/[A-Z]{2}/.test(v)&&!/^(SEM DESCRICAO|PAGAMENTO|COMPRA|DEBITO|CREDITO|SAQUE|DEPOSITO|TARIFA|PIX|TRANSFERENCIA|ENVIADO|RECEBIDO|TRANSF|BOLETO|CARTAO|COMPRA DEBITO|PAGAMENTO DE BOLETO)$/.test(v);
 const memo=clean(row.description),name=clean(row.payee||'');
 if(usable(name)&&(!usable(memo)||/^(?:REF|ID|DOC|E2E)[: #0-9]/.test(memo)))return name;
 if(usable(name)&&/^[A-Z]+(?: [A-Z]+)+$/.test(name)&&!/\b(PIX|TRANSFERENCIA|COMPRA|PAGAMENTO|DEBITO|CREDITO|SAQUE|TARIFA|BOLETO|CARTAO|TED|DOC)\b/.test(name)&&!memo.startsWith(name+' '))return name;
 return usable(memo)?memo:'';
}
export function linkPerson(s:State,person:string,category:string){
 if(!person||category==='0'||!s.categories.some(c=>c.id===category))throw Error('Escolha uma categoria válida.');
 const next=structuredClone(s);
 next.personLinks=[...(next.personLinks||[]).filter(l=>l.person!==person),{person,category}];
 for(const tx of next.transactions){
  if(tx.category==='0'&&personKey(tx)===person)tx.category=category;
 }
 return next;
}
export function classify(s:State,description:string,amount?:number){
 const rule=s.settings.autoCategory?s.rules.find(r=>normalize(description).includes(normalize(r.term))):undefined;
 let kind=investmentKind(description);
 if(amount!==undefined&&(kind==='aplicação'&&amount>=0||kind==='resgate'&&amount<=0))kind=undefined;
 return {category:rule?.category||'0',kind:rule?.kind||kind||'operacional' as Kind};
}
export type Plan={parsed:Parsed;newRows:Parsed['transactions'];duplicates:Tx[];ambiguous:{row:Parsed['transactions'][number];existing:Tx}[];internalDuplicates:number};
export function planImport(s:State,p:Parsed):Plan {
 const newRows:Parsed['transactions']=[],duplicates:Tx[]=[],ambiguous:Plan['ambiguous']=[];let internalDuplicates=0;
 const seen=new Map<string,Parsed['transactions'][number]>(),used=new Set<string>();
 for(const row of p.transactions){
  if(row.fitid){const key=row.account+'|'+row.fitid;const prior=seen.get(key);if(prior){if(fingerprint(prior)!==fingerprint(row))throw Error('FITID repetido com conteúdo divergente no arquivo.');internalDuplicates++;continue;}seen.set(key,row);
   const old=s.transactions.find(t=>t.account===row.account&&t.fitid===row.fitid);if(old){if(fingerprint(old)!==fingerprint(row))throw Error('Conflito: identificador bancário existente com data, valor ou descrição diferente.');duplicates.push(old);used.add(old.id);continue;}}
  const candidate=s.transactions.find(t=>!used.has(t.id)&&!t.manual&&(!row.fitid||!t.fitid)&&fingerprint(t)===fingerprint(row));
  if(candidate){ambiguous.push({row,existing:candidate});used.add(candidate.id);}else newRows.push(row);
 }
 return {parsed:p,newRows,duplicates,ambiguous,internalDuplicates};
}
export function applyImport(s:State,plan:Plan,file:string,ambiguousMode:'match'|'keep'):State {
 const known=s.accounts.find(a=>a.id===plan.parsed.account);if(known&&!known.inferred&&plan.parsed.start<known.openingDate)throw Error('O extrato começa antes da abertura informada. Ajuste a data e o saldo de abertura antes de importar.');
 const n=structuredClone(s),p=plan.parsed,id=uid();const rows=[...plan.newRows,...(ambiguousMode==='keep'?plan.ambiguous.map(a=>a.row):[])];
 const linked=[...plan.duplicates,...(ambiguousMode==='match'?plan.ambiguous.map(a=>a.existing):[])];
 linked.forEach(t=>{const tx=n.transactions.find(x=>x.id===t.id)!;tx.sources.push(id);});
 const links=new Map(n.personLinks?.map(l=>[l.person,l.category]));
 for(const row of rows){
  const classification=classify(n,row.description,row.amount);
  if(classification.category==='0'&&links.size)classification.category=links.get(personKey(row))||'0';
  n.transactions.push({...row,...classification,id:uid(),sources:[id],manual:false,note:''});
 }
 const uniqueRows=[...plan.newRows,...plan.duplicates,...plan.ambiguous.map(a=>a.row)];
 const net=uniqueRows.reduce((sum,t)=>sum+t.amount,0);
 n.imports.push({id,file,date:new Date().toISOString(),account:p.account,start:p.start,end:p.end,ledger:p.ledger,asof:p.asof,net,count:p.transactions.length,added:rows.length,duplicates:linked.length+plan.internalDuplicates,ambiguous:plan.ambiguous.length});
 let a=n.accounts.find(a=>a.id===p.account);if(!a){a={id:p.account,name:`Conta ${n.accounts.length+1}`,opening:0,openingDate:p.start,inferred:true};n.accounts.push(a);}
 if(a.inferred){const first=n.imports.filter(i=>i.account===p.account).sort((a,b)=>a.start.localeCompare(b.start))[0];a.openingDate=first.start;a.opening=first.ledger!==null&&first.asof===first.end?first.ledger-first.net:0;}
 safeAmounts(n);return n;
}
export function undoImport(s:State,id:string):State {const n=structuredClone(s);n.imports=n.imports.filter(i=>i.id!==id);n.transactions=n.transactions.map(t=>({...t,sources:t.sources.filter(x=>x!==id)})).filter(t=>t.manual||t.sources.length>0);for(const a of n.accounts.filter(a=>a.inferred)){const first=n.imports.filter(i=>i.account===a.id).sort((x,y)=>x.start.localeCompare(y.start))[0];a.opening=first&&first.ledger!==null&&first.asof===first.end?first.ledger-first.net:0;a.openingDate=first?.start||today();}return n;}
export const isInvestment=(row:Tx,categories:Category[]=[])=>['aplicação','resgate'].includes(effectiveKind(row,categories));
export const isOperational=(row:Tx,categories:Category[]=[])=>effectiveKind(row,categories)==='operacional';
export function flowTotals(rows:Tx[],categories:Category[]=[]){
 const flowRows=rows.filter(row=>!isInvestment(row,categories));
 const incoming=flowRows.filter(row=>row.amount>0).reduce((sum,row)=>sum+row.amount,0);
 const outgoing=flowRows.filter(row=>row.amount<0).reduce((sum,row)=>sum-row.amount,0);
 return {flowRows,incoming,outgoing,flowNet:incoming-outgoing};
}
export function totals(s:State,start:string,end:string,carry=true,account='all') {
 const all=s.transactions.filter(t=>account==='all'||t.account===account),rows=all.filter(t=>t.date>=start&&t.date<=end);
 const accounts=s.accounts.filter(a=>account==='all'||a.id===account);
 const initial=accounts.filter(a=>a.openingDate<=start).reduce((v,a)=>v+a.opening,0)+all.filter(t=>t.date<start).reduce((v,t)=>v+t.amount,0);
 const duringOpening=accounts.filter(a=>a.openingDate>start&&a.openingDate<=end).reduce((v,a)=>v+a.opening,0);
 const flow=flowTotals(rows,s.categories),net=rows.reduce((sum,row)=>sum+row.amount,0);
 const operational=rows.filter(t=>isOperational(t,s.categories));const revenue=operational.filter(t=>t.amount>0).reduce((v,t)=>v+t.amount,0),expense=operational.filter(t=>t.amount<0).reduce((v,t)=>v-t.amount,0);
 return {rows,...flow,initial:carry?initial:0,duringOpening:carry?duringOpening:0,net,final:(carry?initial+duringOpening:0)+net,revenue,expense,saving:revenue?(revenue-expense)/revenue*100:null};
}
export function reconcile(s:State,i:ImportLog){const a=s.accounts.find(a=>a.id===i.account)!;if(i.ledger===null||i.asof!==i.end||a.openingDate>i.start)return {difference:null,provisional:true};const balance=a.opening+s.transactions.filter(t=>t.account===i.account&&t.date>=a.openingDate&&t.date<=i.asof).reduce((v,t)=>v+t.amount,0);return {difference:balance-i.ledger,provisional:a.inferred};}
export function covered(s:State,start:string,end:string,account='all'){const accounts=s.accounts.filter(a=>account==='all'||a.id===account);if(!accounts.length)return false;return accounts.every(a=>{let cursor=start;for(const i of s.imports.filter(i=>i.account===a.id).sort((a,b)=>a.start.localeCompare(b.start))){if(i.end<cursor)continue;if(i.start>cursor)return false;const d=new Date(i.end+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+1);cursor=d.toISOString().slice(0,10);if(cursor>end)return true;}return false;});}
export function csv(rows:Tx[],s:State){const q=(v:unknown)=>'"'+String(v).replace(/^[=+@\-\t\r]/,"'$&").replaceAll('"','""')+'"';return '\ufeff'+[['Data','Descrição','Valor BRL','Natureza','Categoria','Observação','Origem'],...rows.map(t=>[t.date,t.description,(t.amount/100).toFixed(2).replace('.',','),t.kind,s.categories.find(c=>c.id===t.category)?.name,t.note,t.manual?'Manual':'OFX'])].map(r=>r.map(q).join(';')).join('\r\n');}
export function validateState(v:unknown):asserts v is State {
 const s=v as State;if(!s||s.version!==1||!Array.isArray(s.transactions)||!Array.isArray(s.accounts)||!Array.isArray(s.categories)||!s.categories.length||!Array.isArray(s.imports)||!Array.isArray(s.rules)||!s.settings)throw Error('Backup incompatível.');
 const unique=(rows:{id:string}[])=>rows.every(r=>r&&typeof r.id==='string')&&new Set(rows.map(r=>r.id)).size===rows.length;
 if(![s.transactions,s.accounts,s.categories,s.imports,s.rules].every(unique))throw Error('Backup contém identificadores inválidos ou repetidos.');
 for(const a of s.accounts)if(typeof a.name!=='string'||!Number.isSafeInteger(a.opening)||!validDate(a.openingDate)||typeof a.inferred!=='boolean')throw Error('Conta ou saldo de abertura inválido.');
 for(const c of s.categories)if(typeof c.name!=='string'||typeof c.icon!=='string'||!/^#[0-9a-f]{6}$/i.test(c.color)||(c.parent&&!s.categories.some(p=>p.id===c.parent&&p.id!==c.id&&!p.parent)))throw Error('Categoria inválida.');
 for(const i of s.imports)if(typeof i.file!=='string'||!validDate(i.start)||!validDate(i.end)||!validDate(i.asof)||i.start>i.end||!s.accounts.some(a=>a.id===i.account)||(i.ledger!==null&&!Number.isSafeInteger(i.ledger))||!Number.isSafeInteger(i.net))throw Error('Histórico de importação inválido.');
 const validKind=(k:string)=>['operacional','transferência','aplicação','resgate','estorno'].includes(k);
 for(const t of s.transactions){const a=s.accounts.find(a=>a.id===t.account);if(!validDate(t.date)||!Number.isSafeInteger(t.amount)||Math.abs(t.amount)>1e13||typeof t.description!=='string'||(t.payee!==undefined&&typeof t.payee!=='string')||typeof t.note!=='string'||typeof t.fitid!=='string'||!a||t.date<a.openingDate||typeof t.manual!=='boolean'||!Array.isArray(t.sources)||(!t.manual&&!t.sources.length)||t.sources.some(id=>!s.imports.some(i=>i.id===id&&i.account===t.account))||!s.categories.some(c=>c.id===t.category)||!validKind(t.kind))throw Error('Backup contém movimentação inválida.');}
 for(const r of s.rules)if(typeof r.term!=='string'||!r.term.trim()||!validKind(r.kind)||!s.categories.some(c=>c.id===r.category))throw Error('Regra inválida.');
 if(s.personLinks!==undefined&&(!Array.isArray(s.personLinks)||s.personLinks.some(l=>!l||typeof l.person!=='string'||!l.person.trim()||l.category==='0'||!s.categories.some(c=>c.id===l.category))||new Set(s.personLinks.map(l=>l.person)).size!==s.personLinks.length))throw Error('Vínculo de categoria inválido.');
 const p=s.settings;if(typeof p.name!=='string'||!['light','dark','auto'].includes(p.theme)||!['último','mês','ano'].includes(p.initialPeriod)||!Number.isFinite(p.lockMinutes)||p.lockMinutes<1||p.lockMinutes>60||!Number.isFinite(p.backupDays)||p.backupDays<1||p.backupDays>365||[p.carry,p.hidden,p.autoCategory,p.exportAuth].some(v=>typeof v!=='boolean'))throw Error('Configurações inválidas.');safeAmounts(s);
}
export function demoState(){const s=emptyState();s.accounts=[{id:'demo',name:'Conta demonstrativa',opening:350000,openingDate:'2026-01-01',inferred:false}];for(let m=1;m<=12;m++){for(const [day,description,amount,category] of [[5,'Salário • exemplo',680000,'1'],[6,'Supermercado • exemplo',-68450,'3'],[8,'Aluguel • exemplo',-180000,'6'],[12,'Restaurante • exemplo',-16800,'2'],[15,'Transporte • exemplo',-24500,'4'],[18,'Assinatura • exemplo',-5590,'8'],[22,'Farmácia • exemplo',-12790,'7'],[25,'Lazer • exemplo',-28000,'9']] as const){s.transactions.push({id:uid(),account:'demo',date:`2026-${String(m).padStart(2,'0')}-${day.toString().padStart(2,'0')}`,description,amount:amount+(amount<0?-(m%3)*1850:0),category,kind:'operacional',fitid:'',note:'Dado fictício',manual:true,sources:[]});}}return s;}
