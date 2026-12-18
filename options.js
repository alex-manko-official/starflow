'use strict';
const $=id=>document.getElementById(id);
async function request(type,extra={}){const ans=await chrome.runtime.sendMessage({type,...extra});if(!ans?.ok)throw new Error(ans?.error||'Ошибка расширения');return ans.result;}
function fill(s){$('username').value=s.settings.username;$('topics').value=s.settings.topics.join(', ');$('collaborative').checked=s.settings.collaborative;$('visits').checked=s.settings.visits;if('hasToken'in s)$('tokenState').textContent=s.hasToken?'Токен активен до перезапуска Chrome.':'Гостевой доступ (без токена).';}
async function run(button,fn){button.disabled=true;$('status').textContent='';try{await fn();}catch(e){$('status').textContent=e.message;}finally{button.disabled=false;}}
request('options').then(fill).catch(e=>$('status').textContent=e.message);
$('profile').addEventListener('submit',e=>{e.preventDefault();run(e.submitter,async()=>{fill(await request('settings',{settings:{username:$('username').value,topics:$('topics').value,collaborative:$('collaborative').checked,visits:$('visits').checked}}));$('status').textContent='Профиль сохранён.';});});
$('tokenForm').addEventListener('submit',e=>{e.preventDefault();run(e.submitter,async()=>{if(!$('token').value.trim())throw new Error('Введи токен.');fill(await request('token',{token:$('token').value}));$('token').value='';$('status').textContent='Токен проверен.';});});
$('removeToken').addEventListener('click',e=>run(e.currentTarget,async()=>{fill(await request('token',{token:''}));$('token').value='';$('status').textContent='Токен удалён.';}));
$('reset').addEventListener('click',e=>{if(!confirm('Удалить все реакции, сохранённые проекты, профиль звёзд и кэш?'))return;run(e.currentTarget,async()=>{fill(await request('reset'));$('status').textContent='Локальные данные очищены.';});});
