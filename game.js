'use strict';
// All positions and gestures use a 540 × 960 portrait coordinate system.
const $ = id=>document.getElementById(id);
const canvas=document.querySelector('canvas'), ctx=canvas.getContext('2d');
ctx.scale(2,2);
ctx.imageSmoothingQuality='high';
const files=['ui/title','ui/heart','ui/pause','field/village','field/fort','field/cover','field/splash','player/ready','player/release','player/ball'];
const cast=['penguin','grandma','santa'];
for(const who of cast) for(const pose of ['peek','windup','throw']) files.push('cast/'+who+'-'+pose);
const images={};
function preload(name){
  let img=images[name.split('/')[1]]=new Image();
  return new Promise((ok,fail)=>{
    img.onload=ok;img.onerror=()=>fail(name);
    img.src='./assets/'+name+'.webp';
  });
}
const clamp=v=>Math.max(0,Math.min(v,1));
const random=list=>list[Math.floor(Math.random()*list.length)];
const stamp=(key,x,y,w,h=w)=>ctx.drawImage(images[key],x-w/2,y-h/2,w,h);
const forts=[[119,266,105],[278,333,160],[427,434,184],[103,565,213],[407,644,246]].map(([x,y,w])=>({x,y,w,cy:y-w*.45}));
const rounds=[3,4,5,6,5];
const flakes=Array.from({length:64},()=>[Math.random()*540,Math.random()*960,Math.random()*1.45+.4]);
let state='loading',time=0,clock=0,life,level,points,cleared,next,foes=[],shots=[],bursts=[],aim,reload,duck,cool,grace,banner,showHint,modalAt;
let sound=true,ac;
function wake(){
  try{ac??=new (window.AudioContext||window.webkitAudioContext)();ac.resume().catch(()=>{});}catch{}
}
function chime(hz,volume=.05,duration=.25,delay=0,end=hz){
  if(!sound||!ac)return;
  const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+delay;
  o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(end,t+duration);
  g.gain.setValueAtTime(volume,t);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
  o.connect(g).connect(ac.destination);o.start(t);o.stop(t+duration);
}
const bell=()=>[784,988,1175].forEach((n,i)=>chime(n,.045,.35,i*.08));
function audioIcon(){
 const b=document.querySelector('.sound');b.setAttribute('aria-pressed',String(sound));
 b.innerHTML='<svg viewBox="0 0 32 32" fill="white"><path d="M3 11H9L16 5V27L9 21H3Z"/><path fill="none" stroke="white" stroke-width="3" stroke-linecap="round" d="'+(sound?'M20 11 Q25 16 20 21 M24 7 Q33 16 24 25':'M21 12L29 20 M29 12L21 20')+'"/></svg>';
 $('toggle').textContent=sound?'Sound on':'Sound off';
}
audioIcon();
$('toggle').onclick=document.querySelector('.sound').onclick=()=>{wake();sound=!sound;audioIcon();chime(990)};
function setState(s){
 state=s;aim=null;
 $('home').hidden=s!=='home';$('pause').hidden=s!=='game';
 $('dialog').hidden=!['pause','end'].includes(s);
}
function start(){
 wake();bell();time=0;modalAt=null;points=0;life=3;level=0;showHint=true;
 nextRound();setState('game');
}
function nextRound(){
 level++;cleared=0;foes=[];shots=[];bursts=[];aim=null;
 grace=cool=duck=reload=0;banner=time+1.2;next=time+.4;
 $('status').textContent='Round '+level;
}
function pause(){
 if(state!=='game')return;
 setState('pause');$('heading').textContent='Time out!';
 $('message').textContent='Flick up from the ball to throw.\nTap your snow wall to duck.\nThree hits end the fight.';
 $('again').textContent='Resume';
}
function end(win){
 setState('end');$('heading').textContent='Merry Christmas!';
 $('message').textContent=(win?'You won the snowball fight!':'You got snowed in!')+'\n'+points.toLocaleString('en-US')+' points\n\nI wish we could all be outside throwing snowballs together. This is the next best thing.\n\nWith love, Russell';
 $('again').textContent='Play again';bell();
}
$('play').onclick=start;$('pause').onclick=pause;
$('again').onclick=()=>state==='pause'?setState('game'):start();
$('menu').onclick=()=>setState('home');
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(state==='pause')setState('game');else pause()}});
function spawn(){
 const options=forts.filter(f=>!foes.some(a=>a.f===f));
 const f=level===1&&cleared===0?forts[2]:random(options);
 const last=level===5&&cleared+foes.length===rounds[4]-1;
 const who=last?'santa':level===1?'penguin':random(cast.slice(0,2));
 const a={f,who,born:time,fire:time+(level===1&&cleared===0?4.5:3.05-.285*level),threw:false};
 foes.push(a);next=time+2.05-level*.21;
}
function splash(x,y,w,word=''){bursts.push({x,y,w,word,t:time})}
function tick(dt){
 time+=dt;
 if(modalAt!=null){
  if(time>=modalAt){
    modalAt=null;
    if(life<=0||level===5)end(life>0);else{nextRound();bell()}
  }
  return;
 }
 foes=foes.filter(a=>a.down==null||time<a.down+.27);
 if(cleared===rounds[level-1]){
  shots=[];modalAt=time+.68;return;
 }
 const active=foes.filter(a=>a.down==null);
 if(time>=next&&active.length<(level<3?1:level===5?3:2)&&active.length+cleared<rounds[level-1])spawn();
 for(const a of foes){
  if(a.down!=null)continue;
  if(time>=a.fire&&!a.threw){
   a.threw=true;chime(385,.035,.2,0,195);
   shots.push({from:a,start:time,dur:1.42-level*.09,x:a.f.x,y:a.f.cy,tx:270,ty:825});
  }
  if(time>a.fire+1){a.down=time;next=Math.max(next,time+.32)}
 }
 shots=shots.filter(s=>{
   if(time<s.start+s.dur)return true;
   if(s.from){
     if(time<duck){splash(270,721,185,'Blocked!');chime(350)}
     else if(time>grace){
      life--;grace=time+1.1;chime(240,.15,.4,0,68);splash(270,487,680);
      if(life<=0){modalAt=time+.7;aim=null}
     }
   }else if(s.target&&s.target.down==null&&foes.includes(s.target)){
    const a=s.target;a.down=time;cleared++;points+=100;
    splash(s.tx,s.ty,a.f.w,'+100');chime(885);chime(1320,.035,.25,.07);
    next=Math.min(next,time+.48);
   }else splash(s.tx,s.ty,80);
   return false;
 });
 bursts=bursts.filter(b=>time<b.t+.68);
}
function pos(e){
 const r=canvas.getBoundingClientRect();
 return {x:(e.clientX-r.left)*540/r.width,y:(e.clientY-r.top)*960/r.height};
}
// A short flick uses direction. A long drag also disambiguates depth.
function target(p){
 const dx=p.x-aim.x,dy=aim.y-p.y,len=Math.hypot(dx,dy);
 if(dy<12)return null;
 const angle=Math.atan2(dx,dy);
 let best=null,dist=1e5;
 for(const a of foes){
  if(a.down!=null)continue;
  const f=a.f;
  const off=Math.abs(angle-Math.atan2(f.x-270,825-f.cy));
  const d=Math.hypot(p.x-f.x,p.y-f.cy);
  const err=len>215?Math.min(off*285+d*.19,d*.65):off*285;
  if(err<dist&&(off<.225||d<f.w*.54)){best=a;dist=err}
 }
 if(best)return {tx:best.f.x,ty:best.f.cy,target:best};
 return {tx:Math.max(10,Math.min(530,270+dx/dy*485)),ty:Math.max(187,Math.min(620,825-len*2.35))};
}
canvas.onpointerdown=e=>{
 if(state!=='game'||modalAt!=null||aim||e.button!==0)return;
 const p=pos(e);
 if(p.y>665){
  canvas.setPointerCapture(e.pointerId);aim={...p,id:e.pointerId};
 }
};
canvas.onpointermove=e=>{
 if(aim&&e.pointerId===aim.id)aim.line=target(pos(e));
};
canvas.onpointercancel=()=>aim=null;
canvas.onpointerup=e=>{
 if(!aim||aim.id!==e.pointerId||state!=='game')return;
 const p=pos(e),line=target(p),movement=Math.hypot(aim.x-p.x,aim.y-p.y);
 aim=null;
 if(line&&movement>23&&time>=reload&&time>=duck){
  showHint=false;reload=time+.34;
  shots.push({...line,x:270,y:815,start:time,dur:.18+(825-line.ty)*.00027});
  chime(550,.04,.17,0,130);
 }else if(movement<22&&time>=cool){
  duck=time+.81;cool=time+1.22;chime(170,.055,.16);
 }
};
function label(text,x,y,size,color='#fff8e8'){
 ctx.font='900 '+size+'px system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.lineJoin='round';ctx.fillStyle=color;ctx.strokeStyle='#051839';ctx.lineWidth=3;
 ctx.strokeText(text,x,y+1);ctx.fillText(text,x,y);
}
function plate(x,y,w,h,fill='#091f4b',stroke='#ffcc48'){
 ctx.beginPath();ctx.roundRect(x,y,w,h,Math.min(h*.37,18));ctx.fillStyle=fill;ctx.fill();
 ctx.strokeStyle=stroke;ctx.lineWidth=3;ctx.stroke();
}
function hud(){
 for(let i=0;i<3;i++){
  ctx.globalAlpha=life>i?1:.23;stamp('heart',43+i*47,44,50,47);
 }
 ctx.globalAlpha=1;
 const g=ctx.createLinearGradient(0,8,0,87);
 g.addColorStop(0,'#ffd871');g.addColorStop(.5,'#ffac0d');g.addColorStop(1,'#ffed9a');
 plate(181,9,178,68,'#05193c',g);label('SCORE',270,24,15,'#ffe3a1');label(points.toLocaleString('en-US'),270,52,35);
 plate(204,69,132,29,'#0952a7','#6bb4ed');label('ROUND '+level,270,83,18);
}
function character(a){
 const f=a.f,w=.81*f.w;
 let t=clamp((time-a.born)/.26)*(a.down==null?1:1-clamp((time-a.down)/.24));
 const pose=a.threw?'throw':time>a.fire-1.22?'windup':'peek';
 ctx.save();ctx.beginPath();ctx.rect(f.x-w/2,f.y-1.4*f.w,w,1.28*f.w);ctx.clip();
 const y=f.y-f.w*.50+w*(1-t);
 stamp(a.who+'-'+pose,f.x,y,w);
 ctx.restore();
}
function drawFort(f){
 const s=ctx.createRadialGradient(f.x-12,f.y-8,0,f.x-12,f.y-8,f.w*.55);s.addColorStop(0,'#26366bbf');s.addColorStop(1,'#24388200');
 ctx.save();ctx.translate(0,f.y*.71);ctx.scale(1,.29);ctx.fillStyle=s;
 ctx.fillRect(f.x-f.w,f.y-f.w,f.w*2,f.w*2);ctx.restore();
 for(const a of foes)if(a.f===f)character(a);
 stamp('fort',f.x,f.y-f.w*.173,f.w,f.w*.367);
}
function pathPoint(s,t){
 return [s.x+(s.tx-s.x)*t,s.y+(s.ty-s.y)*t-(s.from?73:45)*4*t*(1-t)];
}
function dot(x,y,r,color){
 ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();
}
function line(s){
 const src={...s,x:270,y:810};ctx.save();ctx.shadowBlur=15;ctx.shadowColor='#00efff';
 for(let i=1;i<=12;i++)dot(...pathPoint(src,i/13),7.5-.4*i,'#f2ffff');
 ctx.restore();
}
function drawShot(s){
 const t=clamp((time-s.start)/s.dur);
 const r=s.from?24+106*t*t:25+95*(1-t)**3;
 ctx.save();ctx.shadowColor=s.from?'#273c92':'#51cfff';ctx.shadowBlur=12;
 for(let k=1;k<=9;k++)dot(...pathPoint(s,Math.max(0,t-k*.008)),r*(.23-k*.02),'#ffffffa0');
 stamp('ball',...pathPoint(s,t),r);ctx.restore();
}
function snow(){
 for(const [x,y,r] of flakes)dot((x+8*Math.sin(clock+x)+540)%540,(y+clock*19*r)%960,r,'#ffffffaf');
}
function draw(){
 if(state==='home'){
  stamp('title',270,480,540,960);snow();return;
 }
 stamp('village',270,480,540,960);
 for(const f of forts)drawFort(f);
 snow();
 if(aim?.line)line(aim.line);
 for(const s of shots)if(!s.from||duck>time)drawShot(s);
 const hide=clamp((duck-time)*10)*clamp((time-duck+.81)*10);
 const wallY=677-235*hide;
 stamp('cover',270,wallY+182,870,364);
 const release=reload>time;
 const h=release?261:246;
 ctx.save();if(!release){
 ctx.shadowColor='#76faff';ctx.shadowBlur=26;
 }
 stamp(release?'release':'ready',270,964-h/2+hide*247+(release?12*Math.sin((reload-time)*9):0),446,h);
 ctx.restore();
 for(const s of shots)if(s.from&&duck<=time)drawShot(s);
 for(const b of bursts){
 const age=time-b.t;ctx.globalAlpha=clamp(1-age*1.9);stamp('splash',b.x,b.y,b.w*(.7+age*1.4));ctx.globalAlpha=1;
 if(b.word)label(b.word,b.x,b.y-26-age*65,24,'#fff2aa');
 }
 if(hide>.5)label('Behind cover',270,632,21);
 if(showHint&&level===1&&time<6&&!aim&&hide===0&&life>0){
  plate(84,612,372,58,'#061c42ef','#fff3b5');label('Flick up from the snowball',270,631,19);label('Tap your wall to duck',270,654,16,'#b3e9ff');
 }
 if(level>1&&time<banner)label('Round '+level,270,522,39);
 hud();
}
let previous,lastPaint=-100;
function loop(now){
 const dt=previous?Math.min(.05,(now-previous)/1000):0;previous=now;
 if(state!=='pause'&&state!=='end')clock+=dt;
 if(state==='game')tick(dt);
 if(now-lastPaint>=1000/30-1){draw();lastPaint=now}
 requestAnimationFrame(loop);
}
Promise.all(files.map(preload)).then(()=>{
 $('play').textContent='PLAY';$('play').disabled=false;setState('home');requestAnimationFrame(loop);
}).catch(name=>{$('play').textContent='Reload';$('play').disabled=false;$('play').onclick=()=>location.reload();$('status').textContent='Missing '+name;});
