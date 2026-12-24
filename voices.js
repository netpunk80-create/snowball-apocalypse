'use strict';
const speakers={
 PLY:['Gary','player/ready'],GRA:['Grandma','cast/grandma-windup'],
 PEN:['Penguin','cast/penguin-peek'],REI:['Reindeer','cast/reindeer-peek'],
 EOM:['Rival Elf','cast/rivalelf-peek'],SAN:['Santa','cast/santa-windup'],
 SNW:['Snowman','cast/snowman-peek']
};
// The gallery plays complete conversations, with the longer sketches first.
// Keep partial recordings out of live matches, where a silent reply could be confusing.
const voiced=key=>cues[key].ids.every(id=>voiceClips[id][2]);
const sceneKeys=Object.keys(cues).filter(k=>cues[k].slot);
const exitKeys=Object.keys(cues).filter(k=>cues[k].event==='out');
const liveKeys=Object.keys(cues).filter(k=>!cues[k].slot&&cues[k].event!=='out'&&voiced(k));
const chapters=[];
for(const key of [...sceneKeys.filter(voiced),...sceneKeys.filter(k=>!voiced(k))]){
 chapters.push({title:cues[key].title,keys:[key]});
}
for(const code of ['PEN','REI','SNW','GRA','EOM','SAN']){
 const keys=Object.keys(cues).filter(k=>k.startsWith(code+'_'));
 for(const [name,events] of [['Entrances',['enter']],['Hits',['tagged']],['Comebacks',['scored','blocked','retreat']]]){
  chapters.push({title:speakers[code][0]+' · '+name,keys:keys.filter(k=>events.includes(cues[k].event))});
 }
}
// Keep all the original chapter numbers. The gallery always plays both halves.
for(const code of ['SAN','GRA','PEN','REI','EOM','SNW']){
 const keys=exitKeys.filter(k=>!cues[k].full&&cues[k].ids[0].endsWith(code));
 chapters.push({title:speakers[code][0]+' · Snowed out',keys});
}
chapters.push({title:'Gary · Taunts',keys:liveKeys.filter(k=>cues[k].named)});
chapters.push({title:'Santa · You’re fired',keys:['OUT_27']});
const voices=(()=>{
 const buffers=new Map(), loading=new Map(), heard=new Set(), eligible=new Set(), seen=new Set();
 const priority={enter:1,retreat:2,tagged:3,blocked:4,scored:5};
 let active=null,source=null,gain=null,request=0,chapter=0,returnTo='choose';
 let namedRound=0,readyAt=0,volume=.86,subtitles=true,offers=[],bonus='',lastBonus='';
 try{for(const k of JSON.parse(localStorage.getItem('snowball-seen')||'[]'))if(sceneKeys.includes(k))seen.add(k)}catch{}
 function load(id){
  const file=voiceClips[id][2];
  if(!ac||!file||buffers.has(file))return Promise.resolve();
  if(!loading.has(file)){
   const job=fetch('./assets/audio/'+file+'.mp3').then(r=>{
    if(!r.ok)throw Error(file);
    return r.arrayBuffer();
   }).then(data=>ac.decodeAudioData(data)).then(buf=>buffers.set(file,buf))
   .catch(()=>{}).finally(()=>loading.delete(file));
   loading.set(file,job);
  }
  return loading.get(file);
 }
 function preload(who){
  if(!sound||!ac||!volume)return;
  for(const k of liveKeys)if(who.includes(cues[k].who))cues[k].ids.forEach(load);
 }
 function warm(){
  if(!ac)return;
  if(!gain){gain=ac.createGain();gain.gain.value=volume;gain.connect(ac.destination)}
  if(state==='pause'||state==='game')prepareRound();
  else preload('SP');
 }
 function prepareRound(){
  const cast=roundWaves.join('');
  preload(cast);
  if(sound&&volume&&ac)for(const k of exitKeys){
   const who=cues[k].who;
   if(level===5?who==='S':who!=='S'&&cast.includes(who))cues[k].ids.forEach(load);
  }
 }
 function stop(){
  if(active&&!active.preview&&cues[active.key].event!=='out')readyAt=time+8;
  request++;
  if(source){source.onended=null;source.stop();source=null}
  active=null;
  $('subtitle').hidden=true;
 }
 function reset(){
  stop();heard.clear();namedRound=0;readyAt=0;offers=[];eligible.clear();bonus='';
 }
 function paint(id){
  const [who,art]=speakers[id.slice(-3)], [text,,file]=voiceClips[id];
  if(state==='cast'){
   $('portrait').src='./assets/'+art+'.webp';
   $('speaker').textContent=who+(file?'':' · Caption only');
   $('quote').className=text.length>65?'long':'';
   $('quote').textContent=text;
  }else if(subtitles){
   $('talker').textContent=who;
   $('words').textContent=text;
   $('subtitle').className=id.startsWith('OUT_')?'snowed':text.length+who.length>32?'small':'';
   $('subtitle').hidden=false;
  }
 }
 function startLine(skip=0){
  const a=active,id=a.list[a.i], [,ms,file,offset=0]=voiceClips[id],buf=buffers.get(file);
  const remaining=Math.max(0,ms-skip);
  paint(id);
  a.until=performance.now()+remaining;
  if(remaining&&buf&&sound&&volume>0&&ac?.state==='running'){
   const node=ac.createBufferSource();
   node.buffer=buf;node.connect(gain);source=node;
   node.onended=()=>{if(node===source){source=null;a.until=0}};
   node.start(0,(offset+skip)/1000,remaining/1000);
  }
 }
 function play(key,list,preview=false,gaps={}){
  active={key,list,preview,gaps,i:0,waiting:false};
  startLine();
 }
 // Preserve the line or the gap between speakers across a phone interruption.
 function transition(next){
  const a=active;
  if(a&&cues[a.key].event==='out'&&!a.preview){
   if(next==='pause'){
    a.left=Math.max(0,a.until-performance.now());
    if(source){source.onended=null;source.stop();source=null}
    $('subtitle').hidden=true;
    return;
   }
   if(next==='game'&&a.left!=null){
    const left=a.left;delete a.left;
    if(a.waiting)a.until=performance.now()+left;
    else startLine(Math.max(0,voiceClips[a.list[a.i]][1]-left));
    return;
   }
  }
  stop();
 }
 function playExit(key,reply){
  const c=cues[key];
  if(!subtitles&&(!sound||!volume))return;
  play(key,reply?c.ids:c.ids.slice(0,1),false,c.gaps);
 }
 function step(){
  const a=active;
  if(!a||a.left!=null||source||performance.now()<a.until)return;
  if(a.waiting){a.waiting=false;startLine();return}
  $('subtitle').hidden=true;
  if(++a.i<a.list.length){
   a.waiting=true;
   a.until=performance.now()+(a.gaps[a.i]||150);
   return;
  }
  active=null;
  if(a.preview){
   if(cues[a.key].slot){
    seen.add(a.key);
    try{localStorage.setItem('snowball-seen',JSON.stringify([...seen]))}catch{}
   }
   if(returnTo==='end')$('listen').textContent='Replay scene';
   else if(chapter<chapters.length-1)preview(chapter+1);
   else $('listen').textContent='Play all again';
  }else if(cues[a.key].event!=='out')readyAt=time+8;
 }
 function warning(){
  if(!active||active.preview)return;
  if(gain&&sound&&volume>0){
   const t=ac.currentTime;
   gain.gain.cancelScheduledValues(t);
   gain.gain.setTargetAtTime(volume*.30,t,.012);
   gain.gain.setTargetAtTime(volume,t+.22,.065);
  }
  // Keep Gary’s punchline after the throw warning ducks the voices.
  if(cues[active.key].named)return;
  if(active.waiting)stop();
  else active.list=active.list.slice(0,active.i+1);
 }
 function offer(event,who){
  for(const k of sceneKeys){
   const c=cues[k];
   if(c.who===who&&c.event===event&&voiced(k)&&(!c.requires||seen.has(c.requires)))eligible.add(k);
  }
  if(priority[event])offers.push({event,who});
 }
 function finish(){
  if(voiced('SC_12'))eligible.add('SC_12');
  const options=[...eligible].filter(k=>!heard.has(k));
  const fresh=options.filter(k=>!seen.has(k));
  const other=options.filter(k=>k!==lastBonus);
  bonus=(!seen.has('SC_12')&&eligible.has('SC_12'))?'SC_12':random(fresh.length?fresh:other.length?other:options)||'';
  if(bonus){
   lastBonus=bonus;
   $('bonus').textContent='★ Bonus · '+cues[bonus].title;
  }
 }
 function flush(){
  const choices=offers.sort((a,b)=>priority[b.event]-priority[a.event]);
  offers=[];
  if(!choices.length||state!=='game'||life<=0||active||(!subtitles&&(!sound||!volume)))return;
  if(shots.some(s=>s.from&&s.start+s.dur-time<.36))return;
  const quick=mode===modes.apocalypse||foes.some(f=>f.down==null&&!f.threw&&f.fire-time<1.25);
  for(const {event,who} of choices){
   // Give Santa a clean opening and reserve "Last delivery!" for his last stand.
   // A new round follows the finisher and its quiet lead-in, so these lines
   // can start before the ordinary banter cooldown expires.
   const santaEntrance=event==='enter'&&who==='S';
   const featured=santaEntrance&&volleys===1&&({1:'SAN_03',3:'SAN_01',5:'SAN_04'})[level];
   if(!featured&&time<readyAt)continue;
   if(!featured&&event==='enter'&&Math.random()>(santaEntrance ? .5 : .24))continue;
   const keys=liveKeys.filter(k=>cues[k].who===who&&cues[k].event===event&&!heard.has(k)
    &&(k!=='SAN_04'||level===5)&&(k!=='SAN_01'||level>=3));
   // Space the name out. Santa's two throwing jokes share the same answer.
   const available=keys.filter(k=>!sound||!volume||!ac||cues[k].ids.every(id=>buffers.has(voiceClips[id][2])));
   const named=available.filter(k=>cues[k].named&&(!quick||cues[k].ids.length===1));
   const ordinary=available.filter(k=>!cues[k].named);
   const short=ordinary.filter(k=>cues[k].ids.length===1);
   const pairs=ordinary.filter(k=>cues[k].ids.length===2);
   let pool=quick?short:pairs.length&&Math.random()<.7?pairs:ordinary;
   if(featured)pool=available.filter(k=>k===featured);
   else if(named.length&&namedRound!==level&&Math.random()<(quick ? .51 : .36))pool=named;
   if(!pool.length)continue;
   const key=random(pool);
   if(cues[key].named)namedRound=level;
   if(key==='GARY_03'||key==='SAN_05'){heard.add('SAN_05');heard.add('GARY_03')}
   heard.add(key);play(key,cues[key].ids);
   break;
  }
 }
 function preview(index){
  stop();
  chapter=index;
  const ticket=request,{keys}=chapters[index],list=[],gaps={};
  for(const k of keys){
   if(list.length)gaps[list.length]=660;
   for(const [pos,ms] of Object.entries(cues[k].gaps||{}))gaps[list.length+Number(pos)]=ms;
   list.push(...cues[k].ids);
  }
  $('chapter').value=String(index);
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
   if(!ac||ac.state!=='running'||list.some(id=>voiceClips[id][2]&&!buffers.has(voiceClips[id][2]))){
    $('quote').textContent='Audio unavailable. Tap to retry.';
    $('listen').textContent='Try again';return;
   }
   play(keys[0],list,true,gaps);
  });
 }
 function open(index){
  returnTo=state;
  wake();warm();setState('cast');preview(index);
 }
 function controls(){
  chapters.forEach(({title},i)=>$('chapter').add(new Option((i+1)+' · '+title,String(i))));
  $('chapter').onchange=e=>{wake();preview(Number(e.target.value))};
  $('hear').onclick=()=>open(0);
  $('bonus').onclick=()=>open(chapters.findIndex(ch=>ch.keys[0]===bonus));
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
 return {warm,prepareRound,playExit,transition,
  get underSnow(){return !!active&&!active.preview&&cues[active.key].event==='out'&&!active.waiting&&!active.list[active.i].endsWith('PLY')},reset,stop,step,offer,flush,warning,controls,finish,
  get namedExchange(){return !!active&&!!cues[active.key].named},get volume(){return volume},get bonus(){return bonus},get closing(){return !!active&&!active.preview}};
})();
