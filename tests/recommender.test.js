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
