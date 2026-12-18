const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const src=path.resolve(__dirname,'..');
function mockRepo(name,i=0,over={}){return {id:name,full_name:name,language:i%2?'Rust':'Python',topics:i%2?['cli','terminal']:['ml','automation'],description:'Developer workflow tools and automation',stargazers_count:50+i,created_at:new Date(Date.now()-40*864e5).toISOString(),pushed_at:new Date().toISOString(),...over};}
function harness(){
 const local={},session={},requests=[],events={};let responseError=0;
 const storage=state=>({get:async k=>({[k]:structuredClone(state[k])}),set:async o=>Object.assign(state,structuredClone(o)),remove:async k=>delete state[k],setAccessLevel:async()=>{}});
 const chrome={storage:{local:storage(local),session:storage(session)},runtime:{id:'test-id',getURL:s=>'chrome-extension://test-id/'+s,onMessage:{addListener:fn=>events.message=fn},onInstalled:{addListener:fn=>events.installed=fn},openOptionsPage:async()=>{}},action:{onClicked:{addListener:fn=>events.action=fn}},tabs:{}};
 const fetch=async (input,opts)=>{
   const u=new URL(String(input)),p=u.pathname,page=Number(u.searchParams.get('page')||1);requests.push({p,q:u.searchParams.get('q'),page,auth:opts.headers.Authorization});
   if(responseError&&p.startsWith('/search'))return new Response('{}',{status:responseError,headers:{'retry-after':'60','x-ratelimit-remaining':'0'}});
   let body=[];
   if(p==='/users/demo/starred'||p==='/user/starred')body=[{repo:mockRepo('demo/favorite',1),starred_at:new Date().toISOString()},{repo:mockRepo('demo/private',1,{private:true})}];
   else if(p==='/users/demo/repos')body=[mockRepo('demo/own')];
   else if(p==='/search/repositories'){const q=u.searchParams.get('q');let hash=0;for(const c of q)hash=(hash+c.charCodeAt(0))%10000;body={total_count:1000,items:Array.from({length:40},(_,i)=>mockRepo('org-'+(i%8)+'/tool-'+hash+'-'+page+'-'+i,i))};}
   else if(p.endsWith('/stargazers'))body=[{login:'neighbor'}];
   else if(p==='/users/neighbor/starred')body=[mockRepo('demo/favorite',1),mockRepo('neighbor/novel',1)];
   else if(p==='/user')body={login:'demo'};
   else if(p.endsWith('/readme')){
     if(responseError)return new Response('{}',{status:responseError});
     body={encoding:'base64',content:Buffer.from('# CLI 🚀\n<img src="x">[Details](https://example.org) '+'.'.repeat(3000)).toString('base64')};
   }
   else if(p.startsWith('/repos/'))body=mockRepo(p.slice(7));
   return new Response(JSON.stringify(body),{status:200,headers:{'x-ratelimit-remaining':'99','x-ratelimit-reset':String(Math.floor(Date.now()/1000)+3600)}});
 };
 const context=vm.createContext({atob,TextDecoder,chrome,fetch,URL,AbortSignal,Response,console,structuredClone,setTimeout,clearTimeout});
 context.importScripts=(file)=>vm.runInContext(fs.readFileSync(path.join(src,file),'utf8'),context);
 vm.runInContext(fs.readFileSync(path.join(src,'background.js'),'utf8'),context);
 const ask=(type,extra={},options=false)=>new Promise(resolve=>events.message({type,...extra},{id:'test-id',url:options?'chrome-extension://test-id/options.html':'https://github.com/'},r=>resolve(structuredClone(r))));
 return {ask,requests,local,session,fail:code=>responseError=code};
}
test('profile, multi-source retrieval, collaborative candidate, pagination, local feedback and saved view',async()=>{
 const h=harness();let result=await h.ask('init',{detected:'demo'});assert.equal(result.result.username,'demo');
 result=await h.ask('batch',{mode:'for-you'});assert.equal(result.ok,true);const batch=result.result;
 assert.equal(batch.stats.stars,1);assert.equal(batch.stats.own,1);assert.equal(batch.items.length,12);assert.ok(batch.hasMore);
 assert.equal(h.local.rcState.pool['neighbor/novel'].co>0,true);
 assert.ok(batch.items.every(x=>!x.repo.private&&x.repo.full_name!=='demo/favorite'));
 const one=batch.items[0].repo;
 assert.equal((await h.ask('feedback',{repo:one,action:'saved',value:true})).result.feedback.saved,true);
 assert.equal((await h.ask('feedback',{repo:one,action:'liked',value:true})).result.feedback.liked,true);
 const next=(await h.ask('batch',{mode:'for-you',exclude:batch.items.map(x=>x.repo.full_name.toLowerCase())})).result;
 assert.equal(next.items.length,12);assert.ok(next.items.every(x=>!batch.items.some(y=>y.repo.full_name===x.repo.full_name)));
 const saved=(await h.ask('batch',{mode:'saved'})).result;assert.equal(saved.items[0].repo.full_name,one.full_name);
 await h.ask('feedback',{repo:one,action:'hidden',value:true});assert.ok(!(await h.ask('batch',{mode:'for-you'})).result.items.some(x=>x.repo.full_name===one.full_name));
 await h.ask('settings',{settings:{collaborative:false}});assert.equal(h.local.rcState.pool['neighbor/novel'],undefined);
 await h.ask('settings',{settings:{username:'new-user'}});assert.equal(Object.keys(h.local.rcState.feedback).length,0);
});
test('rate limit backoff does not issue repeated search calls; cached data remains accessible',async()=>{
 const h=harness();h.fail(429);await h.ask('init');let result=await h.ask('batch',{mode:'for-you'});
 assert.equal(result.ok,true);assert.equal(result.result.retry,true);const before=h.requests.length;
 result=await h.ask('batch',{mode:'for-you'});assert.equal(h.requests.length,before);assert.ok(result.result.stats.notices.length);
});
test('token can only be set by extension options and stays in session storage',async()=>{
 const h=harness();let r=await h.ask('token',{token:'test-secret'});assert.equal(r.ok,false);assert.equal(h.session.rcToken,undefined);
 r=await h.ask('token',{token:'test-secret'},true);assert.equal(r.ok,true);assert.equal(h.session.rcToken,'test-secret');assert.ok(!JSON.stringify(h.local).includes('test-secret'));
 await h.ask('init',{detected:'demo'});await h.ask('batch',{mode:'for-you'});assert.ok(h.requests.some(x=>x.auth==='Bearer test-secret'));
 assert.equal((await h.ask('options',{},false)).ok,false);
 await h.ask('token',{token:''},true);assert.equal(h.session.rcToken,undefined);
});
test('visited repositories only collected after opt in, once daily; reset clears local feedback',async()=>{
 const h=harness();await h.ask('init');await h.ask('visit',{repo:'org/project'});assert.equal(h.requests.length,0);
 await h.ask('settings',{settings:{visits:true}});await h.ask('visit',{repo:'org/project'});assert.equal(h.requests.length,1);await h.ask('visit',{repo:'org/project'});assert.equal(h.requests.length,1);
 assert.equal(h.local.rcState.feedback['org/project'].visited,true);
 await h.ask('reset',{},true);assert.equal(Object.keys(h.local.rcState.feedback).length,0);
});

test('English upgrade refreshes cached labels and keeps feedback and profile settings',async()=>{
 const h=harness();
 const repo=mockRepo('example/bookmark');
 h.local.rcState={version:1,settings:{username:'demo',topics:['cli']},feedback:{'example/bookmark':{repo,saved:true,time:Date.now()}},pool:{old:{repo,sources:['legacy']}},queries:{old:{page:1}},collabTime:1,notices:['legacy']};
 const init=await h.ask('init');
 assert.equal(init.result.username,'demo');
 assert.deepEqual(init.result.settings.topics,['cli']);
 assert.equal(init.result.pool,0);
 assert.equal(h.local.rcState.sourceLanguage,'en');
 const saved=await h.ask('batch',{mode:'saved'});
 assert.equal(saved.result.items[0].repo.full_name,'example/bookmark');
 assert.equal(saved.result.items[0].reasons[0],'Saved to your collection');
});

test('fresh mixes use local history across restarts without making redundant requests',async()=>{
 const h=harness();await h.ask('init',{detected:'demo'});
 const one=(await h.ask('batch',{mode:'for-you'})).result;
 const requests=h.requests.length;
 const two=(await h.ask('batch',{mode:'for-you',force:true})).result;
 assert.equal(h.requests.length,requests);
 assert.equal(one.items.length,12);assert.equal(two.items.length,12);
 const first=new Set(one.items.map(x=>x.repo.full_name));
 assert.ok(two.items.filter(x=>first.has(x.repo.full_name)).length<=1);
 assert.equal(h.local.rcState.feedHistory.length,2);
 const resumed=harness();resumed.local.rcState=structuredClone(h.local.rcState);
 const third=(await resumed.ask('batch',{mode:'for-you'})).result;
 assert.equal(third.items.length,12);assert.equal(resumed.local.rcState.feedHistory.length,3);
 const second=new Set(two.items.map(x=>x.repo.full_name));
 assert.ok(third.items.filter(x=>second.has(x.repo.full_name)).length<=1);
 await resumed.ask('settings',{settings:{username:'new-user'}});
 assert.deepEqual(resumed.local.rcState.feedHistory,[]);
});
test('recommendation history leaves bookmarks untouched and clears on reset',async()=>{
 const h=harness();await h.ask('init',{detected:'demo'});
 const first=(await h.ask('batch')).result;
 for(const item of first.items.slice(0,3))await h.ask('feedback',{repo:item.repo,action:'saved',value:true});
 const before=structuredClone(h.local.rcState.feedHistory);
 const a=(await h.ask('batch',{mode:'saved'})).result;
 const b=(await h.ask('batch',{mode:'saved'})).result;
 assert.equal(a.items.length,3);assert.deepEqual(a.items,b.items);
 assert.deepEqual(h.local.rcState.feedHistory,before);
 await h.ask('reset',{},true);assert.deepEqual(h.local.rcState.feedHistory,[]);
});

test('public README excerpts are bounded, cached in memory and restored with filters',async()=>{
 const h=harness();await h.ask('init',{detected:'demo'});
 const items=(await h.ask('batch',{mode:'small',language:'Rust'})).result.items;
 const [repo,second,third]=items.map(x=>x.repo);
 const opts={id:repo.full_name,mode:'small',language:'Rust',following:[second.full_name,third.full_name]};
 const first=await h.ask('readme',opts);
 assert.equal(first.ok,true);assert.match(first.result.text,/CLI 🚀\s+Details/);
 assert.ok(first.result.text.length<=2401);assert.ok(!JSON.stringify(h.local).includes('🚀'));
 await h.ask('readme',opts);
 assert.equal(h.requests.filter(x=>x.p.endsWith('/readme')).length,1);
 await h.ask('feedback',{repo:second,action:'hidden',value:true});
 const pos=(await h.ask('init')).result.resume;
 const result=(await h.ask('resume',pos)).result;
 assert.equal(result.mode,'small');assert.equal(result.language,'Rust');
 assert.deepEqual(result.items.map(x=>x.repo.full_name),[repo.full_name,third.full_name]);
 await h.ask('dismiss',pos);assert.equal((await h.ask('init')).result.resume,null);
});
test('invalid, missing and hidden projects do not create stale resume prompts',async()=>{
 const h=harness();
 for(const id of ['x/..','../bad','unknown/name'])assert.equal((await h.ask('readme',{id})).ok,false);
 assert.equal(h.requests.length,0);
 const repo=(await h.ask('batch')).result.items[0].repo;
 h.fail(404);assert.match((await h.ask('readme',{id:repo.full_name})).error,/No README/);
 assert.equal((await h.ask('init')).result.resume,null);
 await h.ask('feedback',{repo,action:'opened',value:true});
 const pos=(await h.ask('init')).result.resume;assert.equal(pos.name,repo.full_name);
 await h.ask('feedback',{repo,action:'hidden',value:true});
 assert.equal((await h.ask('resume',pos)).ok,false);
 assert.equal((await h.ask('init')).result.resume,null);
});
test('similar cards honor exclusions, language, filters, hidden items and the result cap',async()=>{
 const h=harness();await h.ask('init',{detected:'demo'});
 const items=(await h.ask('batch',{language:'Rust'})).result.items;
 const exclude=items.map(x=>x.repo.full_name);
 const id=exclude[0],args={id,exclude,mode:'small',language:'Rust'};
 const matches=(await h.ask('similar',args)).result.items;
 assert.equal(matches.length,3);
 assert.ok(matches.every(x=>!exclude.includes(x.repo.full_name)&&x.repo.language==='Rust'&&x.repo.stargazers_count<=1000));
 await h.ask('feedback',{repo:matches[0].repo,action:'hidden',value:true});
 const again=(await h.ask('similar',args)).result.items;
 assert.ok(!again.some(x=>x.repo.full_name===matches[0].repo.full_name));
});
test('remembering a position can be disabled or allowed to expire after seven days',async()=>{
 const h=harness();const repo=(await h.ask('batch')).result.items[0].repo;
 const open=()=>h.ask('feedback',{repo,action:'opened',value:true});
 await open();
 const other=harness();other.local.rcState=structuredClone(h.local.rcState);
 other.local.rcState.position.time-=8*86400000;
 assert.equal((await other.ask('init')).result.resume,null);
 assert.equal(other.local.rcState.position,undefined);
 await h.ask('settings',{settings:{rememberPosition:false}});await open();
 assert.equal((await h.ask('init')).result.resume,null);
 assert.equal(h.local.rcState.position,undefined);
});
test('the reading switch restores baseline scores and hints never reach storage or GitHub',async()=>{
 const h=harness();await h.ask('init',{detected:'demo'});
 const args={language:'Rust',reading:[{repo:mockRepo('test/ephemeral-hint',1),level:2,time:Date.now()}]};
 const first=(await h.ask('batch',args)).result;
 assert.ok(first.items.some(x=>x.components.attention>0));
 assert.ok(!JSON.stringify(h.local).includes('ephemeral-hint'));
 assert.ok(!JSON.stringify(h.requests).includes('ephemeral-hint'));
 await h.ask('settings',{settings:{readingTime:false}});
 const second=(await h.ask('batch',args)).result;
 assert.ok(second.items.length&&second.items.every(x=>x.components.attention===0));
});
