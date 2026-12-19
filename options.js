'use strict';
const ext=globalThis.browser||chrome;
const $=id=>document.getElementById(id);
async function request(type,extra={}){const ans=await ext.runtime.sendMessage({type,...extra});if(!ans?.ok)throw new Error(ans?.error||'Extension error');return ans.result;}
function fill(s){
 if(s.canStoreToken===false){
   $('tokenForm').hidden=true;
   $('tokenState').textContent='Session storage is unavailable. Using the public API without a token.';
 }
 $('exploration').checked=s.settings.exploration!==false;$('following').checked=!!s.settings.following;$('readingTime').checked=s.settings.readingTime!==false;$('username').value=s.settings.username;$('topics').value=s.settings.topics.join(', ');$('collaborative').checked=s.settings.collaborative;$('visits').checked=s.settings.visits;if(s.canStoreToken!==false&&'hasToken'in s)$('tokenState').textContent=s.hasToken?'Your token is active until your browser restarts.':'Using the public API without a token.';}
async function run(button,fn){button.disabled=true;$('status').textContent='';try{await fn();}catch(e){$('status').textContent=e.message;}finally{button.disabled=false;}}
request('options').then(fill).catch(e=>$('status').textContent=e.message);
$('profile').addEventListener('submit',e=>{e.preventDefault();run(e.submitter,async()=>{
 const firefox=ext.runtime.getURL('').startsWith('moz-extension:');
 const permission={data_collection:['browsingActivity']};
 if(firefox&&$('visits').checked){
   const consent=await ext.permissions.request(permission);
   if(!consent){$('visits').checked=false;throw new Error('Permission declined. Visits remain off.');}
 }
 fill(await request('settings',{settings:{exploration:$('exploration').checked,following:$('following').checked,readingTime:$('readingTime').checked,username:$('username').value,topics:$('topics').value,collaborative:$('collaborative').checked,visits:$('visits').checked}}));
 if(firefox&&!$('visits').checked&&(await ext.permissions.getAll()).data_collection?.includes('browsingActivity')){
   await ext.permissions.remove(permission);
 }
 $('status').textContent='Profile saved. Reload GitHub Home to apply changes.';});});
$('tokenForm').addEventListener('submit',e=>{e.preventDefault();run(e.submitter,async()=>{if(!$('token').value.trim())throw new Error('Enter a token.');fill(await request('token',{token:$('token').value}));$('token').value='';$('status').textContent='Token verified and saved.';});});
$('removeToken').addEventListener('click',e=>run(e.currentTarget,async()=>{fill(await request('token',{token:''}));$('token').value='';$('status').textContent='Token removed.';}));
$('reset').addEventListener('click',e=>{if(!confirm('Clear all feedback, saved projects, imported stars and cached recommendations?'))return;run(e.currentTarget,async()=>{fill(await request('reset'));$('status').textContent='Local data cleared.';});});
