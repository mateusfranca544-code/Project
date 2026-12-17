import type {State,Kind} from './core';

export function investmentKind(description:string):Kind|undefined{
 const text=description.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
 if(/\bRESGATE\b/.test(text))return 'resgate';
 if(/\bAPLICA(?:CAO|COES)\b/.test(text))return 'aplicação';
 return undefined;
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
