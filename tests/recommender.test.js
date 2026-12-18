const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../recommender.js');
const now=Date.parse('2026-12-18T10:00:00Z');
const mk=(name,lang='Rust',topics=['cli','terminal'],over={})=>E.normalize({full_name:name,language:lang,topics,description:'Fast terminal utilities',stargazers_count:200,created_at:'2025-11-01',pushed_at:'2026-12-15',...over});
const seed=mk('me/liked');
const p=E.profile([seed],[],{},[],now);
test('content relevance outranks unrelated popularity',()=>{
 const match=mk('other/tool');
 const unrelated=mk('other/cats','Java',['game'],{description:'Game engine for cats',stargazers_count:50000});
 assert.equal(E.rank([match,unrelated],p,{now})[0].repo.full_name,match.full_name);
});
test('already starred, private, archived, forked, hidden and excluded repos not returned',()=>{
 const hidden=mk('x/hide'),feedback={[E.key(hidden)]:{repo:hidden,hidden:true,time:now}};
 const profile=E.profile([seed],[],feedback,[],now);
 const good=mk('x/good');
 const list=[seed,hidden,good,mk('x/private','Rust',[],{private:true}),mk('x/archived','Rust',[],{archived:true}),mk('x/fork','Rust',[],{fork:true}),mk('x/excluded')];
 assert.deepEqual(E.rank(list,profile,{now,exclude:['x/excluded']}).map(x=>x.repo.full_name),['x/good']);
});
test('saved and liked feedback creates a preference; hidden feedback decreases score',()=>{
 const like=mk('me/python','Python',['ml'],{description:'Machine learning neural networks'});
 const good=mk('x/model','Python',['ml'],{description:'Machine learning neural networks'});
 const bad=mk('x/gui','Java',['gui'],{description:'User interface widgets'});
 const feedback={'me/python':{repo:like,liked:true,time:now}};
 const profile=E.profile([],[],feedback,[],now);
 assert.equal(E.rank([good,bad],profile,{now})[0].repo.full_name,good.full_name);
 const negative=E.profile([like],[],{'x/gui':{repo:bad,hidden:true,time:now}},[],now);
 assert.ok(E.rank([mk('y/gui','Java',['gui'],{description:'User interface widgets'})],negative,{now})[0].components.penalty>.5);
});
test('candidate collection deduplicates, preserves source provenance and collaborative weights',()=>{
 const pool={};E.merge(pool,[seed],'topic',0);E.merge(pool,[seed],'neighbors',.4);
 assert.equal(Object.keys(pool).length,1);assert.deepEqual(pool['me/liked'].sources,['topic','neighbors']);assert.equal(pool['me/liked'].co,.4);
});
test('small/new filters and explicit language work',()=>{
 const recent=mk('other/new','Go',['cli'],{created_at:'2026-11-01',stargazers_count:10}),big=mk('other/big','Go',['cli'],{stargazers_count:9000}),old=mk('other/old');
 assert.deepEqual(E.rank([recent,big,old],p,{now,mode:'small',language:'Go'}).map(x=>x.repo.full_name),[recent.full_name]);
 assert.deepEqual(E.rank([recent,big,old],p,{now,mode:'new'}).map(x=>x.repo.full_name),[recent.full_name]);
});
test('collaborative signal boosts equally relevant repo',()=>{
 const a=mk('x/tool'),b=mk('y/tool');
 assert.equal(E.rank([{repo:a,co:0},{repo:b,co:.9}],p,{now})[0].repo.full_name,b.full_name);
});
test('diversity discourages repeated owners',()=>{
 const list=[mk('x/app1'),mk('x/app2'),mk('z/app3'),mk('z/app4'),mk('a/app5')];
 const rows=E.rank(list,p,{now,limit:3});
 assert.equal(new Set(rows.map(x=>x.repo.owner)).size,3);
});
test('cold start returns useful candidates and results contain finite scores',()=>{
 const rows=E.rank([mk('x/tool')],E.profile([],[],{},[],now),{now});
 assert.equal(rows.length,1);assert.ok(Number.isFinite(rows[0].score));assert.ok(rows[0].reasons.length);
});

function generator(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
const varied=Array.from({length:72},(_,i)=>mk('rust'+i+'/terminal-'+i,'Rust',['cli','terminal'],{stargazers_count:200+i*50}));
const unrelated=Array.from({length:180},(_,i)=>mk('other'+i+'/jigsaw-'+i,'Java',['games','puzzle'],{description:'Play puzzles online',stargazers_count:900000,created_at:'2026-12-17'}));
const names=rows=>rows.map(x=>E.key(x.repo));
const memory=rows=>({mode:'for-you',language:'',first:true,keys:names(rows),time:now});
test('same-day draws change membership without admitting unrelated popular projects',()=>{
 const examples=[...varied,...unrelated];
 const mixes=new Set();
 const random=generator(382);
 for(let i=0;i<30;i++){
   const rows=E.rank(examples,p,{now,random,limit:12,requireMatch:true});
   const keys=names(rows);
   assert.equal(new Set(keys).size,12);
   assert.ok(rows.every(x=>x.repo.language==='Rust'&&x.components.topical>0));
   mixes.add(keys.sort().join(','));
 }
 assert.equal(mixes.size,30);
});
test('equally relevant recommendations rotate before a repeat, even with fixed random draws',()=>{
 const history=[];
 const used=new Set();
 for(let i=0;i<6;i++){
   const rows=E.rank(varied,p,{now,limit:12,random:()=>0,history});
   for(const k of names(rows)){assert.ok(!used.has(k));used.add(k);}
   history.unshift(memory(rows));
 }
 assert.equal(used.size,72);
 const again=E.rank(varied,p,{now,limit:12,random:()=>0,history});
 assert.equal(again.length,12);
 assert.ok(names(again).every(k=>!history[0].keys.includes(k)));
});
test('a small pool can repeat relevant items but keeps the lead fresh',()=>{
 const last=E.rank(varied.slice(0,4),p,{now,random:()=>0});
 const next=E.rank([...varied.slice(0,4),...unrelated],p,{now,requireMatch:true,random:()=>0,history:[memory(last)]});
 assert.equal(next.length,4);assert.notEqual(names(next)[0],names(last)[0]);
 assert.deepEqual(names(next).sort(),names(last).sort());
});
test('seen strong matches outrank unseen language-only matches regardless of popularity',()=>{
 const weak=unrelated.map(r=>({...r,language:'Rust'}));
 const best=varied.slice(0,12);
 const history=[memory(best.map(repo=>({repo})))];
 const result=E.rank([...weak,...best],p,{now,limit:12,history,requireMatch:true,random:()=>.9999});
 assert.deepEqual(names(result).sort(),best.map(E.key).sort());
});
test('history expires after 72 hours, is bounded, and does not override filters',()=>{
 const page=memory(varied.slice(0,12).map(repo=>({repo})));
 assert.equal(E.recentHistory([{...page,time:now-72*3600000}],now).length,0);
 assert.equal(E.recentHistory(Array(70).fill(page),now).length,20);
 const result=E.rank([...varied,...unrelated],p,{now,limit:10,exclude:page.keys,language:'Rust',mode:'small',history:[page],requireMatch:true});
 assert.ok(result.length);assert.ok(result.every(x=>x.repo.language==='Rust'&&x.repo.stargazers_count<=1000&&!page.keys.includes(E.key(x.repo))));
});
test('no profile still gives a varied feed, with no duplicates in a batch',()=>{
 const profile=E.profile([],[],{},[],now);
 const a=E.rank(varied,profile,{now,random:()=>0,requireMatch:true});
 const b=E.rank(varied,profile,{now,random:()=>.99,requireMatch:true});
 assert.notDeepEqual(names(a).sort(),names(b).sort());
 assert.equal(new Set(names(a)).size,16);
});
