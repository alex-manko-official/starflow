(() => {
'use strict';
if (document.getElementById('repocurrent-root')) return;
const root=document.createElement('div');root.id='repocurrent-root';
document.documentElement.append(root);
const shadow=root.attachShadow({mode:'closed'});
const style=document.createElement('link');style.rel='stylesheet';style.href=chrome.runtime.getURL('feed.css');shadow.append(style);
const mount=document.createElement('div');mount.className='rc';shadow.append(mount);
const icons={
 logo:'<path d="M4 6h16M4 12h12M4 18h8"/><circle cx="19" cy="18" r="1.7" fill="currentColor" stroke="none"/>',
 compass:'<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',
 refresh:'<path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/>',
 settings:'<circle cx="12" cy="12" r="3"/><path d="m10 3-.8 2.5L7 6.7l-2.6-.5L2.7 9l1.8 2v2l-1.8 2 1.7 2.8 2.6-.5 2.2 1.2L10 21h4l.8-2.5 2.2-1.2 2.6.5 1.7-2.8-1.8-2v-2l1.8-2-1.7-2.8-2.6.5-2.2-1.2L14 3z"/>',
 star:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z"/>',
 fork:'<circle cx="6" cy="5" r="2"/><circle cx="18" cy="5" r="2"/><circle cx="12" cy="19" r="2"/><path d="M6 7v2c0 3 6 3 6 6v2m6-10v2c0 3-6 3-6 6"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 arrow:'<path d="M7 17 17 7M7 7h10v10"/>',
 like:'<path d="M7 10v10H3V10zm3 10h7a2 2 0 0 0 2-1.6l1-6a2 2 0 0 0-2-2.4h-5l1-5a2 2 0 0 0-4-1l-3 6"/>',
 bookmark:'<path d="M6 4h12v17l-6-4-6 4z"/>',
 hide:'<path d="M5 12h14"/><circle cx="12" cy="12" r="9"/>',
 chevron:'<path d="m9 18 6-6-6-6"/>',
 spark:'<path d="m12 2 2.3 7.7L22 12l-7.7 2.3L12 22l-2.3-7.7L2 12l7.7-2.3z"/>',
 menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
 external:'<path d="M13 5h6v6M19 5l-9 9M19 13v6H5V5h6"/>',
 };
function icon(name,size=18){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('width',size);s.setAttribute('height',size);s.setAttribute('fill','none');s.setAttribute('stroke','currentColor');s.setAttribute('stroke-width','1.65');s.setAttribute('stroke-linecap','round');s.setAttribute('stroke-linejoin','round');s.setAttribute('aria-hidden','true');s.innerHTML=icons[name]||'';return s;}
function el(tag,cls='',txt=''){const e=document.createElement(tag);if(cls)e.className=cls;if(txt)e.textContent=txt;return e;}
function btn(cls,txt,ic,fn){const b=el('button',cls);b.type='button';if(ic)b.append(icon(ic));if(txt)b.append(document.createTextNode(txt));if(fn)b.addEventListener('click',fn);return b;}
function labelButton(b,label){b.title=label;b.setAttribute('aria-label',label);return b;}
function append(parent,...children){parent.append(...children);return parent;}
async function call(type,extra={}){const ans=await chrome.runtime.sendMessage({type,...extra});if(!ans?.ok)throw new Error(ans?.error||'Расширение не отвечает. Перезагрузи страницу.');return ans.result;}
const detected=()=>document.querySelector('meta[name="user-login"]')?.content||document.querySelector('meta[name="actor-login"]')?.content||'';
const langColors={JavaScript:'#eed657',TypeScript:'#5a9cf5',Python:'#6ca6d4',Rust:'#e38966',Go:'#5dd4e5',Java:'#d4a47b',Ruby:'#e67370',C:'#9aa5b7','C++':'#ed80a1','C#':'#85d277',Shell:'#a8d26e',Swift:'#ef9271',Kotlin:'#b18cf4',HTML:'#eb997f',CSS:'#a38beb',Vue:'#71d1ab',Dart:'#75c5fa'};
const number=n=>Intl.NumberFormat('en',{notation:n>=1000?'compact':'standard',maximumFractionDigits:1}).format(n);
function since(value){let d=Math.max(0,Math.floor((Date.now()-Date.parse(value))/864e5));return !Number.isFinite(d)?'—':d===0?'сегодня':d<30?d+' дн. назад':d<365?Math.floor(d/30)+' мес. назад':Math.floor(d/365)+' г. назад';}
let panel,scrollBox,feed,side,notice,status,observer,settingsDialog,toast,mode='for-you',language='',stats=null,seen=new Set(),busy=false,hasMore=true,epoch=0,open=false,settingsOpen=false,lastFocus=null,prevOverflow='',tombstones=[],pendingReload=false,pendingForce=false;
const launcher=btn('launcher','Лента', 'logo',()=>openFeed());launcher.setAttribute('aria-label','Открыть RepoCurrent');mount.append(launcher);
let menuBtn,profileInput,topicInput,collabCheck,visitCheck,selectLang,tabButtons={};
const modeTitle={'for-you':'Для тебя','new':'Недавние проекты','small':'Небольшие проекты','saved':'Сохранённое'};
const modeSubtitle={'for-you':'Новые репозитории на основе твоих интересов.','new':'Репозитории, созданные за последний год.','small':'От 5 до 1 000 звёзд — находки, которые легко пропустить.','saved':'Твоя локальная коллекция интересных проектов.'};
function showToast(message,undo){if(!toast)return;toast.replaceChildren(el('span','',message));if(undo)toast.append(btn('textbtn','Отменить',null,undo));toast.hidden=false;clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>toast.hidden=true,6500);}
function createUI(){
  panel=el('section','panel');panel.setAttribute('aria-label','RepoCurrent');panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');
  panel.tabIndex=-1;
  const header=el('header','header'),brand=append(el('div','brand'),append(el('span','brand-mark'),icon('logo',26)),append(el('div','brand-text'),el('strong','','RepoCurrent'),el('span','','GitHub discovery')));
  menuBtn=labelButton(btn('icon-btn mobile-only','', 'menu',()=>side.classList.toggle('mobile-open')),'Меню');
  const headActions=append(el('div','head-actions'),menuBtn,labelButton(btn('icon-btn','', 'refresh',()=>reload(true)),'Обновить профиль и ленту'),labelButton(btn('icon-btn','', 'settings',()=>toggleSettings(true)),'Настройки'),labelButton(btn('icon-btn close-btn','', 'close',closeFeed),'Закрыть ленту'));
  header.append(brand,headActions);
  const body=el('div','body');side=el('aside','sidebar');
  const nav=el('nav','nav');nav.setAttribute('aria-label','Разделы ленты');
  for(const [m,i] of [['for-you','compass'],['new','spark'],['small','star'],['saved','bookmark']]){const b=btn('nav-btn',modeTitle[m],i,()=>setMode(m));b.append(el('span','nav-indicator'));tabButtons[m]=b;nav.append(b);}
  const profile=el('div','profile-section');profile.id='rc-profile';
  side.append(nav,el('div','side-rule'),profile);
  const info=append(el('div','side-footer'),el('span','local-dot'),' Локальная персонализация',append(el('button','plain-link','Как это работает'),icon('chevron',14)));
  info.querySelector('button').addEventListener('click',()=>toggleSettings(true));side.append(info);
  scrollBox=el('main','scroll');scrollBox.tabIndex=0;
  const inner=el('div','inner');
  const hero=el('div','hero');hero.id='rc-hero';
  const filters=el('div','filter-row');selectLang=el('select','language-select');selectLang.setAttribute('aria-label','Язык программирования');selectLang.addEventListener('change',()=>{language=selectLang.value;reload();});
  filters.append(append(el('label','filter-label'),el('span','','Язык'),selectLang),el('span','feed-count'));
  notice=el('div','notice');notice.hidden=true;notice.setAttribute('role','status');
  feed=el('div','feed');feed.setAttribute('aria-label','Репозитории');
  status=el('div','feed-status');status.setAttribute('aria-live','polite');
  const sentinel=el('div','sentinel');sentinel.setAttribute('aria-hidden','true');
  inner.append(hero,filters,notice,feed,status,sentinel);scrollBox.append(inner);
  body.append(side,scrollBox);panel.append(header,body);mount.append(panel);
  toast=el('div','toast');toast.hidden=true;toast.setAttribute('role','status');panel.append(toast);
  buildSettings();
  observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)&&open&&!settingsOpen&&hasMore&&!busy)loadMore();},{root:scrollBox,rootMargin:'280px'});
  observer.observe(sentinel);
  scrollBox.addEventListener('scroll',()=>{if(open&&!busy&&hasMore&&scrollBox.scrollHeight-scrollBox.scrollTop-scrollBox.clientHeight<420)loadMore();},{passive:true});
  panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();settingsOpen?toggleSettings(false):closeFeed();}if(e.key==='Tab'){const container=settingsOpen?settingsDialog:panel;const nodes=[...container.querySelectorAll('button:not([disabled]),a[href],input,select,[tabindex="0"]')].filter(n=>n.getClientRects().length);if(nodes.length){const a=nodes[0],z=nodes.at(-1),f=shadow.activeElement;if(e.shiftKey&&f===a){e.preventDefault();z.focus();}else if(!e.shiftKey&&f===z){e.preventDefault();a.focus();}}}});
}
function renderHero(){
 const hero=panel.querySelector('#rc-hero');hero.replaceChildren();
 const h=append(el('div','hero-title'),el('p','eyebrow','ОТКРЫВАЙ НОВОЕ'),el('h1','',modeTitle[mode]),el('p','subtitle',modeSubtitle[mode]));
 const graphic=append(el('div','hero-icon'),icon(mode==='saved'?'bookmark':mode==='small'?'star':mode==='new'?'spark':'compass',36));hero.append(h,graphic);
 Object.entries(tabButtons).forEach(([m,b])=>{b.classList.toggle('active',mode===m);b.setAttribute('aria-current',mode===m?'page':'false');});
}
function renderStats(){
 if(!stats)return;const profile=panel.querySelector('#rc-profile');profile.replaceChildren();
 const s=stats;
 profile.append(el('div','section-label','ТВОЙ ПРОФИЛЬ'),append(el('div','profile-user'),el('span','avatar',(s.username||'G').slice(0,2).toUpperCase()),append(el('div','profile-user-text'),el('strong','',s.username?'@'+s.username:'Гостевой режим'),el('span','',s.username?(s.profileTime?'Синхронизирован':'Ожидает синхронизации'):'Добавь имя GitHub'))));
 const counts=append(el('div','profile-counts'),append(el('div'),el('strong','',number(s.stars)),el('span','','Звёзды')),append(el('div'),el('strong','',number(s.own)),el('span','','Проекты')),append(el('div'),el('strong','',number(s.saved)),el('span','','Сохранено')));
 profile.append(counts);
 if(s.topics?.length){profile.append(el('div','section-label interests-label','ИНТЕРЕСЫ'));const topicsBox=el('div','chips');for(const t of s.topics.slice(0,7))topicsBox.append(el('span','chip',t));profile.append(topicsBox);}
 profile.append(btn('secondary full','Настроить профиль','settings',()=>toggleSettings(true)));
 const langs=[...new Set(['',...s.languages||[],language,...Object.keys(langColors)])];selectLang.replaceChildren();for(const lang of langs){const o=el('option','',lang||'Все языки');o.value=lang;selectLang.append(o);}selectLang.value=language;
 const fc=panel.querySelector('.feed-count');fc.textContent=mode==='saved'?s.saved+' сохранено':s.pool?number(s.pool)+' в подборке':'Подборка формируется';
 notice.replaceChildren();const lines=s.notices||[];
 if(lines.length){notice.hidden=false;for(const l of lines)notice.append(el('p','',l));}else notice.hidden=true;
}
function buildSettings(){
 settingsDialog=el('div','settings-backdrop');settingsDialog.hidden=true;
 const form=el('form','settings-drawer');form.setAttribute('aria-label','Настройки персонализации');form.setAttribute('role','dialog');
 const top=append(el('div','settings-top'),el('h2','','Настройки'),labelButton(btn('icon-btn','','close',()=>toggleSettings(false)),'Закрыть настройки'));
 const desc=el('p','muted','Настрой источники рекомендаций. Данные и реакции хранятся на этом устройстве.');
 profileInput=el('input','field');profileInput.placeholder='octocat';profileInput.autocomplete='off';profileInput.maxLength=39;profileInput.setAttribute('aria-label','Имя пользователя GitHub');
 topicInput=el('input','field');topicInput.placeholder='rust, machine-learning, cli';topicInput.maxLength=240;topicInput.setAttribute('aria-label','Темы интересов');
 const field=(title,input,help)=>append(el('label','field-wrap'),el('strong','',title),input,el('small','',help));
 const toggle=(title,help)=>{const input=el('input');input.type='checkbox';return {input,wrap:append(el('label','toggle'),append(el('div'),el('strong','',title),el('small','',help)),input)}};
 const c=toggle('Совместная фильтрация','Использовать открытые звёзды похожих пользователей.'),v=toggle('Просмотры репозиториев','Учиться на посещениях публичных проектов GitHub.');collabCheck=c.input;visitCheck=v.input;
 const err=el('p','error');err.hidden=true;
 const save=btn('primary full','Сохранить и обновить','refresh');save.type='submit';
 form.append(top,desc,field('Имя пользователя GitHub',profileInput,'Используются публичные звёзды и репозитории. Смена профиля сбрасывает местные реакции.'),field('Темы интересов',topicInput,'Через запятую, теги на английском (не более 12).'),c.wrap,v.wrap,el('div','side-rule'),btn('secondary full','Токен API и расширенные настройки','external',()=>call('openOptions').catch(e=>showToast(e.message))),err,save);
 form.addEventListener('submit',async e=>{e.preventDefault();save.disabled=true;err.hidden=true;
   try{stats=await call('settings',{settings:{username:profileInput.value.trim(),topics:topicInput.value,collaborative:collabCheck.checked,visits:visitCheck.checked}});renderStats();toggleSettings(false);reload();}catch(e){err.textContent=e.message;err.hidden=false;}finally{save.disabled=false;}
 });
 settingsDialog.addEventListener('click',e=>{if(e.target===settingsDialog)toggleSettings(false);});settingsDialog.append(form);panel.append(settingsDialog);
}
function toggleSettings(value){
 settingsOpen=value;settingsDialog.hidden=!value;
 if(value){const s=stats?.settings||{};profileInput.value=s.username||'';topicInput.value=(s.topics||[]).join(', ');collabCheck.checked=s.collaborative!==false;visitCheck.checked=!!s.visits;profileInput.focus();}else{panel.focus();if(!busy&&hasMore&&scrollBox.scrollHeight-scrollBox.scrollTop-scrollBox.clientHeight<420)loadMore();}
}
function setMode(m){if(m===mode)return;mode=m;side.classList.remove('mobile-open');reload();}
function card(item){
 const r=item.repo,id=r.full_name.toLowerCase(),f=item.feedback||{};
 const article=el('article','repo-card');article.dataset.repo=id;
 const initials=r.owner.slice(0,2).toUpperCase(),owner=append(el('div','repo-owner'),el('span','repo-avatar',initials),el('span','',r.owner));
 const url='https://github.com/'+r.full_name.split('/').map(encodeURIComponent).join('/');
 const go=el('a','open-link');go.href=url;go.target='_blank';go.rel='noopener noreferrer';go.setAttribute('aria-label','Открыть '+r.full_name+' на GitHub');go.append(icon('arrow',21));
 const top=append(el('div','repo-top'),owner,go);
 const title=el('a','repo-title',r.full_name.split('/')[1]);title.href=url;title.target='_blank';title.rel='noopener noreferrer';
 const opened=()=>call('feedback',{repo:r,action:'opened',value:true}).catch(()=>{});
 title.addEventListener('click',opened);go.addEventListener('click',opened);
 const desc=el('p','repo-desc',r.description||'Описание отсутствует.');
 const chips=el('div','chips repo-topics');for(const t of r.topics.slice(0,5))chips.append(el('span','repo-chip',t));
 const metrics=el('div','metrics');
 if(r.language){const dot=el('span','language-dot');dot.style.background=langColors[r.language]||'#a9b5b2';metrics.append(append(el('span','metric'),dot,el('span','',r.language)));}
 metrics.append(append(el('span','metric'),icon('star',15),el('span','',number(r.stargazers_count))),append(el('span','metric'),icon('fork',15),el('span','',number(r.forks_count))),append(el('span','metric metric-update'),icon('clock',15),el('span','',since(r.pushed_at||r.updated_at))));
 const reasons=append(el('div','reasons'),icon('spark',16),el('span','',(item.reasons||[]).join(' · ')));
 const actions=el('div','card-actions');
 const react=(action,text,ic)=>{
   const b=btn('react-btn',text,ic);const sync=()=>{b.classList.toggle('selected',!!f[action]);b.setAttribute('aria-pressed',String(!!f[action]));};sync();
   b.addEventListener('click',async()=>{b.disabled=true;const next=!f[action];try{const result=await call('feedback',{repo:r,action,value:next});Object.assign(f,result.feedback);stats=result.stats;renderStats();sync();
      if(action==='hidden'&&next){const nextSibling=article.nextSibling,cardEpoch=epoch;article.remove();showToast('Репозиторий скрыт.',async()=>{try{const undo=await call('feedback',{repo:r,action:'hidden',value:false});Object.assign(f,undo.feedback);stats=undo.stats;renderStats();sync();if(cardEpoch===epoch&&article.dataset.repo&&feed.isConnected){if(nextSibling?.parentNode===feed)feed.insertBefore(article,nextSibling);else feed.append(article);}toast.hidden=true;}catch(e){showToast(e.message);}});}
      else if(action==='saved'&&!next&&mode==='saved'){article.remove();showToast('Удалено из сохранённого.');}
      else showToast(action==='liked'?(next?'Учтём этот интерес в следующих рекомендациях.':'Отметка интереса снята.'):next?'Добавлено в сохранённое.':'Удалено из сохранённого.');
    }catch(e){showToast(e.message);}finally{b.disabled=false;}});
   return b;
 };
 actions.append(react('liked','Интересно','like'),react('saved','Сохранить','bookmark'),react('hidden','Скрыть','hide'));
 article.append(top,title,desc);if(chips.childNodes.length)article.append(chips);article.append(metrics,reasons,actions);return article;
}
function loading(){status.replaceChildren(append(el('div','loader'),el('span','spinner'),el('span','','Подбираем репозитории…')));}
function finish(result){status.replaceChildren();if(!feed.children.length){status.append(append(el('div','empty'),icon('compass',35),el('h3','',mode==='saved'?'Пока ничего не сохранено':'Подходящих проектов пока нет'),el('p','',mode==='saved'?'Нажми «Сохранить» на карточке в ленте.':'Попробуй изменить язык или темы интересов.')));}
 if(hasMore){status.append(btn('secondary load-more','Загрузить ещё','refresh',()=>loadMore()));}
 else if(result?.retry){status.append(btn('secondary load-more','Повторить запрос','refresh',()=>{hasMore=true;loadMore();}));}
 else if(feed.children.length){status.append(el('p','end-note','Ты посмотрел все доступные результаты.'),btn('secondary','Обновить подборку','refresh',()=>reload()));}
}
async function loadMore(force=false){
 if(!open||busy||!hasMore||settingsOpen)return;busy=true;const e=epoch;loading();
 try{const result=await call('batch',{mode,language,exclude:[...seen],force});if(e!==epoch)return;
   stats=result.stats;renderStats();for(const item of result.items){const id=item.repo.full_name.toLowerCase();if(seen.has(id))continue;seen.add(id);feed.append(card(item));}
   hasMore=!!result.hasMore;finish(result);
 }catch(err){if(e!==epoch)return;hasMore=false;notice.hidden=false;notice.replaceChildren(el('p','',err.message));finish({retry:true});}
 finally{busy=false;if(e!==epoch&&open){const forced=pendingForce;pendingReload=false;pendingForce=false;loadMore(forced);}else if(open&&hasMore&&!settingsOpen&&scrollBox.scrollHeight<=scrollBox.clientHeight+150){setTimeout(()=>loadMore(),120);}}
}
function reload(force=false){epoch++;seen=new Set();hasMore=true;feed.replaceChildren();scrollBox.scrollTop=0;renderHero();loading();if(!busy)loadMore(force);else {pendingReload=true;pendingForce=pendingForce||force;}}
async function openFeed(){
 if(open)return;open=true;lastFocus=document.activeElement;prevOverflow=document.documentElement.style.overflow;document.documentElement.style.overflow='hidden';launcher.hidden=true;
 if(!panel){createUI();renderHero();}panel.hidden=false;panel.focus();
 try{stats=await call('init',{detected:detected()});if(!open)return;renderStats();reload();}catch(e){notice.hidden=false;notice.replaceChildren(el('p','',e.message));}
}
function closeFeed(){if(!open)return;open=false;epoch++;settingsOpen=false;settingsDialog.hidden=true;panel.hidden=true;launcher.hidden=false;document.documentElement.style.overflow=prevOverflow;lastFocus?.focus?.();launcher.focus();}
chrome.runtime.onMessage.addListener(msg=>{if(msg?.type==='openFeed')openFeed();});
if(new URL(location.href).searchParams.has('repocurrent')){const u=new URL(location.href);u.searchParams.delete('repocurrent');history.replaceState(null,'',u.toString());openFeed();}
let lastPath='';
function checkVisit(){if(location.pathname===lastPath)return;lastPath=location.pathname;const parts=lastPath.split('/').filter(Boolean);if(parts.length===2&&/^[\w.-]+$/.test(parts[0])&&/^[\w.-]+$/.test(parts[1])&&document.querySelector('meta[name="octolytics-dimension-repository_nwo"]'))call('visit',{repo:parts.join('/')}).catch(()=>{});}
checkVisit();document.addEventListener('turbo:load',checkVisit);setInterval(checkVisit,1800);
})();
