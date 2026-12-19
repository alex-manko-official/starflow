/* Integration smoke test: real MV3 extension in Chromium, a synthetic GitHub page and mocked GitHub API. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const output=process.env.STARFLOW_FRAMES;
const live=process.env.STARFLOW_LIVE==='1'||(process.env.GITHUB_ACTIONS==='true'&&process.env.GITHUB_EVENT_NAME==='push');
const report=async text=>{
 console.log(text);
 if(process.env.GITHUB_STEP_SUMMARY)await fs.appendFile(process.env.GITHUB_STEP_SUMMARY,text+'\n\n');
};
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
   const mock=(name,i=0)=>({id:Math.abs([...name].reduce((a,c)=>Math.imul(a,31)+c.charCodeAt(0),0)),full_name:name,description:'A thoughtfully built toolkit for fast developer workflows, automation, and productive terminals.',language:i%3===0?'Rust':i%3===1?'Python':'TypeScript',topics:i%3===0?['cli','terminal','rust']:i%3===1?['automation','developer-tools']:['developer-tools','typescript'],stargazers_count:120+i*75,forks_count:14+i,created_at:new Date(Date.now()-40*864e5).toISOString(),pushed_at:new Date().toISOString()});
   globalThis.fetch=async (input,opts)=>{
      const u=new URL(String(input)),p=u.pathname,page=Number(u.searchParams.get('page')||1);
      let body=[];
      if(p.endsWith('/readme')){
        if(opts.headers.Accept!=='application/vnd.github.html+json')return new Response('',{status:406});
        const markup='<article><h1 id="user-content-setup">Install</h1><a href="#setup">Start here</a>'+
          '<p><strong>Try it</strong> <a href="./guide.md">Docs</a></p>'+
          '<img src="assets/logo.png" onerror="bad()" alt="Logo">'+
          '<div class="highlight"><pre><code><span class="pl-k">const</span> x = 1;</code></pre></div>'+
          '<table><tr><th>Title</th></tr><tr><td>Flag</td></tr></table>'+
          '<details><summary>More</summary><ul><li>Extra</li></ul></details>'+
          '<img src="https://example.invalid/tracker" alt="Remote">'+
          '<script>bad()</script><iframe src="https://example.invalid/frame"></iframe>'+
          '<a href="javascript:bad()" onclick="bad()">untrusted</a><p>'+('context '.repeat(500))+'</p>'+
          '<h2>Final section</h2></article>';
        return new Response(markup,{headers:{'Content-Type':'text/html'}});
      }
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
 const remote=[];
 if(!demo){
   await ctx.route('https://raw.githubusercontent.com/**',r=>r.fulfill({contentType:'image/png',path:path.join(ext,'icons/48.png')}));
   await ctx.route('https://example.invalid/**',r=>{remote.push(r.request().url());return r.abort();});
 }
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
 await wait('.welcome:not([hidden])');
 await click('.interest');
 await wait('.interest[aria-pressed=true]');
 await click('.skip');
 await wait('.welcome[hidden]');
 if(demo){await demo.record({page,wait,cdp,output});return;}
 await page.emulateMedia({reducedMotion:'reduce'});
 await click('.repo-card:first-child button.why');
 await wait('.repo-card:first-child .why[aria-expanded=true]');
 assert.match(await html('.repo-card:first-child .explanation:not([hidden])'),/Why this recommendation.*(?:GitHub stars|your own projects|Matches your language|Starred by)/s);
 await page.keyboard.press('Escape');
 await wait('.repo-card:first-child .explanation[hidden]');
 await page.keyboard.press('Enter');
 await click('.repo-card:first-child .tune');
 await wait('.settings:not([hidden]) select.variety:focus');
 await page.keyboard.press('End');
 await page.keyboard.press('Tab');
 const saveNode=await wait('.settings .primary');
 await cdp.send('DOM.scrollIntoViewIfNeeded',{nodeId:saveNode});
 await click('.settings .primary');
 await wait('.settings[hidden]');
 await wait('.repo-card');
 const options=await ctx.newPage();
 await options.goto(new URL('/options.html',worker.url()).href);
 await options.waitForFunction(()=>document.querySelector('#variety').value==='curious');
 await options.selectOption('#variety','balanced');
 await options.click('#profile button[type=submit]');
 await options.getByText('Profile saved.',{exact:false}).waitFor();
 await options.close();
 await page.bringToFront();
 await page.evaluate(()=>window.scrollTo(0,0));
 await page.reload();
 await wait('.repo-card');
 await report('Why this recommendation, keyboard dismissal, feed variety and advanced settings passed.');
 await page.keyboard.press('j');
 await wait('.repo-card:first-child .repo-title:focus');
 await page.keyboard.press('j');
 await wait('.repo-card:nth-child(2) .repo-title:focus');
 await page.keyboard.press('k');
 await wait('.repo-card:first-child .repo-title:focus');
 await page.evaluate(()=>window.scrollTo(0,0));
 await click('.repo-card:first-child .readme');
 await wait('.markdown-body h2');
 const preview=await html('.markdown-body');
 assert.match(preview,/Final section/);
 assert.match(preview,/href="https:\/\/github.com\/[^"]+\/blob\/HEAD\/guide.md"/);
 assert.match(preview,/raw.githubusercontent.com.*assets\/logo.png/);
 assert.doesNotMatch(preview,/javascript:|onerror=|onclick=|<script|<iframe|<img[^>]*example.invalid/i);
 for(const selector of ['h1','strong','table td','pre code .pl-k','details summary','ul li']){
   assert.ok(await query('.markdown-body '+selector),selector);
 }
 assert.deepEqual(remote,[]);
 await click('.repo-card:first-child .readme');
 await wait('.repo-card:first-child .preview[hidden]');
 await report('README passed formatting, full-length text, relative links, GitHub images and unsafe content checks.');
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
 await wait('.welcome[hidden]');
 await page.evaluate(()=>window.scrollTo(0,0));
 async function mode(value){
   const nodeId=await wait('select[aria-label="Filter repositories"]');
   const {object}=await cdp.send('DOM.resolveNode',{nodeId});
   await cdp.send('Runtime.callFunctionOn',{objectId:object.objectId,functionDeclaration:"function(v){this.value=v;this.dispatchEvent(new Event('change'));}",arguments:[{value}]});
 }
 await mode('weekly');
 await wait('.repo-card:nth-child(7)');
 assert.equal(await query('.repo-card:nth-child(8)'),0);
 assert.equal(await query('.similar'),0);
 await mode('trending');
 await wait('.repo-card');
 assert.match(await html('.feed'),/Star pace since launch/);
 await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
 assert.ok(await page.evaluate(()=>matchMedia('(any-pointer:coarse)').matches));
 for(const colorScheme of ['light','dark']){
   await page.emulateMedia({colorScheme,reducedMotion:'reduce'});
   await page.evaluate(theme=>{
     document.documentElement.style.setProperty('--bgColor-default',theme==='dark'?'#0d1117':'#ffffff');
     document.documentElement.style.setProperty('--fgColor-default',theme==='dark'?'#e6edf3':'#1f2328');
   },colorScheme);
   for(const width of [320,375,600,768,1024]){
     await page.setViewportSize({width,height:840});
     await cdp.send("Emulation.setTouchEmulationEnabled",{enabled:true,maxTouchPoints:5});
     await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
     const box=await page.locator('#starflow-root').evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth}));
     assert.ok(box.width&&box.scroll<=box.width+1,JSON.stringify({colorScheme,width,box}));
     for(const sel of ['.nav-btn','.icon-btn','.control','.repo-card .saved','.repo-card .readme','.repo-card button.why']){
       const {model}=await cdp.send('DOM.getBoxModel',{nodeId:await wait(sel)});
       assert.ok(model.height>=44,sel+' target too small at '+width);
     }
   }
 }
 await page.setViewportSize({width:375,height:844});
 const readmeNode=await wait('.repo-card:first-child .readme');
 await cdp.send('DOM.scrollIntoViewIfNeeded',{nodeId:readmeNode});
 const tapBox=(await cdp.send('DOM.getBoxModel',{nodeId:readmeNode})).model.border;
 const point={x:(tapBox[0]+tapBox[4])/2,y:(tapBox[1]+tapBox[5])/2};
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await wait('.markdown-body h2');
 await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:false});
 await report('Touch emulation passed at 320, 375, 600, 768 and 1024 px in both themes. A tap opened the README.');
 if(live){
   await ctx.unroute('https://github.com/**');
   await page.goto('https://github.com/',{waitUntil:'domcontentloaded',timeout:45000});
   await page.locator('main').first().waitFor({state:'attached',timeout:10000});
   assert.equal(new URL(page.url()).origin,'https://github.com');
   assert.equal(await page.locator('#starflow-root').count(),0);
   await report('Chromium left live signed-out GitHub Home intact.');
 }
 console.log('MV3 integration OK: onboarding, J and K, weekly picks, trending, inline mounting, saving, dashboard, feedback, undo, scrolling and navigation');
 }finally{await ctx.close();await fs.rm(profile,{recursive:true,force:true});}
 if(!demo&&(process.env.GITHUB_ACTIONS||process.env.STARFLOW_FIREFOX||live)){
   const {execFileSync}=require('node:child_process');
   const log=execFileSync('python3',['-B',path.join(__dirname,'firefox.py')],{
     env:{...process.env,STARFLOW_LIVE:live?'1':'0'},encoding:'utf8',timeout:265000});
   await report(log.trim());
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
