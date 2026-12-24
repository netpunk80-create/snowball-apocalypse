'use strict';
// The approved cast, volume-matched mono MP3s. Times are fallbacks for silent captions.
const voiceClips={
 GRA_05_01_GRA:["No pie for you!",1482],
 GRA_05_02_PLY:["I take it back.",1152],
 PEN_01_01_PEN:["Tactical retreat!",1312],
 PEN_01_02_PLY:["You’re waddling.",1202],
 SC_04_01_REI:["YOU BROKE MY NOSE!",1672],
 SC_04_02_PLY:["Still work?",1022],
 SC_04_03_REI:["You had onions for lunch.",2012],
 SC_03_01_SNW:["THAT’S MY UNCLE!",1662],
 SC_03_03_SNW:["THAT SNOWBALL!",1562],
 EOM_01_01_EOM:["I’m taking names.",1442],
 EOM_01_02_PLY:["Spell mine right.",1102],
 SAN_05_01_SAN:["Who taught you that throw?",1842],
 SAN_05_02_PLY:["Mrs. Claus.",1292],
 SC_08_01_EOM:["I’ll need the names of everyone who cheered.",2692],
 SC_08_02_PEN:["Present!",882],
 SC_08_03_GRA:["Right here, sugar.",1792],
 SC_08_04_SAN:["Ho, ho, HOO!",1442],
 SC_08_05_EOM:["Santa?",1152],
 SC_08_06_SAN:["Put me down twice.",1422],
 GRA_07_01_GRA:["Good arm, sugar.",1602],
 PEN_14_01_PEN:["Plan B!",1062],
 SAN_03_01_SAN:["Ho, ho, here we go!",1982],
 SNW_13_01_SNW:["Hi, Uncle Lou.",1462],
 EOM_07_01_EOM:["My paperwork!",1472],
};
const lines={
 pie:['GRA_05_01_GRA','GRA_05_02_PLY'],
 retreat:['PEN_01_01_PEN','PEN_01_02_PLY'],
 nose:['SC_04_01_REI','SC_04_02_PLY','SC_04_03_REI'],
 uncle:['SC_03_01_SNW','SC_03_03_SNW'],
 names:['EOM_01_01_EOM','EOM_01_02_PLY'],
 coach:['SAN_05_01_SAN','SAN_05_02_PLY'],
 roll:['SC_08_01_EOM','SC_08_02_PEN','SC_08_03_GRA','SC_08_04_SAN','SC_08_05_EOM','SC_08_06_SAN'],
 good:['GRA_07_01_GRA'],plan:['PEN_14_01_PEN'],santa:['SAN_03_01_SAN'],
 lou:['SNW_13_01_SNW'],paper:['EOM_07_01_EOM']
};
const speakers={
 PLY:['Player Elf','player/ready'],GRA:['Grandma','cast/grandma-windup'],
 PEN:['Penguin','cast/penguin-peek'],REI:['Reindeer','cast/reindeer-peek'],
 EOM:['Rival Elf','cast/rivalelf-peek'],SAN:['Santa','cast/santa-windup'],
 SNW:['Snowman','cast/snowman-peek']
};
const chapters=[
 ['No pie for you','pie'],['Tactical retreat','retreat'],['Flight physical','nose'],
 ['Family reunion','uncle'],['Taking names','names'],['Throwing lessons','coach'],
 ['Quick hits','plan','good','lou','paper','santa'],['The roll call','roll']
];
const voices=(()=>{
 const buffers=new Map(), loading=new Map(), heard=new Set();
 let active=null,source=null,gain=null,request=0,chapter=0,returnTo='choose';
 let readyAt=0,volume=.86,subtitles=true,offers=[],cheered=false;
 function load(id){
  if(!ac||buffers.has(id))return Promise.resolve();
  if(!loading.has(id)){
   const job=fetch('./assets/audio/'+id+'.mp3').then(r=>{
    if(!r.ok)throw Error(id);
    return r.arrayBuffer();
   }).then(data=>ac.decodeAudioData(data)).then(buf=>buffers.set(id,buf))
   .catch(()=>{}).finally(()=>loading.delete(id));
   loading.set(id,job);
  }
  return loading.get(id);
 }
 function warm(){
  if(!ac)return;
  if(!gain){gain=ac.createGain();gain.gain.value=volume;gain.connect(ac.destination)}
  Object.keys(voiceClips).forEach(load);
 }
 function stop(){
  if(active&&!active.preview)readyAt=time+8;
  request++;
  if(source){source.onended=null;source.stop();source=null}
  active=null;
  $('subtitle').hidden=true;
 }
 function reset(){
  stop();heard.clear();readyAt=0;offers=[];cheered=false;
 }
 function paint(id){
  const [who,art]=speakers[id.slice(-3)],text=voiceClips[id][0];
  if(state==='cast'){
   $('portrait').src='./assets/'+art+'.webp';
   $('speaker').textContent=who;
   $('quote').textContent=text;
  }else if(subtitles){
   $('talker').textContent=who;
   $('words').textContent=text;
   $('subtitle').hidden=false;
  }
 }
 function startLine(){
  const a=active,id=a.list[a.i],buf=buffers.get(id);
  paint(id);
  a.until=performance.now()+voiceClips[id][1];
  if(buf&&sound&&volume>0&&ac?.state==='running'){
   const node=ac.createBufferSource();
   node.buffer=buf;node.connect(gain);source=node;
   node.onended=()=>{if(node===source){source=null;a.until=0}};
   node.start();
  }
 }
 function play(key,list,preview=false){
  active={key,list,preview,i:0,waiting:false};
  startLine();
 }
 function step(){
  const a=active;
  if(!a||source||performance.now()<a.until)return;
  if(a.waiting){a.waiting=false;startLine();return}
  $('subtitle').hidden=true;
  if(++a.i<a.list.length){
   a.waiting=true;
   a.until=performance.now()+(a.key==='uncle'?440:a.key==='roll'&&a.i===5?250:150);
   return;
  }
  active=null;
  if(a.preview){
   if(chapter<chapters.length-1)preview(chapter+1);
   else $('listen').textContent='Play all again';
  }else readyAt=time+8;
 }
 function warning(){
  if(!active||active.preview)return;
  if(gain&&sound&&volume>0){
   const t=ac.currentTime;
   gain.gain.cancelScheduledValues(t);
   gain.gain.setTargetAtTime(volume*.30,t,.012);
   gain.gain.setTargetAtTime(volume,t+.22,.065);
  }
  // Finish the current line and drop the pending reply during a volley.
  if(active.waiting){stop();readyAt=time+8}
  else active.list=active.list.slice(0,active.i+1);
 }
 function offer(key,priority){
  if(key==='paper')cheered=true;
  offers.push({key,priority});
 }
 function flush(){
  const choices=offers.sort((a,b)=>b.priority-a.priority);
  offers=[];
  if(state!=='game'||life<=0||active||time<readyAt||(!subtitles&&(!sound||!volume)))return;
  const danger=shots.some(s=>s.from&&s.start+s.dur-time<.36);
  if(danger)return;
  for(const {key} of choices){
   if(heard.has(key))continue;
   let list=lines[key];
   if(sound&&volume&&ac&&list.some(id=>!buffers.has(id)))continue;
   if(key==='uncle'||key==='nose'||mode===modes.apocalypse||foes.some(f=>f.down==null&&!f.threw&&f.fire-time<1.25))list=list.slice(0,1);
   heard.add(key);
   play(key,list);
   break;
  }
 }
 function preview(index){
  stop();
  chapter=index;
  const ticket=request,[name,...groups]=chapters[index],list=groups.flatMap(g=>lines[g]);
  $('chapter').textContent=(index+1)+' / '+chapters.length+'   ·   '+name;
  $('speaker').textContent='';$('quote').textContent='Loading…';
  $('listen').textContent='Stop';
  $('portrait').src='./assets/'+speakers[list[0].slice(-3)][1]+'.webp';
  if(!sound||!volume){
   $('quote').textContent='Voices are muted.';
   $('listen').textContent='Unmute';
   return;
  }
  Promise.all(list.map(load)).then(()=>{
   if(ticket!==request||state!=='cast')return;
   if(!ac||ac.state!=='running'||list.some(id=>!buffers.has(id))){
    $('quote').textContent='Audio unavailable. Tap to retry.';
    $('listen').textContent='Try again';return;
   }
   play(groups[0],list,true);
  });
 }
 function open(index){
  returnTo=state;
  wake();warm();setState('cast');preview(index);
 }
 function controls(){
  $('hear').onclick=()=>open(0);
  $('bonus').onclick=()=>open(chapters.length-1);
  $('leaveCast').onclick=()=>setState(returnTo);
  $('prevScene').onclick=()=>{wake();preview((chapter+chapters.length-1)%chapters.length)};
  $('nextScene').onclick=()=>{wake();preview((chapter+1)%chapters.length)};
  $('listen').onclick=()=>{
   if($('listen').textContent==='Stop'){stop();$('listen').textContent='Replay scene';return}
   if($('listen').textContent==='Unmute'){
    sound=true;audioIcon();
    if(!volume){$('levelVoice').value=86;$('levelVoice').oninput({target:$('levelVoice')})}
   }
   wake();warm();preview($('listen').textContent==='Play all again'?0:chapter);
  };
  $('levelVoice').oninput=e=>{
   volume=Number(e.target.value)/100;
   $('volValue').textContent=Math.round(volume*100)+'%';
   if(gain){gain.gain.cancelScheduledValues(ac.currentTime);gain.gain.value=volume}
   if(volume>0&&!sound){sound=true;audioIcon();wake();warm()}
  };
  $('captions').onclick=()=>{
   subtitles=!subtitles;$('captions').textContent='Captions '+(subtitles?'on':'off');
   $('captions').setAttribute('aria-pressed',String(subtitles));
  };
 }
 return {warm,reset,stop,step,offer,flush,warning,controls,
  get bonus(){return cheered},get closing(){return active?.key==='coach'||active?.key==='santa'}};
})();
