import type {State,Kind,Tx,Category} from './core';

export function investmentKind(description:string):Kind|undefined{
 const text=description.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
 if(/\bRESGATE\b/.test(text))return 'resgate';
 if(/\bAPLICA(?:CAO|COES)\b/.test(text))return 'aplicação';
 return undefined;
}

// Resolve legacy records and category-only edits at calculation time, without rewriting bank data.
export function effectiveKind(row:Pick<Tx,'kind'|'description'|'amount'|'category'>,categories:Category[]=[]):Kind{
 if(row.kind==='aplicação'||row.kind==='resgate')return row.kind;
 const category=categories.find(c=>c.id===row.category);
 const categoryNames=[category?.name,categories.find(c=>c.id===category?.parent)?.name].filter(Boolean).join(' ');
 const descriptionKind=investmentKind(row.description);
 if(descriptionKind==='aplicação'&&row.amount<0||descriptionKind==='resgate'&&row.amount>0)return descriptionKind;
 const text=categoryNames.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
 if(/\b(APLICACAO|APLICACOES|INVESTIMENTO|INVESTIMENTOS|RESGATE|RESGATES)\b/.test(text))return row.amount<0?'aplicação':'resgate';
 return row.kind;
}

// One-time migration: only bank records still marked operational, without an overriding user rule.
export function classifyInvestmentHistory(state:State):State{
 if((state.settings as State['settings']&{investmentRuleVersion?:number}).investmentRuleVersion===1)return state;
 const next=structuredClone(state);
 for(const tx of next.transactions){
  if(tx.manual||tx.kind!=='operacional')continue;
  const normalized=tx.description.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
  if(next.rules.some(rule=>normalized.includes(rule.term.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase())))continue;
  const kind=investmentKind(tx.description);
  if(kind==='aplicação'&&tx.amount<0||kind==='resgate'&&tx.amount>0)tx.kind=kind;
 }
 (next.settings as State['settings']&{investmentRuleVersion?:number}).investmentRuleVersion=1;
 return next;
}
