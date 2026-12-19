/* Starflow's pure recommendation engine. No network or browser dependencies. */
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
    language:string(r.language,60),topics:Array.isArray(r.topics)?[...new Set(r.topics.filter(x=>typeof x==='string').slice(0,30).map(x=>x.toLowerCase().slice(0,60)))]:[],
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
  // Opening a bookmark should not renew its explicit preference indefinitely.
  const days=t=>Math.max(0,now-(t||rec.time||now))/DAY;
  if(rec.hidden)return -5*Math.exp(-days(rec.preferenceTime)/150);
  const stable=(rec.liked?3.5:0)+(rec.saved?2.3:0);
  const recent=(rec.opened?.65:0)+(rec.visited?.35:0);
  const elapsed=days(rec.activityTime);
  return stable*Math.exp(-days(rec.preferenceTime)/180)+(elapsed<30?recent*Math.exp(-elapsed/7):0);
}
function profile(seeds,own,feedback={},topics=[],now=Date.now()){
  const docs=[],langs=new Map(),tags=new Map(),excluded=new Set(),evidence=new Map();
  function add(r,w,source,sourceWeight=w){
    if(!r||!w||r.private)return;
    docs.push({r,w});
    if(r.language)langs.set(r.language,(langs.get(r.language)||0)+w);
    for(const t of new Set(r.topics)){
      tags.set(t,(tags.get(t)||0)+w);
      if(w<0)continue;
      // Keep aggregate evidence on the worker. Never send a user's seed list to the page.
      if(!evidence.has(t))evidence.set(t,{stars:0,own:0,selected:0,liked:0,saved:0,activity:0});
      evidence.get(t)[source]+=sourceWeight;
      evidence.get(t).activity+=w-sourceWeight;
    }
  }
  for(const r of seeds){
    excluded.add(key(r));
    add(r,r.starred_at?0.45+1.25*Math.exp(-age(r.starred_at,now)/365):1,'stars');
  }
  for(const r of own){excluded.add(key(r));add(r,1.1,'own');}
  for(const rec of Object.values(feedback)){
    if(!rec?.repo)continue;
    const weight=feedbackWeight(rec,now);
    const stable=rec.liked||rec.saved?feedbackWeight({...rec,opened:false,visited:false},now):0;
    add(rec.repo,weight,rec.liked?'liked':rec.saved?'saved':'activity',stable);
    if(rec.hidden)excluded.add(key(rec.repo));
  }
  for(const t of new Set(topics)){
    const pseudo=normalize({full_name:'interests/'+t,topics:[t],description:t});
    if(pseudo)add(pseudo,4,'selected');
  }
  // Manually chosen topics must still be searchable with hundreds of public stars.
  const selected=topics.filter(t=>tags.get(t)>0);
  const topTopics=[...new Set([...selected,...top(tags,8).map(x=>x[0])])].slice(0,Math.max(8,selected.length));
  return {docs,langs,tags,excluded,evidence,topLanguages:top(langs,5).map(x=>x[0]),topTopics,
    signalCount:seeds.length+own.length+Object.keys(feedback).length+topics.length};
}
const mixes={
  focused:{slots:[],similarity:.12,repeat:0},
  balanced:{slots:[4,10],similarity:.18,repeat:.009},
  curious:{slots:[3,7,10],similarity:.24,repeat:.032}
};
function variety(value,exploration=true){
  return exploration===false?'focused':Object.hasOwn(mixes,value)?value:'balanced';
}
// A bounded preference for deliberate choices. A negative net topic has no
// positive affinity, and passive opens cannot create explicit preferences.
function topicSignal(t,p,peak){
  const total=p.tags.get(t),e=p.evidence.get(t);
  const stable=e.selected+e.liked+e.saved;
  const deliberate=clamp(Math.min(total,stable)/4);
  const strength=Math.log1p(total)/Math.log1p(peak);
  return {topic:t,score:Math.max(strength,deliberate),deliberate};
}
function explainTopic(t,p){
  const evidence=p.evidence.get(t);
  if(evidence.selected)return 'You chose “'+t+'” in Feed settings.';
  const source=['liked','saved','stars','own','activity'].sort((a,b)=>evidence[b]-evidence[a])[0];
  const where={liked:'projects you marked Interested',saved:'your saved projects',
    stars:'your GitHub stars',own:'your own projects',activity:'projects you recently opened or visited'};
  return 'The topic “'+t+'” also appears in '+where[source]+'.';
}
// History is local to the recommendation feed, independent of browser visits.
// Only keep a short, bounded window of delivered batches, newest first.
const HISTORY_MS=3*DAY;
function recentHistory(history,now=Date.now()){
  return (Array.isArray(history)?history:[]).filter(h=>h&&Array.isArray(h.keys)&&now-h.time<HISTORY_MS&&h.time<=now).slice(0,20);
}
function selectionMemory(history,now){
  const shown=new Map();
  for(const [index,batch] of recentHistory(history,now).entries()){
    const ageHours=(now-batch.time)/3600000;
    for(const k of batch.keys){
      if(!shown.has(k))shown.set(k,{index,cost:0});
      const entry=shown.get(k);
      entry.cost=Math.min(.14,entry.cost+.085*Math.exp(-index/4-ageHours/24));
    }
  }
  return shown;
}
// Draw from a narrow range of near-equal fits. Popularity and novelty cannot
// promote an unrelated repository past a strong match.
function pick(scored,owners,shown,priorPage,previousLead,random,mix,coverage){
  let bestFit=-Infinity;
  for(const c of scored)bestFit=Math.max(bestFit,c.fit);
  const close=scored.filter(c=>c.fit>=bestFit-.12);
  let bestScore=-Infinity;
  for(const c of close)bestScore=Math.max(bestScore,c.score);
  const band=close.filter(c=>c.score>=bestScore-.09);
  // Prefer unseen candidates in this quality band. For small pools, first
  // relax older impressions, then allow the preceding batch if necessary.
  let choices=band.filter(c=>!shown.has(key(c.repo)));
  if(!choices.length)choices=band.filter(c=>shown.get(key(c.repo)).index>=3);
  if(!choices.length)choices=band.filter(c=>shown.get(key(c.repo)).index>0);
  if(!choices.length)choices=band;
  if(priorPage.size){
    const different=choices.filter(c=>!priorPage.has(key(c.repo)));
    if(different.length)choices=different;
  }
  if(previousLead&&choices.length>1)choices=choices.filter(c=>key(c.repo)!==previousLead);
  const weights=choices.map(c=>{
    const cost=shown.get(key(c.repo))?.cost||0;
    const owner=owners.get(c.repo.owner.toLowerCase())||0;
    const repeats=c.primaryTopic?Math.min(3,coverage.get(c.primaryTopic)||0):0;
    return .82*c.score-mix.similarity*c.maxSim-.075*owner-cost-mix.repeat*repeats;
  });
  const peak=Math.max(...weights);
  // A softmax over the diversified shortlist makes high scores more likely,
  // while a large similarity or repeated-owner penalty still carries weight.
  let sum=0;
  for(let i=0;i<weights.length;i++){
    const delta=weights[i]-peak;
    weights[i]=delta<-.065?0:Math.exp(delta/.028);
    sum+=weights[i];
  }
  let ticket=clamp(random(),0,1-Number.EPSILON)*sum;
  for(let i=0;i<weights.length;i++){
    ticket-=weights[i];
    if(ticket<0)return choices[i];
  }
  return choices[weights.indexOf(1)];
}
// Only label growth as observed when two local samples span at least a day.
function momentum(c,now){
  const r=c.repo||c,days=age(r.created_at,now);
  if(age(r.pushed_at||r.updated_at,now)>30)return null;
  const span=(c.observed-c.baseTime)/DAY;
  const measured=span>=1&&span<=7&&now-c.observed<2*DAY;
  if(!measured&&days>90)return null;
  const pace=measured?(r.stargazers_count-c.baseStars)/span:r.stargazers_count/Math.max(days,1);
  if(!(pace>0))return null;
  return {strength:clamp(Math.log1p(pace)/Math.log(101)),measured};
}
// A one-hop graph. Count distinct projects and require two independent owners
// before treating a previously unseen topic as a neighbor of a known one.
function interestGraph(p,candidates){
  const anchors=new Set(p.topTopics),freq=new Map(),edges=new Map(),seen=new Set();
  if(!anchors.size)return new Map();
  for(const entry of candidates){
    const r=entry.repo||entry,k=key(r);
    if(!k||seen.has(k)||r.private||r.fork||r.archived||r.disabled||p.excluded.has(k))continue;
    seen.add(k);
    const topics=[...new Set(r.topics.slice(0,12))];
    for(const t of topics)freq.set(t,(freq.get(t)||0)+1);
    for(const a of topics){
      if(!anchors.has(a))continue;
      if(!edges.has(a))edges.set(a,new Map());
      const links=edges.get(a);
      for(const b of topics){
        if(p.tags.has(b)||!/^[a-z0-9][a-z0-9-]{0,49}$/.test(b))continue;
        if(!links.has(b))links.set(b,{count:0,owner:r.owner.toLowerCase(),multiple:false});
        const link=links.get(b);link.count++;
        if(link.owner!==r.owner.toLowerCase())link.multiple=true;
      }
    }
  }
  const neighbors=new Map(),peak=Math.max(1,...p.tags.values());
  for(const [a,links] of edges)for(const [b,edge] of links){
    if(!edge.multiple)continue;
    const support=edge.count/Math.sqrt(freq.get(a)*freq.get(b));
    const weight=support*Math.sqrt(p.tags.get(a)/peak)*edge.count/(edge.count+2);
    if(weight>=.08&&weight>(neighbors.get(b)?.weight||0))neighbors.set(b,{via:a,topic:b,weight});
  }
  return neighbors;
}
function gemScore(c,now){
  const r=c.repo,days=age(r.created_at,now),last=age(r.pushed_at||r.updated_at,now);
  const trend=momentum(c,now);
  const pace=trend?.strength??clamp(Math.log1p(r.stargazers_count/Math.max(days,7))/Math.log(21));
  const evidence=clamp(Math.log1p(r.forks_count)/Math.log(31));
  return clamp(.4*Math.exp(-last/45)+.3*pace+.16*evidence+.14*Math.exp(-days/180));
}
function recommend(candidates,p,options={}){
  const now=options.now??Date.now(),mode=options.mode||'for-you',limit=options.limit||16;
  const excludes=new Set((options.exclude||[]).map(x=>String(x).toLowerCase()));
  const history=recentHistory(options.history,now);
  const counts=new Map();
  for(const batch of history)for(const k of new Set(batch.keys))counts.set(k,(counts.get(k)||0)+1);
  const unique=new Map();
  for(const c of candidates){const r=c.repo||c;const k=key(r);if(!k||p.excluded.has(k)||excludes.has(k)||r.private||r.archived||r.disabled||r.fork)continue;
    if((counts.get(k)||0)>=2||age(r.pushed_at||r.updated_at,now)>365&&!!(r.pushed_at||r.updated_at))continue;
    const trend=mode==='trending'?momentum(c,now):null;
    if(mode==='trending'&&!trend)continue;
    if(options.language&&r.language.toLowerCase()!==options.language.toLowerCase())continue;
    if(mode==='small'&&(r.stargazers_count<5||r.stargazers_count>1000))continue;
    if(mode==='new'&&age(r.created_at,now)>365)continue;
    if(!unique.has(k))unique.set(k,{repo:r,co:clamp(Math.max(c.co||0,c.followed?.48:0)),followed:!!c.followed,trend,sources:c.sources||[]});
  }
  const pool=[...unique.values()];
  const personal=mode==='for-you'&&!options.relatedTo;
  const mix=personal?mixes[variety(options.variety,options.exploration)]:{...mixes.balanced,slots:[],repeat:0};
  const explore=mix.slots.length>0&&limit>=6;
  const graph=explore?interestGraph(p,pool):new Map();
  const df=new Map();let n=0;
  const vectors=new Map();
  function tokens(r){if(!vectors.has(r))vectors.set(r,terms(r));return vectors.get(r);}
  for(const r of [...p.docs.map(x=>x.r),...pool.map(x=>x.repo)]){n++;for(const t of tokens(r).keys())df.set(t,(df.get(t)||0)+1);}
  const idf=new Map([...df].map(([t,d])=>[t,Math.log((1+n)/(1+d))+1]));
  const centroid=new Map();let weightSum=0;
  const positive=p.docs.filter(x=>x.w>0);const negative=p.docs.filter(x=>x.w<0);
  for(const {r,w} of positive){weightSum+=w;for(const [t,v] of vec(tokens(r),idf))centroid.set(t,(centroid.get(t)||0)+v*w);}
  let norm=Math.sqrt([...centroid.values()].reduce((s,v)=>s+v*v,0))||1;for(const [t,v] of centroid)centroid.set(t,v/norm);
  const negatives=negative.slice(-80).map(x=>({v:vec(tokens(x.r),idf),w:Math.abs(x.w)}));
  const tagMax=Math.max(1,...p.tags.values()),langMax=Math.max(1,...p.langs.values());
  // Keep the long-term fit gate independent of this short-term adjustment.
  // Reusing a language alone doesn't imply interest in the same problem.
  function content(r){
    const t=new Map(tokens(r));
    if(r.language)t.delete('lang:'+r.language.toLowerCase());
    return vec(t,idf);
  }
  const weights={readme:.35,opened:.55,similar:.85,saved:.9,liked:1,hidden:-1.25};
  const session=[],used=new Set();
  for(const event of (Array.isArray(options.session)?options.session:[]).slice(0,8)){
    const r=normalize(event?.repo),w=weights[event?.action],elapsed=now-event?.time;
    if(!r||r.private||typeof w!=='number'||used.has(key(r))||!(elapsed>=0&&elapsed<1800000))continue;
    used.add(key(r));
    session.push({v:content(r),w:w*Math.exp(-session.length/4-elapsed/900000)});
  }
  // The implicit channel never evicts explicit actions or changes eligibility.
  const reading=[];
  for(const hint of (Array.isArray(options.reading)?options.reading:[]).slice(0,4)){
    const r=normalize(hint?.repo),elapsed=now-hint?.time;
    if(!r||r.private||used.has(key(r))||p.excluded.has(key(r))||![1,2].includes(hint.level)
       ||!(elapsed>=0&&elapsed<900000))continue;
    used.add(key(r));
    reading.push({v:content(r),w:(hint.level===2?.18:.10)*Math.exp(-reading.length/3-elapsed/450000)});
  }
  const anchor=options.relatedTo?content(options.relatedTo):null;
  const evaluated=pool.map(c=>{
    const r=c.repo,v=vec(tokens(r),idf);
    const body=session.length||reading.length||anchor?content(r):null;
    const related=anchor?dot(body,anchor):0;
    const direct=clamp(session.reduce((sum,x)=>sum+x.w*dot(body,x.v),0),-1,1);
    const attention=direct<0?0:clamp(reading.reduce((sum,x)=>sum+x.w*dot(body,x.v),0),0,.24);
    const intent=clamp(direct+attention,-1,1);
    const semantic=Math.max(0,dot(v,centroid));
    const signals=[...new Set(r.topics)].filter(t=>p.tags.get(t)>0)
      .map(t=>topicSignal(t,p,tagMax)).sort((a,b)=>b.score-a.score||b.deliberate-a.deliberate);
    const matched=signals.slice(0,3).map(s=>s.topic);
    const topical=clamp(signals.slice(0,3).reduce((sum,s)=>sum+s.score,0)/1.7);
    const deliberate=signals.reduce((best,s)=>Math.max(best,s.deliberate),0);
    const language=clamp((p.langs.get(r.language)||0)/langMax);
    const neighbor=explore&&!matched.length?r.topics.map(t=>graph.get(t)).filter(Boolean).sort((a,b)=>b.weight-a.weight)[0]:null;
    const relevance=clamp(.62*semantic+.23*topical+.15*language+.14*deliberate);
    const active=Math.exp(-age(r.pushed_at||r.updated_at,now)/180);
    const popularity=clamp(Math.log1p(r.stargazers_count)/Math.log(20001));
    const freshness=Math.exp(-age(r.created_at,now)/365);
    const penalty=negatives.reduce((s,x)=>Math.max(s,Math.max(0,dot(v,x.v))*clamp(x.w/5)),0);
    const fit=weightSum?clamp(.8*relevance+.2*c.co-.23*penalty):0;
    let score=weightSum? .60*relevance+.15*c.co+.11*active+.08*popularity+.06*freshness-.23*penalty : .38*active+.37*popularity+.25*freshness-.23*penalty;
    // Negative feedback applies throughout. Positive feedback tapers off
    // as the batch fills with projects matching the current interest.
    const boost=Math.max(0,intent)*.062*(mode==='new'?.70:mode==='small'?.86:1);
    score+=Math.min(0,intent)*.105;
    if(c.trend)score=.64*score+.36*c.trend.strength;
    if(!weightSum&&c.followed)score+=.10;
    if(mode==='new')score=.70*score+.30*freshness;
    const gem=mode==='small'?gemScore(c,now):0;
    if(mode==='small')score=.70*score+.30*gem;
    const adjacent=neighbor&&penalty<.18&&direct>=0&&active>.60?neighbor:null;
    if(adjacent)score+=.1*adjacent.weight;
    let reasons=[];
    if(gem>.52)reasons.push('Active small project · strong early signals');
    if(c.trend)reasons.push(c.trend.measured?'Recent star growth':'Star pace since launch');
    if(c.followed)reasons.push('Starred by someone you follow');
    if(direct>.28)reasons.push('Based on your recent picks');
    else if(attention>.10)reasons.push('Similar to projects you paused on');
    if(matched.length)reasons.push('Matches your topics · '+matched.slice(0,2).join(', '));
    if(options.language)reasons.push('Filtered by language · '+r.language);
    else if(language>0&&r.language)reasons.push('Matches your language · '+r.language);
    if(!c.followed&&c.co>=.08)reasons.push('Starred by people who share your interests');
    if(!matched.length&&semantic>=.14)reasons.push('Similar project metadata');
    if(active>.75)reasons.push('Active development');
    if(freshness>.55)reasons.push('Recently created');
    if(!reasons.length)reasons.push(weightSum?'Explore a new interest':'Discover a public project');
    return {...c,v,adjacent,primaryTopic:matched[0],matched,score,baseScore:score,boost,fit,components:{deliberate,gem,intent,attention,related,relevance,semantic,topical,language,collaborative:c.co,active,popularity,freshness,penalty},reasons};
  });
  const shown=selectionMemory(history,now);
  const previous=history.find(h=>h.first&&h.mode===mode&&h.language===(options.language||''));
  const priorPage=new Set(excludes.size?[]:previous?.keys||[]);
  const previousLead=previous?.keys[0];
  const random=options.random||Math.random;
  // With a personal profile, the feed requires evidence of a match. Keep the
  // explicit language filter as a valid signal even for a newly chosen language.
  const scored=anchor?evaluated.filter(c=>c.components.topical>0||c.components.related>=.24):options.requireMatch&&weightSum?evaluated.filter(c=>{
    const x=c.components;
    return options.language||x.topical>0||x.language>0||x.semantic>=.14||x.collaborative>=.08;
  }):evaluated;
  // Reserve only bounded slots for confirmed graph links. Fall back to
  // ordinary recommendations when a slot has no eligible discovery.
  const slots=mix.slots.filter(i=>explore&&i<limit);
  const extras=evaluated.filter(c=>c.adjacent&&!shown.has(key(c.repo)));
  const regular=new Set(scored);
  const available=scored.length+Math.min(slots.length,extras.filter(x=>!regular.has(x)).length);
  const highest=scored.reduce((best,c)=>Math.max(best,c.fit),0);
  const freshMatches=scored.filter(c=>!shown.has(key(c.repo))&&c.fit>=highest-.12).length;
  const selected=[],owners=new Map(),coverage=new Map();
  const recent=new Set((options.exclude||[]).slice(-8).map(String));
  const context=candidates.filter(c=>recent.has(key(c.repo||c))).map(c=>c.repo||c).slice(-8);
  const contextVec=context.map(r=>vec(tokens(r),idf));
  for(const r of context){const owner=r.owner.toLowerCase();owners.set(owner,(owners.get(owner)||0)+.35);}
  for(const c of evaluated)c.maxSim=contextVec.reduce((m,v)=>Math.max(m,Math.max(0,dot(c.v,v))*.6),0);
  let exposure=0;const discoveries=new Set();
  while(scored.length&&selected.length<limit){
    if(session.length||reading.length){
      const scale=1/(1+exposure*.8);
      for(const row of scored)row.score=row.baseScore+scale*row.boost;
    }
    // With no positive profile, spread the first few slots across languages
    // without forcing a large drop in quality.
    let choices=scored;
    if(!weightSum&&!anchor&&!options.language&&selected.length<6){
      const usedLanguages=new Set(selected.map(x=>x.repo.language));
      const best=scored.reduce((n,x)=>Math.max(n,x.score),-Infinity);
      const varied=scored.filter(x=>x.repo.language&&!usedLanguages.has(x.repo.language)&&x.score>=best-.12);
      if(varied.length)choices=varied;
    }
    let discover=false;
    if(slots.includes(selected.length)){
      const novel=extras.filter(c=>!discoveries.has(c.adjacent.topic)&&!owners.has(c.repo.owner.toLowerCase()));
      if(novel.length){choices=novel;discover=true;}
    }
    const c=pick(choices,owners,shown,priorPage,!selected.length&&!excludes.size?previousLead:null,random,mix,coverage);
    const index=scored.indexOf(c);
    if(index>=0)scored.splice(index,1);
    const extra=extras.indexOf(c);
    if(extra>=0)extras.splice(extra,1);
    if(discover){
      discoveries.add(c.adjacent.topic);
      c.reasons=['Explore '+c.adjacent.topic+' via '+c.adjacent.via,...c.reasons];
    }
    const owner=c.repo.owner.toLowerCase();
    owners.set(owner,(owners.get(owner)||0)+1);
    for(const other of scored)other.maxSim=Math.max(other.maxSim,Math.max(0,dot(other.v,c.v)));
    exposure+=Math.max(0,c.components.intent);
    const {v,maxSim,fit,baseScore,boost,adjacent,primaryTopic,matched,...item}=c;
    if(primaryTopic)coverage.set(primaryTopic,(coverage.get(primaryTopic)||0)+1);
    // Construct explanations only for delivered cards, from the signals used
    // above. A candidate eligible for a discovery is not always picked as one.
    const details=matched.slice(0,2).map(t=>explainTopic(t,p));
    if(discover){
      item.discovery=adjacent;
      details.unshift('At least two different owners tag projects with both “'+adjacent.via+'” and “'+adjacent.topic+'”.');
    }
    if(!weightSum&&!details.length)details.push('With no positive profile yet, the feed weighs recent activity, stars and project age.');
    for(const reason of c.reasons){
      if(reason.startsWith('Matches your topics')||reason.startsWith('Explore '))continue;
      details.push(reason);
    }
    if(!details.length)details.push('The feed weighs project activity, age and GitHub stars alongside your interests.');
    item.explanation=details.slice(0,5);
    item.reasons=c.reasons.slice(0,3);
    selected.push(item);
  }
  return {rows:selected,available,freshMatches};
}
function rank(candidates,p,options={}){return recommend(candidates,p,options).rows;}
function merge(pool,incoming,source,co=0){
  for(const raw of incoming){const repo=normalize(raw);if(!repo||repo.private||repo.archived||repo.disabled||repo.fork)continue;
    const k=key(repo),old=pool[k],observed=Date.now();
    const retain=old?.repo.id===repo.id&&observed-old.baseTime<=7*DAY;
    pool[k]={repo,observed,baseTime:retain?old.baseTime:observed,
      baseStars:retain?old.baseStars:repo.stargazers_count,co:Math.max(old?.co||0,co),sources:[...new Set([...(old?.sources||[]),source])].slice(0,8)};
  }
  return pool;
}
root.RepoEngine={normalize,terms,profile,rank,recommend,recentHistory,merge,key,age,clamp,feedbackWeight,top,interestGraph,variety};
if(typeof module!=='undefined')module.exports=root.RepoEngine;
})(typeof globalThis!=='undefined'?globalThis:this);
