'use strict';
// All positions and gestures use a 540 × 960 portrait coordinate system.
const $ = id=>document.getElementById(id);
const canvas=document.querySelector('canvas'), ctx=canvas.getContext('2d');
ctx.scale(2,2);
ctx.imageSmoothingQuality='high';
const files=['finale/heap','ui/title','ui/heart','ui/pause','field/village','field/fort','field/cover','field/splash','player/ready','player/release','player/ball'];
// One hit per opponent. Offsets keep the existing windup timing for each wave.
const roster={
 P:{who:'penguin',offset:0},
 R:{who:'reindeer',offset:0},
 M:{who:'snowman',offset:0},
 G:{who:'grandma',offset:-.23},
 E:{who:'rivalelf',offset:-.23},
 S:{who:'santa',offset:-.32}
};
const cast=Object.values(roster).map(opponent=>opponent.who);
for(const who of cast) for(const pose of ['peek','windup','throw']) files.push('cast/'+who+'-'+pose);
for(const who of cast)files.push('finale/'+who+'-dizzy');
const images={};
function preload(name){
  let img=images[name.split('/')[1]]=new Image();
  return new Promise((ok,fail)=>{
    img.onload=ok;img.onerror=()=>fail(name);
    img.src='./assets/'+name+'.webp'+(name==='ui/title'?'?v=3':'');
  });
}
const clamp=v=>Math.max(0,Math.min(v,1));
const random=list=>list[Math.floor(Math.random()*list.length)];
const stamp=(key,x,y,w,h=w)=>ctx.drawImage(images[key],x-w/2,y-h/2,w,h);
const forts=[
 [119,266,105,'left'],[278,333,160,'center'],[427,434,184,'right'],
 [103,565,213,'left'],[407,644,246,'right']
].map(([x,y,w,lane])=>({x,y,w,lane,cy:y-w*.45}));
// Each entry is one simultaneous wave. Locations change on every appearance.
// Reserve Santa's places explicitly. He opens the fight, returns in every
// round and faces the last finisher. The other slots rotate among survivors.
const modes={
 nice:{
  name:'Nice List',first:4.5,cover:.96,cooldown:1.06,retreat:1.5,gap:.27,
  waves:[['S','P','R','M','S','P'],['G','E','S','R','P','E','S','G'],['S','G','R','E','P','M','S','E','G','R'],['G','S','M','E','S','P','G','S','R','M','S','E'],['S','E','S','P','S','R','S','G','S','M']],
  tips:['','Watch Grandma’s arm!','Watch for snowballs!','Here comes more snow!','Santa’s last stand!'],
  // Throw delay, flight time, aim tolerance (radians), player reload.
  tuning:[[3.1,1.45,.245,.34],[2.9,1.38,.235,.34],[2.65,1.32,.23,.34],[2.45,1.25,.225,.34],[2.2,1.2,.225,.34]]
 },
 naughty:{
  name:'Naughty List',first:3.6,cover:.82,cooldown:.96,retreat:1.05,gap:.19,
  waves:[['S','P','R','M','S','P'],['G','P','ES','R','S','EG'],['SG','R','EP','MG','S','RE'],['GM','SE','SP','GR','SM','SE'],['SE','SP','SR','SG','SM']],
  tips:['','Watch Grandma’s arm!','Duck late to block both!','Faster volleys!','Santa’s last stand!'],
  tuning:[[2.15,1.26,.195,.40],[1.78,1.11,.16,.45],[1.45,1.02,.137,.49],[1.2,.95,.12,.52],[1.03,.92,.105,.54]]
 },
 apocalypse:{
  name:'Christmas Apocalypse',first:2.3,cover:.63,cooldown:.94,retreat:.82,gap:.10,
  waves:[['S','GR','P','SM'],['EM','SP','RG','SE'],['SR','EMG','GP','SER'],['SMR','SGE','SPR','SGM'],['SE','SP','SR','SG','SM']],
  tips:['','Watch the rival elf!','Three at once!','Time your ducks!','Santa’s last stand!'],
  tuning:[[1.4,1.04,.145,.49],[1.2,.96,.13,.52],[1.06,.91,.11,.54],[.96,.85,.095,.55],[.9,.79,.085,.56]]
 }
};
for(const m of Object.values(modes)){
 m.rules=m.tuning.map(([delay,flight,assist,reload])=>({delay,flight,assist,reload}));
}
let mode=modes.naughty;
const rule=()=>mode.rules[level-1];
let roundWaves=[],finale=null;
const eliminated=new Set();
// Fill retired slots with the least-used available opponent. Avoid repeating
// the last target in single-file play or duplicating anyone in a volley.
function buildWaves(){
 const pool=[...new Set(mode.waves[level-1].join(''))].filter(id=>id!=='S'&&!eliminated.has(id));
 const uses=Object.fromEntries(pool.map(id=>[id,0]));
 let previous='';
 return mode.waves[level-1].map(group=>{
  let wave='';
  for(let id of group){
   if(id!=='S'){
    const available=pool.filter(x=>!wave.includes(x));
    const options=available.filter(x=>group.length>1||x!==previous);
    const min=Math.min(...options.map(x=>uses[x]));
    const least=options.filter(x=>uses[x]===min);
    if(!least.includes(id))id=random(least);
    uses[id]++;
   }
   wave+=id;previous=id;
  }
  return wave;
 });
}
let wave,pending=[],previousFort,volleys=0;
const playerRole='elf';
const flakes=Array.from({length:64},()=>[Math.random()*540,Math.random()*960,Math.random()*1.45+.4]);
let state='loading',time=0,clock=0,life,level,points,next,foes=[],shots=[],bursts=[],aim,reload,duck,cool,grace,showHint,modalAt;
let sound=true,ac,announcement=null,roundStart=0;
// Offsets in the edited recordings. The first word and FIGHT share one clip.
const introductions=[
 ['ROUND ONE',1.55,2.94],['ROUND TWO',1.57,2.88],['ROUND THREE',1.56,3],
 ['ROUND FOUR',1.63,3.06],['FINAL ROUND',1.62,3.22]
];
function announce(key,title,duration,fightAt=null){
 announcement={key,title,duration,fightAt,start:time,waiting:0};
 $('status').textContent=title;
}
function advanceCall(dt){
 const a=announcement;
 // Give slow phones a short buffer before starting without audio.
 if(!soundtrack.ready(a.key)&&a.waiting<.85){
  a.waiting+=dt;a.start=time;return;
 }
 const age=time-a.start;
 if(a.fightAt!=null&&!a.fighting&&age>=a.fightAt){
  a.fighting=true;$('status').textContent='Fight!';
 }
 if(age<a.duration)return;
 announcement=null;
 if(a.key==='defeat'){end(false);return}
 if(a.key==='victory'){finale.talkAt=time+.38;return}
 roundStart=time;next=time;
}
function drawCall(){
 const a=announcement;
 const age=time-a.start;
 const intro=a.fightAt!=null;
 ctx.save();
 if(intro||a.key==='defeat'){
  const shade=ctx.createLinearGradient(0,182,0,630);
  shade.addColorStop(0,'#041c4e00');shade.addColorStop(.47,'#041238ad');shade.addColorStop(1,'#041c4e00');
  ctx.fillStyle=shade;ctx.fillRect(0,182,540,448);
  ctx.translate(0,206);
 }
 const pop=age-(a.fighting?a.fightAt:0);
 headline(a.fighting?'FIGHT!':a.title,pop);
 if(intro){
  const tip=level===1?'Flick to throw • Tap your wall to duck':
   level===2&&eliminated.has('G')&&mode!==modes.apocalypse?'Watch the rival elf!':mode.tips[level-1];
  const size=level===1?19:23;
  ctx.font='900 '+size+'px system-ui, sans-serif';
  const w=Math.min(498,ctx.measureText(tip).width+46);
  plate(270-w/2,266,w,54,'#061c42ee','#ffe18b');
  label(tip,270,292,size,'#fff4c7');
 }
 ctx.restore();
}
voices.controls();soundtrack.controls();
function wake(){
  try{ac??=new (window.AudioContext||window.webkitAudioContext)();ac.resume().then(()=>{$('musicStart').hidden=true}).catch(()=>{});soundtrack.prepare();}catch{}
}
function chime(hz,volume=.05,duration=.25,delay=0,end=hz){
  if(!sound||!ac)return;
  const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+delay;
  o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(end,t+duration);
  g.gain.setValueAtTime(volume,t);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
  o.connect(g).connect(ac.destination);o.start(t);o.stop(t+duration);
}

function audioIcon(){
 const b=document.querySelector('.sound');b.setAttribute('aria-pressed',String(sound));
 b.innerHTML='<svg viewBox="0 0 32 32" fill="white"><path d="M3 11H9L16 5V27L9 21H3Z"/><path fill="none" stroke="white" stroke-width="3" stroke-linecap="round" d="'+(sound?'M20 11 Q25 16 20 21 M24 7 Q33 16 24 25':'M21 12L29 20 M29 12L21 20')+'"/></svg>';
 $('toggle').textContent=sound?'Sound on':'Sound off';
}
audioIcon();
$('toggle').onclick=document.querySelector('.sound').onclick=()=>{sound=!sound;wake();audioIcon();if(sound)voices.warm();chime(990)};
function setState(s){
 voices.transition(s);
 state=s;aim=null;queuedDuck=false;soundtrack.prepare();soundtrack.step();
 $('cast').hidden=s!=='cast';$('tutorial').hidden=s!=='tutorial';
 $('bonus').hidden=s!=='end'||!voices.bonus;
 $('voiceSettings').hidden=s!=='pause';
 $('levels').hidden=s!=='choose';$('home').hidden=s!=='home';$('pause').hidden=s!=='game';
 $('dialog').hidden=!['pause','end'].includes(s);
 $('change').hidden=s!=='end';$('modeName').textContent=mode.name;
}
function start(){
 wake();voices.warm();voices.reset();eliminated.clear();time=0;modalAt=null;points=0;life=3;level=0;showHint=true;
 nextRound();setState('game');
}
function nextRound(){
 level++;finale=null;roundWaves=buildWaves();voices.prepareRound();soundtrack.prepare();foes=[];shots=[];bursts=[];aim=null;
 wave=0;pending=[];previousFort=null;volleys=0;
 queuedDuck=false;grace=cool=duck=reload=0;next=Infinity;
 const [title,fightAt,duration]=introductions[level-1];
 announce('round'+level,title,duration,fightAt);
}
function pause(){
 if(state!=='game')return;
 setState('pause');$('heading').textContent='Time out!';
 $('message').textContent='You’re Santa’s newest '+playerRole+'.\nFlick up to throw.\nTap your wall to duck when\na snowball gets close.\nThree hits end the fight.';
 if(finale)$('message').textContent=finale.impact!=null?names[finale.id]+' is out!':finale.launch==null?'Flick or tap anywhere on the field. Your finishing snowball can’t miss!':'Your finishing snowball is on its way!';
 $('again').textContent='Resume';
}
function end(win){
 voices.finish();setState('end');$('heading').textContent='Merry Christmas!';
 $('message').textContent=(win?'You won the snowball fight!':'You got snowed in!')+'\n'+points.toLocaleString('en-US')+' points\n\nWe wish we could all be outside throwing snowballs together. This is the next best thing.\n\nWith love,\nColleen & Russell Graves';
 $('again').textContent='Play again';
}
function chooseMode(){
 wake();voices.warm();setState('choose');
 $('status').textContent='Choose your difficulty';
}
$('play').onclick=chooseMode;
$('change').onclick=chooseMode;
$('back').onclick=()=>setState('home');
for(const [id,preset] of Object.entries(modes)){
 $(id).onclick=()=>{mode=preset;if(learned)start();else showDemo(true)};
}
$('pause').onclick=pause;
$('again').onclick=()=>{wake();if(state==='pause')setState('game');else start()};
$('menu').onclick=()=>setState('home');
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(state==='cast')$('leaveCast').click();else pause()}soundtrack.step()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(state==='tutorial')finishDemo();else if(state==='cast')$('leaveCast').click();else if(state==='choose')setState('home');else if(state==='pause')setState('game');else pause()}});
// A tap just before recovery ends is queued once. A flick cancels it.
let queuedDuck=false;
function takeCover(){
 queuedDuck=false;
 duck=time+mode.cover;cool=time+mode.cooldown;chime(170,.055,.16);
}
function spawnWave(){
 const group=pending.length?pending.splice(0):[...roundWaves[wave++]];
 const first=level===1&&volleys===0;
 const used=new Set();
 // Stagger launches just enough that a late duck can stop a whole volley.
 const delay=first?mode.first:rule().delay+(Math.random()-.5)*.18;
 for(const id of group){
  const {who,offset}=roster[id];
  // Avoid putting two opponents almost directly in line for the same flick.
  const choices=forts.filter(f=>!used.has(f.lane));
  const options=choices.filter(f=>f!==previousFort);
  const f=first?forts[2]:random(options.length?options:choices);
  used.add(f.lane);
  previousFort=f;
  const fire=time+delay+(first?0:offset);
  voices.offer('enter',id);
  foes.push({id,who,f,born:time,fire,threw:false});
 }
 volleys++;
 next=Infinity;
}
function splash(x,y,w,word=''){bursts.push({x,y,w,word,t:time})}
function tick(dt){
 time+=dt;
 if(announcement){advanceCall(dt);return}
 if(finale){stepFinale();return}
 if(modalAt!=null){
  if(time>=modalAt){
    if(life>0&&voices.closing&&time<modalAt+(voices.namedExchange?5.6:3.3))return;
    modalAt=null;
    if(life<=0){
     foes=[];shots=[];bursts=[];
     announce('defeat','DEFEAT!',2.18);
    }else beginFinale()
  }
  return;
 }
 if(queuedDuck&&time>=cool)takeCover();
 foes=foes.filter(a=>a.down==null||time<a.down+.27);
 // Resolve every airborne snowball, even when the last target is already down.
 if(!foes.length&&!shots.some(s=>s.from)){
  if(!pending.length&&wave===roundWaves.length){
   modalAt=time+.42;return
  }
  if(next===Infinity)next=time+mode.gap;
  if(time>=next)spawnWave();
 }
 for(const a of foes){
  if(a.down!=null)continue;
  if(time>=a.fire&&!a.threw){
   a.threw=true;voices.warning();chime(385,.06,.2,0,195);
   shots.push({from:a,start:time,dur:rule().flight,x:a.f.x,y:a.f.cy,tx:270,ty:825});
  }
  if(time>a.fire+mode.retreat){a.down=time;pending.push(a.id);voices.offer('retreat',a.id)}
 }
 shots=shots.filter(s=>{
   if(time<s.start+s.dur)return true;
   if(s.from){
     // A tap lands on lift, but the finger may already be down at impact.
     // Allow up to 120 ms to distinguish that tap from a deliberate flick.
     if(time>=duck&&aim&&aim.began<=s.start+s.dur&&time-aim.began<.12&&
        (!aim.pointer||Math.hypot(aim.pointer.x-aim.x,aim.pointer.y-aim.y)<22))return true;
     if(time<duck){
      voices.offer('blocked',s.from.id);
     splash(270,530,160,'Blocked!');chime(350)}
     else if(time>grace){
      life--;voices.offer('scored',s.from.id);grace=time+1.1;chime(240,.15,.4,0,68);splash(270,487,680);
      if(life<=0){voices.stop();modalAt=time+.7;aim=null}
     }
   }else if(s.target&&s.target.down==null&&foes.includes(s.target)){
    const a=s.target;a.down=time;points+=100;
    voices.offer('tagged',a.id);
    splash(s.tx,s.ty,a.f.w,'+100');chime(885);chime(1320,.035,.25,.07);
   }else{
    if(s.sawSnowman)voices.offer('player_miss','M');
    splash(s.tx,s.ty,80);
  }
   return false;
 });
 voices.flush();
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
  if(a.down!=null||time-a.born<.09)continue;
  const f=a.f;
  const off=Math.abs(angle-Math.atan2(f.x-270,825-f.cy));
  const d=Math.hypot(p.x-f.x,p.y-f.cy);
  const err=len>215?Math.min(off*285+d*.19,d*.65):off*285;
  if(err<dist&&(off<rule().assist||d<Math.max(27,f.w*.36))){best=a;dist=err}
 }
 if(best)return {tx:best.f.x,ty:best.f.cy,target:best};
 return {tx:Math.max(10,Math.min(530,270+dx/dy*485)),ty:Math.max(187,Math.min(620,825-len*2.35))};
}
canvas.onpointerdown=e=>{
 if(state!=='game'||announcement||modalAt!=null||aim||e.button!==0)return;
 const p=pos(e);
 if(finale||p.y>665){
  canvas.setPointerCapture(e.pointerId);aim={...p,id:e.pointerId,began:time};
 }
};
canvas.onpointermove=e=>{
 if(aim&&e.pointerId===aim.id)aim.pointer=pos(e);
};
canvas.onpointercancel=()=>aim=null;
canvas.onpointerup=e=>{
 if(!aim||aim.id!==e.pointerId||state!=='game')return;
 if(finale){aim=null;finale.queued=true;return}
 const p=pos(e),line=target(p),movement=Math.hypot(aim.x-p.x,aim.y-p.y);
 aim=null;
 if(line&&movement>23&&time>=reload&&time>=duck){
  queuedDuck=false;showHint=false;reload=time+rule().reload;
  if(foes.some(f=>f.id==='E'&&f.down==null))voices.offer('player_throw','E');
  shots.push({...line,sawSnowman:foes.some(f=>f.id==='M'&&f.down==null),x:270,y:815,start:time,dur:.18+(825-line.ty)*.00027});
  chime(550,.04,.17,0,130);
 }else if(movement<22){
  if(time>=cool)takeCover();
  else if(cool-time<=.08)queuedDuck=true;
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
function character(a,now=time){
 const f=a.f,w=.81*f.w;
 let t=clamp((now-a.born)/.26)*(a.down==null?1:1-clamp((now-a.down)/.24));
 const pose=a.threw?'throw':now>a.fire-.70?'windup':'peek';
 ctx.save();ctx.beginPath();ctx.rect(f.x-w/2,f.y-1.4*f.w,w,1.28*f.w);ctx.clip();
 const y=f.y-f.w*.50+w*(1-t);
 stamp(a.who+'-'+pose,f.x,y,w);
 ctx.restore();
}
function drawFort(f,actors=foes,now=time){
 const s=ctx.createRadialGradient(f.x-12,f.y-8,0,f.x-12,f.y-8,f.w*.55);s.addColorStop(0,'#26366bbf');s.addColorStop(1,'#24388200');
 ctx.save();ctx.translate(0,f.y*.71);ctx.scale(1,.29);ctx.fillStyle=s;
 ctx.fillRect(f.x-f.w,f.y-f.w,f.w*2,f.w*2);ctx.restore();
 for(const a of actors)if(a.f===f)character(a,now);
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
function drawShot(s,now=time){
 const t=clamp((now-s.start)/s.dur);
 const r=s.from?24+106*t*t:25+95*(1-t)**3;
 ctx.save();ctx.shadowColor=s.from?'#273c92':'#51cfff';ctx.shadowBlur=12;
 for(let k=1;k<=9;k++)dot(...pathPoint(s,Math.max(0,t-k*.008)),r*(.23-k*.02),'#ffffffa0');
 stamp('ball',...pathPoint(s,t),r);ctx.restore();
}
function snow(){
 for(const [x,y,r] of flakes)dot((x+8*Math.sin(clock+x)+540)%540,(y+clock*19*r)%960,r,'#ffffffaf');
}
function drawPlayer(hide,release,remaining){
 const wallY=677-235*hide;
 stamp('cover',270,wallY+182,870,364);

 const h=release?261:246;
 ctx.save();if(!release){
 ctx.shadowColor='#76faff';ctx.shadowBlur=26;
 }
 stamp(release?'release':'ready',270,964-h/2+hide*247+(release?12*Math.sin(remaining*Math.PI):0),446,h);
 ctx.restore();
}
// Run the lesson on its own clock, without starting the match or the announcer.
const demoKey='snowball-tutorial-v1',swapAt=3.45,demoLength=7.6;
let learned=false,demoAge=0,demoStartsMatch=false,stillDemo=false;
try{learned=localStorage.getItem(demoKey)==='1'}catch{}
function showDemo(playAfter){
 wake();demoAge=0;demoStartsMatch=playAfter;
 stillDemo=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||false;
 setState('tutorial');
 $('skipDemo').textContent=playAfter?'Skip ›':'Done';
 describeDemo(false);
}
function describeDemo(ducking){
 $('demoStep').textContent=ducking?'2 OF 2':'1 OF 2';
 $('demoTitle').textContent=ducking?'Tap to duck':'Flick to throw';
 $('demoTip').textContent=ducking?'Tap the wall as the ball gets close.':'Flick your snowball toward Santa.';
}
function advanceDemo(dt){
 const before=demoAge;
 demoAge+=dt;
 if(before<swapAt&&demoAge>=swapAt)describeDemo(true);
 if(demoAge>=demoLength)finishDemo();
}
function finishDemo(){
 if(state!=='tutorial')return;
 learned=true;
 try{localStorage.setItem(demoKey,'1')}catch{}
 if(demoStartsMatch)start();else chooseMode();
}
$('skipDemo').onclick=finishDemo;
$('how').onclick=()=>showDemo(false);
function demoFinger(x,y,press,alpha,angle){
 ctx.save();ctx.globalAlpha=alpha;
 ctx.translate(x,y);ctx.rotate(angle);ctx.scale(1-.15*press,1-.15*press);
 ctx.shadowBlur=12;ctx.shadowColor='#06204d99';ctx.shadowOffsetY=5;
 ctx.lineJoin='round';ctx.lineWidth=5;ctx.strokeStyle='#04224b';
 const hand=new Path2D('M-11 52 L-11 2 C-11 -15 11 -15 11 2 L11 31 Q21 23 28 35 Q40 30 46 42 Q62 39 63 56 L61 76 Q60 85 53 97 L8 97 Q-4 87 -14 72 L-32 51 Q-39 37 -25 39 Q-20 40 -11 52Z');
 const ink=ctx.createLinearGradient(24,0,12,94);
 ink.addColorStop(0,'white');ink.addColorStop(.65,'#f4faff');ink.addColorStop(1,'#90c4ff');
 ctx.fillStyle=ink;ctx.fill(hand);ctx.stroke(hand);
 ctx.shadowColor='transparent';ctx.lineWidth=3;ctx.lineCap='round';ctx.strokeStyle='#7aaadd';
 ctx.stroke(new Path2D('M11 31 V46 M28 35 V49 M46 42 V54'));
 plate(4,89,54,21,'#d51b2d','#061d45');
 ctx.restore();
}
function tapRing(x,y,pulse){
 ctx.save();ctx.lineWidth=5;ctx.strokeStyle='#ffd241';ctx.shadowColor='#153478';ctx.shadowBlur=6;
 ctx.beginPath();ctx.arc(x,y,32+6*pulse,0,2*Math.PI);ctx.stroke();
 ctx.globalAlpha=1-pulse;ctx.strokeStyle='white';ctx.lineWidth=4;
 ctx.beginPath();ctx.arc(x,y,39+24*pulse,0,2*Math.PI);ctx.stroke();ctx.restore();
}
function drawDemo(){
 const evade=demoAge>=swapAt;
 const t=stillDemo?(evade?1.68:1.45):demoAge-(evade?swapAt:0);
 const f={x:evade?155:375,y:504,w:238,cy:386};
 const actor={f,who:evade?'penguin':'santa',born:stillDemo?-1:0,
  fire:evade?1.09:5,threw:evade&&t>=1.09,down:evade?null:2.34};
 const shot=evade?{x:f.x,y:f.cy,tx:270,ty:825,from:actor,start:1.09,dur:1.47}:
  {x:270,y:815,tx:f.x,ty:f.cy,start:1.85,dur:.49};
 drawFort(f,[actor],t);
 if(!stillDemo)snow();
 const hide=evade?clamp((t-2.02)/.14)*clamp((3.19-t)/.14):0;
 const release=!evade&&t>=1.85&&t<2.35;
 drawPlayer(hide,release,(2.35-t)/.5);
 if(t>=shot.start&&t<shot.start+shot.dur){
  if(evade&&hide>0){
   // Follow the incoming snowball up past Gary's lowered viewpoint.
   const q=clamp((t-2.02)/.54);
   const [x,y]=pathPoint(shot,(t-1.09)/1.47);
   stamp('ball',x+q*q*70,y-977*q*q,66+q*154);
  }else drawShot(shot,t);
 }
 if(!evade&&t<1.96){
  const q=clamp((t-.84)/1.01),p=q*q;
  const x=270+74*p,y=810-302*p;
  line({tx:344,ty:508});
  ctx.save();ctx.translate(344,508);ctx.rotate(.24);
  ctx.fillStyle='#ffdf57';ctx.strokeStyle='#072756';ctx.lineWidth=4;ctx.lineJoin='round';
  const arrow=new Path2D('M0 -20 L19 16 L0 9 L-19 16Z');ctx.fill(arrow);ctx.stroke(arrow);ctx.restore();
  tapRing(270,810,stillDemo ? .5 : (t*1.5)%1);
  demoFinger(x,y,clamp((t-.32)*6)*(1-q),clamp((1.96-t)*8),-.32);
 }
 if(evade&&t>.55&&t<2.18){
  const press=stillDemo?1:clamp((t-1.77)*5);
  tapRing(141,727,stillDemo ? .35 : (t*1.55)%1);
  demoFinger(141,727-50*(1-press),press,clamp((t-.55)*5)*clamp((2.18-t)*7),-.32);
 }
 const age=t-(evade?2.56:2.34);
 if(age>=0){
  if(!evade&&age<.6){
   ctx.save();ctx.globalAlpha=1-age/.6;stamp('splash',f.x,f.cy,210+age*170);ctx.restore();
  }
  const text=evade?'Blocked!':'Got him!';
  plate(174,537,192,62,'#044835','#ffdf76');label(text,270,567,32);
 }
 $('demoTime').style.transform='scaleX('+(stillDemo?(evade?1:.5):clamp(demoAge/demoLength))+')';
}

function draw(){
 if(state==='home'){
  stamp('title',270,480,540,960);snow();return;
 }
 stamp('village',270,480,540,960);
 if(state==='choose'||state==='cast'){snow();return}
 if(state==='tutorial'){drawDemo();return}
 if(finale){drawFinale();if(announcement)drawCall();hud();return}
 for(const f of forts)drawFort(f);
 snow();
 if(aim?.pointer&&time>=reload&&time>=duck){
  const guide=target(aim.pointer);if(guide)line(guide);
 }
 for(const s of shots)if(!s.from||duck>time)drawShot(s);
 const hide=clamp((duck-time)*10)*clamp((time-duck+mode.cover)*10);
 drawPlayer(hide,reload>time,(reload-time)/rule().reload);
 for(const s of shots)if(s.from&&duck<=time)drawShot(s);
 for(const b of bursts){
 const age=time-b.t;ctx.globalAlpha=clamp(1-age*1.9);stamp('splash',b.x,b.y,b.w*(.7+age*1.4));ctx.globalAlpha=1;
 if(b.word)label(b.word,b.x,b.y-26-age*65,24,'#fff2aa');
 }
 if(hide>.5)label('Behind cover',270,632,21);
 if(!announcement&&showHint&&level===1&&time-roundStart<5.58&&!aim&&hide===0&&life>0){
  plate(60,597,420,74,'#061c42ef','#fff3b5');label('You’re Santa’s newest '+playerRole+'!',270,618,23,'#ffe3a1');label('Flick to throw • Tap your wall to duck',270,648,18);
 }
 if(announcement)drawCall();
 hud();
}
let previous,lastPaint=-100;
function loop(now){
 const dt=previous?Math.min(.05,(now-previous)/1000):0;previous=now;
 if(state!=='pause'&&state!=='end')clock+=dt;
 voices.step();
 if(state==='tutorial'&&!document.hidden)advanceDemo(dt);
 else if(state==='game')tick(dt);
 soundtrack.step();
 if(now-lastPaint>=1000/30-1){draw();lastPaint=now}
 requestAnimationFrame(loop);
}
Promise.all(files.map(preload)).then(()=>{
 $('play').textContent='PLAY';$('play').disabled=false;setState('home');requestAnimationFrame(loop);
}).catch(name=>{$('play').textContent='Reload';$('play').disabled=false;$('play').onclick=()=>location.reload();$('status').textContent='Missing '+name;});
