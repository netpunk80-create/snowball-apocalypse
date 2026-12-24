'use strict';
// All cues are seconds from the start of the corresponding hit recording.
const finishers=[
 {name:'Rocket Blast',windup:.54,impactAt:1.65,duration:3.35,color:'#ff8a21'},
 {name:'Spring Fling',windup:1.75,impactAt:2.58,duration:3.60,color:'#ff55bb'},
 {name:'Ice Breaker',windup:.45,impactAt:1.45,duration:3.55,color:'#35dcff'},
 {name:'Warp Speed',windup:1.415,impactAt:1.805,duration:3.10,color:'#ab62ff'},
 {name:'Avalanche',windup:1.21,impactAt:1.90,plop:4.87,duration:5.35,color:'#38ecab'}
];
const names={G:'Grandma',E:'Rival Elf',M:'Snowman',P:'Penguin',S:'Santa',R:'Reindeer'};
const cueTime=()=>Math.floor(time*1000)/1000;
// Only completing the match counts. Gallery previews and losses never use up
// the Christmas greeting. Retain the flag in memory if storage is unavailable.
let wonBefore=false;
try{wonBefore=localStorage.getItem('snowball-won')==='1'}catch{}
function pickExit(id){
 const firstWin=id==='S'&&!wonBefore;
 const key=firstWin?'OUT_06':random(exitKeys.filter(k=>cues[k].who===id));
 return {key,reply:firstWin||cues[key].full===true||Math.random()<.6};
}
function beginFinale(){
 const id=level===5?'S':random([...new Set(roundWaves.join(''))].filter(id=>id!=='S'));
 voices.stop();
 foes=[];shots=[];bursts=[];aim=null;
 finale={id,...pickExit(id),born:cueTime(),launch:null,queued:false,impact:null,...finishers[level-1]};
 $('status').textContent='FINISH THIS! Flick or tap to bury '+names[id]+'.';
}
function stepFinale(){
 const f=finale;
 if(f.launch!=null&&!f.spoken&&!f.celebrated)time=Math.max(time,f.launch+soundtrack.hitTime());
 if(f.launch==null){
  if(f.queued&&time-f.born>=2.14)f.launch=cueTime();
 }else if(f.impact==null&&time>=f.launch+f.impactAt){
  f.impact=f.launch+f.impactAt;
  eliminated.add(f.id);
  f.talkAt=f.launch+f.duration+.12;
 }else if(f.impact!=null&&time>=f.talkAt){
  // Let Santa and the Elf have the last word before the Christmas card.
  if(level===5&&!f.celebrated){
   f.celebrated=true;announce('victory','VICTORY!',2.45);return;
  }
  if(!f.spoken){
   f.spoken=true;
   voices.playExit(f.key,f.reply);
  }
  if(voices.closing)return;
  if(f.reveal==null){
   f.reveal=cueTime();points+=500;
   $('status').textContent=names[f.id]+' is out! 500 bonus points.';
  }
  if(time-f.reveal<1.45)return;
  if(level===5){
   wonBefore=true;
   try{localStorage.setItem('snowball-won','1')}catch{}
   end(true);
  }else nextRound();
 }
}
function star(x,y,r,angle){
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);
 ctx.beginPath();
 for(let i=0;i<10;i++){
  const a=i*Math.PI/5,radius=i%2?r*.52:r;
  ctx.lineTo(radius*Math.sin(a),-radius*Math.cos(a));
 }
 ctx.closePath();
 const g=ctx.createLinearGradient(0,-r,0,r);
 g.addColorStop(0,'white');g.addColorStop(.45,'#ffea35');g.addColorStop(1,'#ff820c');
 ctx.fillStyle=g;ctx.lineJoin='round';ctx.lineWidth=2.7;ctx.strokeStyle='#7b360a';ctx.stroke();ctx.fill();ctx.restore();
}
function dizzy(f,t){
 const wiggle=Math.sin(4.3*t);
 ctx.save();ctx.translate(270,580);
 const size=clamp(t*4);
 ctx.scale(size,size);ctx.rotate(.116*wiggle);
 function orbit(front){
  for(let i=0;i<5;i++){
   const a=i*Math.PI*2/5+t*3.5;
   if((Math.sin(a)>0)===front)star(104*Math.cos(a),-293+27*Math.sin(a)+10*Math.cos(a),15+Math.sin(a)*4,a*1.5);
  }
 }
 orbit(false);
 stamp(roster[f.id].who+'-dizzy',0,-147+4*wiggle*wiggle,309,308-8*wiggle*wiggle);
 orbit(true);ctx.restore();
}
function headline(str,t){
 ctx.save();ctx.translate(270,182);ctx.rotate(-.05);
 const z=.83+.17*clamp(t*6)+.095*Math.sin(Math.PI*clamp(t*3.3));
 ctx.scale(z,z);ctx.transform(1,0,-.09,1,0,0);
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
 ctx.font='1000 81px system-ui, sans-serif';
 ctx.scale(450/ctx.measureText(str).width,1);
 const ink=ctx.createLinearGradient(0,-34,0,34);
 for(const [at,c] of [[0,'#ffffff'],[.31,'#fff695'],[.54,'#ffcd31'],[1,'#ff6410']])ink.addColorStop(at,c);
 for(const [w,y,c] of [[21,8,'#091637'],[16,0,'#ffdf6f'],[12,0,'#7e0b1f'],[7,3,'#d60d18']]){
  ctx.lineWidth=w;ctx.strokeStyle=c;ctx.strokeText(str,0,y);
 }
 ctx.fillStyle=ink;ctx.fillText(str,0,0);ctx.restore();
}
// The peak in the heap artwork sits just right of center.
function lastSnowball(age){
 if(age<-.56||age>.42)return;
 const fall=clamp(1+age/.56),settle=clamp(age/.42);
 const squash=.36*Math.sin(Math.PI*clamp(age/.14));
 const size=46*(1-settle*settle);
 const x=33-14*(1-fall),y=-251-360*(1-fall*fall);
 ctx.save();
 if(fall>.86){
  ctx.globalAlpha=clamp((fall-.86)/.14)*(1-settle);
  ctx.fillStyle='#28499088';ctx.beginPath();ctx.ellipse(33,-250,19,5,0,0,Math.PI*2);ctx.fill();
  ctx.globalAlpha=1;
 }
 ctx.shadowColor='#123361';ctx.shadowBlur=6;
 stamp('ball',x,y-size*(1-squash)/2+settle*5,size*(1+squash),size*(1-squash));
 if(age>=0){
  ctx.shadowBlur=0;
  for(let i=0;i<10;i++){
   const dx=(i%2?1:-1)*(14+settle*(28+4*i));
   dot(x+dx,y-(60+i*9)*settle+140*settle*settle,(5+i%3)*(1-settle),'#faffff');
  }
 }
 ctx.restore();
}
function snowHeap(t){
 ctx.save();ctx.translate(270,573);
 const grow=clamp(t*6)+.13*Math.sin(clamp(t*3)*Math.PI);
 // A shiver just before the voice, then little movements from inside the heap.
 const shiver=clamp(1-Math.abs(time-finale.talkAt+.22)*4.4);
 const wiggle=(voices.underSnow ? .72 : 0)+shiver;
 ctx.rotate(wiggle*.026*Math.sin(27*t));
 ctx.scale(grow*(1+.018*wiggle*Math.sin(t*33)),grow*(1+.045*wiggle*Math.cos(t*33)));
 stamp('heap',0,-108,470,295);
 for(let i=0;i<10;i++)star(123*Math.sin(i*73),-166+Math.cos(i*4)*49,3+2*Math.sin(t*6+i),t+i);
 if(finale.plop!=null)lastSnowball(time-finale.launch-finale.plop);
 ctx.restore();
}
function superShot(f,u){
 function point(p){
  const curve=[0,82*Math.sin(p*2*Math.PI),-60,86,0][level-1];
  return [270+curve*Math.sin(p*Math.PI),814-380*p-102*Math.sin(p*Math.PI)];
 }
 ctx.save();ctx.shadowBlur=18;ctx.shadowColor=f.color;
 for(let k=20;k>0;k--){
  const p=Math.max(0,u-k*.016);
  ctx.globalAlpha=(21-k)/21;
  dot(...point(p),58-k*2.7,f.color);
  if(k%4===0)star(...point(p),14,u*10+k);
 }
 ctx.globalAlpha=1;
 stamp('ball',...point(u),144-46*u);ctx.restore();
}
function drawFinale(){
 const f=finale,t=time-f.born,hit=f.impact!=null,b=hit?time-f.impact:0;
 const age=f.launch==null?-1:time-f.launch,flying=age>=f.windup;
 ctx.save();
 const light=ctx.createRadialGradient(270,432,60,270,432,442);
 light.addColorStop(0,'#fff7af48');light.addColorStop(.48,'#11408847');light.addColorStop(1,'#020b31bc');
 ctx.fillStyle=light;ctx.fillRect(0,0,540,960);
 ctx.save();ctx.translate(270,435);ctx.rotate(t*.18);
 for(let i=0;i<19;i++){
  ctx.rotate(Math.PI*2/19);ctx.fillStyle='#fff7a91a';
  ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(770,-48);ctx.lineTo(770,48);ctx.fill();
 }
 ctx.restore();snow();
 if(hit)ctx.translate(7*Math.sin(79*b)*clamp(1-b*3),12*Math.cos(56*b)*clamp(1-b*3));
 ctx.beginPath();ctx.ellipse(270,577,hit?222:116,hit?39:19,0,0,Math.PI*2);ctx.fillStyle='#173a7190';ctx.fill();
 if(!hit)dizzy(f,t);
 else{
  snowHeap(b);
  ctx.save();ctx.globalAlpha=clamp(1-b*1.9);
  stamp('splash',270,435,525+670*b);
  ctx.restore();
  for(let i=0;i<73;i++){
   const a=i*2.4,speed=200+(i*43)%500;
   const x=270+Math.sin(a)*b*speed,y=441+Math.cos(a)*b*speed-236*b+470*b*b;
   if(i%6===0)star(x,y,12,b*8);else dot(x,y,3+(i%9),'#ffffffeb');
  }
 }
 stamp('cover',270,859,870,364);
 const released=flying&&(!hit||b<.38);
 ctx.save();
 if(age>=0&&!flying){
  const charge=age/f.windup;
  ctx.shadowColor=f.color;ctx.shadowBlur=6+32*charge;
  ctx.translate(Math.sin(age*52)*charge*3,charge*(level===2?54:16));
 }
 stamp(released?'release':'ready',270,released?834:841,446,released?261:246);
 ctx.restore();
 if(flying&&!hit)superShot(f,clamp((age-f.windup)/(f.impactAt-f.windup)));
 if(!hit)headline('FINISH THIS!',t);
 if(f.reveal!=null){
  headline('SNOWED OUT!',time-f.reveal);
  if(time-f.reveal>.12)label('+500',270,267,52,'#ffdf59');
 }
 if(!hit||f.reveal!=null){
  const word=hit?names[f.id]+' is out!':flying||f.queued?f.name+'!':'Flick or tap to throw';
  plate(107,617,326,54,'#061c42f5','#ffcf4b');label(word,270,643,25,'#fff6ce');
 }
 ctx.restore();
}
