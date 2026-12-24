'use strict';
// All audio uses the same gesture-unlocked Web Audio context as the cast.
const soundtrack=(()=>{
 const cache=new Map(),loading=new Map();
 let track,fx,theme,slider=.65,offset=0;
 function load(key){
  if(!ac||cache.has(key)||loading.has(key))return;
  const version=key.startsWith('hit')?'?v=18':'';
  const job=fetch('./assets/score/'+key+'.mp3'+version).then(r=>{
   if(!r.ok)throw Error(key);
   return r.arrayBuffer();
  }).then(data=>ac.decodeAudioData(data)).then(buf=>cache.set(key,buf))
    .catch(()=>{}).finally(()=>loading.delete(key));
  loading.set(key,job);
 }
 function prepare(){
  if(!sound||!ac)return;
  if(state==='home'||state==='choose'||state==='end')load('title');
  if(state==='game'||state==='choose'||state==='pause'){
   load('round'+(state==='choose'?1:level));
   load('defeat');load('battle');load('finish');
   if(level===5)load('victory');
   if(level)load('hit'+level);
  }
 }
 function play(key,loop,start,volume){
  const node=ac.createBufferSource(),g=ac.createGain();
  node.buffer=cache.get(key);node.loop=loop;
  node.connect(g).connect(ac.destination);
  g.gain.value=volume;
  node.start(0,Math.max(0,start));
  return {key,node,g,origin:ac.currentTime-start,volume};
 }
 function step(){
  if(!ac)return;
  const enabled=sound&&!document.hidden;
  const inGame=state==='game',paused=state==='pause';
  const desired=inGame||paused?'battle':'title';
  const audible=enabled&&!introPlaying&&!paused&&state!=='cast'&&slider>0;
  if(track&&(desired!==theme||!audible)){
   offset=(ac.currentTime-track.origin)%track.node.buffer.duration;
   track.g.gain.setTargetAtTime(0,ac.currentTime,.024);
   track.node.stop(ac.currentTime+.15);track=null;
  }
  if(theme!==desired){theme=desired;offset=0}
  if(audible&&cache.has(theme)){
   if(!track)track=play(theme,true,offset,0);
   let mix=state==='end' ? .36 : .72;
   if(inGame)mix=finale||voices.closing ? .15 : .41;
   if(inGame&&finale?.impact!=null&&finale.reveal==null)mix=level===5 ? .045 : .075;
   if(inGame&&announcement)mix=.10;
   // Leave the silent beat in Warp Speed and the last plop unobscured.
   if(inGame&&finale?.launch!=null&&time<finale.launch+finale.duration)mix=0;
   const volume=slider*mix;
   if(volume!==track.volume){
    const gain=track.g.gain,now=ac.currentTime;
    if(volume===0){
     gain.setValueAtTime(gain.value,now);
     gain.linearRampToValueAtTime(0,now+.065);
    }else gain.setTargetAtTime(volume,now,volume<track.volume ? .042 : .21);
    track.volume=volume;
   }
  }
  // Use game time for the one-shots, so a pause resumes the correct sound at the right frame.
  let cue=null;
  if(enabled&&inGame){
   if(announcement)cue=announcement.key;
   else if(finale&&!finale.celebrated)cue=finale.launch==null?'finish':'hit'+level;
  }
  if(fx&&fx.key!==cue){fx.node.stop();fx=null}
  if(!fx&&cue&&cache.has(cue)){
   const elapsed=Math.max(0,time-(announcement?.start??finale.launch??finale.born));
   const volume=announcement||cue==='finish'?voices.volume:.84;
   if(volume&&elapsed<cache.get(cue).duration)fx=play(cue,false,elapsed,volume);
  }
 }
 function controls(){
  $('levelMusic').oninput=e=>{
   slider=Number(e.target.value)/100;
   $('musicValue').textContent=e.target.value+'%';
   if(slider&&!sound){sound=true;audioIcon()}
   wake();prepare();
  };
  $('musicStart').onclick=()=>{
   if(!slider){slider=.65;$('levelMusic').value=65;$('musicValue').textContent='65%'}
   sound=true;audioIcon();wake();
  };
  $('home').onclick=e=>{if(e.target===$('home')||e.target.className==='brand')wake()};
 }
 function ready(key){
  return !sound||!voices.volume||!ac||cache.has(key)||!loading.has(key);
 }
 // The game caps frame steps at 50 ms. Catch up to the sound on slow frames.
 function hitTime(){
  return fx?.key==='hit'+level&&ac.state==='running'?ac.currentTime-fx.origin:0;
 }
 return {step,prepare,controls,ready,hitTime};
})();
