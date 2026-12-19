(() => {
'use strict';
const ext=globalThis.browser||chrome;
if (document.getElementById('starflow-root')) return;
const root=document.createElement('div');root.id='starflow-root';
root.setAttribute('data-turbo-temporary','');
root.setAttribute('data-starflow','home');
const shadow=root.attachShadow({mode:'closed'});
const style=document.createElement('link');style.rel='stylesheet';style.href=ext.runtime.getURL('feed.css');shadow.append(style);
const mount=document.createElement('div');mount.className='rc';mount.lang='en';shadow.append(mount);
const icons={
 repo:'<path d="M5 18V5a2 2 0 0 1 2-2h12v17h-4M19 15H7a2.5 2.5 0 0 0 0 5h1"/><path d="M9 7h6m-5 10v5l2-1.6 2 1.6v-5"/>',
 home:'<path d="M3 10 12 3l9 7v10h-6v-7H9v7H3z"/>',
 compass:'<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',
 refresh:'<path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/>',
 settings:'<circle cx="12" cy="12" r="3"/><path d="m10 3-.8 2.5L7 6.7l-2.6-.5L2.7 9l1.8 2v2l-1.8 2 1.7 2.8 2.6-.5 2.2 1.2L10 21h4l.8-2.5 2.2-1.2 2.6.5 1.7-2.8-1.8-2v-2l1.8-2-1.7-2.8-2.6.5-2.2-1.2L14 3z"/>',
 star:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z"/>',
 fork:'<circle cx="6" cy="5" r="2"/><circle cx="18" cy="5" r="2"/><circle cx="12" cy="19" r="2"/><path d="M6 7v2c0 3 6 3 6 6v2m6-10v2c0 3-6 3-6 6"/>',
 like:'<path d="M7 10v10H3V10zm3 10h7a2 2 0 0 0 2-1.6l1-6a2 2 0 0 0-2-2.4h-5l1-5a2 2 0 0 0-4-1l-3 6"/>',
 bookmark:'<path d="M6 4h12v17l-6-4-6 4z"/>',
 hide:'<path d="M5 12h14"/><circle cx="12" cy="12" r="9"/>',
 chevron:'<path d="m6 9 6 6 6-6"/>',
 spark:'<path d="m12 2 2.3 7.7L22 12l-7.7 2.3L12 22l-2.3-7.7L2 12l7.7-2.3z"/>',
 external:'<path d="M13 5h6v6M19 5l-9 9M19 13v6H5V5h6"/>',
 };
function icon(name,size=18){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('width',size);s.setAttribute('height',size);s.setAttribute('fill','none');s.setAttribute('stroke','currentColor');s.setAttribute('stroke-width','1.65');s.setAttribute('stroke-linecap','round');s.setAttribute('stroke-linejoin','round');s.setAttribute('aria-hidden','true');for(const m of (icons[name]||'').matchAll(/<(path|circle) ([^>]+)\/>/g)){
 const child=document.createElementNS(s.namespaceURI,m[1]);
 for(const attr of m[2].matchAll(/([a-z-]+)="([^"]*)"/g))child.setAttribute(attr[1],attr[2]);
 s.append(child);
}return s;}
function el(tag,cls='',txt=''){const e=document.createElement(tag);if(cls)e.className=cls;if(txt)e.textContent=txt;return e;}
function btn(cls,txt,ic,fn){const b=el('button',cls);b.type='button';if(ic)b.append(icon(ic));if(txt)b.append(document.createTextNode(txt));if(fn)b.addEventListener('click',fn);return b;}
function labelButton(b,label){b.title=label;b.setAttribute('aria-label',label);return b;}
function append(parent,...children){parent.append(...children);return parent;}
async function call(type,extra={}){const ans=await ext.runtime.sendMessage({type,account:detected(),...extra});if(!ans?.ok)throw new Error(ans?.error||'The extension is not responding. Reload this page and try again.');return ans.result;}
const detected=()=>document.querySelector('meta[name="user-login"]')?.content||document.querySelector('meta[name="actor-login"]')?.content||'';
const langColors={JavaScript:'#f1e05a',TypeScript:'#3178c6',Python:'#3572a5',Rust:'#dea584',Go:'#00add8',Java:'#d4a47b',Ruby:'#e67370',C:'#9aa5b7','C++':'#ed80a1','C#':'#85d277',Shell:'#a8d26e',Swift:'#ef9271',Kotlin:'#b18cf4',HTML:'#eb997f',CSS:'#a38beb',Vue:'#71d1ab',Dart:'#75c5fa'};
const number=n=>Intl.NumberFormat('en',{notation:n>=1000?'compact':'standard',maximumFractionDigits:1}).format(n);
function since(value){let d=Math.max(0,Math.floor((Date.now()-Date.parse(value))/864e5));return !Number.isFinite(d)?'—':d===0?'today':d<30?d+'d ago':d<365?Math.floor(d/30)+'mo ago':Math.floor(d/365)+'y ago';}

let nativeFeed=null, wasHidden=false, view='for-you', mode='for-you', language='';
let initialized=false, stats=null, epoch=0, generation=0, inflight=false, hasMore=false, pendingForce=false;
let seen=new Set(), settingsOpen=false, profileInput,topicInput,followCheck,collabCheck,visitCheck,positionCheck,readingCheck,settingsDialog;
let recent=[],varietySelect,preparedFor=null,checkingScroll=false;
function signal(repo,action,enabled=true){
 const key=repo.full_name.toLowerCase(),now=Date.now();
 reading=reading.filter(x=>x.repo.full_name.toLowerCase()!==key);
 const priority={readme:1,opened:2,similar:3,saved:4,liked:5,hidden:6};
 recent=recent.filter(x=>now-x.time<1800000);
 const old=recent.find(x=>x.repo.full_name.toLowerCase()===key);
 if(old&&(!enabled&&old.action!==action||enabled&&priority[old.action]>priority[action]))return;
 recent=recent.filter(x=>x!==old);
 if(enabled)recent.unshift({repo,action,time:now});
 recent.length=Math.min(8,recent.length);
}
const resumeBar=el('div','resume-bar');
resumeBar.hidden=true;
const panel=el('section','panel');
panel.setAttribute('aria-label','GitHub home feed');
const nav=el('nav','navigation');
nav.setAttribute('aria-label','Home views');
const tabs={}, controls=el('div','filters'), section=el('div','feed-section');
const notice=el('div','notice'), feed=el('div','feed'), status=el('div','feed-status');
const sentinel=el('div','sentinel'), profile=el('span','profile'), savedCount=el('span','counter');
const toast=el('div','toast');
notice.hidden=toast.hidden=true;
notice.setAttribute('role','status');
toast.setAttribute('role','status');
status.setAttribute('aria-live','polite');
feed.setAttribute('aria-label','Repository recommendations');
const setOption=(select,value,text)=>{const o=el('option','',text);o.value=value;select.append(o);};
const selectMode=el('select','control'), selectLang=el('select','control');
selectMode.setAttribute('aria-label','Filter repositories');
selectLang.setAttribute('aria-label','Programming language');
for(const [v,t] of [['for-you','All repositories'],['trending','Trending for you'],['weekly','Weekly picks'],['new','New projects'],['small','Hidden gems']])setOption(selectMode,v,t);
setOption(selectLang,'','All languages');
selectMode.addEventListener('change',()=>{mode=selectMode.value;reload();});
selectLang.addEventListener('change',()=>{language=selectLang.value;reload();});
for(const [v,t,ic] of [['for-you','For you','compass'],['dashboard','Dashboard','home'],['saved','Saved','bookmark']]){
 const b=btn('nav-btn',t,ic,()=>switchView(v));
 b.dataset.view=v;
 if(v==='saved')b.append(savedCount);
 tabs[v]=b;nav.append(b);
}
const settingsBtn=labelButton(btn('icon-btn','','settings',()=>toggleSettings(!settingsOpen)),'Feed settings');
settingsBtn.setAttribute('aria-controls','feed-settings');
settingsBtn.setAttribute('aria-expanded','false');
const refresh=labelButton(btn('icon-btn','','refresh',()=>reload(true)),'Show a new mix of recommendations');
controls.append(selectMode,selectLang,append(el('div','tools'),refresh,settingsBtn));
const context=el('p','context');
section.append(controls,context);
panel.append(nav,section);
mount.append(panel);
buildSettings();
const welcome=el('section','welcome');
welcome.hidden=true;
section.append(settingsDialog,welcome,notice,resumeBar,feed,status,sentinel);
function showWelcome(){
 const selected=new Set(stats.settings.topics);
 const heading=el('h2','','What are you building?');
 const star=icon('star',36);
 star.setAttribute('viewBox','0 0 16 16');star.setAttribute('stroke','none');
 star.setAttribute('shape-rendering','crispEdges');
 star.replaceChildren();
 for(const [fill,d] of [
 ['#E6225C', 'M1 6H15V8H14V9H13V12H14V15H11V14H9V13H7V14H5V15H2V12H3V9H2V8H1Z'],
 ['#FF6977', 'M7 1H9V2H10V4H11V5H15V6H16V7H14V8H13V9H12V10H13V14H11V13H9V12H7V13H5V14H3V10H4V9H3V8H2V7H0V6H1V5H5V4H6V2H7Z'],
 ['#171526', 'M6 6H7V9H6ZM9 6H10V9H9Z']
 ]){
   const path=document.createElementNS(star.namespaceURI,'path');
   path.setAttribute('fill',fill);path.setAttribute('d',d);star.append(path);
 }
 const chips=el('div','interests');
 const apply=btn('primary','Tune my feed',null,()=>complete(true));
 const skip=btn('skip','Skip for now',null,()=>complete(false));
 for(const [id,name] of [['developer-tools','Dev tools'],['machine-learning','AI / ML'],['web-development','Web'],['cli','CLI'],['game-development','Games'],['self-hosted','Self-hosted'],['rust','Rust'],['python','Python']]){
   const chip=btn('interest',name,null,()=>{
     if(selected.has(id))selected.delete(id);else selected.add(id);
     chip.setAttribute('aria-pressed',String(selected.has(id)));apply.disabled=!selected.size;
   });
   chip.setAttribute('aria-pressed',String(selected.has(id)));chips.append(chip);
 }
 async function complete(customize){
   const before=generation;
   apply.disabled=skip.disabled=true;
   try{
     const updated=await call('settings',{settings:{welcome:false,...(customize?{topics:[...selected]}:{})}});
     if(before!==generation)return;
     welcome.hidden=true;welcome.replaceChildren();
     if(customize){stats=updated;renderStats();reload();}
   }catch(e){showToast(e.message);}
   finally{skip.disabled=false;apply.disabled=!selected.size;}
 }
 apply.disabled=!selected.size;
 welcome.setAttribute('aria-label','Personalize Starflow');
 welcome.replaceChildren(append(el('div','intro'),star,append(el('div'),heading,el('p','muted','Choose a few topics or start exploring below.'))),
   chips,append(el('div','intro-actions'),apply,skip,el('span','muted','J / K to move between projects')));
 welcome.hidden=view!=='for-you'||settingsOpen;
}
panel.append(toast);
panel.addEventListener('keydown',e=>{if(e.key==='Escape'&&settingsOpen){e.stopPropagation();toggleSettings(false);}});
const active=()=>root.isConnected&&view!=='dashboard'&&!!nativeFeed;
const cardRepos=new WeakMap();
let reading=[],readingTimer=null,lastNavigation=0;
const clock=StarflowAttention.readingTracker((article,level)=>{
 const repo=cardRepos.get(article);
 if(!repo||!article.isConnected||recent.some(x=>x.repo.full_name===repo.full_name))return;
 reading=reading.filter(x=>x.repo.full_name!==repo.full_name);
 reading.unshift({repo,level,time:Date.now()});
 reading.length=Math.min(4,reading.length);
});
function clearLook(){
 clock.reset();
 if(readingTimer!==null)clearInterval(readingTimer);
 readingTimer=null;
}
function readingAllowed(){
 return active()&&view==='for-you'&&!settingsOpen&&stats?.settings?.readingTime===true
   &&document.visibilityState==='visible'&&document.hasFocus();
}
function sampleReading(){
 const now=performance.now();
 if(!readingAllowed()||now-lastNavigation>12000){clearLook();return;}
 // Hit-test a single point instead of measuring every card on a long page.
 const area=feed.getBoundingClientRect(),x=area.left+area.width/2,y=window.innerHeight*.46;
 const hit=document.elementFromPoint(x,y)===root?shadow.elementFromPoint(x,y):null;
 const article=hit?.closest('.repo-card');
 clock.sample(now,article&&!article.querySelector?.('.explanation:not([hidden])')&&StarflowAttention.centered(article.getBoundingClientRect(),window.innerHeight)?article:null);
}
function navigateReading(e){
 if(!e.isTrusted||!readingAllowed()||e.ctrlKey||e.altKey||e.metaKey)return;
 if(e.type==='keydown'&&(!['j','k','PageDown','PageUp','ArrowDown','ArrowUp',' '].includes(e.key)
   ||e.target?.matches?.('input,textarea,select,button,[contenteditable]')))return;
 if(e.type==='wheel'&&!e.deltaY)return;
 lastNavigation=performance.now();
 clock.navigate(lastNavigation);
 if(readingTimer===null)readingTimer=setInterval(sampleReading,200);
}
for(const type of ['wheel','touchmove','keydown'])window.addEventListener(type,navigateReading,{passive:true,capture:true});
window.addEventListener('scroll',()=>{if(readingTimer!==null){if(readingAllowed())clock.scroll(performance.now());else clearLook();}},{passive:true});
for(const event of ['blur','pagehide','resize'])window.addEventListener(event,clearLook);
document.addEventListener('visibilitychange',clearLook);
window.addEventListener('keydown',async e=>{
 if(!active()||!initialized||settingsOpen||e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!['j','k'].includes(e.key))return;
 const target=e.target===root?shadow.activeElement:e.target;
 if(target?.isContentEditable||target?.closest?.('input,textarea,select,button,[role="textbox"],[role="combobox"],[role="dialog"]')
    ||(e.target!==root&&e.target!==document.body&&e.target!==document.documentElement)
    ||document.querySelector('dialog[open],[aria-modal="true"]:not([hidden])'))return;
 const cards=Array.from(feed.children);
 if(!cards.length)return;
 const step=e.key==='j'?1:-1;
 const focused=target?.closest?.('.repo-card');
 const visible=node=>node.getBoundingClientRect().bottom>0&&node.getBoundingClientRect().top<window.innerHeight;
 let index=focused&&visible(focused)?cards.indexOf(focused)+step:cards.findIndex(visible);
 if(index<0)return;
 e.preventDefault();e.stopPropagation();
 if(index===cards.length&&hasMore){
   const before=epoch;await loadMore();if(before!==epoch)return;
 }
 const next=feed.children[index];
 if(!next)return;
 next.querySelector('.repo-title').focus({preventScroll:true});
 next.scrollIntoView({block:'center',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
},true);
function hints(){
 reading=reading.filter(x=>Date.now()-x.time<900000);
 return view==='for-you'&&stats?.settings?.readingTime===true?reading.slice():[];
}
const observer=new IntersectionObserver(entries=>{
 if(entries.some(entry=>entry.isIntersecting))loadMore();
},{rootMargin:'450px 0px'});
function showToast(message,undo){
 clearTimeout(showToast.timer);
 toast.replaceChildren(el('span','',message));
 if(undo)toast.append(btn('undo','Undo',null,undo));
 toast.hidden=false;
 showToast.timer=setTimeout(()=>toast.hidden=true,5500);
}
function renderStats(){
 if(!stats)return;
 const s=stats;
 if(s.settings?.readingTime===false){reading=[];clearLook();}
 savedCount.hidden=!s.saved;savedCount.textContent=String(s.saved);
 const langs=[...new Set(['',...s.languages,language,...Object.keys(langColors)])];
 selectLang.replaceChildren();
 for(const lang of langs)setOption(selectLang,lang,lang||'All languages');
 selectLang.value=language;
 profile.textContent=(s.username?'@'+s.username:'Guest')+' · '+number(s.stars)+' stars · '+number(s.own)+' projects';
 if(s.topics.length)profile.textContent+=' · '+s.topics.slice(0,4).join(', ');
 notice.replaceChildren(...s.notices.map(l=>el('p','',l)));
 notice.hidden=!s.notices.length;
}
function buildSettings(){
 settingsDialog=el('div','settings');settingsDialog.hidden=true;
 const form=el('form','settings-drawer');form.setAttribute('aria-label','Personalization settings');
 const top=append(el('div','settings-top'),el('h2','','Feed settings'),labelButton(btn('icon-btn','','close',()=>toggleSettings(false)),'Close settings'));
 const desc=el('p','muted','Starflow stores your settings and feedback on this device.');
 profileInput=el('input','field');profileInput.placeholder='octocat';profileInput.autocomplete='off';profileInput.maxLength=39;profileInput.setAttribute('aria-label','GitHub username');
 topicInput=el('input','field');topicInput.placeholder='rust, machine-learning, cli';topicInput.maxLength=240;topicInput.setAttribute('aria-label','Topics');
 const field=(title,input,help)=>append(el('label','field-wrap'),el('strong','',title),input,el('small','',help));
 const toggle=(title,help)=>{const input=el('input');input.type='checkbox';return {input,wrap:append(el('label','toggle'),append(el('div'),el('strong','',title),el('small','',help)),input)}};
 const c=toggle('Collaborative filtering','Include repositories starred by people who share your interests.'),v=toggle('Repository visits','Use visits to public GitHub repositories to personalize your feed.');collabCheck=c.input;visitCheck=v.input;
 if(ext.runtime.getURL('').startsWith('moz-extension:')){
   visitCheck.addEventListener('change',()=>{
     if(!visitCheck.checked||stats?.settings.visits)return;
     visitCheck.checked=false;
     call('openOptions').catch(e=>showToast(e.message));
   });
   v.wrap.title='To enable visits, grant Firefox permission in advanced settings, save and reload GitHub Home.';
 }
 varietySelect=el('select','field variety');
 varietySelect.setAttribute('aria-label','Feed variety');
 for(const [value,name] of [['focused','Focused'],['balanced','Balanced'],['curious','Curious']]){
   setOption(varietySelect,value,name);
 }
 const variety=field('Feed variety',varietySelect,'Focused sticks to direct matches. Balanced adds up to 2 related topics per 12 cards. Curious spreads the mix further with up to 3.');
 const follows=toggle('People you follow','Include recent public stars from up to three accounts you follow each day.');followCheck=follows.input;
 const position=toggle('Continue on return','Remember the last project or README you opened in For you for up to seven days.');positionCheck=position.input;
 const timing=toggle('Active reading time','Lightly favor projects like those you pause to read in For you. Hints stay in this tab for up to 15 minutes.');readingCheck=timing.input;
 const err=el('p','error');err.hidden=true;
 const save=btn('primary full','Save and refresh','refresh');save.type='submit';
 form.append(top,profile,desc,field('GitHub username',profileInput,'Uses public stars and repositories. Switching usernames clears your saved projects and feedback.'),field('Topics',topicInput,'Enter up to 12 GitHub topics in English, separated by commas.'),variety,c.wrap,follows.wrap,v.wrap,position.wrap,timing.wrap,el('div','side-rule'),btn('secondary full','API token and advanced settings','external',()=>call('openOptions').catch(e=>showToast(e.message))),err,save);
 form.addEventListener('submit',async e=>{e.preventDefault();save.disabled=true;err.hidden=true;
   try{stats=await call('settings',{settings:{username:profileInput.value.trim(),topics:topicInput.value,welcome:false,variety:varietySelect.value,following:followCheck.checked,collaborative:collabCheck.checked,visits:visitCheck.checked,rememberPosition:positionCheck.checked,readingTime:readingCheck.checked}});recent=[];reading=[];welcome.replaceChildren();resumeBar.hidden=true;renderStats();toggleSettings(false);reload();}catch(e){err.textContent=e.message;err.hidden=false;}finally{save.disabled=false;}
 });
 settingsDialog.id='feed-settings';settingsDialog.append(form);panel.append(settingsDialog);
}

function toggleSettings(value){
 clearLook();settingsOpen=value;
 settingsDialog.hidden=!value;welcome.hidden=value||view!=='for-you'||!welcome.children.length;
 settingsBtn.setAttribute('aria-expanded',String(value));
 if(value){
   const s=stats?.settings||{};
   profileInput.value=s.username||'';
   topicInput.value=(s.topics||[]).join(', ');
   varietySelect.value=s.variety||'balanced';
   followCheck.checked=!!s.following;
   collabCheck.checked=s.collaborative!==false;
   visitCheck.checked=!!s.visits;
   readingCheck.checked=s.readingTime!==false;
   positionCheck.checked=s.rememberPosition!==false;
   profileInput.focus();
 }else settingsBtn.focus({preventScroll:true});
}
function renderView(){
 for(const [name,b] of Object.entries(tabs)){
   b.setAttribute('aria-pressed',String(name===view));
 }
 section.hidden=view==='dashboard';
 selectMode.hidden=view==='saved';
 welcome.hidden=view!=='for-you'||settingsOpen||!welcome.children.length;
 refresh.hidden=view==='saved'||mode==='weekly';
 if(nativeFeed){
   nativeFeed.hidden=wasHidden||view!=='dashboard';
   nativeFeed.toggleAttribute('data-starflow-hidden',view!=='dashboard');
 }
 context.textContent=view==='saved'?'Bookmarked on this device':mode==='weekly'?'Up to 7 picks · Refreshes Monday at 00:00 UTC · Language filters this list':mode==='trending'?'Recently active projects ranked by star growth and your interests':mode==='new'?'Created in the past year':mode==='small'?'5–1,000 stars · Ranked by activity, early traction and fit':'';
 context.hidden=!context.textContent;
}
function switchView(next){
 if(next===view)return;
 if(settingsOpen)toggleSettings(false);
 clearLook();view=next;
 toast.hidden=true;
 renderView();
 if(view==='dashboard'){
   epoch++;hasMore=false;observer.disconnect();
   return;
 }
 reload();
}
function offerResume(pos){
 resumeBar.hidden=true;
 if(!pos)return;
 const resume=btn('resume','Continue from '+pos.name,'repo',async()=>{
   const before=epoch;resume.disabled=true;
   try{
     const result=await call('resume',{time:pos.time});
     if(before!==epoch||!active())return;
     resumeBar.hidden=true;
     if(!result.items.length){showToast('No previous matches available.');return;}
     clearLook();epoch++;seen.clear();feed.replaceChildren();toast.hidden=true;
     mode=selectMode.value=result.mode;language=result.language;renderStats();renderView();
     for(const item of result.items){seen.add(item.repo.full_name.toLowerCase());feed.append(card(item));}
     hasMore=true;pendingForce=false;finish();observer.disconnect();observer.observe(sentinel);
     feed.children[0].querySelector?.('.repo-title')?.focus({preventScroll:true});
   }catch(e){if(before===epoch){resumeBar.hidden=true;showToast(e.message);}}
   finally{resume.disabled=false;}
 });
 const dismiss=labelButton(btn('icon-btn dismiss','','close',async()=>{
   resumeBar.hidden=true;
   try{await call('dismiss',{time:pos.time});}catch(e){showToast(e.message);}
 }),'Forget this position');
 resumeBar.replaceChildren(resume,dismiss);resumeBar.hidden=false;
}
/* GitHub renders the markup. Rebuild only supported, inert nodes in the shadow
   tree. Never adopt parsed elements, styles, handlers, forms or raw URLs. */
function renderReadme(container,html,repo){
 const allowed=new Set(('article section div span p br hr h1 h2 h3 h4 h5 h6 strong b em i del s ins kbd samp sup sub mark small abbr blockquote pre code ul ol li dl dt dd table thead tbody tfoot tr th td caption details summary a img input ruby rt rp').split(' '));
 const banned=new Set(('script style iframe frame object embed audio video svg math template link meta base noscript button textarea select canvas').split(' '));
 const root='https://github.com/'+repo.full_name+'/blob/HEAD/';
 const permittedImages=new Set(['raw.githubusercontent.com','camo.githubusercontent.com','user-images.githubusercontent.com','private-user-images.githubusercontent.com','avatars.githubusercontent.com','github.githubassets.com']);
 const ids=new Map(),anchors=[];
 const parsed=new DOMParser().parseFromString('<!doctype html><body><template>'+html.replace(/<\/?template\b/gi,'<span')+'</template>','text/html');
 const inert=parsed.querySelector('template')?.content;
 if(!inert)throw new Error('Open the README on GitHub to view this format.');
 let count=0,partial=false;
 function resolve(raw,image=false){
   if(!raw||raw.length>8192||/[\u0000-\u001f\\]/.test(raw))return null;
   try{
     const u=new URL(raw,root);
     if(u.username||u.password||!['https:','http:'].includes(u.protocol))return null;
     if(!image)return u.href;
     if(u.protocol!=='https:'||u.port)return null;
     if(u.hostname==='github.com'){
       const match=u.pathname.match(/^\/([\w.-]+)\/([\w.-]+)\/(?:raw|blob)\/(.+)$/);
       if(match){u.hostname='raw.githubusercontent.com';u.pathname='/'+match[1]+'/'+match[2]+'/'+match[3];}
       else if(/^\/user-attachments\/assets\/[a-f0-9-]+$/i.test(u.pathname))return u.href;
     }
     return permittedImages.has(u.hostname)?u.href:null;
   }catch{return null;}
 }
 function slug(id){try{return decodeURIComponent(id).replace(/^user-content-/,'');}catch{return id;}}
 function visit(node,parent,level){
   if(++count>30000||level>60){partial=true;return;}
   if(node.nodeType===3){parent.append(document.createTextNode(node.data));return;}
   if(node.nodeType!==1||node.namespaceURI!=='http://www.w3.org/1999/xhtml')return;
   const tag=node.localName,attr=name=>node.getAttribute(name)||'';
   if(banned.has(tag))return;
   const id=attr('id')||attr('name');
   if(tag==='a'&&node.classList.contains('anchor')){
     if(id)ids.set(slug(id),parent);return;
   }
   if(tag==='input'&&attr('type')!=='checkbox')return;
   let out=parent;
   if(allowed.has(tag)){
     out=el(tag);
     if(tag==='input'){
       out.type='checkbox';out.checked=node.hasAttribute('checked');out.disabled=true;
     }
     if(tag==='a'){
       const raw=attr('href'),href=resolve(raw);
       if(href){
         out.href=href;out.rel='noopener noreferrer nofollow';out.target='_blank';
         if(raw.startsWith('#'))anchors.push([out,slug(raw.slice(1))]);
       }
     }
     if(tag==='img'){
       const alt=attr('alt').slice(0,350),src=resolve(attr('src'),true);
       if(!src){
         const href=resolve(attr('src'));
         if(href&&parent.closest('a')===null){
           const link=el('a','external-image',alt||'Open external image');
           link.href=href;link.rel='noopener noreferrer nofollow';link.target='_blank';parent.append(link);
         }else if(alt)parent.append(document.createTextNode(alt));
         return;
       }
       out.alt=alt;out.referrerPolicy='no-referrer';out.loading='lazy';out.decoding='async';
       if(/^\d{1,4}$/.test(attr('width')))out.width=Math.min(1600,Number(attr('width')));
       out.addEventListener('error',()=>out.replaceWith(document.createTextNode(alt||'Image unavailable')),{once:true});
       out.src=src;
     }
     if(attr('title'))out.title=attr('title').slice(0,500);
     if(['left','center','right'].includes(attr('align')))out.setAttribute('align',attr('align'));
     if(tag==='ol'&&/^\d{1,6}$/.test(attr('start')))out.start=Number(attr('start'));
     if(['th','td'].includes(tag))for(const name of ['colspan','rowspan']){
       if(/^[1-9]\d?$/.test(attr(name)))out.setAttribute(name,attr(name));
     }
     if(tag==='details')out.open=node.hasAttribute('open');
     for(const name of node.classList){
       if(/^(?:pl-[a-z]{1,6}|highlight|markdown-alert(?:-(?:note|tip|warning|important|caution|title))?|task-list-item|contains-task-list)$/.test(name))out.classList.add(name);
     }
     parent.append(out);
     if(id&&!ids.has(slug(id)))ids.set(slug(id),out);
   }
   for(const child of node.childNodes){
     if(count>=30000){partial=true;break;}
     visit(child,out,level+1);
   }
 }
 const body=el('div','markdown-body');
 for(const node of inert.childNodes){visit(node,body,0);if(count>=30000)break;}
 for(const [a,id] of anchors){
   a.href='https://github.com/'+repo.full_name+'#'+encodeURIComponent(id);
   const target=ids.get(id);
   if(target)a.addEventListener('click',event=>{
     if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
     event.preventDefault();
     for(let current=target;current&&current!==body;current=current.parentElement)if(current.localName==='details')current.open=true;
     target.scrollIntoView({block:'nearest'});
   });
 }
 if(!body.textContent.trim()&&!body.querySelector('img'))throw new Error('No supported README content. Open it on GitHub.');
 if(partial)body.append(el('p','muted','This README is unusually complex. Continue on GitHub.'));
 container.replaceChildren(body);
}

let explanationId=0;
function addExplanation(item,foot){
 const summary=item.reasons?.[0]||'Recommended for you';
 if(!item.explanation?.length){
   foot.append(append(el('span','why'),icon('spark',14),el('span','',summary)));
   return null;
 }
 const why=btn('why','','spark');
 why.append(el('span','',summary),icon('chevron',14));
 why.setAttribute('aria-label','Why this recommendation? '+summary);
 const details=el('div','explanation');
 details.hidden=true;
 details.id='starflow-why-'+(++explanationId);
 why.setAttribute('aria-controls',details.id);
 why.setAttribute('aria-expanded','false');
 const list=el('ul');
 for(const line of item.explanation)list.append(el('li','',line));
 const tune=btn('discover tune','Adjust feed settings','settings',()=>{
   toggleSettings(true);
   varietySelect.focus();
   varietySelect.scrollIntoView({block:'center'});
 });
 details.append(el('strong','','Why this recommendation?'),list,tune);
 function toggle(open){
   clearLook();
   details.hidden=!open;
   why.setAttribute('aria-expanded',String(open));
 }
 why.addEventListener('click',()=>toggle(details.hidden));
 const escape=e=>{
   if(e.key==='Escape'&&!details.hidden){
     e.stopPropagation();toggle(false);why.focus({preventScroll:true});
   }
 };
 why.addEventListener('keydown',escape);details.addEventListener('keydown',escape);
 foot.append(why);
 return details;
}
function card(item){
 const r=item.repo,id=r.full_name.toLowerCase(),f=item.feedback||{};
 const article=el('article','repo-card');if(item.discovery)article.dataset.discovery='true';article.dataset.repo=id;cardRepos.set(article,r);
 const url='https://github.com/'+r.full_name.split('/').map(encodeURIComponent).join('/');
 const title=el('a','repo-title');
 title.href=url;title.target='_blank';title.rel='noopener noreferrer';
 title.append(el('span','owner',r.owner),document.createTextNode(' / '),el('strong','',r.full_name.split('/')[1]));
 function position(){
   const following=[];
   for(let node=article.nextSibling;node&&following.length<11;node=node.nextSibling)following.push(node.dataset.repo);
   return {mode:view==='saved'?'saved':mode,language,following};
 }
 title.addEventListener('click',()=>{
   signal(r,'opened');
   if(view!=='saved')resumeBar.hidden=true;
   call('feedback',{repo:r,action:'opened',value:true,...position()}).catch(()=>{});
 });
 const head=append(el('div','repo-head'),icon('repo',17),title);
 const desc=el('p','description',r.description||'No description provided.');
 const topics=el('div','topics');
 for(const t of r.topics.slice(0,5)){
   const a=el('a','topic',t);a.href='https://github.com/topics/'+encodeURIComponent(t);
   a.target='_blank';a.rel='noopener noreferrer';topics.append(a);
 }
 const metrics=el('div','metrics');
 if(r.language){
   const dot=el('span','language-dot');dot.style.background=langColors[r.language]||'var(--muted)';
   metrics.append(append(el('span','metric'),dot,r.language));
 }
 for(const [ic,n,t] of [['star',r.stargazers_count,'stars'],['fork',r.forks_count,'forks']]){
   const metric=append(el('span','metric'),icon(ic,15),number(n));
   metric.title=n+' '+t;metric.setAttribute('aria-label',metric.title);metrics.append(metric);
 }
 const updated=r.pushed_at||r.updated_at;
 if(updated)metrics.append(el('span','metric','Updated '+since(updated)));
 const foot=el('div','foot'), actions=el('div','actions');
 const explanation=addExplanation(item,foot);
 function reaction(action,text,ic){
   const button=btn('reaction '+action,'',ic);
   const label=el('span');button.append(label);
   const sync=()=>{
     button.setAttribute('aria-pressed',String(!!f[action]));
     label.textContent=f[action]&&action==='saved'?'Saved':text;
     button.title=action==='saved'?(f.saved?'Remove local bookmark':'Save on this device'):action==='liked'?'Show more projects like this':'Hide this repository';
   };
   sync();
   button.addEventListener('click',async()=>{
     const before=epoch, value=!f[action];
     button.disabled=true;
     try{
       const result=await call('feedback',{repo:r,action,value});
       if(before!==epoch)return;
       signal(r,action,value);
       if(action==='hidden'&&value)resumeBar.hidden=true;
       Object.assign(f,result.feedback);stats=result.stats;renderStats();sync();
       if((action==='hidden'&&value)||(action==='saved'&&!value&&view==='saved')){
         const position=Array.from(feed.children).indexOf(article);article.remove();
         if(!feed.children.length)hasMore?loadMore():finish();
         showToast(action==='hidden'?'Repository hidden.':'Removed from Saved.',async()=>{
           if(before!==epoch)return;
           try{
             const undo=await call('feedback',{repo:r,action,value:!value});
             if(before!==epoch)return;
             signal(r,action,!value);
             Object.assign(f,undo.feedback);stats=undo.stats;renderStats();sync();
             feed.insertBefore(article,feed.children[position]||null);
             if(!inflight)finish();
             toast.hidden=true;
           }catch(e){showToast(e.message);}
         });
       }else if(action==='saved')showToast(value?'Saved on this device.':'Removed from Saved.');
       else showToast(value?'You’ll see more projects like this.':'Interest removed.');
     }catch(e){showToast(e.message);}finally{button.disabled=false;}
   });
   return button;
 }
 head.append(reaction('saved','Save','bookmark'));
 actions.append(reaction('liked','Interested','like'),reaction('hidden','Hide','hide'));
 foot.append(actions);
 article.append(head,desc);if(topics.childNodes.length)article.append(topics);
 const preview=el('div','preview');preview.hidden=true;
 const excerpt=el('div','excerpt'),full=el('a','full-readme','Read on GitHub ↗');
 full.href=url+'#readme';full.target='_blank';full.rel='noopener noreferrer';
 const label=append(el('div','readme-bar'),icon('repo',15),el('strong','','README'),full);
 const collapse=btn('discover collapse','Collapse README',null,()=>{
   preview.hidden=true;readme.setAttribute('aria-expanded','false');
   readme.focus({preventScroll:true});article.scrollIntoView({block:'nearest'});
 });
 preview.append(label,excerpt,collapse);
 excerpt.setAttribute('role','region');excerpt.setAttribute('aria-label','Repository README');excerpt.tabIndex=0;
 let loaded=false;
 const readme=btn('discover readme','README',null,async()=>{
   preview.hidden=!preview.hidden;
   readme.setAttribute('aria-expanded',String(!preview.hidden));
   if(preview.hidden||loaded)return;
   const before=epoch;
   readme.disabled=true;excerpt.textContent='Loading README…';
   try{
     const result=await call('readme',{id,...position()});
     if(before!==epoch||!article.isConnected)return;
     if(result.html)renderReadme(excerpt,result.html,r);
     else excerpt.textContent=result.text;
     loaded=true;signal(r,'readme');
     if(view!=='saved')resumeBar.hidden=true;
   }catch(e){excerpt.textContent=e.message;}finally{readme.disabled=false;}
 });
 readme.setAttribute('aria-expanded','false');
 const discover=append(el('div','discover-tools'),readme);
 if(view==='for-you'&&mode!=='weekly'){
   const more=btn('discover similar','More like this',null,async()=>{
     const before=epoch;more.disabled=true;more.textContent='Finding matches…';
     try{
       const result=await call('similar',{id,mode,language,exclude:[...seen]});
       if(before!==epoch||!article.isConnected)return;
       signal(r,'similar');
       const next=article.nextSibling;let count=0;
       for(const match of result.items){
         const key=match.repo.full_name.toLowerCase();
         if(seen.has(key))continue;
         seen.add(key);feed.insertBefore(card(match),next||null);count++;
       }
       showToast(count?'Added '+count+' similar '+(count===1?'project':'projects')+' below.':'No more close matches found.');
     }catch(e){if(before===epoch)showToast(e.message);}
     finally{more.disabled=false;more.textContent='More like this';}
   });
   discover.append(more);
 }
 metrics.append(discover);
 article.append(metrics,preview,foot);
 if(explanation)article.append(explanation);
 return article;
}
function loading(){
 const label=append(el('span','loading'),el('span','spinner'),'Finding repositories…');
 if(feed.children.length){status.replaceChildren(label);return;}
 const ghosts=el('div','skeletons');ghosts.setAttribute('aria-hidden','true');
 for(let i=0;i<3;i++){
   const box=el('div','skeleton');
   for(const name of ['headline','summary','detail','meta'])box.append(el('span',name));
   ghosts.append(box);
 }
 status.replaceChildren(ghosts,append(el('span','loading-label'),'Finding repositories…'));
}
function finish(result){
 status.replaceChildren();
 if(!feed.children.length&&!result?.retry){
   const saved=view==='saved';
   status.append(append(el('div','empty'),el('h3','',saved?'No saved repositories yet':'No matching repositories'),
     el('p','',saved?'Select Save on a repository to see it here.':'Try another language or update your topics.')));
 }
 if(hasMore)status.append(btn('load-more','Load more',null,()=>loadMore()));
 else if(result?.retry)status.append(btn('load-more','Try again','refresh',()=>{hasMore=true;loadMore();}));
 else if(feed.children.length)status.append(el('span','end','You’ve reached the end of this feed.'));
}
function requestPage(){
 return {mode:view==='saved'?'saved':mode,language,exclude:[...seen],session:recent.slice(),reading:hints()};
}
// Start one local look-ahead after a scroll, well before the load sentinel.
// Do not use the GitHub request budget or mutate the rendered feed here.
window.addEventListener('scroll',()=>{
 if(checkingScroll||!active()||!initialized||inflight||!hasMore||settingsOpen||view!=='for-you'||
    mode==='weekly'||document.visibilityState!=='visible'||!seen.size||globalThis.navigator?.connection?.saveData)return;
 checkingScroll=true;
 requestAnimationFrame(()=>{
   checkingScroll=false;
   if(!active()||!hasMore||inflight||settingsOpen||view!=='for-you'||mode==='weekly')return;
   const distance=sentinel.getBoundingClientRect().top-window.innerHeight;
   const id=epoch+'-'+seen.size;
   if(distance<=450||distance>1700||id===preparedFor)return;
   preparedFor=id;
   call('prepare',requestPage()).catch(()=>{});
 });
},{passive:true});
async function loadMore(){
 if(!active()||!hasMore||inflight||!initialized)return;
 const id=epoch,force=pendingForce;
 pendingForce=false;inflight=true;loading();
 try{
   const result=await call('batch',{...requestPage(),force});
   if(id!==epoch||!active())return;
   stats=result.stats;renderStats();
   let added=0;
   for(const item of result.items){
     const key=item.repo.full_name.toLowerCase();
     if(!seen.has(key)){seen.add(key);feed.append(card(item));added++;}
   }
   hasMore=!!result.hasMore&&added>0;
   finish(result);
 }catch(e){
   if(id!==epoch)return;
   hasMore=false;notice.hidden=false;notice.textContent=e.message;finish({retry:true});
 }finally{
   inflight=false;
   if(id!==epoch)loadMore();
   else if(active()&&hasMore&&sentinel.getBoundingClientRect().top<window.innerHeight+220)requestAnimationFrame(()=>loadMore());
 }
}
function reload(force=false){
 clearLook();
 if(initialized)resumeBar.hidden=true;
 epoch++;hasMore=true;pendingForce=force;seen.clear();
 feed.replaceChildren();toast.hidden=true;notice.hidden=true;
 renderView();loading();observer.disconnect();observer.observe(sentinel);loadMore();
}
function homeTarget(){
 if(location.hostname!=='github.com'||!/^\/(dashboard\/?)?$/.test(location.pathname))return null;
 const main=document.querySelector('main');
 if(!main||(!detected()&&!document.body?.classList.contains('logged-in')))return null;
 // Only replace the dashboard's central content. Leave global navigation and sidebars alone.
 return main.querySelector('#dashboard > .news')||main.querySelector('#dashboard .news')
   ||main.querySelector('[data-testid="dashboard-feed"],feed-container,#dashboard-feed,.js-news-feed')
   ||main.querySelector('#dashboard');
}
function detach(){
 clearLook();
 epoch++;generation++;observer.disconnect();hasMore=false;initialized=false;
 if(nativeFeed){nativeFeed.hidden=wasHidden;nativeFeed.removeAttribute('data-starflow-hidden');}
 nativeFeed=null;recent=[];reading=[];resumeBar.hidden=true;
 welcome.hidden=true;welcome.replaceChildren();root.remove();toast.hidden=true;feed.replaceChildren();seen.clear();
}
async function attach(target){
 if(nativeFeed===target&&root.isConnected)return;
 if(nativeFeed)detach();
 nativeFeed=target;wasHidden=target.hidden;tabs['for-you'].disabled=tabs.saved.disabled=false;
 mode='for-you';selectMode.value=mode;language='';selectLang.value='';pendingForce=false;
 target.before(root);
 view='for-you';settingsDialog.hidden=true;settingsOpen=false;
 settingsBtn.setAttribute('aria-expanded','false');
 renderView();loading();
 const session=++generation;
 try{
   const init=await call('init',{detected:detected(),home:true});
   if(generation!==session||nativeFeed!==target||!root.isConnected)return;
   if(init.accountChanged){
     view='dashboard';renderView();
     tabs['for-you'].disabled=tabs.saved.disabled=true;
     showToast('Starflow is paused for this GitHub account. Use a separate browser profile or change the username in extension settings.');
     return;
   }
   initialized=true;stats=init;renderStats();
   if(init.welcome)showWelcome();
   if(view==='for-you'&&mode==='for-you'&&!language&&!pendingForce&&init.cached?.length){
     for(const item of init.cached){seen.add(item.repo.full_name.toLowerCase());feed.append(card(item));}
     hasMore=true;finish();observer.observe(sentinel);
     const before=epoch;
     call('warm',{detected:detected()}).then(fresh=>{
       if(before===epoch&&active()&&fresh.settings){stats=fresh;renderStats();}
     }).catch(()=>{});
   }else if(view!=='dashboard')reload(pendingForce);
   if(view==='for-you')offerResume(init.resume);
 }catch(e){
   if(generation!==session||nativeFeed!==target||!root.isConnected)return;
   notice.hidden=false;notice.textContent=e.message;
   status.replaceChildren(btn('load-more','Retry','refresh',()=>{detach();synchronize();}));
 }
}
let lastVisit='',scheduled=false,caching=false;
function synchronize(){
 if(caching)return;
 if(!ext.runtime?.id){detach();monitor.disconnect();return;}
 const target=homeTarget();
 if(target){
   if(target!==nativeFeed||!root.isConnected)attach(target);
 }else if(nativeFeed)detach();
 const repo=document.querySelector('meta[name="octolytics-dimension-repository_nwo"]')?.content;
 const publicRepo=document.querySelector('meta[name="octolytics-dimension-repository_public"]')?.content==='true';
 if(!target&&repo&&publicRepo&&location.pathname.toLowerCase()==='/'+repo.toLowerCase()&&lastVisit!==repo){
   lastVisit=repo;call('visit',{repo}).catch(()=>{});
 }else if(target)lastVisit='';
}
function schedule(){
 if(scheduled)return;
 scheduled=true;requestAnimationFrame(()=>{scheduled=false;synchronize();});
}
const monitor=new MutationObserver(schedule);
monitor.observe(document.documentElement,{childList:true,subtree:true});
function resume(){caching=false;schedule();}
for(const event of ['turbo:load','turbo:render','pjax:end'])document.addEventListener(event,resume);
document.addEventListener('turbo:before-cache',()=>{caching=true;detach();});
window.addEventListener('pageshow',resume);
window.addEventListener('popstate',resume);
ext.runtime.onMessage.addListener((msg,sender,answer)=>{
 if(msg?.type!=='openFeed')return;
 synchronize();
 if(nativeFeed){
   if(tabs['for-you'].disabled){answer({mounted:true});return;}
   switchView('for-you');root.scrollIntoView({block:'start'});tabs['for-you'].focus({preventScroll:true});
 }
 answer({mounted:!!nativeFeed});
});
synchronize();
})();
