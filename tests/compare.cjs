/* Paired, repeatable offline comparison. Optionally supply the previous engine as argv[2]. */
const assert=require('node:assert/strict');
const engine=require('../recommender.js');
const old=process.argv[2]?require(require('node:path').resolve(process.argv[2])):engine;
const now=Date.parse('2026-12-18T12:00Z');
const topics=['parsing','graphics','terminal','storage','networking','testing'];
const repo=(i,t)=>engine.normalize({full_name:'owner'+i+'/'+t+'-'+i,language:'Rust',
 topics:[t],description:t+' toolkit',stargazers_count:180+(37*i)%300,created_at:'2026-08-01',pushed_at:'2026-12-15'});
const profile=engine.profile(topics.map((t,i)=>repo(100+i,t)),[],{},[],now);
const pool=Array.from({length:96},(_,i)=>repo(i,topics[i%topics.length]));
const runs=2000;
const active=(topic,i)=>({repo:repo(200+i,topic),time:now-6000*i,level:2});
const scenarios={neutral:[],correct:[0,0],mixed:[0,2],mistaken:[2,2],expired:[0,0]};
const results={};
for(const [name,indices] of Object.entries(scenarios)){
 let hit=0,distinct=0,discounted=0;
 for(let trial=0;trial<runs;trial++){
   const topic=trial%topics.length;
   const reading=indices.map((offset,i)=>active(topics[(topic+offset)%topics.length],i));
   if(name==='expired')for(const hint of reading)hint.time-=900001;
   let seed=(Math.imul(1234567,trial+1)+77)>>>0;
   const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
   const rows=(name==='neutral'?old:engine).rank(pool,profile,{now,limit:12,random,reading,requireMatch:true});
   const names=rows.map(r=>r.repo.topics[0]);
   assert.equal(new Set(rows.map(r=>r.repo.full_name)).size,12);
   hit+=Number(names[0]===topics[topic]);
   distinct+=new Set(names).size;
   names.forEach((v,i)=>{if(v===topics[topic])discounted+=1/Math.log2(i+2);});
 }
 results[name]={firstPercent:hit*100/runs,topicsPerBatch:distinct/runs,discountedHits:Number((discounted/runs).toFixed(3))};
}
console.table(results);
assert.deepEqual(results.neutral,results.expired);
assert.ok(results.correct.firstPercent>results.neutral.firstPercent);
assert.ok(results.correct.topicsPerBatch>=results.neutral.topicsPerBatch-.2);
