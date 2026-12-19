import React,{useState,useEffect,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import {CalendarDays,ChevronDown,LayoutDashboard,ArrowLeftRight,ChartNoAxesCombined,FileImage,Settings,Upload,ShieldCheck,Eye,EyeOff,Lock,Plus,Download,Wallet,ChevronRight,X,Search,Sun,Moon,CheckCircle2} from 'lucide-react';
import {ResponsiveContainer,AreaChart,Area,XAxis,YAxis,Tooltip,CartesianGrid,BarChart,Bar,Legend,PieChart,Pie,Cell} from 'recharts';
import {type State,type Tx,type Kind,type Plan,type Category,balanceLabel,emptyState,planImport,applyImport,undoImport,displayTotals,reconcile,covered,classify,normalize,cents,money,uid,today,validDate,safeAmounts,validateState} from './core';
import {type Envelope,openDesktop,saveDesktop,clearDesktop,createVault,unlock,createBiometricVault,biometricOnly,readVault,storeVault,clearVault,saveState,unlockBiometric,portableBackup} from './vault';
import {download,exportCSV,reportPNG,type ReportOptions} from './reports';
import {type BatchFile,type Decisions,prepareBatch,confirmBatch} from './batch';
import {flowTotals,isInvestment,isOperational} from './core';
import './style.css';
import {AppErrorBoundary} from './AppErrorBoundary';
import './mobile.css';
import './finance.css';
import BalanceForecast from './BalanceForecast';
import {annualCategoryAverages} from './annualCategoryAverages';
import {parseStatement} from './statement';
import PersonLinks from './PersonLinks';
import ImportHistory from './ImportHistory';
import {classifyInvestmentHistory,effectiveKind} from './investments';
const kinds:Kind[]=['operacional','transferência','aplicação','resgate','estorno'];
const fmtDate=(d:string)=>d.split('-').reverse().join('/');
const monthEnd=(year:number,month:number)=>new Date(Date.UTC(year,month,0)).toISOString().slice(0,10);
const field=(f:FormData,k:string)=>String(f.get(k)||'');
const desktop=!/Android|iPhone|iPad|iPod|Mobile|Tablet|Silk/i.test(navigator.userAgent)
 && !(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
 && !(navigator as Navigator & {userAgentData?:{mobile:boolean}}).userAgentData?.mobile;
const ofxPreference='minhas-financas:header:ofx';
function App(){
 const [ofxOpen,setOfxOpen]=useState(()=>{
  try{return localStorage.getItem(ofxPreference)==='open';}
  catch{return false;}
 });
 const ofxLabel=ofxOpen?'Recolher importação de extratos':'Mostrar importação de extratos';
 function toggleOfx(){
  setOfxOpen(!ofxOpen);
  try{localStorage.setItem(ofxPreference,ofxOpen?'closed':'open');}
  catch{/* Mantém a escolha nesta sessão se o navegador bloquear o armazenamento. */}
 }
 const [s,setS]=useState<State|null>(null),[env,setEnv]=useState<Envelope>(),[loaded,setLoaded]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[tab,setTab]=useState('Visão geral'),[modal,setModal]=useState(''),[batch,setBatch]=useState<ReturnType<typeof prepareBatch>|null>(null),[batchFiles,setBatchFiles]=useState<BatchFile[]>([]),[decisions,setDecisions]=useState<Decisions>({}),[edit,setEdit]=useState<Tx|null>(null),[filter,setFilter]=useState(''),[type,setType]=useState('all'),[catFilter,setCatFilter]=useState('all'),[account,setAccount]=useState('all'),[start,setStart]=useState(today().slice(0,7)+'-01'),[end,setEnd]=useState(today()),[preset,setPreset]=useState('Personalizado'),[hasLock,setHasLock]=useState(true),[report,setReport]=useState<ReportOptions>({dark:false,hide:false,chart:true,balance:true,flow:true,categories:true,comparison:false}),[reportURL,setReportURL]=useState(''),[reportBlob,setReportBlob]=useState<Blob>();
 const key=useRef<CryptoKey|null>(null),stateRef=useRef(s),envRef=useRef(env),epoch=useRef(0),lastActivity=useRef(Date.now()),busyRef=useRef(false),autoAttempt=useRef(false);stateRef.current=s;envRef.current=env;
 const lock=()=>{epoch.current++;key.current=null;setS(null);setModal('');setBatch(null);setBatchFiles([]);setDecisions({});setEdit(null);setFilter('');setReportBlob(undefined);setReportURL(u=>{if(u)URL.revokeObjectURL(u);return '';});setError('');};
 useEffect(()=>{if(desktop){
   async function start(){
    const result=await openDesktop();
    key.current=result.key;
    envRef.current=result.envelope;
    setEnv(result.envelope);
    enter(classifyInvestmentHistory(result.state));
   }
   if(navigator.locks){
    navigator.locks.request('minhas-financas-desktop',{ifAvailable:true},async l=>{
     if(!l){setHasLock(false);return;}
     await run(start);
     await new Promise<void>(resolve=>release=resolve);
    }).catch(()=>setError('Não foi possível acessar o armazenamento local.'));
   }else run(start);
   return ()=>release?.();
  }
  readVault().then(e=>{setEnv(e);setLoaded(true);}).catch(()=>{setError('O armazenamento local está indisponível. Use um navegador fora do modo privado.');setLoaded(true);});let release:()=>void; if(navigator.locks){navigator.locks.request('minhas-financas-writer',{ifAvailable:true},async l=>{if(!l){setHasLock(false);return;}await new Promise<void>(r=>release=r);});}return()=>release?.();},[]);
 useEffect(()=>{if(desktop||!s)return;const activity=()=>{lastActivity.current=Date.now();};const hide=()=>{if(document.hidden)lock();};window.addEventListener('pointerdown',activity);window.addEventListener('keydown',activity);document.addEventListener('visibilitychange',hide);const timer=setInterval(()=>{if(Date.now()-lastActivity.current>s.settings.lockMinutes*60000)lock();},1000);return()=>{clearInterval(timer);window.removeEventListener('pointerdown',activity);window.removeEventListener('keydown',activity);document.removeEventListener('visibilitychange',hide);};},[!!s,s?.settings.lockMinutes]);
 useEffect(()=>{if(!modal)return;const old=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=old;};},[modal]);
 useEffect(()=>{document.documentElement.dataset.theme=s?.settings.theme||'auto';},[s?.settings.theme]);
 useEffect(()=>{setReportBlob(undefined);setReportURL(u=>{if(u)URL.revokeObjectURL(u);return '';});},[start,end,account,s?.settings.hidden,s?.settings.balanceMode,s?.settings.carry,s?.transactions,s?.categories,report]);
 useEffect(()=>{if(!s||!validDate(start)||!validDate(end)||start>end)return;const timer=setTimeout(()=>{if(busyRef.current||!stateRef.current||stateRef.current.settings.lastStart===start&&stateRef.current.settings.lastEnd===end)return;run(()=>commit(structuredClone(stateRef.current!)));},600);return()=>clearTimeout(timer);},[start,end,!!s]);
 async function run(fn:()=>Promise<void>|void){if(busyRef.current)return;busyRef.current=true;const generation=epoch.current;setBusy(true);setError('');try{await fn();}catch(e){if(generation===epoch.current)setError(e instanceof Error?e.message:'Não foi possível concluir.');}finally{if(generation!==epoch.current){key.current=null;setS(null);setBatch(null);setBatchFiles([]);setDecisions({});setEdit(null);setModal('');setReportBlob(undefined);setReportURL(u=>{if(u)URL.revokeObjectURL(u);return '';});}busyRef.current=false;setBusy(false);}}
 async function commit(n:State){validateState(n);safeAmounts(n);const generation=epoch.current;if(!key.current||!envRef.current)throw Error('Cofre bloqueado.');n.settings.lastStart=start;n.settings.lastEnd=end;const previous=envRef.current;const e=await saveState(previous,key.current,n);await (desktop?saveDesktop:storeVault)(e,previous);envRef.current=e;if(generation!==epoch.current){setEnv(e);return;}setEnv(e);setS(n);stateRef.current=n;}
 function setPeriod(v:string,base=today()){const year=Number(base.slice(0,4)),m=Number(base.slice(5,7));setPreset(v);if(v==='Mês'){setStart(base.slice(0,7)+'-01');setEnd(monthEnd(year,m));}if(v==='Ano'){setStart(`${year}-01-01`);setEnd(`${year}-12-31`);}if(v==='Trimestre'||v==='Semestre'){const len=v==='Trimestre'?3:6,first=Math.floor((m-1)/len)*len+1;setStart(`${year}-${String(first).padStart(2,'0')}-01`);setEnd(monthEnd(year,first+len-1));}if(v==='Histórico completo'){const rows=stateRef.current?.transactions||[];const dates=rows.map(t=>t.date).sort();setStart(dates[0]||today());setEnd(dates.at(-1)||today());}}
 function enter(n:State){stateRef.current=n;setS(n);lastActivity.current=Date.now();setAccount('all');const last=n.transactions.map(t=>t.date).sort().at(-1)||today();if(n.settings.initialPeriod==='último'&&n.settings.lastStart){setStart(n.settings.lastStart);setEnd(n.settings.lastEnd);}else setPeriod(n.settings.initialPeriod==='ano'?'Ano':'Mês',n.settings.initialPeriod==='último'?last:today());}
 async function authenticate(){if(!hasLock)throw Error('Feche a outra aba para continuar.');const generation=epoch.current;const current=envRef.current;if(current){const result=await unlockBiometric(current);if(generation!==epoch.current)return;const next=biometricOnly(current);await storeVault(next,current);envRef.current=next;setEnv(next);key.current=result.key;const corrected=classifyInvestmentHistory(result.state);if(corrected!==result.state){const saved=await saveState(next,result.key,corrected);await storeVault(saved,next);envRef.current=saved;setEnv(saved);}enter(corrected);}else{const n=emptyState(),result=await createBiometricVault(n);if(generation!==epoch.current)return;await storeVault(result.envelope);envRef.current=result.envelope;setEnv(result.envelope);key.current=result.key;enter(n);}}
 useEffect(()=>{if(!loaded||!hasLock||s||!env?.biometric||autoAttempt.current)return;autoAttempt.current=true;run(authenticate);},[loaded,hasLock,!!s]);
 useEffect(()=>{const resume=()=>{if(!document.hidden&&!stateRef.current&&envRef.current?.biometric&&!busyRef.current)run(authenticate);};document.addEventListener('visibilitychange',resume);return()=>document.removeEventListener('visibilitychange',resume);},[hasLock]);
 async function importFiles(files:File[]){
  if(!s||!files.length)return;
  setBatch(null);setBatchFiles([]);setDecisions({});
  if(files.length>50)throw Error('Selecione até 50 arquivos por vez.');
  if(files.reduce((sum,file)=>sum+file.size,0)>50_000_000)throw Error('O lote deve ter no máximo 50 MB.');
  const selected:BatchFile[]=[];
  for(const [index,file] of files.entries()){
   try{
    if(file.size>10_000_000)throw Error('Limite de 10 MB por arquivo.');
    const buffer=await file.arrayBuffer();let text=new TextDecoder('utf-8').decode(buffer);
    if(text.includes('\ufffd'))text=new TextDecoder('windows-1252').decode(buffer);
    const destination=account!=='all'?account:'csv:default';
    selected.push({id:String(index),name:file.name,...parseStatement(text,destination)});
   }catch(e){throw Error(`${file.name}: ${e instanceof Error?e.message:'Arquivo inválido.'} Nenhum arquivo foi salvo.`);}
  }
  const preview=prepareBatch(s,selected);
  setBatchFiles(selected);setBatch(preview);setModal('Importar extrato');
 }
 function changeCsvAccount(id:string,destination:string){
  const files=batchFiles.map(file=>{
   if(file.id!==id||file.format!=='CSV')return file;
   const transactions=file.parsed.transactions.map(row=>({...row,account:destination}));
   return {...file,parsed:{...file.parsed,account:destination,transactions}};
  });
  const preview=prepareBatch(s!,files);
  setBatchFiles(files);setBatch(preview);setDecisions({});
 }
 function decideFile(id:string,value:string){
  const next={...decisions,[id]:value as 'match'|'keep'|''};
  const preview=prepareBatch(s!,batchFiles,next);setDecisions(next);setBatch(preview);
 }
 async function exportCheck(){if(desktop||!s?.settings.exportAuth)return;await unlockBiometric(env!);}
 async function backup(){await exportCheck();const n=structuredClone(s!);n.settings.lastBackup=new Date().toISOString();if(desktop){
   const password=window.prompt('Crie uma senha de pelo menos 10 caracteres para proteger o backup. Guarde-a para restaurar o arquivo.');
   if(password===null)return;
   const backup=await createVault(n,password);
   await commit(n);
   download(new Blob([portableBackup(backup.envelope)],{type:'application/json'}),'minhas-financas.backup.json');
   setNotice('Backup criptografado gerado. Guarde a senha para restaurá-lo.');
   return;
  }
  await commit(n);download(new Blob([portableBackup(envRef.current!)],{type:'application/json'}),'minhas-financas.backup.json');setNotice('Backup criptografado gerado. Guarde o arquivo. Ele exige a mesma credencial biométrica e o mesmo endereço do aplicativo para restaurar.');}
 async function restore(file:File){if(file.size>30_000_000)throw Error('Backup excede 30 MB.');const parsed=JSON.parse(await file.text()) as Envelope;
  if(desktop){
   if(parsed?.biometric)throw Error('Restaure este backup no aparelho com a credencial biométrica original.');
   const password=window.prompt('Digite a senha do backup.');
   if(password===null)return;
   const result=await unlock(parsed,password);
   if(!window.confirm('Substituir os dados locais do desktop pelo backup?'))return;
   await commit(result.state);
   enter(result.state);
   setNotice('Backup restaurado.');
   return;
  }
  const e=biometricOnly(parsed);const result=await unlockBiometric(e);if(!window.confirm('Restaurar substituirá o cofre deste navegador. Você guardou o backup atual?'))return;await storeVault(e);envRef.current=e;setEnv(e);key.current=result.key;enter(result.state);setNotice('Backup restaurado com verificação biométrica.');}
 const alertBox=<>{error&&<div className="alert error" role="alert">{error}<button onClick={()=>setError('')} aria-label="Fechar erro"><X size={18}/></button></div>}{notice&&<div className="alert success" role="status">{notice}<button onClick={()=>setNotice('')} aria-label="Fechar aviso"><X size={18}/></button></div>}</>;
 if(desktop&&!s)return <div className="biometric-gate">{!hasLock?'Feche a outra aba e recarregue para continuar.':error||'Abrindo suas finanças…'}{(!hasLock||error)&&<button className="primary" onClick={()=>location.reload()}>Recarregar</button>}</div>;
 if(!s)return <div className="biometric-gate"><div className="brand"><span className="logo">m.</span>Minhas Finanças</div><div className="icon-circle"><ShieldCheck size={34}/></div><h1>{busy?'Verificando sua identidade…':env?'Verificação facial':'Ativar verificação facial'}</h1><p>{env?'Confirme no seu aparelho para abrir suas finanças.':'Autorize a verificação no aparelho para proteger suas finanças. Não será criada uma senha do aplicativo.'}</p>{alertBox}{!hasLock?<p className="alert">Feche a outra aba e recarregue para continuar.</p>:<button className="primary" disabled={busy||!loaded||!!env&&!env.biometric} onClick={()=>run(authenticate)}>{busy?'Aguardando o aparelho…':env?'Verificar novamente':'Ativar no aparelho'}</button>}{env&&!env.biometric&&<p className="hint">Seu cofre antigo foi preservado. Ele precisa ser migrado para biometria antes de abrir nesta versão.</p>}<p className="small">Sem senha ou PIN no aplicativo. O sistema do aparelho pode oferecer seu próprio PIN. Se a verificação segura não estiver disponível, o acesso permanece bloqueado.</p>{!env&&<label className="text-button">Restaurar backup com verificação facial<input type="file" accept=".json" hidden disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f)run(()=>restore(f));e.target.value='';}}/></label>}</div>;
 const t=displayTotals(s,start,end,s.settings.carry,account),show=(n:number)=>s.settings.hidden?'••••••':money(n),cat=(id:string)=>s.categories.find(c=>c.id===id)||s.categories[0];
 const filtered=t.rows.filter(r=>(!filter||normalize(r.description+' '+r.note).includes(normalize(filter)))&&(type==='all'||(type==='investments'?isInvestment(r,s.categories):!isInvestment(r,s.categories)&&(type==='in'?r.amount>0:r.amount<0)))&&(catFilter==='all'||r.category===catFilter)).sort((a,b)=>b.date.localeCompare(a.date));
 const months=new Map<string,{month:string;entradas:number;saidas:number;receitas:number;despesas:number;saldo:number}>();let cursor=start.slice(0,7)+'-01';let acc=t.initial;while(cursor<=end&&months.size<240){const m=cursor.slice(0,7);const rows=t.rows.filter(x=>x.date.startsWith(m));const {incoming,outgoing}=flowTotals(rows,s.categories);acc+=(s.settings.balanceMode==='bank'?rows.reduce((sum,row)=>sum+row.amount,0):incoming-outgoing)+s.accounts.filter(a=>(account==='all'||a.id===account)&&a.openingDate>start&&a.openingDate<=end&&a.openingDate.startsWith(m)).reduce((v,a)=>v+(s.settings.carry?a.opening:0),0);months.set(m,{month:m,entradas:incoming/100,saidas:outgoing/100,receitas:rows.filter(r=>isOperational(r,s.categories)&&r.amount>0).reduce((v,r)=>v+r.amount,0)/100,despesas:rows.filter(r=>isOperational(r,s.categories)&&r.amount<0).reduce((v,r)=>v-r.amount,0)/100,saldo:acc/100});const d=new Date(cursor+'T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+1);cursor=d.toISOString().slice(0,10);}
 const monthData=[...months.values()];const categoryData=s.categories.map(c=>({name:c.name,color:c.color,value:-t.rows.filter(r=>isOperational(r,s.categories)&&r.category===c.id&&r.amount<0).reduce((sum,r)=>sum+r.amount,0)/100})).filter(x=>x.value>0).sort((a,b)=>b.value-a.value);
 const setSettings=async(p:Partial<State['settings']>)=>{const n=structuredClone(s);Object.assign(n.settings,p);await commit(n);};
 const tooltip=(v:unknown)=>s.settings.hidden?'••••••':money(Math.round(Number(v)*100));
 const miniTable=(rows:Tx[])=>rows.length?<div className="table-wrap transactions-table"><table><thead><tr><th>Movimentação</th><th>Categoria</th><th>Data</th><th className="right">Valor</th><th/></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td><strong>{r.description}</strong><small>{r.manual?'Manual':r.format||'OFX'} · {effectiveKind(r,s.categories)}{r.note?' · '+r.note:''}</small></td><td className="tx-category"><span className="category" style={{background:cat(r.category).color+'1c',color:cat(r.category).color}}>{cat(r.category).icon} {cat(r.category).name}</span></td><td className="tx-date">{fmtDate(r.date)}</td><td className={'right tx-amount '+(r.amount>0?'positive':'')}>{show(r.amount)}</td><td className="tx-edit"><button aria-label={'Editar '+r.description} onClick={()=>{setEdit(r);setModal('Editar movimentação');}}><ChevronRight size={19}/></button></td></tr>)}</tbody></table></div>:<div className="empty"><Wallet size={36}/><h3>Nenhuma movimentação neste período</h3><p>Importe seu extrato ou ajuste os filtros para começar.</p></div>;
 return <div className="app-shell"><aside><div className="brand"><span className="logo">m.</span><span>Minhas<br/>Finanças</span></div><span className="nav-label">MEU ESPAÇO</span><nav>{[['Visão geral',LayoutDashboard],['Movimentações',ArrowLeftRight],['Análises',ChartNoAxesCombined],['Relatórios',FileImage],['Configurações',Settings]].map(([name,Icon])=><button key={String(name)} className={tab===name?'active':''} aria-label={String(name)} aria-current={tab===name?'page':undefined} onClick={()=>{setTab(String(name));window.scrollTo({top:0});}}>{React.createElement(Icon)}<span>{name==='Visão geral'?'Início':name==='Movimentações'?'Extrato':name==='Configurações'?'Ajustes':String(name)}</span></button>)}</nav><div className="sidebar-bottom"><ShieldCheck size={22}/><strong>Privacidade em primeiro lugar</strong><p>{desktop?'Acesso direto neste navegador':'Cofre criptografado neste navegador'}</p>{!desktop&&<button onClick={lock}><Lock size={16}/>Bloquear cofre</button>}</div></aside><main><header><div><span className="eyebrow">{s.settings.name.toUpperCase()}</span><h1>{tab}</h1><p>{tab==='Visão geral'?'Um olhar tranquilo sobre a sua vida financeira.':tab==='Movimentações'?'Cada movimento, no seu lugar.':tab==='Análises'?'Entenda os caminhos do seu dinheiro.':tab==='Relatórios'?'Uma visão feita para guardar e compartilhar.':'Seu aplicativo, do seu jeito.'}</p></div><div className="header-actions"><button className="round" aria-label="Ocultar ou exibir valores" onClick={()=>run(()=>setSettings({hidden:!s.settings.hidden}))}>{s.settings.hidden?<EyeOff size={20}/>:<Eye size={20}/>}</button>
   <button id="ofx-action" hidden={!ofxOpen} className="primary" aria-label="Importar extrato" onClick={()=>{setBatch(null);setBatchFiles([]);setDecisions({});setModal('Importar extrato');}}><Upload size={18}/>Importar extrato</button>
   <button className="round" aria-expanded={ofxOpen} aria-controls="ofx-action"
    aria-label={ofxLabel} title={ofxLabel} onClick={toggleOfx}>
    {ofxOpen?<ChevronRight size={20}/>:<Upload size={19}/>}
   </button>
  </div></header>{alertBox}
 {s.transactions.length>0&&(!s.settings.lastBackup||Date.now()-Date.parse(s.settings.lastBackup)>s.settings.backupDays*86400000)&&<div className="demo-banner"><span>Proteja seu histórico: seu backup está pendente.</span><button disabled={busy} onClick={()=>run(backup)}>Fazer backup</button></div>}
 {tab!=='Configurações'&&<div className="balance-choice">
  <div className="average-switch" role="group" aria-label="Tipo de saldo">
   <button disabled={busy} aria-pressed={s.settings.balanceMode!=='bank'} onClick={()=>run(()=>setSettings({balanceMode:'adjusted'}))}>Saldo ajustado</button>
   <button disabled={busy} aria-pressed={s.settings.balanceMode==='bank'} onClick={()=>run(()=>setSettings({balanceMode:'bank'}))}>Saldo bancário</button>
  </div>
 </div>}
 {tab!=='Configurações'&&<details className="period-picker">
  <summary>
   <CalendarDays size={17}/>
   <span>{validDate(start)&&validDate(end)?fmtDate(start)+' – '+fmtDate(end):'Ajustar período'}</span>
   <span className="period-account">{account==='all'?'Todas as contas':s.accounts.find(a=>a.id===account)?.name}</span>
   <ChevronDown size={17}/>
  </summary>
  <div className="period-bar"><div className="period-fields"><label>Período<select value={preset} onChange={e=>setPeriod(e.target.value)}>{['Mês','Trimestre','Semestre','Ano','Histórico completo','Personalizado'].map(v=><option key={v}>{v}</option>)}</select></label><label>De<input type="date" value={start} onChange={e=>{setStart(e.target.value);setPreset('Personalizado');}}/></label><label>Até<input type="date" value={end} onChange={e=>{setEnd(e.target.value);setPreset('Personalizado');}}/></label><label>Conta<select value={account} onChange={e=>setAccount(e.target.value)}><option value="all">Todas as contas</option>{s.accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label></div><label className="check"><input type="checkbox" checked={s.settings.carry} onChange={e=>run(()=>setSettings({carry:e.target.checked}))}/>Considerar saldo anterior</label></div></details>}
 {tab!=='Configurações'&&(!validDate(start)||!validDate(end)||start>end)?<div className="alert error">Informe um intervalo de datas válido.</div>:<>
 {tab==='Visão geral'&&<><div className="stats"><section className="balance-card"><div className="card-label"><span>{s.settings.carry?balanceLabel(s):'Resultado do período'}</span><Wallet size={20}/></div><h2>{show(s.settings.carry?t.final:t.flowNet)}</h2><p>Saldo anterior <strong>{show(t.initial)}</strong></p>{t.duringOpening!==0&&<small>Aberturas no período: {show(t.duringOpening)}</small>}<div className="balance-foot">{s.accounts.some(a=>a.inferred)?'Abertura inferida • confirme na conciliação':'Calculado a partir do seu histórico'}</div></section><section className="stat-card"><span className="stat-icon income">+</span><p>Receitas</p><h2>{show(t.revenue)}</h2><small>Sem resgates e transferências</small></section><section className="stat-card"><span className="stat-icon expense">−</span><p>Despesas</p><h2>{show(t.expense)}</h2><small>Sem aplicações e transferências</small></section><section className="stat-card"><span className="stat-icon saving">%</span><p>Taxa de economia</p><h2>{s.settings.hidden?'•••':t.saving===null?'—':t.saving.toFixed(1).replace('.',',')+'%'}</h2><small>Sobre receitas operacionais</small></section></div><div className="investment-summary"><div className="metric-row"><span>Aplicações<small>Dinheiro destinado a investimentos</small></span><strong>{show(-t.rows.filter(r=>effectiveKind(r,s.categories)==='aplicação'&&r.amount<0).reduce((v,r)=>v+r.amount,0))}</strong></div><div className="metric-row"><span>Resgates<small>Dinheiro devolvido à conta</small></span><strong>{show(t.rows.filter(r=>effectiveKind(r,s.categories)==='resgate'&&r.amount>0).reduce((v,r)=>v+r.amount,0))}</strong></div><div className="metric-row"><span>Investimentos líquidos<small>Aplicações menos resgates no período</small></span><strong>{show(t.netInvested)}</strong></div></div><p className="coverage">{s.settings.balanceMode==='bank'?'O saldo bancário inclui aplicações e resgates.':'O saldo ajustado ignora aplicações e resgates em todo o histórico. Não inclui a valorização dos investimentos.'}</p><p className="coverage">{covered(s,start,end,account)?'Período coberto pelos intervalos dos extratos importados.':'Histórico parcial: os extratos não cobrem integralmente este período. Indicadores podem estar incompletos.'}</p><section className="panel"><div className="panel-heading"><div><h2>Evolução do saldo</h2><p>Seu histórico, mês a mês</p></div><span className="tag">{monthData.length} meses</span></div><ResponsiveContainer width="100%" height={255}><AreaChart data={monthData}><defs><linearGradient id="balance" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--chart-blue)" stopOpacity={.3}/><stop offset="1" stopColor="var(--chart-blue)" stopOpacity={0}/></linearGradient></defs><CartesianGrid vertical={false} stroke="var(--line)"/><XAxis dataKey="month" tickFormatter={v=>v.slice(5)+'/'+v.slice(2,4)} tickLine={false} axisLine={false}/><YAxis hide={s.settings.hidden} width={65} tickFormatter={v=>`${(v/1000).toFixed(0)} mil`} axisLine={false} tickLine={false}/><Tooltip formatter={tooltip}/><Area name="Saldo" type="monotone" dataKey="saldo" stroke="var(--chart-blue)" strokeWidth={2.2} fill="url(#balance)"/></AreaChart></ResponsiveContainer></section><BalanceForecast state={s} account={account}/><section className="panel"><div className="panel-heading"><div><h2>Para onde foi?</h2><p>Despesas operacionais por categoria</p></div></div>{categoryData.length?<><ResponsiveContainer width="100%" height={190}><PieChart><Pie data={categoryData} dataKey="value" innerRadius={52} outerRadius={80} paddingAngle={3}>{categoryData.map(c=><Cell key={c.name} fill={c.color}/>)}</Pie><Tooltip formatter={tooltip}/></PieChart></ResponsiveContainer><div className="category-legend">{categoryData.slice(0,4).map(c=><div key={c.name}><span style={{color:c.color}}>●</span> {c.name}<strong>{show(Math.round(c.value*100))}</strong></div>)}</div></>:<p className="empty">Sem despesas operacionais no período.</p>}</section><section className="panel"><div className="panel-heading"><div><h2>Últimas movimentações</h2><p>Os detalhes que compõem o seu mês</p></div><button className="text-button" onClick={()=>setTab('Movimentações')}>Ver todas</button></div>{miniTable(filtered.slice(0,5))}</section></>}
 {tab==='Movimentações'&&<section className="panel"><div className="toolbar"><label className="search"><Search size={18}/><input placeholder="Pesquisar descrição ou observação" value={filter} onChange={e=>setFilter(e.target.value)}/></label><select aria-label="Tipo de movimentação" value={type} onChange={e=>setType(e.target.value)}><option value="all">Todas as movimentações</option><option value="in">Entradas</option><option value="out">Saídas</option><option value="investments">Aplicações e resgates</option></select><select aria-label="Filtrar categoria" value={catFilter} onChange={e=>setCatFilter(e.target.value)}><option value="all">Todas as categorias</option>{s.categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><button className="secondary" onClick={()=>{setEdit(null);setModal('Nova movimentação');}}><Plus size={17}/>Lançamento</button></div><p className="small">{filtered.length} registros · Resultado do fluxo: {show(flowTotals(filtered,s.categories).flowNet)} · aplicações e resgates fora do total</p>{miniTable(filtered)}<button className="text-button" onClick={()=>run(async()=>{await exportCheck();exportCSV(filtered,s);})}><Download size={16}/>Exportar registros filtrados em CSV</button></section>}
 {tab==='Análises'&&<Analytics s={s} t={t} start={start} end={end} account={account} data={monthData} show={show} tooltip={tooltip} openMonth={m=>{setPeriod('Mês',m+'-01');setTab('Movimentações');}}/>}
 {tab==='Relatórios'&&<div className="report-layout"><section className="panel"><h2>Prepare seu relatório</h2><p>O PNG usa o período e a conta selecionados acima.</p>{([['balance','Saldos e resultado'],['flow','Entradas, saídas e economia'],['chart','Gráfico de evolução'],['categories','Despesas por categoria'],['comparison','Comparação com período anterior'],['dark','Tema escuro'],['hide','Ocultar valores']] as const).map(([k,label])=><label className="check report-check" key={k}><input type="checkbox" checked={report[k]} onChange={e=>setReport({...report,[k]:e.target.checked})}/>{label}</label>)}<button className="primary full" disabled={busy} onClick={()=>run(async()=>{await exportCheck();const b=await reportPNG(s,start,end,s.settings.carry,account,{...report,hide:report.hide||s.settings.hidden});if(reportURL)URL.revokeObjectURL(reportURL);setReportBlob(b);setReportURL(URL.createObjectURL(b));})}><FileImage size={18}/>Gerar prévia PNG</button><p className="small">Imagem gerada neste dispositivo. O arquivo exportado não é criptografado.</p></section><section className="panel report-preview">{reportURL?<><img src={reportURL} alt="Prévia do relatório financeiro gerado"/><div className="toolbar"><button className="primary" onClick={()=>download(reportBlob!,'relatorio-financeiro.png')}><Download size={18}/>Salvar PNG</button><button className="secondary" onClick={()=>run(async()=>{const file=new File([reportBlob!],'relatorio-financeiro.png',{type:'image/png'});if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file],title:'Meu relatório financeiro'});else {download(reportBlob!,'relatorio-financeiro.png');setNotice('Compartilhamento não disponível; imagem salva para compartilhar manualmente.');}})}>Compartilhar</button></div></>:<div className="empty"><FileImage size={48}/><h3>Sua retrospectiva começa aqui</h3><p>Escolha as informações e gere uma imagem em alta resolução.</p></div>}</section></div>}
 {tab==='Configurações'&&<div className="settings-grid">
<section className="panel"><h2>Preferências</h2><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);run(()=>setSettings({name:field(f,'name'),theme:field(f,'theme'),lockMinutes:desktop?s.settings.lockMinutes:Number(field(f,'lock')),backupDays:Number(field(f,'days')),autoCategory:f.has('auto'),exportAuth:f.has('auth'),initialPeriod:field(f,'period'),lastStart:start,lastEnd:end}));}}><label>Nome do aplicativo<input name="name" defaultValue={s.settings.name} required maxLength={50}/></label><div className="form-row"><label>Tema<select name="theme" defaultValue={s.settings.theme}><option value="auto">Automático</option><option value="light">Claro</option><option value="dark">Escuro</option></select></label><label>Período inicial<select name="period" defaultValue={s.settings.initialPeriod}><option value="último">Último período</option><option value="mês">Mês atual</option><option value="ano">Ano atual</option></select></label></div><div className="form-row">{!desktop&&<label>Bloqueio por inatividade (min)<input name="lock" type="number" min={1} max={60} defaultValue={s.settings.lockMinutes} required/></label>}<label>Lembrete de backup (dias)<input name="days" type="number" min={1} max={365} defaultValue={s.settings.backupDays} required/></label></div><label className="check"><input name="auto" type="checkbox" defaultChecked={s.settings.autoCategory}/>Categorização automática por regras</label>{!desktop&&<label className="check"><input name="auth" type="checkbox" defaultChecked={s.settings.exportAuth}/>Verificar identidade antes de exportar</label>}<button className="primary" disabled={busy}>Salvar preferências</button></form></section><section className="panel"><h2>Segurança e backup</h2>{desktop?<p>Qualquer pessoa com acesso a este perfil do navegador pode abrir suas finanças. Os backups exigem senha.</p>:<p>AES-256-GCM no armazenamento e nos backups. O cofre bloqueia ao sair da tela ou por inatividade.</p>}<div className="stack"><button className="secondary" disabled={busy} onClick={()=>run(backup)}><Download size={18}/>Exportar backup criptografado</button><label className="secondary">Restaurar backup<input type="file" accept=".json" hidden disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f)run(()=>restore(f));e.target.value='';}}/></label></div>{!desktop&&<><p className="small">Acesso somente pela verificação do aparelho. Não existe senha alternativa no aplicativo. Face ID depende do dispositivo; o sistema pode oferecer biometria ou seu próprio PIN. Sem suporte seguro, o cofre não abre.</p><p className="small">O backup exige a mesma credencial biométrica e o mesmo endereço do aplicativo. Se você perder essa credencial, não haverá recuperação. Não apague a credencial do sistema.</p></>}<p className="small">Último backup: {s.settings.lastBackup?new Date(s.settings.lastBackup).toLocaleString('pt-BR'):'nenhum'}</p>{(!s.settings.lastBackup||Date.now()-Date.parse(s.settings.lastBackup)>s.settings.backupDays*86400000)&&<div className="hint">Está na hora de guardar um backup. Limpar os dados do navegador pode apagar seu cofre.</div>}</section><section className="panel"><h2>Contas e saldo de abertura</h2><p>Informe o saldo imediatamente anterior à data de abertura. Aberturas inferidas não comprovam conciliação independente.</p>{s.accounts.map(a=><form className="account-form" key={a.id} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);run(async()=>{const date=field(f,'date');if(s.transactions.some(t=>t.account===a.id&&t.date<date))throw Error('A data de abertura deve ser anterior ou igual à primeira movimentação.');const n=structuredClone(s),account=n.accounts.find(x=>x.id===a.id)!;account.name=field(f,'name');account.opening=cents(field(f,'opening'));account.openingDate=date;account.inferred=false;await commit(n);});}}><label>Nome<input name="name" defaultValue={a.name} required/></label><div className="form-row"><label>Abertura (R$)<input name="opening" defaultValue={(a.opening/100).toFixed(2)} required/></label><label>Data<input type="date" name="date" defaultValue={a.openingDate} required/></label></div><small>{a.inferred?'Inferido do extrato; confirme com seu banco.':'Informado por você.'}</small><button className="secondary">Confirmar abertura</button></form>)}<button className="text-button" onClick={()=>run(async()=>{const name=window.prompt('Nome da conta manual:');if(!name?.trim())return;const n=structuredClone(s);n.accounts.push({id:'manual:'+uid(),name:name.trim(),opening:0,openingDate:today(),inferred:false});await commit(n);})}><Plus size={17}/>Criar conta manual</button></section><PersonLinks state={s} busy={busy} save={(next,message)=>run(async()=>{await commit(next);setNotice(message);})}/><section className="panel"><h2>Categorias e regras</h2><div className="chips">{s.categories.map(c=><button key={c.id} style={{borderColor:c.color}} onClick={()=>{setModal('Categoria:'+c.id);}}>{c.icon} {c.name}</button>)}</div><button className="text-button" onClick={()=>setModal('Categoria:nova')}><Plus size={17}/>Nova categoria</button><h3>Aplicações e resgates</h3><p className="small">Descrições com “aplicação” ou “resgate” são identificadas automaticamente conforme o sinal do valor. Aplicações não entram nas despesas nem na taxa de economia. Você pode corrigir a natureza de qualquer movimentação.</p><h3>Regras para futuras importações</h3>{s.rules.map(r=><div className="rule-row" key={r.id}><span>{r.term} · {cat(r.category).name} · {r.kind}</span><button aria-label={'Excluir regra '+r.term} onClick={()=>run(async()=>{const n=structuredClone(s);n.rules=n.rules.filter(x=>x.id!==r.id);await commit(n);})}><X size={16}/></button></div>)}<p className="small">Ao editar uma movimentação, escolha uma palavra para classificar registros semelhantes e futuros. A primeira regra correspondente tem prioridade.</p></section><section className="panel wide"><h2>Importações e conciliação</h2><p>Desfazer remove apenas registros que não pertencem a outras importações. Lançamentos manuais permanecem.</p>{s.imports.length?<div className="table-wrap"><table><thead><tr><th>Arquivo / período</th><th>Resultado</th><th>Conciliação</th><th/></tr></thead><tbody>{s.imports.map(i=>{const r=reconcile(s,i);return <tr key={i.id}><td data-label="Arquivo / período"><strong>{i.file}</strong><small>{fmtDate(i.start)} a {fmtDate(i.end)} · {new Date(i.date).toLocaleString('pt-BR')}</small></td><td data-label="Resultado">{i.added} novos · {i.duplicates} existentes</td><td data-label="Conciliação">{r.difference===null?'Não verificável':r.difference===0?(r.provisional?'Fecha com abertura inferida':'Saldo conferido'):'Diferença: '+show(r.difference)}<small>{r.provisional?'Não é validação independente.':'Compare também a cobertura dos extratos.'}</small></td><td data-label="Ações"><button className="text-button" onClick={()=>{if(window.confirm('Desfazer esta importação?'))run(()=>commit(undoImport(s,i.id)));}}>Desfazer</button></td></tr>;})}</tbody></table></div>:<p>Nenhum arquivo importado.</p>}</section><section className="panel wide"><h2>Instalação e privacidade</h2><p>No iPhone, abra uma hospedagem HTTPS no Safari e use Compartilhar → Adicionar à Tela de Início. Após o primeiro carregamento da versão compilada, os arquivos do aplicativo ficam disponíveis offline.</p><p>Não há sincronização automática entre dispositivos. {!desktop&&'O backup exige a mesma credencial biométrica e o mesmo endereço do aplicativo.'} Nenhum dado é enviado a bancos, análises de uso ou serviços de IA. Exportações PNG/CSV são arquivos sem criptografia.</p><p className="small">A proteção não cobre um dispositivo comprometido, extensões maliciosas ou alterações no código servido. A memória do navegador não permite garantir apagamento físico imediato. O armazenamento pode ser removido pelo navegador ou pelo sistema.</p><button className="secondary" onClick={()=>run(async()=>{const ok=await navigator.storage?.persist?.();setNotice(ok?'Armazenamento persistente concedido. Continue fazendo backups.':'O navegador não concedeu persistência. Mantenha backups regulares.');})}>Solicitar armazenamento persistente</button><button className="danger" disabled={busy} onClick={()=>run(async()=>{if(window.prompt('Esta ação apaga o cofre deste navegador. Digite APAGAR para confirmar.')!=='APAGAR')return;if(desktop){await clearDesktop();location.reload();return;}await clearVault();setEnv(undefined);lock();})}>Apagar cofre local</button></section></div>}
 </>}
 <footer><span><ShieldCheck size={14}/> Dados locais e criptografados</span><span>Minhas Finanças · versão 1.2.5</span></footer></main>
 {modal&&<div className="modal-backdrop"><section className="modal" role="dialog" aria-modal="true" aria-label={modal}><div className="panel-heading"><h2>{modal.startsWith('Categoria:')?'Personalizar categoria':modal}</h2><button onClick={()=>setModal('')} aria-label="Fechar janela"><X/></button></div>{error&&<div className="alert error">{error}</div>}
 {modal==='Importar extrato'&&<>
  <ImportHistory state={s}/><p>Selecione um ou vários extratos OFX ou CSV. O formato é identificado automaticamente. Tudo é conferido e processado neste dispositivo.</p>
  <label className="dropzone"><Upload size={28}/><strong>{busy?'Conferindo arquivos…':'Selecionar extratos OFX ou CSV'}</strong><span>Até 50 arquivos · 10 MB por arquivo · 50 MB no total</span><input type="file" accept=".ofx,.csv" multiple hidden disabled={busy} onChange={e=>{const files=Array.from(e.target.files||[]);e.target.value='';if(files.length)run(()=>importFiles(files));}}/></label>
  {batch&&<>
   <div className="import-stats"><div><strong>{batch.entries.length}</strong>Arquivos</div><div><strong>{batch.added}</strong>Novos</div><div><strong>{batch.duplicates}</strong>Repetidos</div><div><strong>{batch.unresolved}</strong>A revisar</div></div>
   <p className="small">Duplicidades verificadas no histórico e entre os arquivos deste lote. Os números são provisórios enquanto houver coincidências a revisar.</p>
   <div className="batch-list">{batch.entries.map(({file,plan,log,balance})=><article className="batch-file" key={file.id}>
    <h3>{file.name} · {file.format}</h3>
    {file.format==='CSV'&&<>
     <label>Conta de destino
      <select disabled={busy} value={file.parsed.account} onChange={e=>run(()=>changeCsvAccount(file.id,e.target.value))}>
       {!s.accounts.some(a=>a.id==='csv:default')&&<option value="csv:default">Nova conta para CSV</option>}
       {s.accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}
       {batch.next.accounts.filter(a=>!s.accounts.some(old=>old.id===a.id)&&a.id!=='csv:default').map(a=><option key={a.id} value={a.id}>{a.name} (OFX deste lote)</option>)}
      </select>
     </label>
     <p className="small">Confira a conta e os valores antes de confirmar. Os CSVs com destino “Nova conta para CSV” vão para a mesma conta.</p>
     {file.parsed.transactions.slice(0,3).map((t,i)=><small key={i}>{fmtDate(t.date)} · {t.description} · {show(t.amount)}</small>)}
    </>}<small>{fmtDate(file.parsed.start)} a {fmtDate(file.parsed.end)}</small>
    <p>{log.added} novos · {log.duplicates} repetidos</p>
    <small>Saldo do extrato: {file.parsed.ledger===null?'não informado':show(file.parsed.ledger)}</small>
    <small>{balance.difference===null?'Saldo não verificável neste período.':balance.difference!==0?'Diferença a conferir: '+show(balance.difference):balance.provisional?'Fecha com abertura inferida; confirme o saldo inicial com o banco.':'Saldo conferido com a abertura informada.'}</small>
    {plan.ambiguous.length>0&&<div className="hint"><p>{plan.ambiguous.length} coincidência(s) sem identificador bancário confiável. Podem ser movimentações legítimas iguais.</p><details><summary>Ver movimentações coincidentes</summary>{plan.ambiguous.map((a,i)=><p key={i}>{fmtDate(a.row.date)} · {a.row.description} · {show(a.row.amount)}</p>)}</details><label>Como tratar neste arquivo?<select value={decisions[file.id]||''} onChange={e=>run(()=>decideFile(file.id,e.target.value))}><option value="">Selecione uma opção</option><option value="match">Vincular às existentes</option><option value="keep">Manter como novas</option></select></label></div>}
   </article>)}</div>
   <p className="small">Nada é salvo até confirmar. Um erro impede a gravação do lote inteiro.</p>
   <button className="primary full" disabled={busy||batch.unresolved>0} onClick={()=>run(async()=>{
    const result=confirmBatch(stateRef.current!,batchFiles,decisions);
    await commit(result.next);
    const starts=batchFiles.map(f=>f.parsed.start).sort(),ends=batchFiles.map(f=>f.parsed.end).sort();
    setStart(starts[0]);setEnd(ends.at(-1)!);setAccount(new Set(batchFiles.map(f=>f.parsed.account)).size===1?batchFiles[0].parsed.account:'all');setPreset('Personalizado');setModal('');
    setNotice(`${batchFiles.length} arquivo(s) importado(s): ${result.added} novos e ${result.duplicates} repetidos. Confira os saldos em Configurações.`);
    setBatch(null);setBatchFiles([]);setDecisions({});
   })}>Confirmar {batch.entries.length} arquivo{batch.entries.length===1?'':'s'}</button>
  </>}
 </>}
 {(modal==='Nova movimentação'||modal==='Editar movimentação')&&<form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);run(async()=>{const n=structuredClone(s),date=field(f,'date'),accountId=edit?.account||field(f,'account');const a=n.accounts.find(x=>x.id===accountId);if(!a)throw Error('Crie uma conta nas configurações antes de lançar.');if((!edit||edit.manual)&&date<a.openingDate)throw Error('Ajuste a data de abertura da conta antes de inserir uma movimentação anterior.');const tx=edit?n.transactions.find(t=>t.id===edit.id)!:{id:uid(),account:accountId,date,amount:cents(field(f,'amount')),description:field(f,'description'),fitid:'',manual:true,sources:[],category:'0',kind:'operacional' as Kind,note:''};if(edit?.manual){tx.date=date;tx.description=field(f,'description');tx.amount=cents(field(f,'amount'));}tx.category=field(f,'category');tx.kind=field(f,'kind') as Kind;tx.note=field(f,'note');if(!edit)n.transactions.push(tx);const term=field(f,'term').trim();if((f.has('similar')||f.has('future'))&&!term)throw Error('Informe uma palavra para a regra.');if(term&&f.has('similar'))n.transactions.filter(t=>normalize(t.description).includes(normalize(term))).forEach(t=>{t.category=tx.category;t.kind=tx.kind;});if(term&&f.has('future'))n.rules.unshift({id:uid(),term:normalize(term),category:tx.category,kind:tx.kind});await commit(n);setModal('');});}}><label>Conta<select name="account" defaultValue={edit?.account||s.accounts[0]?.id} disabled={!!edit}>{s.accounts.map(a=><option value={a.id} key={a.id}>{a.name}</option>)}</select></label><label>Descrição original<input name="description" defaultValue={edit?.description} readOnly={!!edit&&!edit.manual} required maxLength={500}/></label><div className="form-row"><label>Data<input name="date" type="date" defaultValue={edit?.date||today()} readOnly={!!edit&&!edit.manual} required/></label><label>Valor em R$ (saída negativa)<input name="amount" defaultValue={edit?(edit.amount/100).toFixed(2):''} readOnly={!!edit&&!edit.manual} required/></label></div><div className="form-row"><label>Categoria<select name="category" defaultValue={edit?.category||'0'}>{s.categories.map(c=><option value={c.id} key={c.id}>{c.parent?cat(c.parent).name+' / ':''}{c.name}</option>)}</select></label><label>Natureza<select name="kind" defaultValue={edit?effectiveKind(edit,s.categories):'operacional'}>{kinds.map(k=><option key={k}>{k}</option>)}</select></label></div><label>Observação<textarea name="note" defaultValue={edit?.note} maxLength={2000}/></label>{edit&&!edit.manual&&<p className="small">Identificador bancário: {s.settings.hidden?'oculto':edit.fitid||'ausente'}<br/>Origem: {edit.sources.map(id=>s.imports.find(i=>i.id===id)?.file).join(', ')}<br/>Data, descrição e valor bancários são preservados.</p>}<label>Palavra ou trecho para regra<input name="term" placeholder="Ex.: SUPERMERCADO"/></label><label className="check"><input name="similar" type="checkbox"/>Aplicar categoria e natureza aos semelhantes existentes</label><label className="check"><input name="future" type="checkbox"/>Salvar regra para importações futuras</label><button className="primary full" disabled={busy||!s.accounts.length}>Salvar movimentação</button>{edit?.manual&&<button type="button" className="danger" onClick={()=>{if(window.confirm('Excluir este lançamento manual?'))run(async()=>{const n=structuredClone(s);n.transactions=n.transactions.filter(t=>t.id!==edit.id);await commit(n);setModal('');});}}>Excluir lançamento manual</button>}</form>}
 {modal.startsWith('Categoria:')&&<CategoryForm s={s} id={modal.split(':')[1]} save={c=>run(async()=>{const n=structuredClone(s),i=n.categories.findIndex(x=>x.id===c.id);if(i>=0)n.categories[i]=c;else n.categories.push(c);await commit(n);setModal('');})}/>}
 </section></div>}</div>;
}
function CategoryForm({s,id,save}:{s:State;id:string;save:(c:Category)=>void}){const c=s.categories.find(c=>c.id===id);return <form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);save({id:c?.id||uid(),name:field(f,'name'),color:field(f,'color'),icon:field(f,'icon'),parent:field(f,'parent')});}}><label>Nome<input name="name" defaultValue={c?.name} required maxLength={60}/></label><div className="form-row"><label>Cor<input name="color" type="color" defaultValue={c?.color||'#8875df'}/></label><label>Ícone ou emoji<input name="icon" defaultValue={c?.icon||'○'} maxLength={4}/></label></div><label>Categoria principal<select name="parent" defaultValue={c?.parent||''}><option value="">Nenhuma (categoria principal)</option>{s.categories.filter(x=>x.id!==id&&!x.parent&&!s.categories.some(child=>child.parent===id)).map(x=><option value={x.id} key={x.id}>{x.name}</option>)}</select></label><button className="primary full">Salvar categoria</button></form>;}
function Analytics({s,t,start,end,account,data,show,tooltip,openMonth}:{s:State;t:ReturnType<typeof displayTotals>;start:string;end:string;account:string;data:any[];show:(n:number)=>string;tooltip:(v:unknown)=>string;openMonth:(m:string)=>void}){
 const [showIncome,setShowIncome]=useState(false);
 const [annualAverage,setAnnualAverage]=useState(false);
 const firstYear=start.slice(0,4),lastYear=end.slice(0,4);
 const annualValues=annualAverage?annualCategoryAverages(s,start,end,account):null;
 const months=Math.max(1,(Number(end.slice(0,4))-Number(start.slice(0,4)))*12+Number(end.slice(5,7))-Number(start.slice(5,7))+1);const duration=(Date.parse(end)-Date.parse(start))/86400000+1,previousEnd=new Date(Date.parse(start)-86400000).toISOString().slice(0,10),previousStart=new Date(Date.parse(start)-duration*86400000).toISOString().slice(0,10),previous=displayTotals(s,previousStart,previousEnd,false,account);
 const operational=t.rows.filter(r=>isOperational(r,s.categories));
 const expenses=operational.filter(r=>r.amount<0).sort((a,b)=>a.amount-b.amount);
 const categoryRows=s.categories.map(category=>{
  const value=annualValues?annualValues.get(category.id)??0:Math.round(-expenses.filter(t=>t.category===category.id).reduce((sum,t)=>sum+t.amount,0)/months);
  return {category,value};
 }).filter(row=>row.value!==0);
 const categoryTotal=categoryRows.reduce((sum,row)=>sum+row.value,0);
 const ranking=showIncome?operational.filter(r=>r.amount>0).sort((a,b)=>b.amount-a.amount):expenses;
 const groups=new Map<string,{name:string;incoming:boolean;total:number;months:Set<string>;count:number}>();
 for(const row of t.flowRows){
  if(!row.amount)continue;
  const name=normalize(row.description),incoming=row.amount>0;
  const key=(incoming?'+':'-')+name;
  const group=groups.get(key)??{name,incoming,total:0,months:new Set<string>(),count:0};
  group.total+=Math.abs(row.amount);
  group.months.add(row.date.slice(0,7));
  group.count++;
  groups.set(key,group);
 }
 const years=[...new Set(s.transactions.map(t=>t.date.slice(0,4)))].sort();let daily=t.initial;const dailyMap=new Map<string,number>();const days=[...new Set([...t.rows.map(r=>r.date),...s.accounts.filter(a=>(account==='all'||a.id===account)&&a.openingDate>start&&a.openingDate<=end).map(a=>a.openingDate)])].sort();days.forEach(d=>{daily+=t.balanceRows.filter(r=>r.date===d).reduce((v,r)=>v+r.amount,0)+s.accounts.filter(a=>(account==='all'||a.id===account)&&a.openingDate===d&&d>start).reduce((v,a)=>v+(s.settings.carry?a.opening:0),0);dailyMap.set(d,daily/100);});return <div className="analytics-grid"><section className="panel wide"><h2>Receitas e despesas mensais</h2><p className="small">Aplicações, resgates e transferências ficam fora deste gráfico.</p><ResponsiveContainer width="100%" height={290}><BarChart data={data}><CartesianGrid vertical={false} stroke="var(--line)"/><XAxis dataKey="month"/><YAxis hide={s.settings.hidden}/><Tooltip formatter={tooltip}/><Legend/><Bar name="Receitas" dataKey="receitas" fill="var(--chart-blue)" maxBarSize={18} radius={[6,6,2,2]}/><Bar name="Despesas" dataKey="despesas" fill="var(--chart-navy)" maxBarSize={18} radius={[6,6,2,2]}/></BarChart></ResponsiveContainer></section><section className="panel"><h2>Indicadores do período</h2>{[['Média mensal de receitas',show(Math.round(t.revenue/months))],['Média mensal de despesas',show(Math.round(t.expense/months))],['Maior entrada',show(Math.max(0,...t.flowRows.map(r=>r.amount)))],['Maior saída',show(-Math.min(0,...t.flowRows.map(r=>r.amount)))],['Movimentações',String(t.rows.length)],['Resultado do fluxo',show(t.flowNet)]].map(([label,v])=><div className="metric-row" key={label}><span>{label}</span><strong>{v}</strong></div>)}<p className="small">Médias divididas pelos {months} meses civis abrangidos. Meses sem dados não significam ausência de gastos.</p></section><section className="panel"><h2>Comparação de períodos</h2><p>Anterior: {fmtDate(previousStart)} a {fmtDate(previousEnd)} (mesma duração)</p><div className="metric-row"><span>Resultado anterior</span><strong>{show(previous.flowNet)}</strong></div><div className="metric-row"><span>Resultado atual</span><strong>{show(t.flowNet)}</strong></div><div className="metric-row"><span>Variação em reais</span><strong>{show(t.flowNet-previous.flowNet)}</strong></div><div className="hint">{covered(s,start,end,account)&&covered(s,previousStart,previousEnd,account)?'Intervalos cobertos pelos extratos.':'Comparação parcial: faltam extratos em um ou nos dois períodos.'}</div></section><section className="panel wide"><h2>Evolução diária do saldo</h2><ResponsiveContainer width="100%" height={240}><AreaChart data={[...dailyMap].map(([date,saldo])=>({date,saldo}))}><XAxis dataKey="date" tickFormatter={d=>d.slice(8)+'/'+d.slice(5,7)}/><YAxis hide={s.settings.hidden}/><Tooltip formatter={tooltip}/><Area dataKey="saldo" name="Saldo" stroke="var(--chart-blue)" fill="var(--chart-wash)"/></AreaChart></ResponsiveContainer></section><details className="panel wide monthly-flow" open><summary><h2>Fluxo mensal</h2><ChevronDown size={20} aria-hidden="true"/></summary><p>Entradas, saídas e resultado excluem aplicações e resgates. {s.settings.balanceMode==='bank'?'O saldo bancário inclui esses movimentos.':'O saldo ajustado também exclui esses movimentos dos meses anteriores.'} Selecione um mês para consultar os lançamentos.</p><div className="table-wrap"><table><thead><tr><th>Mês</th><th>Entradas</th><th>Saídas</th><th>Resultado</th><th>{balanceLabel(s)}</th></tr></thead><tbody>{data.map(m=><tr key={m.month}><td data-label="Mês"><button className="text-button" onClick={()=>openMonth(m.month)}>{m.month}</button></td><td data-label="Entradas">{show(Math.round(m.entradas*100))}</td><td data-label="Saídas">{show(Math.round(m.saidas*100))}</td><td data-label="Resultado">{show(Math.round((m.entradas-m.saidas)*100))}</td><td data-label={balanceLabel(s)}>{show(Math.round(m.saldo*100))}</td></tr>)}<tr><th data-label="Mês">Total do período</th><th data-label="Entradas">{show(t.incoming)}</th><th data-label="Saídas">{show(t.outgoing)}</th><th data-label="Resultado">{show(t.flowNet)}</th><th data-label={balanceLabel(s)}>{show(t.final)}</th></tr></tbody></table></div></details><section className="panel wide"><h2>Resumo anual</h2><p>Fluxo sem aplicações e resgates. {s.settings.balanceMode==='bank'?'Saldos com aplicações e resgates.':'Saldos sem aplicações e resgates.'}</p><div className="table-wrap"><table><thead><tr><th>Ano</th><th>Saldo anterior</th><th>Entradas</th><th>Saídas</th><th>Resultado</th><th>{balanceLabel(s)}</th></tr></thead><tbody>{years.map(y=>{const v=displayTotals(s,y+'-01-01',y+'-12-31',true,account);return <tr key={y}><td data-label="Ano">{y}</td><td data-label="Saldo anterior">{show(v.initial)}</td><td data-label="Entradas">{show(v.incoming)}</td><td data-label="Saídas">{show(v.outgoing)}</td><td data-label="Resultado">{show(v.flowNet)}</td><td data-label={balanceLabel(s)}>{show(v.final)}</td></tr>;})}</tbody></table></div></section><section className="panel">
  <div className="average-heading">
   <h2>Maiores {showIncome?'receitas':'despesas'}</h2>
   <div className="average-switch" role="group" aria-label="Tipo de movimentação no ranking">
    <button type="button" aria-pressed={!showIncome} onClick={()=>setShowIncome(false)}>Despesas</button>
    <button type="button" aria-pressed={showIncome} onClick={()=>setShowIncome(true)}>Receitas</button>
   </div>
  </div>
  {!ranking.length&&<p className="empty">Sem {showIncome?'receitas':'despesas'} operacionais no período.</p>}
  {ranking.slice(0,8).map(r=><div className="metric-row" key={r.id}>
   <span>{r.description}<small>{fmtDate(r.date)}</small></span>
   <strong style={{color:showIncome?'var(--credit)':'var(--debit)'}}>{show(Math.abs(r.amount))}</strong>
  </div>)}
 </section><section className="panel"><h2>Estabelecimentos e recorrências</h2>
  <div className="flow-legend">
   <span style={{color:'var(--credit)'}}>● Entradas</span>
   <span style={{color:'var(--debit)'}}>● Saídas</span>
  </div>
  <p className="small">Valores agrupados por descrição e tipo de movimento. A repetição em dois ou mais meses indica uma possível recorrência.</p>
  {!groups.size&&<p className="empty">Sem entradas ou saídas no período.</p>}
  {[...groups].sort((a,b)=>b[1].total-a[1].total).slice(0,8).map(([key,g])=>
   <div className="metric-row" key={key}>
    <span>{g.name}<small>{g.count} {g.count===1?'registro':'registros'}{g.months.size>=2?' · possível recorrência':''}</small></span>
    <strong style={{color:g.incoming?'var(--credit)':'var(--debit)'}}>{g.incoming?'+':'−'} {show(g.total)}</strong>
   </div>)}
 </section><section className="panel wide">
  <div className="average-heading">
   <h2>Média {annualAverage?'anual':'mensal'} por categoria</h2>
   <div className="average-switch" role="group" aria-label="Período da média por categoria">
    <button type="button" aria-pressed={!annualAverage} onClick={()=>setAnnualAverage(false)}>Mensal</button>
    <button type="button" aria-pressed={annualAverage} onClick={()=>setAnnualAverage(true)}>Anual</button>
   </div>
  </div>
  <p className="small">{annualAverage
   ?firstYear===lastYear
    ?'Total de despesas operacionais de janeiro a dezembro de '+firstYear+'.'
    :'Média das despesas operacionais de janeiro a dezembro de cada ano, de '+firstYear+' a '+lastYear+'.'
   :'Despesas operacionais divididas por '+months+(months===1?' mês':' meses')+' do período selecionado, incluindo meses parciais.'}</p>
  {!categoryRows.length&&<p className="empty">Sem despesas operacionais no período.</p>}
  {categoryRows.map(({category,value})=><div className="metric-row" key={category.id}>
   <span>{category.icon} {category.name}</span><strong>{show(value)}</strong>
  </div>)}
  <div className="metric-row category-total">
   <span>{annualAverage?'Total anual':'Total mensal'}</span><strong>{show(categoryTotal)}</strong>
  </div></section></div>;}
const root=createRoot(document.getElementById('root')!);
const launch=document.getElementById('launch');
const showApp=()=>root.render(<AppErrorBoundary><App/></AppErrorBoundary>);
const animation=launch?.getAnimations?.()[0];
// Load desktop data behind the animation. Defer mobile authentication until it ends.
if(desktop||!animation)showApp();
else root.render(null);
if(animation){
 const finish=()=>{
  launch?.remove();
  if(!desktop)showApp();
 };
 animation.finished.then(finish,finish);
}else launch?.remove();
if(import.meta.env.PROD&&'serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});



