/* One short, continuous look at one centered card. No timer logs or page history. */
(function(root){
'use strict';
function readingTracker(onRead){
 let card=null,start=0,last=0,gesture=-Infinity,settle=0,moving=false,pending=null,confirmed=false;
 function reset(){
   card=null;gesture=-Infinity;moving=false;pending=null;confirmed=false;
 }
 // Only user navigation can start or confirm a look. A tab left open
 // cannot independently generate a signal. Ignore stalled event loops.
 function navigate(now){
   if(now-gesture>12000||now-last>900)reset();
   if(card&&!moving){
     const ms=now-start;
     if(ms>=2500&&ms<=12000)pending={card,level:ms>=6500?2:1,time:now};
   }
   card=null;confirmed=false;moving=true;gesture=now;last=now;settle=now+400;
 }
 function scroll(now){
   if(now-gesture<=500){
     if(pending&&now-pending.time<=500)onRead(pending.card,pending.level);
     confirmed=true;
   }
   pending=null;
   card=null;moving=true;settle=now+400;
 }
 function sample(now,target){
   if(now-gesture>12000||now-last>900){reset();return;}
   last=now;
   if(!confirmed||now<settle||!target){card=null;return;}
   moving=false;
   if(card!==target){card=target;start=now;}
 }
 return {navigate,scroll,sample,reset};
}
function centered(rect,height){
 const visible=Math.min(height,rect.bottom)-Math.max(0,rect.top);
 return rect.height>0&&height>0&&visible>=.65*Math.min(rect.height,height)
   &&rect.top<=height*.46&&rect.bottom>=height*.46;
}
const api={readingTracker,centered};
if(typeof module!=='undefined')module.exports=api;
else root.StarflowAttention=api;
})(globalThis);
