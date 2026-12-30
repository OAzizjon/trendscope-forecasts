import assert from 'node:assert/strict';
import fs from 'node:fs';
import {forecast,parseSeries,replay,shift} from './engine.mjs';

export const markets = JSON.parse(fs.readFileSync('inputs.json','utf8'));
export const horizons = [1,3,6];
export const issued = [];
const history = [];
const header = 'issue_date,market,series,months,first_month,last_month,forecast,low,high,prior_year,method,signal';
const output = [header];
const tests = ['market,series,quarter_start,observed,forecast,low,high,prior_year,method'];
assert.equal(new Set(Object.values(markets).map(m=>m.id)).size,17);
for(const [name, m] of Object.entries(markets)){
  assert.match(m.id,/^[A-Z0-9]+BP1FH$/);
  assert.equal(m.v.length,144);
  assert.equal(m.start,'2014-12');
  assert(m.v.every(Number.isSafeInteger));
  const series=parseSeries(m.v.map((v,i)=>[shift(m.start,i),v]).join('\n'));
  for(const h of horizons){
    const f=forecast(series,h);
    assert.equal(f.start,'2027-01');
    assert.equal(f.end,shift('2027-01',h-1));
    assert.equal(f.baseline,series.slice(-11,-11+h).reduce((s,r)=>s+r[1],0));
    assert(f.low<=f.point && f.point<=f.high);
    if(f.fallback)assert.equal(f.point,f.baseline);
    const values=[f.point,f.low,f.high,f.baseline].map(Math.round);
    issued.push({name,id:m.id,h,values});
    output.push(['2026-12-30',name,m.id,h,f.start,f.end,...values,f.issued,f.direction].join(','));
  }
  const {windows}=replay(series,3);
  assert.equal(windows.length,19);
  for(const [i,[start,actual,point,baseline,low,high,method]] of windows.entries()){
    assert.equal(start,shift('2022-01',3*i));
    history.push({actual,point,baseline,low,high});
    tests.push([name,m.id,start,actual,point,low,high,baseline,method].join(','));
  }
}
assert.equal(issued.length,51);
assert.equal(history.length,323);
const sum=fn=>history.reduce((s,x)=>s+fn(x),0);
const wape=k=>100*sum(x=>Math.abs(x.actual-x[k]))/sum(x=>x.actual);
const coverage=sum(x=>Number(x.low<=x.actual&&x.actual<=x.high));
assert.equal(wape('point').toFixed(1),'15.9');
assert.equal(wape('baseline').toFixed(1),'17.5');
assert.equal(coverage,212);
for(const [path,rows] of [['forecasts.csv',output],['backtest.csv',tests]]){
  const csv=rows.join('\n')+'\n';
  if(process.argv[2]==='--initialize')fs.writeFileSync(path,csv,{flag:'wx'});
  assert.equal(fs.readFileSync(path,'utf8').replaceAll('\r',''),csv,path+' differs from the frozen run');
}
console.log('Verified 51 forecasts and 323 historical forecasts. WAPE %',wape('point'),wape('baseline'),'in range',coverage);
