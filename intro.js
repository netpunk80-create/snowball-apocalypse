'use strict';
// Keep the game's title music quiet until Gary's story ends.
let introPlaying=true;
(()=>{
 const box=document.getElementById('intro'),film=box.querySelector('video');
 const start=document.getElementById('introPlay'),skip=document.getElementById('introSkip');
 const home=document.getElementById('home');
 let started=false,attempt=0;
 home.inert=true;
 function finish(){
  if(!introPlaying)return;
  introPlaying=false;home.inert=false;film.pause();
  box.classList.add('leaving');
  setTimeout(()=>{box.hidden=true;film.removeAttribute('src');film.load()},380);
 }
 function play(){
  const current=++attempt;
  start.hidden=true;
  film.play().catch(error=>{
   if(!introPlaying||current!==attempt||document.hidden)return;
   if(error.name==='NotAllowedError'){
    start.textContent='RESUME';start.hidden=false;
   }else finish();
  });
 }
 // The poster can appear on a slow connection before game.js has loaded.
 function unlock(){if(typeof wake==='function')wake()}
 start.onclick=()=>{started=true;unlock();play()};
 skip.onclick=()=>{unlock();finish()};
 film.onended=finish;
 film.onerror=()=>{if(started)finish()};
 document.addEventListener('visibilitychange',()=>{
  if(!introPlaying||!started)return;
  if(document.hidden){attempt++;film.pause()}else play();
 });
 document.addEventListener('keydown',e=>{
  if(introPlaying&&e.key==='Escape')skip.click();
 });
})();
