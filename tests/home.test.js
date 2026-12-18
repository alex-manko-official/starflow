/* The small DOM fixture drives the real content script without external dependencies.
   Browser layout and Chrome permissions are covered separately by browser-test.cjs. */
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.resolve(__dirname,'../content.js'),'utf8');
const settle=()=>new Promise(resolve=>setImmediate(resolve));
class NodeFixture{
 constructor(tag,ns=''){this.tag=tag;this.namespaceURI=ns;this.attrs={};this.events={};this.style={};this.dataset={};this.children=[];this.className='';this.hidden=false;this.text='';this.classList={contains:c=>this.className.split(' ').includes(c)};}
 get childNodes(){return this.children;}
 get nextSibling(){return this.parentNode?.children[this.parentNode.children.indexOf(this)+1];}
 get textContent(){return this.text+this.children.map(n=>n.textContent).join('');}
 set textContent(s){this.text=String(s);this.children=[];}
 get isConnected(){return this.tag==='document'||!!this.parentNode?.isConnected;}
 setAttribute(k,v){this.attrs[k]=String(v);}
 removeAttribute(k){delete this.attrs[k];}
 toggleAttribute(k,flag){if(flag)this.attrs[k]='';else delete this.attrs[k];}
 addEventListener(k,f){(this.events[k]??=[]).push(f);}
 async emit(k){for(const f of this.events[k]||[])await f({target:this,preventDefault(){}});}
 append(...nodes){for(const n of nodes){const item=typeof n==='string'?Object.assign(new NodeFixture('text'),{text:n}):n;item.remove();item.parentNode=this;this.children.push(item);}}
 replaceChildren(...nodes){this.text='';for(const n of this.children)n.parentNode=null;this.children=[];this.append(...nodes);}
 insertBefore(item,ref){item.remove();item.parentNode=this;this.children.splice(ref?this.children.indexOf(ref):this.children.length,0,item);}
 before(item){this.parentNode.insertBefore(item,this);}
 remove(){const p=this.parentNode;if(p){p.children.splice(p.children.indexOf(this),1);this.parentNode=null;}}
 attachShadow(){this.shadow=new NodeFixture('shadow');this.shadow.parentNode=this;return this.shadow;}
 getBoundingClientRect(){return {top:2000};}
 focus(){} scrollIntoView(){}
 find(c){return this.all(c)[0];}
 all(c){return [...(this.classList.contains(c)?[this]:[]),...this.children.flatMap(n=>n.all(c))];}
}
function fixture({path='/',login=true,hasDashboard=true,delay=false,resume=null,readingTime=false}={}){
 const location={hostname:'github.com',pathname:path};
 const doc=new NodeFixture('document'),body=new NodeFixture('body'),main=new NodeFixture('main');
 const news=new NodeFixture('div'),aside=new NodeFixture('aside'),header=new NodeFixture('header');
 news.className='news';news.append('Native content');
 doc.append(body);body.append(header,main,aside);main.append(news);
 doc.body=body;doc.documentElement=body;doc.getElementById=id=>main.children.find(c=>c.id===id);
 doc.querySelector=q=>q==='main'?main:q.includes('user-login')&&login?{content:'demo'}:null;
 main.querySelector=q=>hasDashboard&&q==='#dashboard > .news'?news:null;
 doc.createElement=t=>new NodeFixture(t);doc.createElementNS=(ns,t)=>new NodeFixture(t,ns);
 doc.createTextNode=t=>Object.assign(new NodeFixture('text'),{text:t});
 const window=new NodeFixture('window');window.innerHeight=800;
 const stats={username:'demo',languages:['Rust'],topics:['cli'],stars:2,own:1,saved:0,notices:[],settings:{username:'demo',topics:['cli'],readingTime}};
 const calls=[];let onNear,onMutation,onAction,release;
 const delayed=new Promise(r=>release=r);
 const chrome={runtime:{id:'stub',getURL:s=>s,onMessage:{addListener:fn=>onAction=fn},async sendMessage(m){
   calls.push(m);let result=stats;
   if(m.type==='batch'){
     if(delay&&calls.filter(x=>x.type==='batch').length===1)await delayed;
     const id=m.exclude.length+1;
     const repo={full_name:'maker/'+m.mode+id,owner:'maker',description:'CLI',topics:['cli'],language:'Rust',stargazers_count:55,forks_count:3};
     result={stats,items:[{repo,reasons:['Active development'],feedback:{saved:m.mode==='saved'}}],hasMore:id<3};
   }
   if(m.type==='init')result={...stats,resume};
   if(m.type==='readme')result={text:'<img src=x> Preview'};
   if(m.type==='similar'||m.type==='resume'){
     const item=name=>({repo:{full_name:name,owner:'maker',topics:[],language:'Rust',stargazers_count:55,forks_count:3}});
     result={mode:'small',language:'Rust',items:[item('maker/next'),item('maker/for-you1')]};
   }
   if(m.type==='feedback')result={feedback:{[m.action]:m.value},stats};
   return {ok:true,result};
 }}};
 let clock=0,tick=null;
 doc.visibilityState='visible';doc.hasFocus=()=>true;
 const ctx={performance:{now:()=>clock},setInterval:fn=>{tick=fn;return 1;},clearInterval:()=>{tick=null;},StarflowAttention:require('../attention.js'),document:doc,window,chrome,location,console,requestAnimationFrame:fn=>fn(),setTimeout:()=>0,clearTimeout(){},
   IntersectionObserver:class{constructor(f){onNear=f;}observe(){}disconnect(){}},
   MutationObserver:class{constructor(f){onMutation=f;}observe(){}disconnect(){}}
 };
 vm.runInNewContext(source,ctx);
 const host=()=>doc.getElementById('starflow-root');
 const ui=()=>host()?.shadow;
 function advance(ms){for(let i=0;i<ms;i+=200){clock+=200;tick?.();}}
 function scroll(){
   for(const fn of window.events.wheel)fn({type:'wheel',deltaY:10,isTrusted:true});
   for(const fn of window.events.scroll)fn();
 }
 function center(){
   const node=ui().find('repo-card');
   doc.elementFromPoint=()=>host();
   ui().elementFromPoint=()=>({closest:()=>node});
   node.getBoundingClientRect=()=>({top:200,bottom:500,height:300});
 }
 return {advance,scroll,center,news,main,aside,header,doc,location,host,ui,calls,release,mutate:()=>onMutation(),near:()=>onNear([{isIntersecting:true}]),tab:v=>ui().all('nav-btn').find(b=>b.dataset.view===v).emit('click'),action:()=>onAction({type:'openFeed'},null,()=>{})};
}
test('only signed-in home pages with a dashboard can mount the feed',async()=>{
 for(const args of [{login:false},{path:'/maker/project'},{path:'/issues'},{hasDashboard:false}]){
   const f=fixture(args);await settle();assert.equal(f.host(),undefined);assert.equal(f.news.hidden,false);assert.equal(f.calls.length,0);
 }
});
test('dashboard switching preserves original nodes, global navigation and sidebars',async()=>{
 const f=fixture();await settle();
 assert.equal(f.main.children[0],f.host());assert.equal(f.news.hidden,true);
 assert.equal(f.header.hidden,false);assert.equal(f.aside.hidden,false);
 assert.equal(f.ui().all('repo-card').length,1);assert.equal(f.ui().find('launcher'),undefined);
 await f.tab('dashboard');assert.equal(f.news.hidden,false);assert.equal(f.news.textContent,'Native content');
 assert.equal(f.ui().find('feed-section').hidden,true);
 f.action();await settle();assert.equal(f.news.hidden,true);assert.equal(f.ui().find('feed-section').hidden,false);
});
test('scrolling fetches the next batch without duplicates and stops at the end',async()=>{
 const f=fixture();await settle();f.near();await settle();f.near();await settle();f.near();await settle();
 assert.deepEqual(f.ui().all('repo-card').map(n=>n.dataset.repo),['maker/for-you1','maker/for-you2','maker/for-you3']);
 assert.equal(f.calls.filter(m=>m.type==='batch').length,3);
});
test('feedback, hiding, undo, saved and inline settings are operable',async()=>{
 const f=fixture();await settle();
 await f.ui().find('liked').emit('click');assert.equal(f.ui().find('liked').attrs['aria-pressed'],'true');
 await f.ui().find('saved').emit('click');assert.equal(f.ui().find('saved').textContent,'Saved');
 await f.ui().find('hidden').emit('click');await settle();assert.equal(f.ui().find('repo-card').dataset.repo,'maker/for-you2');
 await f.ui().find('undo').emit('click');assert.equal(f.ui().find('repo-card').dataset.repo,'maker/for-you1');
 await f.tab('saved');await settle();assert.equal(f.ui().find('repo-card').dataset.repo,'maker/saved1');
 await f.ui().all('icon-btn').find(b=>b.title==='Feed settings').emit('click');assert.equal(f.ui().find('settings').hidden,false);
 await f.ui().find('settings-drawer').emit('submit');await settle();assert.equal(f.ui().find('settings').hidden,true);
});
test('Turbo cache and back navigation restore the native feed without duplicate mounts',async()=>{
 const f=fixture();await settle();
 await f.doc.emit('turbo:before-cache');f.mutate();assert.equal(f.host(),undefined);assert.equal(f.news.hidden,false);
 f.location.pathname='/maker/project';await f.doc.emit('turbo:load');assert.equal(f.host(),undefined);
 f.location.pathname='/dashboard';await f.doc.emit('turbo:render');f.mutate();f.mutate();await settle();
 assert.equal(f.main.children.length,2);assert.equal(f.news.hidden,true);assert.equal(f.ui().all('repo-card').length,1);
});
test('stale requests cannot replace a newly selected view',async()=>{
 const f=fixture({delay:true});await settle();await f.tab('saved');f.release();await settle();
 assert.equal(f.ui().all('repo-card').length,1);assert.equal(f.ui().find('repo-card').dataset.repo,'maker/saved1');
});
test('inline discovery keeps the feed stable, passes session intent and avoids duplicates',async()=>{
 const f=fixture();await settle();const ui=f.ui();
 f.near();await settle();
 const read=ui.find('readme');await read.emit('click');
 assert.equal(ui.find('preview').hidden,false);assert.equal(ui.find('excerpt').children.length,0);
 assert.equal(ui.find('excerpt').textContent,'<img src=x> Preview');
 assert.equal(f.calls.find(x=>x.type==='readme').following[0],'maker/for-you2');
 await read.emit('click');assert.equal(ui.find('preview').hidden,true);
 await read.emit('click');assert.equal(f.calls.filter(x=>x.type==='readme').length,1);
 await ui.find('similar').emit('click');
 assert.deepEqual(ui.all('repo-card').map(x=>x.dataset.repo),['maker/for-you1','maker/next','maker/for-you2']);
 await ui.find('liked').emit('click');f.near();await settle();
 const activity=f.calls.at(-1).session;
 assert.equal(activity.length,1);assert.equal(activity[0].action,'liked');
 await f.tab('saved');await settle();assert.equal(ui.find('similar'),undefined);
});
test('continue restores the prior cards and active filters only on request',async()=>{
 const f=fixture({resume:{time:1,name:'maker/next'}});await settle();const ui=f.ui();
 assert.equal(ui.find('repo-card').dataset.repo,'maker/for-you1');
 await ui.find('resume').emit('click');
 assert.equal(ui.find('repo-card').dataset.repo,'maker/next');assert.equal(ui.find('resume-bar').hidden,true);
 f.near();await settle();
 const request=f.calls.at(-1);
 assert.equal(request.mode,'small');assert.equal(request.language,'Rust');assert.equal(request.exclude.length,2);
});

const {readingTracker,centered}=require('../attention.js');
function simulate(ms,{interrupt=false,stall=false,confirm=true,switchAt=0}={}){
 const hits=[],t=readingTracker((id,n)=>hits.push([id,n]));
 t.navigate(0);t.scroll(10);
 for(let i=200;i<ms;i+=200){
   if(interrupt&&i===1800)t.reset();
   if(stall&&i>1400)continue;
   t.sample(i,switchAt&&i>=switchAt?'second':'first');
 }
 t.navigate(ms);if(confirm)t.scroll(ms+10);
 return hits;
}
test('only deliberate pauses followed by a confirmed scroll count',()=>{
 assert.deepEqual(simulate(1000),[]);
 assert.deepEqual(simulate(3000),[]);
 assert.deepEqual(simulate(3400),[['first',1]]);
 assert.deepEqual(simulate(8000),[['first',2]]);
 assert.deepEqual(simulate(8000,{confirm:false}),[]);
 assert.deepEqual(simulate(16000),[]);
 assert.deepEqual(simulate(5000,{stall:true}),[]);
 assert.deepEqual(simulate(5000,{interrupt:true}),[]);
 assert.deepEqual(simulate(4000,{switchAt:2400}),[]);
});
test('a centered card needs enough exposure, with room for an expanded README',()=>{
 assert.equal(centered({top:150,bottom:390,height:240},600),true);
 assert.equal(centered({top:-820,bottom:280,height:1100},600),false);
 assert.equal(centered({top:-220,bottom:880,height:1100},600),true);
 assert.equal(centered({top:400,bottom:600,height:200},600),false);
});
test('the Home feed sends bounded hints only for active and enabled reading',async()=>{
 for(const mode of ['active','hidden','unfocused','disabled','explicit','idle']){
   const f=fixture({readingTime:mode!=='disabled'});await settle();f.center();
   f.scroll();f.advance(1600);
   if(mode==='hidden'){f.doc.visibilityState='hidden';await f.doc.emit('visibilitychange');}
   if(mode==='unfocused')f.doc.hasFocus=()=>false;
   if(mode==='explicit')await f.ui().find('liked').emit('click');
   f.advance(mode==='idle'?15000:2600);
   f.doc.visibilityState='visible';f.doc.hasFocus=()=>true;f.scroll();f.near();await settle();
   const hints=f.calls.at(-1).reading;
   assert.equal(hints.length,mode==='active'?1:0,mode);
   if(hints.length){
     assert.equal(hints[0].repo.full_name,'maker/for-you1');
     assert.equal(hints[0].level,1);
   }
 }
});
