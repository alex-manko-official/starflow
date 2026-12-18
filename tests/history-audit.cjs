/* Redacted review of reachable Git objects. Run from the repository root.
   Never print matched values, filenames, full identities or commit messages. */
'use strict';
const {execFileSync}=require('node:child_process');
const git=(...args)=>execFileSync('git',args,{maxBuffer:128*1024*1024});
const read=(...args)=>git(...args).toString('utf8').trimEnd();
if(read('rev-parse','--is-shallow-repository')!=='false')throw Error('Use a full clone.');
const commits=read('rev-list','--all').split('\n').filter(Boolean);
const tags=read('for-each-ref','--format=%(objectname) %(objecttype)','refs/tags').split('\n').filter(Boolean);
const files=new Set(),paths=new Set(),authors=new Set(),emails=new Set();
let alerts=0,images=0,exposed=0;
const maskedEmail=e=>/@(?:users\.)?noreply\.github\.com$|^noreply@github\.com$|\.invalid$/i.test(e);
const rules=[
 ['private key',/-----BEGIN (?:[\w ]+ )?PRIVATE KEY-----/],
 ['token',/\b(?:gh[pousr]_[\w]{24,}|github_pat_[\w]{30,}|[AS]KIA[A-Z0-9]{16}|ASIA[A-Z0-9]{16}|AIza[\w-]{32,}|sk-[a-zA-Z0-9_-]{20,}|xox[baprs]-[\w-]{20,}|eyJ[\w-]{8,}\.[\w-]{10,}\.[\w-]{8,})\b/],
 ['credential',/(?:password|passwd|secret|access[_-]?key|api[_-]?key|token)["']?\s*[:=]\s*["'][^\s"']{12,}["']|(?:https?|ssh):\/\/[^/\s:]+:[^/\s]+@|Bearer\s+[\w.-]{16,}/i],
 ['email',/(?<![\w.+-])(?!noreply@github\.com\b)[\w.+-]+@(?!(?:users\.)?noreply\.github\.com\b|[\w.-]+\.invalid\b|example\.(?:org|com)\b)[\w.-]+\.[a-z]{2,}/i],
 ['phone',/(?:^|[^\w)])\+\d{1,3}[\s(.-]*\d{2,4}[\s).-]*\d{3}[\s.-]*\d{2}[\s.-]*\d{2}\b/],
 ['home directory',/(?:\/(?:Users|home)\/[^\/\s]+\/|[a-z]:\\Users\\[^\\\s]+\\)/],
 ['address or ID',/\b(?:street address|social security|passport number|date of birth|home address)\s*[:=]|\b\d{3}-\d{2}-\d{4}\b/i],
 ['private network',/\b(?:192\.168|10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}\b/],
 ['sensitive file',/(?:^|\/)(?:\.env(?:\..*)?|id_(?:rsa|ed25519)|\.npmrc|\.netrc|credentials\.json|[^/]+\.(?:pem|pfx|p12|key))$/i]
];
// These two PNGs have the same public CA contact in the same three C2PA
// certificates. Any other byte sequence must be reviewed independently.
// Only the email match is classified here. All other rules still apply.
const reviewedBanners=new Set([
 '66d46fc2ece49527e009a71c62e4441a792ae1342c959e297e9568ff972923e9', // Sunset
 '9ac7e650342724b32c749b59c3e2566b6ce7dc1c8999c7424dc973910871a9a8'  // Retro
]);
function inspect(id,s,identity=false,publicCertificate=false){
 for(const [label,re] of rules){
  if(identity&&label==='email')continue;
  const i=s.search(re);
  if(i>=0&&label==='email'&&publicCertificate){
   console.log('Reviewed public certificate authority contact in banner metadata.');
   continue;
  }
  if(i>=0){alerts++;console.warn('Review',id.slice(0,12),label,'line',s.slice(0,i).split('\n').length);}
 }
}
for(const sha of commits){
 const [a,e,c,d,msg]=read('show','-s','--format=%an%x00%ae%x00%cn%x00%ce%x00%B',sha).split('\0');
 authors.add(a);authors.add(c);emails.add(e);emails.add(d);
 // Author attribution is a privacy decision. Count it separately from leaks
 // in content, which should always fail CI, including emails in messages.
 if(!maskedEmail(e)||!maskedEmail(d))exposed++;
 inspect(sha,[a,c,msg].join('\n'));
 for(const email of [e,d])inspect(sha,email,true);
 for(const item of read('ls-tree','-rz',sha).split('\0').filter(Boolean)){
  const [meta,...parts]=item.split('\t'),name=parts.join('\t');
  const [,type,oid]=meta.split(' ');
  if(!paths.has(name)){paths.add(name);inspect(sha,name);}
  if(type==='blob')files.add(oid);
 }
}
for(const tag of tags){
 const [oid,type]=tag.split(' ');
 if(type==='tag')inspect(oid,read('cat-file','tag',oid));
}
for(const oid of files){
 const bytes=git('cat-file','blob',oid);
 // Inspect embedded textual metadata as well as plain-text files.
 const binary=bytes.includes(0);
 if(binary)images++;
 const reviewed=binary&&reviewedBanners.has(require('node:crypto').createHash('sha256').update(bytes).digest('hex'));
 inspect(oid,binary?bytes.toString('latin1').replace(/[^\x20-\x7e]{1,}/g,'\n'):bytes.toString(),false,reviewed);
}
const masked=[...emails].filter(maskedEmail).length;
const advisory=exposed?'Privacy review required before publication. '+exposed+' commits contain unmasked author or committer email metadata.':'';
if(advisory)console.warn((process.env.GITHUB_ACTIONS?'::warning::':'')+advisory);
const summary='History review • '+commits.length+' commits, '+tags.length+' tags, '+files.size+' unique blobs ('+images+' binary), '+paths.size+' paths, '+authors.size+' author/committer names, '+masked+'/'+emails.size+' masked or placeholder emails, '+alerts+' content matches to review.\n\n'+advisory;
console.log(summary);
if(process.env.GITHUB_STEP_SUMMARY)require('node:fs').appendFileSync(process.env.GITHUB_STEP_SUMMARY,summary+'\n');
if(alerts)process.exitCode=1;
