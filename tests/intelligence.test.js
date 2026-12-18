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
