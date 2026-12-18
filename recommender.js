/* RepoCurrent's pure recommendation engine. No network or browser dependencies. */
(function(root) {
'use strict';
const DAY = 864e5;
const clamp = (n,l=0,h=1)=>Math.max(l,Math.min(h,n));
const age = (value, now=Date.now())=>Math.max(0,(now-(Date.parse(value)||0))/DAY);
const key = r => String(r?.full_name||'').toLowerCase();
const count = x => Math.max(0,Number(x)||0);
const string = (x,n=500)=>typeof x==='string'?x.slice(0,n):'';
const stop=new Set('a an and are as at be by for from in is it of on or that the this to with you your tool tools library open source project using use based simple powerful modern framework system application app repository github code support free software'.split(' '));
function normalize(r) {
  if(!r || !/^[\w.-]+\/[\w.-]+$/.test(r.full_name||'')) return null;
  const full_name=string(r.full_name,220);
  return {id: String(r.id||full_name),full_name,description:string(r.description,700),
    language:string(r.language,60),topics:Array.isArray(r.topics)?r.topics.filter(x=>typeof x==='string').slice(0,30).map(x=>x.toLowerCase().slice(0,60)):[],
    stargazers_count:count(r.stargazers_count),forks_count:count(r.forks_count),
    created_at:string(r.created_at,40),pushed_at:string(r.pushed_at,40),updated_at:string(r.updated_at,40),
    license:string(r.license?.spdx_id||r.license,50),archived:!!r.archived,disabled:!!r.disabled,fork:!!r.fork,private:!!r.private,
    owner:full_name.split('/')[0],starred_at:string(r.starred_at,40)};
}
function terms(r) {
  const match=(s)=>String(s||'').toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}+#.]{1,39}/gu)||[];
  const result=new Map();
  const add=(word,w)=>{if(!stop.has(word))result.set(word,(result.get(word)||0)+w);};
  for(const t of match(r.full_name.split('/')[1]?.replace(/[-_]/g,' ')))add(t,2);
  for(const t of match(r.description))add(t,1);
  for(const topic of r.topics){add('topic:'+topic,4);for(const t of match(topic.replace(/-/g,' ')))add(t,1.4);}
  if(r.language)add('lang:'+r.language.toLowerCase(),2.5);
  return result;
}
function vec(terms,idf){const out=new Map();let norm=0;for(const [k,v] of terms){const n=Math.sign(v)*Math.log1p(Math.abs(v))*(idf.get(k)||1);out.set(k,n);norm+=n*n;} norm=Math.sqrt(norm)||1;for(const [k,v] of out)out.set(k,v/norm);return out;}
function dot(a,b){let s=0;for(const [k,v] of a)s+=v*(b.get(k)||0);return clamp(s,-1,1);}
function top(map,n=8){return [...map.entries()].filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,n);}
function feedbackWeight(rec,now=Date.now()){
  const decay=Math.exp(-Math.max(0,(now-(rec.time||now))/DAY)/150);
  return decay*((rec.liked?3.5:0)+(rec.saved?2.3:0)+(rec.opened?0.65:0)+(rec.visited?0.35:0)-(rec.hidden?5:0));
}
function profile(seeds,own,feedback={},topics=[],now=Date.now()){
  const docs=[],langs=new Map(),tags=new Map(),excluded=new Set();
  function add(r,w){if(!r||!w)return;docs.push({r,w});if(r.language)langs.set(r.language,(langs.get(r.language)||0)+w);for(const t of r.topics)tags.set(t,(tags.get(t)||0)+w);}
  for(const r of seeds){excluded.add(key(r));add(r,r.starred_at?0.45+1.25*Math.exp(-age(r.starred_at,now)/365):1);}
  for(const r of own){excluded.add(key(r));add(r,1.1);}
  for(const rec of Object.values(feedback)){if(rec?.repo){add(rec.repo,feedbackWeight(rec,now));if(rec.hidden)excluded.add(key(rec.repo));}}
  for(const t of topics){const pseudo=normalize({full_name:'interests/'+t,topics:[t],description:t});if(pseudo)add(pseudo,4);}
  return {docs,langs,tags,excluded,topLanguages:top(langs,5).map(x=>x[0]),topTopics:top(tags,8).map(x=>x[0]),signalCount:seeds.length+own.length+Object.keys(feedback).length+topics.length};
}
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0)/4294967296;}
function rank(candidates,p,options={}){
  const now=options.now??Date.now(),mode=options.mode||'for-you',limit=options.limit||16;
  const excludes=new Set((options.exclude||[]).map(x=>String(x).toLowerCase()));
  const unique=new Map();
  for(const c of candidates){const r=c.repo||c;const k=key(r);if(!k||p.excluded.has(k)||excludes.has(k)||r.private||r.archived||r.disabled||r.fork)continue;
    if(options.language&&r.language.toLowerCase()!==options.language.toLowerCase())continue;
    if(mode==='small'&&(r.stargazers_count<5||r.stargazers_count>1000))continue;
    if(mode==='new'&&age(r.created_at,now)>365)continue;
    if(!unique.has(k))unique.set(k,{repo:r,co:clamp(c.co||0),sources:c.sources||[]});
  }
  const pool=[...unique.values()];
  const df=new Map();let n=0;
  for(const r of [...p.docs.map(x=>x.r),...pool.map(x=>x.repo)]){n++;for(const t of terms(r).keys())df.set(t,(df.get(t)||0)+1);}
  const idf=new Map([...df].map(([t,d])=>[t,Math.log((1+n)/(1+d))+1]));
  const centroid=new Map();let weightSum=0;
  const positive=p.docs.filter(x=>x.w>0);const negative=p.docs.filter(x=>x.w<0);
  for(const {r,w} of positive){weightSum+=w;for(const [t,v] of vec(terms(r),idf))centroid.set(t,(centroid.get(t)||0)+v*w);}
  let norm=Math.sqrt([...centroid.values()].reduce((s,v)=>s+v*v,0))||1;for(const [t,v] of centroid)centroid.set(t,v/norm);
  const negatives=negative.slice(-80).map(x=>({v:vec(terms(x.r),idf),w:Math.abs(x.w)}));
  const tagMax=Math.max(1,...p.tags.values()),langMax=Math.max(1,...p.langs.values());
  const scored=pool.map(c=>{
    const r=c.repo,v=vec(terms(r),idf);
    const semantic=Math.max(0,dot(v,centroid));
    const matched=r.topics.filter(t=>(p.tags.get(t)||0)>0).sort((a,b)=>p.tags.get(b)-p.tags.get(a));
    const topical=clamp(matched.slice(0,3).reduce((s,t)=>s+(p.tags.get(t)||0)/tagMax,0)/1.7);
    const language=clamp((p.langs.get(r.language)||0)/langMax);
    const relevance=clamp(.62*semantic+.23*topical+.15*language);
    const active=Math.exp(-age(r.pushed_at||r.updated_at,now)/180);
    const popularity=clamp(Math.log1p(r.stargazers_count)/Math.log(20001));
    const freshness=Math.exp(-age(r.created_at,now)/365);
    const penalty=negatives.reduce((s,x)=>Math.max(s,Math.max(0,dot(v,x.v))*clamp(x.w/5)),0);
    const exploration=hash(key(r)+Math.floor(now/DAY));
    let score=weightSum? .56*relevance+.15*c.co+.11*active+.08*popularity+.06*freshness+.04*exploration-.23*penalty : .34*active+.34*popularity+.22*freshness+.10*exploration;
    if(mode==='new')score=.70*score+.30*freshness;
    if(mode==='small')score=.86*score+.14*(1-popularity);
    let reasons=[];
    if(matched.length)reasons.push('Matches your topics · '+matched.slice(0,2).join(', '));
    if(language>.25&&r.language)reasons.push('Matches your language · '+r.language);
    if(c.co>0.08)reasons.push('Starred by people who share your interests');
    if(!matched.length&&semantic>.22)reasons.push('Similar project description');
    if(active>.75)reasons.push('Active development');
    if(freshness>.55)reasons.push('Recently created');
    if(!reasons.length)reasons.push(weightSum?'Explore a new interest':'Popular project');
    return {...c,v,score,components:{relevance,semantic,topical,language,collaborative:c.co,active,popularity,freshness,penalty},reasons:reasons.slice(0,3)};
  });
  // Maximal marginal relevance: diversify topics, languages and project owners within each slate.
  const selected=[],owners=new Map();
  const recent=new Set((options.exclude||[]).slice(-8).map(String));
  const context=candidates.filter(c=>recent.has(key(c.repo||c))).map(c=>c.repo||c).slice(-8);
  const contextVec=context.map(r=>vec(terms(r),idf));
  for(const r of context){const owner=r.owner.toLowerCase();owners.set(owner,(owners.get(owner)||0)+.35);}
  for(const c of scored)c.maxSim=contextVec.reduce((m,v)=>Math.max(m,Math.max(0,dot(c.v,v))*.6),0);
  while(scored.length&&selected.length<limit){let best=-1,bs=-Infinity;
    for(let i=0;i<scored.length;i++){const c=scored[i];
      const val=.82*c.score-.18*c.maxSim-.075*(owners.get(c.repo.owner.toLowerCase())||0);
      if(val>bs){bs=val;best=i;}
    }
    const c=scored.splice(best,1)[0];owners.set(c.repo.owner.toLowerCase(),(owners.get(c.repo.owner.toLowerCase())||0)+1);
    for(const other of scored)other.maxSim=Math.max(other.maxSim,Math.max(0,dot(other.v,c.v)));
    const {v,maxSim,...rest}=c; selected.push({...rest,v});
  }
  return selected.map(({v,...r})=>r);
}
function merge(pool,incoming,source,co=0){
  for(const raw of incoming){const repo=normalize(raw);if(!repo||repo.private||repo.archived||repo.disabled||repo.fork)continue;
    const k=key(repo),old=pool[k];pool[k]={repo,co:Math.max(old?.co||0,co),sources:[...new Set([...(old?.sources||[]),source])].slice(0,8)};
  }
  return pool;
}
root.RepoEngine={normalize,terms,profile,rank,merge,key,age,clamp,feedbackWeight,top};
if(typeof module!=='undefined')module.exports=root.RepoEngine;
})(typeof globalThis!=='undefined'?globalThis:this);
