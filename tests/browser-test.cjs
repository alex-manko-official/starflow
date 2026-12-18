/* Integration smoke test: real MV3 extension in Chromium, a synthetic GitHub page and mocked GitHub API. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
(async()=>{
 const ext=path.resolve(__dirname,'..'),profile=path.resolve(__dirname,'../../.test-chrome');
 await fs.rm(profile,{recursive:true,force:true});
 const ctx=await chromium.launchPersistentContext(profile,{executablePath:process.env.CHROMIUM||'/usr/bin/chromium',headless:true,ignoreDefaultArgs:['--disable-extensions'],viewport:{width:1365,height:940},args:['--no-sandbox','--disable-extensions-except='+ext,'--load-extension='+ext]});
 try{
 const worker=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker',{timeout:15000});
 console.log('Extension worker ready');
 await worker.evaluate(()=>{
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
 await ctx.route('https://github.com/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="user-login" content="demo"><title>GitHub fixture</title><h1>GitHub test fixture</h1>'}));
 const page=ctx.pages()[0]||await ctx.newPage();
 await page.goto('https://github.com/?repocurrent=1');
 const cdp=await ctx.newCDPSession(page);
 const root=async()=>{const {root}=await cdp.send('DOM.getDocument',{depth:-1,pierce:true});function walk(n){if(n.attributes?.includes('repocurrent-root'))return n.shadowRoots?.[0];for(const k of [...(n.children||[]),...(n.shadowRoots||[])]){const result=walk(k);if(result)return result;}}return walk(root);};
 async function query(sel){const r=await root();if(!r)return 0;return (await cdp.send('DOM.querySelector',{nodeId:r.nodeId,selector:sel})).nodeId;}
 async function wait(sel){for(let i=0;i<150;i++){const nodeId=await query(sel);if(nodeId)return nodeId;await new Promise(r=>setTimeout(r,100));}throw Error('Missing '+sel);}
 async function click(sel){const id=await wait(sel);const {model}=await cdp.send('DOM.getBoxModel',{nodeId:id});const q=model.border;await page.mouse.click((q[0]+q[4])/2,(q[1]+q[5])/2);}
 async function html(sel){const nodeId=await wait(sel);return (await cdp.send('DOM.getOuterHTML',{nodeId})).outerHTML;}
 await wait('.repo-card');assert.match(await html('.profile-user-text'),/@demo/);
 let initial=await html('.feed');assert.match(initial,/repo-title/);assert.doesNotMatch(initial,/favorite-cli<\/a>/);
 await page.screenshot({path:path.resolve(__dirname,'../../repocurrent-preview.png')});
 await click('.repo-card:first-child .react-btn:nth-child(2)');await wait('.react-btn.selected');
 await click('.nav-btn:last-child');await new Promise(r=>setTimeout(r,450));assert.match(await html('.feed'),/Сохранено в твою коллекцию/);
 await click('.nav-btn:first-child');await wait('.repo-card');await click('.repo-card:first-child .react-btn:first-child');await wait('.react-btn.selected');
 await click('.repo-card:first-child .react-btn:last-child');await wait('.toast:not([hidden])');
 await click('.close-btn');await wait('.panel[hidden]');await click('.launcher');await wait('.repo-card');
 console.log('MV3 integration OK: launch, mocked personalized feed, save, saved tab, feedback, hide, close, reopen');
 }finally{await ctx.close();await fs.rm(profile,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
