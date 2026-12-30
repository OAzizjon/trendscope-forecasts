import fs from 'node:fs';
import assert from 'node:assert/strict';
import {issued,markets,horizons} from './verify.mjs';
import {shift} from './engine.mjs';

export function observations(csv,id){
  const [header,...lines]=csv.trim().split(/\r?\n/);
  assert.equal(header,'observation_date,'+id);
  const values={};
  for(const line of lines){
    const match=/^(\d{4}-\d{2})-01,(\d+|\.)$/.exec(line);
    assert(match,'Unexpected observation format in '+id);
    const [,month,value]=match;
    if(value==='.')continue;
    assert(!Object.hasOwn(values,month),'Duplicate month');
    values[month]=Number(value);
  }
  assert(Object.hasOwn(values,'2026-11'),'Missing historical anchor');
  return values;
}

export function coverage(data){
  return Array.from({length:6},(_,i)=>{
    const month=shift('2027-01',i);
    const count=Object.values(markets).filter(({id})=>Number.isSafeInteger(data[id]?.[month])).length;
    return '| '+month+' | '+count+' / 17 |';
  });
}

export function score(h,series){
  const rows=issued.filter(x=>x.h===h);
  assert.equal(rows.length,17);
  const months=Array.from({length:h},(_,i)=>shift('2027-01',i));
  const header=['market','series',...months,'actual','forecast','prior_year','absolute_error','baseline_error','in_range'];
  const lines=[header.join(',')];
  let total=0,error=0,reference=0,hits=0;
  for(const {name,id,values:[point,low,high,baseline]} of rows){
    const vals=months.map(m=>series[id]?.[m]);
    if(!vals.every(v=>Number.isSafeInteger(v)&&v>=0))return null;
    const y=vals.reduce((s,n)=>s+n,0),e=Math.abs(y-point),b=Math.abs(y-baseline);
    const hit=Number(y>=low&&y<=high);
    total+=y; error+=e; reference+=b; hits+=hit;
    lines.push([name,id,...vals,y,point,baseline,e,b,hit].join(','));
  }
  assert(total>0);
  const pct=n=>(100*n/total).toFixed(2)+'%';
  return {csv:lines.join('\n')+'\n',wape:pct(error),baseline:pct(reference),hits};
}

async function update(){
  const data={};
  for(const {id} of Object.values(markets)){
    const url='https://fred.stlouisfed.org/graph/fredgraph.csv?id='+id;
    const response=await fetch(url,{signal:AbortSignal.timeout(30000)});
    if(!response.ok)throw Error(id+' returned HTTP '+response.status);
    data[id]=observations(await response.text(),id);
    await new Promise(done=>setTimeout(done,500));
  }
  const today=new Date().toISOString().slice(0,10);
  const labels=['January','Q1','First half'];
  const report=['# 2027 results','','[Frozen forecasts](forecasts.csv) · [Scoring rules](README.md#scoring)','','Each row uses the first complete snapshot collected for that horizon. Later revisions do not overwrite it.','','| Horizon | Captured (UTC) | Model WAPE | Prior year WAPE | In range | Observations |','|:--|:--|--:|--:|--:|:--|'];
  for(const [i,h] of horizons.entries()){
    const file='results-'+h+'m.json';
    if(!fs.existsSync(file)){
      const result=score(h,data);
      if(result && today.slice(0,7)>shift('2027-01',h-1)){
        fs.writeFileSync(file,JSON.stringify({date:today,...result},null,2)+'\n',{flag:'wx'});
      }
    }
    if(fs.existsSync(file)){
      const r=JSON.parse(fs.readFileSync(file,'utf8'));
      const csv='results-'+h+'m.csv';
      if(!fs.existsSync(csv))fs.writeFileSync(csv,r.csv,{flag:'wx'});
      assert.equal(fs.readFileSync(csv,'utf8'),r.csv);
      report.push('| '+[labels[i],r.date,r.wape,r.baseline,r.hits+'/17','[CSV]('+csv+')'].join(' | ')+' |');
    }else report.push('| '+labels[i]+' | Pending | — | — | — | — |');
  }
  report.push('', '## Monthly data availability', '',
    'Counts show how many of the 17 FRED series have an observation for each month. The workflow updates this table when coverage changes. Only complete horizons receive a score.', '',
    '| Month | Metros reporting |', '|:--|--:|', ...coverage(data));
  fs.writeFileSync('RESULTS.md',report.join('\n')+'\n');
}
if(process.argv[2]==='--update')await update();
