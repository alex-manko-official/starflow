/* Integration smoke test: real MV3 extension in Chromium, a synthetic GitHub page and mocked GitHub API. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const output=process.env.STARFLOW_FRAMES;
const demo=output?require('./demo.cjs'):null;
(async()=>{
 const ext=path.resolve(__dirname,'..'),profile=await fs.mkdtemp(path.join(require('node:os').tmpdir(),'rc-chrome-'));
 const ctx=await chromium.launchPersistentContext(profile,{...(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{channel:'chromium'}),
   headless:true,ignoreDefaultArgs:['--disable-extensions'],viewport:demo?{width:960,height:680}:{width:1365,height:940},args:['--no-sandbox','--disable-extensions-except='+ext,'--load-extension='+ext]});
 try{
 const worker=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker',{timeout:15000});
 console.log('Extension worker ready');
 if(demo)await worker.evaluate(demo.sampleAPI);
 else await worker.evaluate(()=>{
   const mock=(name,i=0)=>({id:Math.abs([...name].reduce((a,c)=>Math.imul(a,31)+c.charCodeAt(0),0)),full_name:name,description:'A thoughtfully built toolkit for fast developer workflows, automation, and productive terminals.',language:i%3===0?'Rust':i%3===1?'Python':'TypeScript',topics:i%3===0?['cli','terminal','rust']:i%3===1?['automation','developer-tools']:['developer-tools','typescript'],stargazers_count:120+i*75,forks_count:14+i,created_at:'2026-04-04T00:00:00Z',pushed_at:'2026-12-17T00:00:00Z'});
   globalThis.fetch=async input=>{
      const u=new URL(String(input)),p=u.pathname,page=Number(u.searchParams.get('page')||1);
      let body=[];
      if(p==='/users/demo/starred')body=[{repo:mock('demo/favorite-cli'),starred_at:'2026-12-01T00:00:00Z'},{repo:mock('demo/favorite-tools',1),starred_at:'2026-11-15T00:00:00Z'}];
      else if(p==='/users/demo/repos')body=[mock('demo/my-terminal')];
      else if(p==='/search/repositories'){const q=u.searchParams.get('q');let h=0;for(let i=0;i<q.length;i++)h=(h+q.charCodeAt(i))%1024;body={total_count:1000,items:Array.from({length:40},(_,i)=>mock('maker-'+(i%12)+'/project-'+h+'-'+page+'-'+i,i))};}
      else if(p.endsWith('/stargazers'))body=[{login:'neighbor'}];
      else if(p==='/users/neighbor/starred')body=[mock('demo/favorite-cli'),mock('community/shared-terminal')];
      else if(p==='/user')body={login:'demo'};
      return new Response(JSON.stringify(body),{status:200,headers:{'content-type':'application/json','x-ratelimit-remaining':'99','x-ratelimit-reset':String(Math.floor(Date.now()/1000)+3600)}});
   };
 });
 if(demo){
   const body=await demo.home();
   await ctx.route('https://github.com/**',r=>r.fulfill({contentType:'text/html',body}));
 }else await ctx.route('https://github.com/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="user-login" content="demo"><title>GitHub fixture</title><style>body{margin:0;font:14px/1.5 system-ui}main{max-width:644px;margin:32px auto}</style><header>GitHub fixture</header><main><div id="dashboard"><h1 hidden>Dashboard</h1><div class="news"><p>Native dashboard</p></div></div></main><aside>Sidebar</aside>'}));
 const page=ctx.pages()[0]||await ctx.newPage();
 await page.goto('https://github.com/');
 const cdp=await ctx.newCDPSession(page);
 const root=async()=>{const {root}=await cdp.send('DOM.getDocument',{depth:-1,pierce:true});function walk(n){if(n.attributes?.includes('starflow-root'))return n.shadowRoots?.[0];for(const k of [...(n.children||[]),...(n.shadowRoots||[])]){const result=walk(k);if(result)return result;}}return walk(root);};
 async function query(sel){const r=await root();if(!r)return 0;return (await cdp.send('DOM.querySelector',{nodeId:r.nodeId,selector:sel})).nodeId;}
 async function wait(sel){for(let i=0;i<150;i++){const nodeId=await query(sel);if(nodeId)return nodeId;await new Promise(r=>setTimeout(r,100));}throw Error('Missing '+sel);}
 async function click(sel){const id=await wait(sel);const {model}=await cdp.send('DOM.getBoxModel',{nodeId:id});const q=model.border;await page.mouse.click((q[0]+q[4])/2,(q[1]+q[5])/2);}
 async function html(sel){const nodeId=await wait(sel);return (await cdp.send('DOM.getOuterHTML',{nodeId})).outerHTML;}
 await wait('.repo-card');
 assert.equal(await page.locator('#dashboard > #starflow-root').count(),1);
 assert.equal(await page.locator('.news').isVisible(),false);
 assert.equal(await page.locator('header').isVisible(),true);
 assert.equal(await page.locator('aside').isVisible(),true);
 assert.match(await html('.profile'),/@demo/);
 assert.doesNotMatch(await html('.feed'),/favorite-cli/);
 if(demo){await demo.record({page,wait,cdp,output});return;}
 await click('.repo-card:first-child .saved');
 await wait('.saved[aria-pressed=true]');
 await click('[data-view=saved]');
 await wait('.repo-card');
 assert.match(await html('.feed'),/Saved to your collection/);
 await click('[data-view=dashboard]');
 assert.equal(await page.locator('.news').isVisible(),true);
 await click('[data-view=for-you]');
 await wait('.repo-card');
 await click('.repo-card:first-child .liked');
 await wait('.liked[aria-pressed=true]');
 await click('.repo-card:first-child .hidden');
 await wait('.toast:not([hidden]) .undo');
 await click('.undo');
 await wait('.repo-card:nth-child(12)');
 await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
 await wait('.repo-card:nth-child(13)');
 await page.evaluate(()=>{history.pushState({},'', '/demo/some-repo');document.dispatchEvent(new Event('turbo:load'));});
 await page.locator('#starflow-root').waitFor({state:'detached'});
 assert.equal(await page.locator('.news').isVisible(),true);
 await page.evaluate(()=>{history.pushState({},'', '/');document.dispatchEvent(new Event('turbo:load'));});
 await wait('.repo-card');
 assert.equal(await page.locator('#starflow-root').count(),1);
 console.log('MV3 integration OK: inline mounting, saving, dashboard, feedback, undo, scrolling and navigation');
 }finally{await ctx.close();await fs.rm(profile,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
