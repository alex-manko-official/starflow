/* Exercise the static project site without depending on Pages or a live update. */
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');

module.exports=async function testSite(ctx){
 const dir=path.resolve(__dirname,'../docs');
 const home='https://alex-manko-official.github.io/starflow/';
 const page=await ctx.newPage();
 const errors=[];
 page.on('pageerror',err=>errors.push(err.message));
 page.setDefaultTimeout(5000);
 try{
   await page.route(home+'**',async route=>{
     let file=new URL(route.request().url()).pathname.slice('/starflow/'.length)||'index.html';
     if(!/^[a-z0-9._-]+$/i.test(file)||file.startsWith('.'))return route.abort();
     await route.fulfill({path:path.join(dir,file)});
   });
   const channel='https://raw.githubusercontent.com/alex-manko-official/starflow/main/updates.json';
   const id='{939343f5-73d2-48c8-8830-fe62142cf60e}';
   const feed={addons:{[id]:{updates:[{version:'1.6.3',update_hash:'sha256:'+'1'.repeat(64),
     update_link:'https://github.com/alex-manko-official/starflow/releases/download/v1.6.3/Starflow-1.6.3.xpi'}]}}};
   let available=false;
   await page.route(channel,route=>available?route.fulfill({json:feed,headers:{'Access-Control-Allow-Origin':'*'}}):route.abort());
   await page.emulateMedia({reducedMotion:'reduce'});
   await page.goto(home);
   await page.evaluate(()=>document.fonts.ready);
   assert.ok((await fs.stat(path.join(dir,'demo.mp4'))).size>100000);
   assert.ok(await page.evaluate(()=>[...document.images].every(img=>img.naturalWidth>0)));
   for(const width of [320,375,430,660,680,768,1024,1280,1600]){
     await page.setViewportSize({width,height:844});
     const layout=await page.evaluate(()=>{
       const rect=sel=>document.querySelector(sel).getBoundingClientRect();
       return {overflow:document.documentElement.scrollWidth>innerWidth,
         clear:rect('.availability').bottom<rect('.hero').bottom,
         width:rect('.mascot').width,
         height:rect('.mascot').height,
         inBounds:[...document.querySelectorAll('.cta a,.topics button,.card-title a,.download:not([hidden])')]
           .every(el=>el.getBoundingClientRect().right<=innerWidth)};
     });
     assert.ok(!layout.overflow&&layout.clear&&layout.width>95&&layout.height>95&&layout.inBounds,
       JSON.stringify({width,layout}));
   }
   await page.setViewportSize({width:375,height:844});
   await page.click('#watch');
   await page.waitForSelector('dialog[open]');
   await page.keyboard.press('Escape');
   await page.waitForSelector('dialog',{state:'hidden'});
   await page.click('[data-topic=ml]');
   assert.equal(await page.textContent('#project'),'pytorch');
   await page.click('#reader');
   assert.ok(await page.isVisible('#readme'));
   await page.click('#save');
   await page.click('#next');
   assert.equal(await page.textContent('#project'),'transformers');
   await page.click('#saved');
   assert.equal(await page.textContent('#project'),'pytorch');
   await page.click('#save');
   assert.ok(await page.isVisible('.empty'));
   await page.click('#back');
   await page.click('[data-tab=firefox]');
   assert.match(await page.getAttribute('#xpi','href'),/1\.6\.2\.xpi$/);
   await page.click('[data-tab=chrome]');
   assert.ok(await page.isVisible('#zip'));
   await page.locator('summary').first().click();
   assert.equal(await page.locator('details[open]').count(),1);
   available=true;
   await page.goto(home+'?channel=published#install');
   await page.locator('#install').scrollIntoViewIfNeeded();
   await page.waitForSelector('#zip[href$="1.6.3.zip"]',{state:'attached'});
   assert.match(await page.getAttribute('#xpi','href'),/1\.6\.3\.xpi$/);
   assert.match(await page.getAttribute('#mobile a','href'),/^https:\/\/addons.mozilla.org\//);
   assert.deepEqual(errors,[]);
 }finally{await page.close();}
};
