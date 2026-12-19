import {useMemo,useState} from 'react';
import {linkPerson,normalize,personKey,money,type State,type Tx} from './core';

type Props={state:State;busy:boolean;save:(next:State,message:string)=>void};

export default function PersonLinks({state,busy,save}:Props){
 const [query,setQuery]=useState('');
 const [limit,setLimit]=useState(10);
 const {groups,unknown}=useMemo(()=>{
  const map=new Map<string,Tx[]>();
  let unknown=0;
  for(const tx of state.transactions){
   if(tx.category!=='0')continue;
   const person=personKey(tx);
   if(!person){unknown++;continue;}
   const rows=map.get(person)||[];
   rows.push(tx);
   map.set(person,rows);
  }
  return {groups:[...map].sort(([a,x],[b,y])=>y.length-x.length||a.localeCompare(b,'pt-BR')),unknown};
 },[state.transactions]);
 const matches=groups.filter(([name])=>name.includes(normalize(query)));
 const links=state.personLinks||[];
 const options=state.categories.filter(c=>c.id!=='0');
 return <section className="panel wide person-links">
  <h2>Vincular categorias por pessoa</h2>
  <p>Escolha uma categoria para os lançamentos sem categoria de todas as contas e períodos. Nos próximos extratos, o vínculo só será usado se as regras de importação não atribuírem uma categoria.</p>
  <details open={groups.length>0}>
   <summary>Grupos pendentes ({groups.length})</summary>
   <p>Confira os nomes e as descrições antes de vincular. Pessoas com o mesmo nome podem aparecer juntas.</p>
   {groups.length>0&&<input type="search" aria-label="Buscar pessoa ou estabelecimento" placeholder="Buscar pessoa ou estabelecimento" value={query} onChange={e=>{setQuery(e.target.value);setLimit(10);}}/>}
   {!matches.length&&<p>{query?'Nenhum nome encontrado.':'Nenhum grupo pendente.'}</p>}
   {matches.slice(0,limit).map(([person,rows])=><form key={person} onSubmit={e=>{
    e.preventDefault();
    const id=String(new FormData(e.currentTarget).get('category'));
    save(linkPerson(state,person,id),person+' · '+rows.length+' lançamento(s) vinculado(s).');
   }}>
    <details>
     <summary>{person} <small>({rows.length})</small></summary>
     <ul>{rows.map(tx=><li key={tx.id}>
      {tx.date.split('-').reverse().join('/')} · {tx.description} · {state.settings.hidden?'••••••':money(tx.amount)}
     </li>)}</ul>
    </details>
    <select required name="category" aria-label={'Categoria de '+person} defaultValue={links.find(l=>l.person===person)?.category||''}>
     <option value="" disabled>Escolher categoria</option>
     {options.map(c=><option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
    </select>
    <button className="primary" disabled={busy}>Vincular ({rows.length})</button>
   </form>)}
   {matches.length>limit&&<button className="text-button" onClick={()=>setLimit(limit+10)}>Mostrar mais grupos</button>}
  </details>
  {unknown>0&&<p>{unknown} lançamento(s) sem identificação suficiente. Edite a categoria em Movimentações.</p>}
  <details>
   <summary>Vínculos salvos ({links.length})</summary>
   <p>Alterar ou remover um vínculo preserva os lançamentos já categorizados.</p>
   {links.map(({person,category})=><form key={person} onSubmit={e=>{
    e.preventDefault();
    save(linkPerson(state,person,String(new FormData(e.currentTarget).get('category'))),'Vínculo atualizado.');
   }}>
    <strong>{person}</strong>
    <select key={category} name="category" aria-label={'Vínculo salvo de '+person} defaultValue={category}>
     {options.map(c=><option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
    </select>
    <div><button className="secondary" disabled={busy}>Salvar</button>
    <button type="button" className="text-button" disabled={busy} onClick={()=>save({...state,personLinks:links.filter(l=>l.person!==person)},'Vínculo removido.')}>Remover</button></div>
   </form>)}
  </details>
 </section>;
}
