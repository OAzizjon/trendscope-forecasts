// All forecasts are deterministic. The first unobserved month is skipped for publication lag.
const sum=a=>a.reduce((s,x)=>s+x,0), avg=a=>sum(a)/a.length;
const q=(a,p)=>{let b=[...a].sort((x,y)=>x-y),u=p*(b.length-1),i=Math.floor(u);return b[i]+(b[Math.ceil(u)]-b[i])*(u-i)};
export const shift=(s,n)=>new Date(Date.UTC(+s.slice(0,4),+s.slice(5)-1+n,1)).toISOString().slice(0,7);
export function parseSeries(raw){
 const rows=raw.trim().split(/\r?\n/).map(l=>l.trim().split(/[,;\t]/).map(v=>v.trim().replace(/^"|"$/g,'')));
 if(/^(month|date|observation_date)$/i.test(rows[0][0])) rows.shift();
 if(rows.length<72||rows.length>1200)throw Error('Use 72 to 1,200 consecutive monthly observations.');
 const data=rows.map(([d,v,...rest],i)=>{
   if(!/^\d{4}-(0[1-9]|1[0-2])(-01)?$/.test(d)||Number(d.slice(0,4))<1900||!/^\d+(\.\d+)?$/.test(v)||+v>1e12||rest.length)throw Error('Expected YYYY-MM,value at observation '+(i+1)+'.');
   return [d.slice(0,7),Number(v)];
 });
 data.forEach(([m],i)=>{if(i&&shift(data[i-1][0],1)!==m)throw Error('Missing or duplicate month near '+m);});
 return data;
}
const names=['Same months last year','Growth adjusted','Seasonal profile','Seasonal blend','Damped trend'];
// Rolling origin forecasts, with one month of publication lag.
export function forecast(data,h=3){
 if(![1,3,6].includes(h))throw Error('Invalid horizon');
 const n=data.length,end=data[n-1]?.[0],p=new Float64Array(n+1);
 if(n<72||n>1200)throw Error('Use at least 72 months.');
 for(let i=0;i<n;i++){
   let v=data[i][1];
   if(!Number.isFinite(v)||v<0)throw Error('Check monthly observations.');
   p[i+1]=p[i]+v;
 }
 if(p[n]===p[n-24])throw Error('Insufficient recent activity.');
 function predict(t){
   const year=p[t]-p[t-12],prior=p[t-12]-p[t-24],old=p[t-24]-p[t-36];
   const a=p[t-11+h]-p[t-11],b=p[t-23+h]-p[t-23],c=p[t-35+h]-p[t-35];
   const bound=x=>Math.min(1.75,Math.max(.4,x));
   const g6=bound((p[t]-p[t-6]+1)/(p[t-12]-p[t-18]+1)),g12=bound((year+1)/(prior+1));
   const adj=a*(.6*g6+.4*g12);
   const x=a/Math.max(1,year),y=b/Math.max(1,prior),z=c/Math.max(1,old);
   const profile=year*((x+y+z)/6+.5*(x+y+z-Math.min(x,y,z)-Math.max(x,y,z)));
   const damped=(a*.65+.35*profile)*(1+.45*(g6-1)+.15*(g12-1));
   return [a,adj,profile,.35*a+.35*adj+.30*profile,damped];
 }
 const history=[];
 for(let t=Math.max(36,n-h-84);t<=n-h-1;t++){
   history.push({t,actual:p[t+1+h]-p[t+1],preds:predict(t)});
 }
 const test=history.slice(-Math.min(24,history.length-h-8));
 const train=history.filter(r=>r.t+h+1<=test[0].t);
 const loss=names.map((_,i)=>train.reduce((e,r)=>e+Math.abs(r.actual-r.preds[i]),0));
 const chosen=loss.indexOf(Math.min(...loss));
 const total=test.reduce((v,r)=>v+r.actual,0);
 if(!total||train.length<4)throw Error('Use more history to test this horizon.');
 const error=i=>test.reduce((s,r)=>s+Math.abs(r.actual-r.preds[i]),0)/total;
 const modelError=error(chosen),reference=error(0);
 // Only use the evaluation to decide what to issue now. Report the original error as measured.
 const fallback=modelError>=reference,issued=fallback?0:chosen;
 const estimates=predict(n),point=estimates[issued],baseline=estimates[0];
 const residuals=test.map(r=>r.actual-r.preds[issued]);
 const low=Math.max(0,Math.min(point,point+q(residuals,.1))),high=Math.max(point,point+q(residuals,.9));
 const bias=sum(residuals)/total;
 return {start:shift(end,2),end:shift(end,1+h),through:end,point,baseline,low,high,bias,fallback,
  direction:Math.abs(point-baseline)<=baseline*modelError?'No clear change':baseline<low?'Above last year':baseline>high?'Below last year':'No clear change',
  model:names[chosen],issued:names[issued],error:modelError,reference,
  backtest:test.map(r=>[data[r.t+1][0],r.actual,r.preds[chosen],r.preds[0]]),count:test.length};
}
// Refit at each origin. Leave a publication gap and never reuse a target month.
export function replay(rows,h=3){
 if(![1,3,6].includes(h))throw Error('Invalid horizon');
 const windows=[];
 let actual=0,loss=0,reference=0,hits=0,skipped=0;
 for(let t=Math.max(72,rows.length-72);t+h+1<=rows.length;t++){
   const start=rows[t+1][0];
   if(+start.slice(0,4)<+rows.at(-1)[0].slice(0,4)-4||(Number(start.slice(5))-1)%h)continue;
   let f;
   try{f=forecast(rows.slice(0,t),h)}catch(e){
     if(!/Insufficient recent activity|Use more history/.test(e.message))throw e;
     skipped++;continue;
   }
   const y=sum(rows.slice(t+1,t+1+h).map(r=>r[1]));
   windows.push([start,y,f.point,f.baseline,f.low,f.high,f.issued]);
   actual+=y;loss+=Math.abs(y-f.point);reference+=Math.abs(y-f.baseline);
   if(y>=f.low&&y<=f.high)hits++;
 }
 return {windows,hits,skipped,error:actual?loss/actual:null,reference:actual?reference/actual:null};
}
