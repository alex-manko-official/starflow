/* MV3 worker. All GitHub requests and persistent data are owned by this worker. */
if(typeof importScripts==='function')importScripts('recommender.js');
const ext=globalThis.browser||chrome;
const firefox=ext.runtime.getURL('').startsWith('moz-extension:');
async function visitsGranted(){
  if(!firefox)return true;
  try{return (await ext.permissions.getAll()).data_collection?.includes('browsingActivity')===true;}
  catch{return false;}
}
const E=RepoEngine, DAY=864e5, HOUR=36e5, API='https://api.github.com';
const DEFAULT={username:'',topics:[],variety:'balanced',following:false,collaborative:true,visits:false,rememberPosition:true,readingTime:true};
const fresh=()=>({version:1,welcome:true,followPool:{},followTime:0,weekly:null,settings:{...DEFAULT},feedHistory:[],lastDiscovery:0,feedback:{},profile:{stars:[],own:[],time:0},pool:{},queries:{},collabTime:0,needsExpand:true,seenVisits:{},notices:[],rate:{},sourceLanguage:'en'});
let data, queue=Promise.resolve();
const get=async()=>{if(!data){let stored=(await ext.storage.local.get('rcState')).rcState;data=stored?.version===1?{...fresh(),welcome:false,...stored,settings:{...DEFAULT,...stored.settings}}:fresh();
    // Honor the previous opt-out when upgrading an existing browser profile.
    data.settings.variety=E.variety(data.settings.variety,data.settings.exploration);
    delete data.settings.exploration;
    // Refresh cached source labels once after upgrading from the previous language.
    if(stored?.version===1 && stored.sourceLanguage!=='en'){
      data.pool={};data.queries={};data.notices=[];data.collabTime=0;data.needsExpand=true;
    }}return data;};
const persist=async()=>{await ext.storage.local.set({rcState:data});};
// Never fall back to persistent storage when a mobile browser lacks session storage.
const token=async()=>ext.storage.session?String((await ext.storage.session.get('rcToken')).rcToken||''):'';
const username=(s)=>typeof s==='string'&&/^[a-z\d](?:[a-z\d-]{0,38})$/i.test(s.trim())?s.trim().toLowerCase():'';
function topics(value){return [...new Set((Array.isArray(value)?value: String(value||'').split(/[\s,]+/)).map(t=>String(t).trim().toLowerCase()).filter(t=>/^[a-z0-9][a-z0-9-]{0,49}$/.test(t)))].slice(0,12);}
function date(days){return new Date(Date.now()-days*DAY).toISOString().slice(0,10);}
function errorMessage(e){return String(e.message||e).slice(0,200);}
function note(s){if(!data.notices.includes(s))data.notices.push(s);}
class ApiError extends Error{constructor(message,status=0){super(message);this.status=status;}}
async function api(path,params={},headers={}){
  if(!path.startsWith('/')||path.startsWith('//')||path.includes('\\')||path.split('/').some(s=>s==='.'||s==='..'))throw new Error('Bad API path');
  const now=Date.now(),bucket=path.startsWith('/search/')?'search':'core',rate=data.rate[bucket]||{};
  if(rate.blockUntil>now)throw new ApiError('GitHub API rate limit reached. Try again after '+new Date(rate.blockUntil).toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit'}),429);
  const url=new URL(API+path);for(const [k,v] of Object.entries(params))url.searchParams.set(k,String(v));
  const auth=await token();
  let response;try {response=await fetch(url,{headers:{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',...(auth?{Authorization:'Bearer '+auth}:{}),...headers},signal:AbortSignal.timeout(14000),credentials:'omit',redirect:'error'});}catch(e){throw new ApiError('Cannot reach GitHub. Check your internet connection.',0);}
  const remain=response.headers.get('x-ratelimit-remaining'),reset=Number(response.headers.get('x-ratelimit-reset'))*1000;
  data.rate[bucket]={remaining:remain===null?null:Number(remain),reset};
  if(response.status===429||response.status===403){const retry=Number(response.headers.get('retry-after'))*1000;data.rate[bucket].blockUntil=retry?now+retry:remain==='0'&&reset>now?reset+1000:now+60000;throw new ApiError('GitHub is limiting requests. Wait a moment and try again.',response.status);}
  if(!response.ok)throw new ApiError(response.status===401?'Invalid GitHub token. Check your settings.':response.status===404?'GitHub could not find this profile or resource.':'GitHub API error ('+response.status+').',response.status);
  if(remain==='0'&&reset>now)data.rate[bucket].blockUntil=reset+1000;
  if(headers.Accept==='application/vnd.github.html+json'){
    if(Number(response.headers.get('content-length'))>2*1024*1024)throw new Error('README exceeds 2 MiB. Open it on GitHub.');
    const body=await response.text();
    if(body.length>2*1024*1024)throw new Error('README exceeds 2 MiB. Open it on GitHub.');
    if(body.trimStart().startsWith('{'))return JSON.parse(body);
    return body;
  }
  return response.json();
}
const previews=new Map();
function knownRepo(id){
  const k=String(id||'').toLowerCase();
  if(!/^[a-z0-9-]+\/[\w.-]+$/.test(k)||/\/\.{1,2}$/.test(k))return null;
  const r=data.pool[k]?.repo||data.followPool[k]?.repo||data.feedback[k]?.repo;
  return r&&!r.private&&!r.archived&&!r.disabled&&!r.fork&&E.key(r)===k?r:null;
}
async function preview(r){
  const k=E.key(r),cached=previews.get(k);
  if(cached&&Date.now()-cached.time<30*60000)return cached.value;
  let file;
  try{file=await api('/repos/'+k+'/readme',{},{Accept:'application/vnd.github.html+json'});}
  catch(e){if(e.status===404)throw new Error('No README found.');throw e;}
  let value;
  if(typeof file==='string'&&file.trim()){
    value={html:file};
  }else if(file?.encoding==='base64'&&file.content){
    // Compatibility with old API fixtures and proxies that return JSON.
    const bytes=Uint8Array.from(atob(file.content.replace(/\s/g,'')),c=>c.charCodeAt(0));
    const text=new TextDecoder().decode(bytes).replace(/<[^<>\n]{1,2048}>/g,'')
      .replace(/\[([^\]\n]*)\]\([^)]*\)/g,'$1').replace(/^#{1,6}\s+/gm,'').trim();
    value={text:text.length>2400?text.slice(0,2400)+'…':text};
  }else throw new Error('No README found.');
  previews.delete(k);
  previews.set(k,{time:Date.now(),value,size:(value.html||value.text).length});
  let total=0;
  for(const [key,entry] of [...previews].reverse()){
    total+=entry.size;
    if(total>4*1024*1024||Date.now()-entry.time>=30*60000)previews.delete(key);
  }
  while(previews.size>24)previews.delete(previews.keys().next().value);
  return value;
}
function currentPosition(){
  const pos=data.position;
  if(!pos)return null;
  if(Date.now()-pos.time>7*DAY||!knownRepo(pos.keys[0])||data.feedback[pos.keys[0]]?.hidden){
    delete data.position;return null;
  }
  return pos;
}
function remember(r,msg){
  if(!data.settings.rememberPosition||['saved','weekly'].includes(msg.mode)||data.feedback[E.key(r)]?.hidden)return;
  const following=Array.isArray(msg.following)?msg.following.slice(0,11).filter(k=>knownRepo(k)):[];
  data.position={time:Date.now(),keys:[...new Set([E.key(r),...following])],
    language:String(msg.language||'').slice(0,60),mode:['small','new','trending'].includes(msg.mode)?msg.mode:'for-you'};
}
function restore(msg){
  const pos=currentPosition();
  if(!pos||pos.time!==msg.time)throw new Error('This position is no longer available.');
  const excluded=recommendationProfile().excluded;
  const items=pos.keys.flatMap(k=>{
    const repo=knownRepo(k);
    if(!repo||excluded.has(k))return [];
    return [{repo,reasons:['From your previous visit'],
      explanation:['You resumed a previous feed on this device. The original order is preserved.'],feedback:feedbackView(k)}];
  });
  return {mode:pos.mode,language:pos.language,items};
}
async function similar(msg,r){
  const p=E.profile([r],[]);
  for(const k of recommendationProfile().excluded)p.excluded.add(k);
  const mode=['small','new','trending'].includes(msg.mode)?msg.mode:'for-you';
  const language=String(msg.language||'').slice(0,60);
  const opts={mode,language,limit:3,exclude:msg.exclude||[],relatedTo:r,history:data.feedHistory};
  const draw=()=>E.rank(candidates(),p,opts);
  let rows=draw();
  if(rows.length<3&&(data.rate.search?.blockUntil||0)<=Date.now()){
    await expand(p,mode,language,1);rows=draw();
  }
  if(rows.length)data.feedHistory=[{time:Date.now(),first:false,mode,language,keys:rows.map(x=>E.key(x.repo))},...data.feedHistory].slice(0,20);
  return {items:rows.map(x=>({repo:x.repo,reasons:['Similar to '+r.full_name],
    explanation:['You asked for more projects like '+r.full_name+'.',x.components.topical>0?
      'Shared topics · '+x.repo.topics.filter(t=>r.topics.includes(t)).slice(0,3).join(', '):
      'The project names, descriptions or topics contain similar terms.'],feedback:feedbackView(E.key(x.repo))}))};
}
function resetProfile({clearFeedback=true}={}){
  data.profile={stars:[],own:[],time:0};data.pool={};data.queries={};data.collabTime=0;data.needsExpand=true;data.seenVisits={};data.notices=[];
  data.feedHistory=[];data.lastDiscovery=0;data.weekly=null;data.followPool={};data.followTime=0;delete data.position;previews.clear();
  if(clearFeedback)data.feedback={};
}
function recommendationProfile(){return E.profile(data.profile.stars,data.profile.own,data.feedback,data.settings.topics);}
async function syncProfile(force=false){
  if(!data.settings.username)return;
  if(!force&&Date.now()-data.profile.time<6*HOUR)return;
  const u=data.settings.username,stars=[],own=[];
  try {
    let path='/users/'+encodeURIComponent(u)+'/starred';
    if(await token()){try{const me=await api('/user');if(me.login?.toLowerCase()===u)path='/user/starred';}catch(e){note(errorMessage(e));if(e.status===401)throw e;}}
    const pages=(await token())?5:3;
    for(let page=1;page<=pages;page++){
      const rows=await api(path,{per_page:100,page,sort:'created',direction:'desc'},{Accept:'application/vnd.github.star+json'});
      if(!Array.isArray(rows))break;
      for(const row of rows){const r=E.normalize({...row.repo||row,starred_at:row.starred_at});if(r&&!r.private)stars.push(r);}
      if(rows.length<100)break;
    }
    try{const rows=await api('/users/'+encodeURIComponent(u)+'/repos',{per_page:100,sort:'pushed',direction:'desc',type:'owner'});for(const row of rows||[]){const r=E.normalize(row);if(r&&!r.private&&!r.fork)own.push(r);}}catch(e){note(errorMessage(e));}
    data.profile={stars,own,time:Date.now()};
    if(!stars.length&&!own.length)note('No public stars or projects found. Check your username or add topics.');
  }catch(e){note(errorMessage(e));if(stars.length)data.profile.stars=stars;data.profile.time=Date.now()-5*HOUR-50*60000;}
}
function searchSpecs(p,mode,language){
  const base='fork:false archived:false is:public',lang=language?' language:'+JSON.stringify(language):'',active=' pushed:>'+date(365);
  const specs=[];
  const add=(q,sort='stars',source='GitHub search')=>{if(!specs.some(x=>x.q===q&&x.sort===sort))specs.push({q,sort,source});};
  if(mode==='trending'){
    const fresh=' created:>'+date(90)+' pushed:>'+date(30)+' stars:>9';
    for(const t of p.topTopics.slice(0,2))add(base+' topic:'+t+fresh+lang,'stars','Topic '+t);
    if(!language&&p.topLanguages.length)add(base+' language:'+JSON.stringify(p.topLanguages[0])+fresh,'stars','Language '+p.topLanguages[0]);
    add(base+fresh+lang,'stars','Trending');
    add(base+fresh+lang,'updated','Rising');
    return specs;
  }
  if(mode==='for-you'&&!p.topTopics.length&&!p.topLanguages.length){
    const interests=['developer-tools','cli','web-development','machine-learning','self-hosted','productivity','game-development'];
    const topic=interests[Math.floor(Date.now()/DAY)%interests.length];
    add(base+' topic:'+topic+' stars:>30 pushed:>'+date(60)+lang,'stars','Daily discovery');
    add(base+' created:>'+date(90)+' stars:>20 pushed:>'+date(30)+lang,'stars','Recent launches');
    add(base+' stars:>100 pushed:>'+date(30)+lang,'stars','Active projects');
    return specs;
  }
  if(mode==='small'){
    const range=' stars:5..1000 pushed:>'+date(60);
    for(const t of p.topTopics.slice(0,3))add(base+' topic:'+t+range+lang,'updated','Topic '+t);
    add(base+range+' created:>'+date(120)+lang,'stars','Early traction');
    add(base+range+lang,'updated','Active small projects');
    return specs;
  }
  if(mode==='for-you'&&data.settings.variety!=='focused'&&p.topTopics.length){
    const graph=E.interestGraph(p,Object.values(data.pool));
    const [adjacent]=[...graph.values()].sort((a,b)=>b.weight-a.weight);
    if(adjacent)add(base+' topic:'+adjacent.topic+' stars:>10 pushed:>'+date(60)+lang,'stars','Adjacent topics');
  }
  let special=mode==='new'?' created:>'+date(365)+' stars:>4':' stars:>20';
  const topicCount=mode==='for-you'?Math.max(5,data.settings.topics.length):5;
  for(const t of p.topTopics.slice(0,topicCount))add(base+' topic:'+t+special+active+lang,'stars','Topic '+t);
  if(!language)for(const l of p.topLanguages.slice(0,3))add(base+' language:'+JSON.stringify(l)+special+active,'stars','Language '+l);
  add(base+special+active+lang,'stars','Active projects');
  if(mode==='for-you')add(base+' created:>'+date(180)+' stars:>15'+active+lang,'stars','New projects');
  add(base+special+active+lang,'updated','Recently updated');
  return specs;
}
async function expand(p,mode,language,maxPages){
  const specs=searchSpecs(p,mode,language);
  // Interleave channels rather than consuming all pages from a single query.
  let attempts=0,added=0;
  while(attempts<maxPages){
    const choices=specs.map(s=>({...s,k:s.q+'|'+s.sort})).filter(s=>!data.queries[s.k]?.done);
    if(!choices.length)break;
    // Rotate tied searches within a source type, preserving topic priority.
    const priority=s=>mode==='for-you'&&s.source.startsWith('Topic ')&&data.settings.topics.includes(s.source.slice(6))?-2:
      s.source==='Adjacent topics'||s.source==='Early traction'?-1:s.source.startsWith('Topic ')?0:s.source.startsWith('Language ')?1:2;
    for(const choice of choices)choice.tie=Math.random();
    choices.sort((a,b)=>(data.queries[a.k]?.page||0)-(data.queries[b.k]?.page||0)
      ||priority(a)-priority(b)||a.tie-b.tie);
    const s=choices[0],page=(data.queries[s.k]?.page||0)+1;
    attempts++;
    try{const result=await api('/search/repositories',{q:s.q,sort:s.sort,order:'desc',per_page:40,page});
      const items=Array.isArray(result.items)?result.items:[];E.merge(data.pool,items,s.source);added+=items.length;
      data.queries[s.k]={page,done:items.length<40||page>=Math.min(25,Math.ceil((result.total_count||0)/40)),time:Date.now()};
      if(result.incomplete_results)note('GitHub returned partial search results. The feed shows the available matches.');
    }catch(e){note(errorMessage(e));if(e.status===422){data.queries[s.k]={page,done:true,time:Date.now()};continue;}break;}
  }
  if(Object.keys(data.pool).length>2600){const entries=Object.entries(data.pool);data.pool=Object.fromEntries(entries.slice(-2200));}
  return added;
}
async function collaborative(p){
  if(!data.settings.collaborative||Date.now()-data.collabTime<DAY)return;
  const seeds=data.profile.stars.filter(r=>r.stargazers_count>=15&&r.stargazers_count<=30000).slice(0,2);
  if(!seeds.length){data.collabTime=Date.now();return;}
  const neighbors=new Map(),mine=new Set(data.profile.stars.map(E.key));
  try{
    for(const s of seeds){const users=await api('/repos/'+s.full_name.split('/').map(encodeURIComponent).join('/')+'/stargazers',{per_page:30});
      for(const user of users||[]){const login=username(user.login);if(login&&login!==data.settings.username)neighbors.set(login,(neighbors.get(login)||0)+1);}}
    const ordered=[...neighbors].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,3);
    const aggregate=new Map();
    for(const [u] of ordered){const rows=await api('/users/'+encodeURIComponent(u)+'/starred',{per_page:100,sort:'created',direction:'desc'});const repos=(rows||[]).map(E.normalize).filter(Boolean);
      const overlap=repos.filter(r=>mine.has(E.key(r))).length;if(!overlap)continue;
      const weight=E.clamp(overlap/Math.sqrt(Math.max(1,mine.size)*Math.max(1,repos.length))*5);
      for(const r of repos){if(mine.has(E.key(r)))continue;const k=E.key(r),old=aggregate.get(k);aggregate.set(k,{r,co:1-(1-(old?.co||0))*(1-weight)});}
    }
    for(const {r,co} of aggregate.values())E.merge(data.pool,[r],'Shared stars',co);
    data.collabTime=Date.now();
  }catch(e){note(errorMessage(e));data.collabTime=Date.now()-DAY+HOUR;}
}
async function syncFollowing(){
  const {username:u,following}=data.settings;
  if(!following||!u||Date.now()-data.followTime<DAY)return false;
  try{
    const list=await api('/users/'+u+'/following',{per_page:100});
    const names=[...new Set(list.map(x=>username(x.login)).filter(n=>n&&n!==u))];
    const pool={};
    for(let i=0;i<Math.min(3,names.length);i++){
      const name=names[(Math.floor(Date.now()/DAY)*3+i)%names.length];
      const stars=await api('/users/'+name+'/starred',{per_page:30,sort:'created',direction:'desc'});
      E.merge(pool,stars,'Following');
    }
    data.followPool=pool;data.followTime=Date.now();return true;
  }catch(e){note(errorMessage(e));data.followTime=Date.now()-DAY+HOUR;return false;}
}
function candidates(){
  if(!data.settings.following)return Object.values(data.pool);
  const combined={...data.pool};
  for(const [key,c] of Object.entries(data.followPool)){
    combined[key]={...combined[key]||c,followed:true};
  }
  return Object.values(combined);
}
function weekStart(now){
  const day=Math.floor(now/DAY);
  return (day-(day+3)%7)*DAY; // Monday at 00:00 UTC
}
function rememberBatch(rows,first,mode,language){
  if(rows.length)data.feedHistory=[{time:Date.now(),first,mode,language,keys:rows.map(r=>E.key(r.repo))},...data.feedHistory].slice(0,20);
}
function cards(rows){return rows.map(r=>({...r,feedback:feedbackView(E.key(r.repo))}));}
function cachedFeed(){
  cleanup();
  const pool=candidates();
  if(!pool.length)return [];
  const rows=E.rank(pool.slice(-180),recommendationProfile(),{mode:'for-you',limit:12,history:data.feedHistory,variety:data.settings.variety,requireMatch:true});
  rememberBatch(rows,true,'for-you','');
  return cards(rows);
}
function weeklyFeed(p,language){
  const rows=[];
  for(const k of data.weekly.keys){
    const repo=knownRepo(k);
    if(repo&&!p.excluded.has(k)&&(!language||repo.language===language))rows.push({repo,reasons:['Your weekly pick'],
      explanation:['Selected from your For you feed when you first opened Weekly picks this week.','The list refreshes on Monday at 00:00 UTC.']});
  }
  return {items:cards(rows),hasMore:false,stats:stats()};
}
function stats(){const p=recommendationProfile();return {username:data.settings.username,stars:data.profile.stars.length,own:data.profile.own.length,topics:p.topTopics,languages:p.topLanguages,signals:p.signalCount,pool:Object.keys(data.pool).length,saved:Object.values(data.feedback).filter(x=>x.saved).length,settings:data.settings,rate:data.rate,notices:data.notices.slice(-4),profileTime:data.profile.time};}
function cleanup(){
  const now=Date.now();if(data.weekly?.start!==weekStart(now))data.weekly=null;data.feedHistory=E.recentHistory(data.feedHistory,now);
  for(const [k,v] of Object.entries(data.queries))if(now-v.time>DAY)delete data.queries[k];
  for(const [k,v] of Object.entries(data.seenVisits))if(now-v>7*DAY)delete data.seenVisits[k];
  for(const [k,f] of Object.entries(data.feedback)){
    if(now-(f.activityTime||f.time)>=30*DAY){
      delete f.opened;delete f.visited;delete f.activityTime;
      if(!f.saved&&!f.liked&&!f.hidden)delete data.feedback[k];
    }
  }
  const feedback=Object.entries(data.feedback);if(feedback.length>1800){for(const [k] of feedback.filter(([,v])=>!v.saved&&!v.liked&&!v.hidden).sort((a,b)=>a[1].time-b[1].time).slice(0,feedback.length-1500))delete data.feedback[k];}
}
function feedbackView(k){const f=data.feedback[k]||{};return {liked:!!f.liked,saved:!!f.saved,hidden:!!f.hidden};}
// One provisional page per worker. No network, writes, or impressions until
// the tab requests this exact context. A worker restart just drops the page.
let prepared=null;
function dropPrepared(){prepared=null;}
function contextKey(msg){
  return JSON.stringify([msg.mode,msg.language,msg.exclude,msg.session,msg.reading]);
}
function rankOptions(msg,mode,language,exclude,now,limit){
  return {mode,language,exclude,limit,history:data.feedHistory,session:msg.session,
    variety:data.settings.variety,reading:data.settings.readingTime?msg.reading:[],requireMatch:true,now};
}
function prepare(msg){
  if(!['for-you','small','new','trending'].includes(msg.mode)||!Array.isArray(msg.exclude)||
    !msg.exclude.length||data.needsExpand||Object.keys(data.pool).length<24)return {ready:false};
  const now=Date.now(),language=String(msg.language||'').slice(0,60);
  const result=E.recommend(candidates(),recommendationProfile(),rankOptions(msg,msg.mode,language,msg.exclude,now,12));
  if(result.available<24)return {ready:false};
  // Keep only the matching context in worker memory for a single short window.
  prepared={key:contextKey(msg),result,time:now};
  const page=prepared;
  const timer=setTimeout(()=>{if(prepared===page)dropPrepared();},20000);
  timer.unref?.();
  return {ready:true};
}
async function batch(msg){
  const page=prepared;prepared=null;
  data.notices=[];cleanup();
  const weekly=msg.mode==='weekly';
  const mode=['for-you','new','small','saved','trending'].includes(msg.mode)?msg.mode:'for-you';
  const filter=typeof msg.language==='string'?msg.language.slice(0,60):'';
  const language=weekly?'':filter;
  const exclude=Array.isArray(msg.exclude)?msg.exclude.filter(x=>typeof x==='string'):[];
  if(mode==='saved'){
    const rows=Object.values(data.feedback).filter(x=>x.saved&&!exclude.includes(E.key(x.repo))&&(!language||x.repo.language===language)).sort((a,b)=>b.time-a.time);
    return {items:rows.slice(0,12).map(f=>({repo:f.repo,reasons:['Saved to your collection'],feedback:feedbackView(E.key(f.repo)),components:{}})),hasMore:rows.length>12,stats:stats()};
  }
  // The refresh button redraws locally. Avoid exhausting the API budget when
  // someone tries several mixes consecutively.
  const now=Date.now();
  const canReuse=page&&!msg.force&&now-page.time<20000&&page.key===contextKey(msg)
    &&(!data.settings.username||now-data.profile.time<6*HOUR)
    &&(!data.settings.following||now-data.followTime<DAY);
  await syncProfile(!!msg.force&&now-data.profile.time>5*60000);
  const p=recommendationProfile();
  if(weekly&&data.weekly)return weeklyFeed(p,filter);
  await syncFollowing();
  const opts=rankOptions(msg,mode,language,exclude,now,weekly?7:12);
  const draw=()=>E.recommend(candidates(),p,opts);
  let result=canReuse?page.result:draw();
  const first=exclude.length===0;
  const refill=first&&result.freshMatches<12&&now-data.lastDiscovery>=60000;
  const canExpand=(data.rate.search?.blockUntil||0)<=now;
  let changed=false;
  const discover=['small','trending'].includes(mode)&&first&&!searchSpecs(p,mode,language).some(s=>data.queries[s.q+'|'+s.sort]);
  if(canExpand&&(data.needsExpand||result.available<24||refill||discover)){
    const pages=data.needsExpand||result.available<12?3:1;
    changed=(await expand(p,mode,language,pages))>0;
    data.lastDiscovery=now;
    data.needsExpand=false;
  }else if(!canExpand&&result.available===0){
    note('GitHub API rate limit reached. Try again after '+new Date(data.rate.search.blockUntil).toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit'}));
  }
  if(mode==='for-you'&&data.settings.collaborative&&now-data.collabTime>=DAY){
    await collaborative(p);changed=true;
  }
  if(changed)result=draw();
  const {rows,available}=result;
  rememberBatch(rows,first,weekly?'weekly':mode,language);
  if(weekly&&rows.length){
    data.weekly={start:weekStart(now),keys:rows.map(x=>E.key(x.repo))};
    return weeklyFeed(p,filter);
  }
  const specs=searchSpecs(p,mode,language);
  const canSearch=specs.some(s=>!data.queries[s.q+'|'+s.sort]?.done);
  const blocked=(data.rate.search?.blockUntil||0)>Date.now();
  if(!rows.length&&canSearch&&!blocked&&!data.notices.length){
    note('No more close matches in this batch. Try another search or adjust your topics.');
  }
  return {items:cards(rows),prefetched:!!canReuse&&!changed,
    hasMore:available>rows.length||(canSearch&&!blocked&&rows.length>0),stats:stats(),
    retry:blocked||(!rows.length&&data.notices.length>0)};
}
async function handle(msg,sender){
  await get();const fromOptions=sender.url?.split(/[?#]/)[0]===ext.runtime.getURL('options.html');
  if(!msg||typeof msg.type!=='string')throw new Error('Invalid message');
  if(msg.type!=='batch')dropPrepared();
  if(data.settings.visits&&['init','visit','options'].includes(msg.type)&&!(await visitsGranted()))data.settings.visits=false;
  if(!fromOptions&&data.account&&'account' in msg&&username(msg.account)!==data.account&&msg.type!=='init'){
    throw new Error('GitHub account changed. Reload this tab or use a separate browser profile.');
  }
  switch(msg.type){
    case 'prepare':return prepare(msg);
    case 'init':{
      const detected=username(msg.detected);
      if(msg.home){
        if(data.account&&data.account!==detected)return {accountChanged:true,cached:[]};
        if(!data.account&&detected)data.account=detected;
      }
      if(!data.settings.username&&detected)data.settings.username=detected;
      const pos=currentPosition();
      const cached=msg.home&&detected&&detected===data.settings.username?cachedFeed():[];
      return {...stats(),cached,welcome:data.welcome,resume:pos?{time:pos.time,name:knownRepo(pos.keys[0]).full_name}:null};}
    case 'warm':{
      if(username(msg.detected)!==data.settings.username)return {};
      data.notices=[];cleanup();await syncProfile();await syncFollowing();
      if(Date.now()-data.lastDiscovery>6*HOUR&&(data.rate.search?.blockUntil||0)<=Date.now()){
        await expand(recommendationProfile(),'for-you','',1);
        data.lastDiscovery=Date.now();
      }
      return stats();
    }
    case 'settings':{
      if(msg.settings?.visits===true&&!(await visitsGranted()))throw new Error('Allow browsing activity in Firefox extension settings before enabling repository visits.');
      const next=msg.settings||{},u=username(next.username??data.settings.username);
      if(next.username?.trim()&&!u)throw new Error('Enter a valid GitHub username.');
      if(u!==data.settings.username){resetProfile();data.settings.username=u;if(fromOptions)delete data.account;}
      const variety=typeof next.exploration==='boolean'?E.variety(undefined,next.exploration):next.variety;
      if(typeof variety==='string'&&E.variety(variety)===variety&&variety!==data.settings.variety){
        data.settings.variety=variety;data.weekly=null;data.needsExpand=true;
      }
      if(next.welcome===false)data.welcome=false;
      if(typeof next.following==='boolean'&&next.following!==data.settings.following){
        data.settings.following=next.following;data.followPool={};data.followTime=0;data.weekly=null;
      }
      if(next.topics!==undefined){const t=topics(next.topics);if(t.join(',')!==data.settings.topics.join(',')){data.needsExpand=true;data.weekly=null;}data.settings.topics=t;}
      if(typeof next.collaborative==='boolean'&&next.collaborative!==data.settings.collaborative){data.weekly=null;data.settings.collaborative=next.collaborative;data.collabTime=0;data.needsExpand=true;if(!next.collaborative){for(const [k,c] of Object.entries(data.pool)){c.sources=c.sources.filter(x=>x!=='Shared stars');c.co=0;if(!c.sources.length)delete data.pool[k];}}}
      if(typeof next.readingTime==='boolean')data.settings.readingTime=next.readingTime;
      if(typeof next.rememberPosition==='boolean'){
        data.settings.rememberPosition=next.rememberPosition;
        if(!next.rememberPosition)delete data.position;
      }
      if(typeof next.visits==='boolean')data.settings.visits=next.visits;
      return stats();
    }
    case 'batch':return batch(msg);
    case 'resume':return restore(msg);
    case 'dismiss':if(data.position?.time===msg.time)delete data.position;return {};
    case 'similar':
    case 'readme':{
      const r=knownRepo(msg.id);
      if(!r)throw new Error('This project is no longer in the feed cache.');
      if(msg.type==='similar')return similar(msg,r);
      const document=await preview(r);
      remember(r,msg);
      return document;
    }
    case 'feedback':{
      const r=E.normalize(msg.repo),action=msg.action;if(!r||r.private||!['liked','saved','hidden','opened'].includes(action))throw new Error('Invalid feedback.');
      const k=E.key(r);const f=data.feedback[k]||{repo:r};
      if(!f.preferenceTime)f.preferenceTime=f.time||Date.now();
      if(!f.activityTime)f.activityTime=f.time||Date.now();
      if(action==='opened')f.activityTime=Date.now();else f.preferenceTime=Date.now();
      f[action]=typeof msg.value==='boolean'?msg.value:!f[action];f.repo=r;f.time=Date.now();data.feedback[k]=f;
      if(action==='opened'&&f.opened)remember(r,msg);
      if(f.hidden&&data.position?.keys[0]===k)delete data.position;
      if(!f.liked&&!f.saved&&!f.hidden&&!f.opened&&!f.visited)delete data.feedback[k];return {feedback:feedbackView(k),stats:stats()};
    }
    case 'visit':{
      if(!data.settings.visits||('account' in msg&&!username(msg.account)))return {};
      const name=String(msg.repo||'');if(!/^[a-z0-9-]+\/[\w.-]+$/i.test(name)||/\/\.{1,2}$/.test(name))return {};
      const k=name.toLowerCase();
      if(data.seenVisits[k]&&Date.now()-data.seenVisits[k]<DAY)return {};
      data.seenVisits[k]=Date.now();
      try{const r=data.pool[k]?.repo||E.normalize(await api('/repos/'+name.split('/').map(encodeURIComponent).join('/')));if(r&&!r.private){const f=data.feedback[k]||{repo:r};f.preferenceTime??=f.time||Date.now();f.visited=true;f.time=f.activityTime=Date.now();data.feedback[k]=f;}}catch{}
      return {};
    }
    case 'options':if(fromOptions)return {...stats(),hasToken:!!await token(),canStoreToken:!!ext.storage.session};break;
    case 'token':if(fromOptions){
      const t=String(msg.token||'').trim();if(t.length>512)throw new Error('Invalid token.');
      if(t&&!ext.storage.session)throw new Error('Session storage is unavailable. Use Starflow without a token.');
      if(t){const res=await fetch(API+'/user',{headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+t},credentials:'omit',redirect:'error',signal:AbortSignal.timeout(12000)});if(!res.ok)throw new Error('GitHub rejected the token ('+res.status+').');await ext.storage.session.set({rcToken:t});}
      else await ext.storage.session?.remove('rcToken');
      data.rate={};data.profile.time=0;return {...stats(),hasToken:!!t};
    }break;
    case 'reset':if(fromOptions){const s=data.settings;data=fresh();previews.clear();data.settings=s;return stats();}break;
    case 'openOptions':
      try{await ext.runtime.openOptionsPage();}
      catch{await ext.tabs.create({url:ext.runtime.getURL('options.html')});}
      return {};
  }
  throw new Error('Unknown command.');
}
if(firefox)ext.permissions?.onRemoved?.addListener(removed=>{
  if(!removed.data_collection?.includes('browsingActivity'))return;
  queue=queue.then(async()=>{await get();data.settings.visits=false;dropPrepared();await persist();}).catch(()=>{});
});
ext.runtime.onMessage.addListener((message,sender,sendResponse)=>{
  if(sender.id!==ext.runtime.id)return false;
  queue=queue.then(async()=>{try{const result=await handle(message,sender);if(message.type!=='prepare')await persist();sendResponse({ok:true,result});}catch(e){try{if(data)await persist();}catch{}sendResponse({ok:false,error:errorMessage(e)});}});
  return true;
});
ext.action?.onClicked?.addListener(async tab=>{
  const home='https://github.com/';
  if(tab.url && /^https:\/\/github\.com\/(dashboard\/?)?([?#].*)?$/.test(tab.url)){
    try{
      const answer=await ext.tabs.sendMessage(tab.id,{type:'openFeed'});
      if(answer?.mounted)return;
    }catch{}
    await ext.tabs.reload(tab.id);
  }else await ext.tabs.create({url:home});
});
ext.runtime.onInstalled.addListener(()=>{ext.storage.local.setAccessLevel?.({accessLevel:'TRUSTED_CONTEXTS'}).catch(()=>{});});
