'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const E=require('../recommender.js');
const now=Date.parse('2026-12-19T10:00Z'),day=864e5;
const mk=(name,topics,extra={})=>E.normalize({full_name:name,topics,language:'Rust',
  created_at:'2026-11-18',pushed_at:'2026-12-18',stargazers_count:75,...extra});
const rust=E.profile([mk('me/core',['terminal'])],[],{},[],now);
const bridges=[mk('alpha/one',['terminal','shell']),mk('beta/two',['terminal','shell'])];
const remote=mk('remote/task',['shell'],{language:'Julia'});
const popular=mk('games/jump',['games'],{language:'Swift',stargazers_count:800000});
const opts={mode:'for-you',requireMatch:true,limit:12,now,random:()=>0};
test('only independent public projects support new graph links',()=>{
 const fake=mk('alpha/clone',['terminal','shell']);
 assert.equal(E.interestGraph(rust,[bridges[0],fake,{...bridges[1],private:true}]).size,0);
 const edge=E.interestGraph(rust,bridges).get('shell');
 assert.equal(edge.via,'terminal');assert.ok(edge.weight>0);
});
test('related discoveries fit into bounded slots, respect filters and can be disabled',()=>{
 const pool=[...bridges,remote,popular,...Array.from({length:18},(_,i)=>mk('dev'+i+'/tools',['terminal']))];
 const rows=E.rank(pool,rust,opts);
 assert.equal(rows[4].repo.full_name,'remote/task');assert.equal(rows[4].discovery.via,'terminal');
 assert.equal(rows.filter(x=>x.discovery).length,1);assert.ok(!rows.some(x=>x.repo===popular));
 for(const patch of [{exploration:false},{language:'Rust'},{exclude:['remote/task']},{history:[{time:now,keys:['remote/task']}] }]){
   assert.ok(!E.rank(pool,rust,{...opts,...patch}).some(x=>x.repo===remote));
 }
});
test('repeat opens do not renew stable preferences and passive activity expires in 30 days',()=>{
 assert.equal(E.feedbackWeight({time:now-31*day,opened:true},now),0);
 const strong=E.feedbackWeight({time:now-90*day,liked:true},now);
 assert.ok(strong>1);
 assert.equal(E.feedbackWeight({time:now,preferenceTime:now-90*day,liked:true,opened:true},now),strong+.65);
});
test('small project search favors activity and early traction over dormant projects',()=>{
 const a=mk('dev/new',['terminal'],{forks_count:19});
 const b=mk('dev/old',['terminal'],{created_at:'2021-01-01',pushed_at:'2026-04-04',stargazers_count:999});
 const rows=E.rank([b,a],rust,{...opts,mode:'small'});
 assert.equal(rows[0].repo,a);assert.ok(rows[0].components.gem>rows[1].components.gem);
});

test('variety limits discoveries and never relaxes privacy, language or hidden filters',()=>{
 const topics=['shell','emulator','scripting','multiplexer'];
 const links=topics.flatMap((t,i)=>[
   mk('one'+i+'/bridge',['terminal',t]),mk('two'+i+'/bridge',['terminal',t]),
   mk('adjacent'+i+'/work',[t],{language:'Julia'}),
   mk('private'+i+'/work',[t],{language:'Julia',private:true})
 ]);
 const pool=[...links,...Array.from({length:24},(_,i)=>mk('dev'+i+'/tools',['terminal']))];
 for(const [variety,positions] of [['focused',[]],['balanced',[4,10]],['curious',[3,7,10]]]){
   const rows=E.rank(pool,rust,{...opts,variety,exclude:['adjacent0/work']});
   assert.deepEqual(rows.flatMap((c,i)=>c.discovery?[i]:[]),positions);
   assert.equal(new Set(rows.filter(x=>x.discovery).map(x=>x.discovery.topic)).size,positions.length);
   for(const c of rows){
     assert.ok(!c.repo.private&&c.repo.full_name!=='adjacent0/work');
     if(c.discovery)assert.match(c.explanation[0],/different owners.*terminal/);
   }
   assert.ok(E.rank(pool,rust,{...opts,variety,language:'Rust'}).every(x=>x.repo.language==='Rust'));
 }
 const hidden=mk('adjacent0/work',['shell'],{language:'Julia'});
 const p=E.profile([mk('me/core',['terminal'])],[],{a:{repo:hidden,hidden:true,time:now}},[],now);
 assert.ok(!E.rank(pool,p,{...opts,variety:'curious'}).some(c=>c.repo.full_name===hidden.full_name));
});
test('a chosen topic survives a large profile without swallowing other strong matches',()=>{
 const tags=['parsing','graphics','terminal','storage','networking','testing','shell','database','linux','gui'];
 const make=(i,t)=>mk('account'+i+'/tool-'+i,[t],{description:t+' toolkit',stargazers_count:180+(37*i)%300});
 const seeds=Array.from({length:300},(_,i)=>make(200+i,tags[i%10]));
 const pool=Array.from({length:110},(_,i)=>make(i,tags[i%11]||'game-dev'));
 const profile=E.profile(seeds,[],{},['game-dev'],now);
 assert.equal(profile.topTopics[0],'game-dev');
 const rows=E.rank(pool,profile,opts);
 const match=rows.find(c=>c.repo.topics.includes('game-dev'));
 assert.ok(match?.components.deliberate>0);
 assert.match(match.explanation.join(' '),/You chose “game-dev”/);
 assert.ok(new Set(rows.map(c=>c.repo.topics[0])).size>=9);
 assert.ok(!JSON.stringify(rows).includes('account200/tool-200'));
});
test('explanations identify actual sources, ignore duplicate tags and keep passive activity separate',()=>{
 const repo=mk('you/liked',['terminal','terminal']);
 assert.equal(repo.topics.length,1);
 const candidate=mk('other/tool',['terminal']);
 for(const [source,label] of [['liked',/marked Interested/],['saved',/saved projects/],['opened',/opened or visited/]]){
   const profile=E.profile([],[],{a:{repo,[source]:true,time:now}},[],now);
   const item=E.rank([candidate],profile,opts)[0];
   assert.match(item.explanation[0],label);
   assert.equal(item.components.deliberate>0,source!=='opened');
 }
 assert.match(E.rank([candidate],rust,opts)[0].explanation[0],/GitHub stars/);
 const neg=E.profile([],[],{a:{repo,hidden:true,time:now}},['terminal'],now);
 assert.equal(E.rank([candidate],neg,opts)[0].components.deliberate,0);
 const cold=E.rank([candidate],E.profile([],[]),opts)[0];
 assert.match(cold.explanation[0],/project age/);
 assert.doesNotMatch(cold.explanation.join(' '),/you chose|your GitHub stars/i);
});
