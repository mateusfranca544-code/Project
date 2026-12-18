import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fixtureState} from './fixtureState';
import {annualCategoryAverages} from '../src/annualCategoryAverages';

test('annual view includes January and December even with an empty June filter',()=>{
 const s=fixtureState();
 const row={...s.transactions[0],category:'2',amount:-1000};
 s.transactions=[
  {...row,date:'2026-01-01'}, {...row,date:'2026-12-31'},
  {...row,date:'2025-12-31',amount:-4000}, {...row,date:'2027-01-01'},
  {...row,date:'2026-03-01',account:'other'},
  {...row,date:'2026-04-01',amount:9000}
 ];
 const start='2026-06-01',end='2026-06-30';
 assert.equal(annualCategoryAverages(s,start,end,'demo').get('2'),2000);
 assert.equal(annualCategoryAverages(s,start,end,'all').get('2'),3000);
 assert.equal(annualCategoryAverages(s,'2025-12-30',end,'demo').get('2'),3000);
});
