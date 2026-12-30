import assert from 'node:assert/strict';
import {observations,score,coverage} from './score.mjs';
import {issued,horizons} from './verify.mjs';
import {shift} from './engine.mjs';
const sample='observation_date,X\n2026-11-01,15\n2027-01-01,.\n2027-02-01,0';
assert.deepEqual(observations(sample,'X'),{'2026-11':15,'2027-02':0});
assert.throws(()=>observations(sample,'Y'));
assert.throws(()=>observations(sample+'\n2026-11-01,7','X'));
for(const h of horizons){
  const data={};
  for(const {id,values} of issued.filter(f=>f.h===h)){
    data[id]=Object.fromEntries(Array.from({length:h},(_,i)=>[shift('2027-01',i),i?0:values[0]]));
  }
  const result=score(h,data);
  assert.equal(coverage(data)[h-1].split('|')[2].trim(),'17 / 17');
  assert.equal(result.wape,'0.00%');
  assert.equal(result.hits,17);
  assert.equal(result.csv.trim().split('\n').length,18);
  assert.notEqual(result.baseline,'0.00%');
  delete data[issued[0].id]['2027-01'];
  assert.equal(coverage(data)[0],'| 2027-01 | 16 / 17 |');
  assert.equal(score(h,data),null);
}
console.log('Passed scoring tests with synthetic fixtures.');
