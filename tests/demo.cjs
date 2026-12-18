/* Capture the real unpacked extension in the browser test. The surrounding
   Home page and API data are isolated fixtures, with no account or token. */
'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');

async function home(){
 const logo=(await fs.readFile(path.join(__dirname,'../icons/48.png'))).toString('base64');
 return `<!doctype html><meta name="user-login" content="demo">
 <style>
 :root{color-scheme:dark;--bgColor-default:#0d1117;--fgColor-default:#f0f6fc;--fgColor-muted:#98a3b3;--borderColor-default:#30363d;--borderColor-muted:#212830;--bgColor-muted:#151b23;--fgColor-accent:#58a6ff;--bgColor-accent-muted:#122a46;--control-bgColor-rest:#212830;--underlineNav-borderColor-active:#ff707c}
 *{box-sizing:border-box}body{margin:0;color:#f0f6fc;background:#0d1117;font:14px/1.5 Arial,sans-serif}
 header{height:56px;background:#010409;display:flex;align-items:center;gap:14px;border-bottom:1px solid #30363d;padding:0 24px;font-weight:bold}
 header span{margin-left:auto;color:#98a3b3;font-size:12px;font-weight:400}
 .search{color:#98a3b3;padding:4px 10px;border:1px solid #30363d;border-radius:6px;margin:12px 0 16px;font-size:12px}
 aside{background:#0d1117;position:absolute;top:56px;bottom:0;left:0;width:218px;border-right:1px solid #30363d;padding:26px 20px;font-size:13px}
 aside div{margin:12px 0}aside i{display:inline-block;width:14px;height:14px;border-radius:4px;margin-right:8px;vertical-align:-2px}
 main{margin:18px 24px 0 242px}h1{font-size:21px;margin:0 0 10px}
 #pointer{position:fixed;pointer-events:none;z-index:9999;filter:drop-shadow(0 1px 3px #0009)}
 </style>
 <header><svg width="20" height="20" viewBox="0 0 20 20"><path stroke="#bfc7d5" stroke-width="1.7" d="M2 5h16M2 10h16M2 15h16"/></svg>
 GitHub&nbsp; / &nbsp;Dashboard<span>Sample data</span><img width="30" height="30" src="data:image/png;base64,${logo}"></header>
 <aside><b>Top repositories</b><div class="search">Find a repository…</div>
 ${['demo/dotfiles','demo/rust-notes','demo/dev-tools','demo/terminal'].map((r,i)=>'<div><i style="background:'+['#ff6977','#9e87ed','#58a6ff','#4cc995'][i]+'"></i>'+r+'</div>').join('')}</aside>
 <main><div id="dashboard"><h1>Home</h1><div class="news">Dashboard</div></div></main>
 <svg id="pointer" width="23" height="27" viewBox="0 0 23 27"><path d="M2 2L20 16L12 17L9 25Z" fill="#fff" stroke="#111827" stroke-linejoin="round" stroke-width="2"/></svg>`;
}

// Runs inside the test service worker. Never call the network during recording.
function sampleAPI(){
 const examples=[
 ['sharkdp/bat','Read files in your terminal with syntax highlighting and Git changes.','Compare a file with its last commit. Line numbers and change markers appear alongside the code.'],
 ['BurntSushi/ripgrep','Search a directory tree for text while respecting your ignore files.','Try rg TODO src to find outstanding tasks in your source files.'],
 ['sharkdp/fd','Find files with a short command and sensible defaults.','Run fd with a filename pattern to search the current directory and its subdirectories.'],
 ['eza-community/eza','List files with readable permissions, icons and Git status.','Use a tree view to inspect a project without leaving your shell.'],
 ['ajeetdsouza/zoxide','Jump to frequently used directories with a few keystrokes.','Visit a project once, then use a short part of its name to jump back.'],
 ['starship/starship','Build a fast, customizable prompt for your shell.','Choose the modules that matter to you, from branch names to language versions.'],
 ['dalance/procs','Explore running processes and their resource usage.'],
 ['Byron/dua-cli','Find out which directories take up the most disk space.'],
 ['ClementTsang/bottom','Watch CPU, memory and network activity from a terminal.'],
 ['casey/just','Keep the commands for a project in a single recipe file.'],
 ['dandavison/delta','Read Git diffs with side-by-side syntax highlighting.','Run git diff | delta to inspect edits in your terminal. Try --side-by-side to compare both versions.'],
 ['dbrgn/tealdeer','Find practical command examples without leaving the shell.'],
 ['XAMPPRocky/tokei','Count lines of code by language in a project.'],
 ['extrawurst/gitui','Stage changes and browse Git history from the keyboard.'],
 ['zellij-org/zellij','Organize multiple terminal panes in one workspace.'],
 ['nushell/nushell','Transform structured data with shell pipelines.'],
 ['bootandy/dust','See disk usage as a compact directory tree.'],
 ['Canop/broot','Navigate large directories and find files interactively.']
 ];
 let seed=18;
 Math.random=()=>((seed=Math.imul(seed,48271)>>>0)/4294967296);
 const make=([full_name,description],i)=>({id:i+1,full_name,description,topics:['cli','terminal','rust'],language:'Rust',
   stargazers_count:Math.round(58000/(1+i*.7)),forks_count:Math.round(1024/(1+i*.6)),
   pushed_at:new Date(Date.now()-(i+1)*86400000).toISOString(),created_at:'2022-05-01'});
 const items=examples.map(make);
 globalThis.fetch=async input=>{
   const p=new URL(String(input)).pathname;
   let body=[];
   if(p==='/users/demo/starred')body=[{repo:make(['demo/seed','Read and search terminal files with Git syntax highlighting.'],100),starred_at:new Date().toISOString()}];
   if(p==='/search/repositories')body={items,total_count:items.length};
   if(p.endsWith('/readme')){
     const [name,desc,more]=examples.find(([id])=>id.toLowerCase()===p.slice(7,-7))||examples[0];
     body={encoding:'base64',content:btoa(name+'\n\n'+(more||desc))};
   }
   return new Response(JSON.stringify(body));
 };
}
async function record({page,wait,cdp,output}){
 await fs.mkdir(output,{recursive:true});
 let x=190,y=160,n=0;
 const name=()=>path.join(output,String(n++).padStart(4,'0')+'.png');
 async function frame(count=1,pressed=false){
   await page.mouse.move(x,y);
   await page.evaluate(({x,y,pressed})=>{
     const icon=document.getElementById('pointer');
     icon.style.left=(x-2)+'px';icon.style.top=(y-2)+'px';
     icon.style.transformOrigin='top left';icon.style.transform=pressed?'scale(.8)':'';
     icon.firstElementChild.setAttribute('fill',pressed?'#ff6977':'white');
   },{x,y,pressed});
   const file=name();
   await page.screenshot({path:file});
   for(let i=1;i<count;i++)await fs.copyFile(file,name());
 }
 async function hit(selector,hold){
   const {model}=await cdp.send('DOM.getBoxModel',{nodeId:await wait(selector)});
   const q=model.border,xx=(q[0]+q[4])/2,yy=(q[1]+q[5])/2;
   assert.ok(yy>0&&yy<page.viewportSize().height,selector);
   const fromX=x,fromY=y;
   for(let i=1;i<=9;i++){
     const a=(1-Math.cos(i*Math.PI/9))/2;
     x=fromX+(xx-fromX)*a;y=fromY+(yy-fromY)*a;await frame();
   }
   await frame(2,true);await page.mouse.click(x,y);
   await page.waitForTimeout(140);await frame(hold);
 }
 const first='.repo-card:first-child ';
 await wait(first+'.readme');
 await page.evaluate(()=>document.fonts.ready);
 await frame(16);
 await hit(first+'.readme',23);
 await wait('.preview:not([hidden])');
 await hit(first+'.readme',5);
 await hit(first+'.similar',15);
 await wait('.repo-card:nth-child(13)');
 for(let i=1;i<=12;i++){
   await page.evaluate(d=>window.scrollTo(0,d),Math.round(145*(1-Math.cos(Math.PI*i/12))));
   await frame();
 }
 await frame(9);
 await hit('.repo-card:nth-child(2) .saved',13);
 await wait('.saved[aria-pressed=true]');
 for(let i=11;i>=0;i--){
   await page.evaluate(d=>window.scrollTo(0,d),Math.round(145*(1-Math.cos(Math.PI*i/12))));
   await frame();
 }
 await hit('[data-view=saved]',20);
 await wait('.repo-card .saved[aria-pressed=true]');
 await hit('[data-view=for-you]',11);
 console.log('Captured',n,'frames of the unpacked extension');
}
module.exports={home,sampleAPI,record};
