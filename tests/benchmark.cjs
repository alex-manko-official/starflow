/* Compare two versions on identical profiles, catalogs and seeded draws.
   Usage: node tests/benchmark.cjs ../v150.cjs */
const {performance}=require('node:perf_hooks');
const assert=require('node:assert/strict');
const path=require('node:path');
if(!process.argv[2])throw Error('Pass the v1.5.0 recommender.js file as the first argument.');
const old=require(path.resolve(process.argv[2])),next=require('../recommender.js');
const now=Date.parse('2026-12-19T10:00:00Z');
const labels=['terminal','debugging','shell','profiling','music','games','photos','drawing'];
const languages=['Rust','Go','Java','Python'];
function project(prefix,i,topics,language,hot){
 return next.normalize({full_name:prefix+i+'/tool-'+i,topics,language,description:topics.join(' '),
   created_at:hot?'2026-12-01':'2025-02-01',pushed_at:hot?'2026-12-18':'2026-09-10',
   stargazers_count:hot?12+i%49:500+i%490,forks_count:hot?8:i%4});
}
const catalog=Array.from({length:320},(_,i)=>{
 const t=i%8;
 const topics=[labels[t]];
 if(t<2&&i%40<16)topics.push(labels[t+2]);
 return project('dev',i,topics,languages[t===2||t===3?t:i%2],i%24<8);
});
const trials=40;
const rows=[];
for(const size of [0,10,100,1000]){
 const stars=Array.from({length:size},(_,i)=>project('star',10000+i,[labels[i%2]],languages[i%2],false));
 for(const [name,engine] of [['1.5',old],['1.6',next]]){
   const times=[],seen=new Set();let direct=0,adjacent=0,other=0,early=0;
   for(let j=-4;j<trials;j++){
     let seed=(j+5)*997;
     const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
     const start=performance.now();
     const p=engine.profile(stars,[],{},[],now);
     const items=engine.rank(catalog,p,{mode:'for-you',now,random,limit:12,requireMatch:true});
     const elapsed=performance.now()-start;
     assert.equal(new Set(items.map(x=>x.repo.full_name)).size,12);
     if(j<0)continue;
     times.push(elapsed);
     for(const {repo} of items){
       seen.add(repo.full_name);
       const category=labels.indexOf(repo.topics[0]);
       if(category<2)direct++;else if(category<4)adjacent++;else other++;
     }
     const gems=engine.rank(catalog,p,{mode:'small',now,random,limit:12,requireMatch:true});
     early+=gems.filter(x=>x.repo.stargazers_count<100&&x.repo.forks_count>=5&&x.repo.pushed_at==='2026-12-18').length;
   }
   times.sort((a,b)=>a-b);
   const pct=n=>Math.round(n*1000/(12*trials))/10;
   rows.push({size,version:name,exact:size?pct(direct):'-',adjacent:size?pct(adjacent):'-',outside:size?pct(other):'-',
     unique:seen.size,early:pct(early),medianMs:+times[20].toFixed(2),p95Ms:+times[37].toFixed(2)});
 }
}
console.table(rows);
