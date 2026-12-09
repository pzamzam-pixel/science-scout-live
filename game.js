'use strict';
const $=id=>document.getElementById(id);
const canvas=$('race'),g=canvas.getContext('2d');
let session,connection,state,questionIndex=-1,waiting=false,awaitingContinue=false;
const teamNames=['Comets','Auroras','Fireflies'];
const groupNames=['Fair tests','Lab equipment and flames','Matter and properties','Separation'];
const sessionKey='science-scout-live-session';

async function api(action,extra={}){
 const res=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...session,...extra})});
 const data=await res.json();
 if(!res.ok)throw new Error(data.error);
 return data;
}
function action(callback){
 return async event=>{
  event?.preventDefault();
  $('error').textContent='';
  try{await callback();}catch(err){$('error').textContent=err.message;}
 };
}
function connect(value){
 session=value;sessionStorage.setItem(sessionKey,JSON.stringify(value));
 $('entry').hidden=true;$('room').hidden=false;$('host').hidden=!session.host;$('code').textContent=session.code;
 $('info').textContent='Connecting to the room…';
 connection?.close();
 connection=new EventSource('/stream?'+new URLSearchParams({code:session.code,token:session.token}));
 connection.onmessage=event=>{const prior=state?.phase;state=JSON.parse(event.data);if(prior!==state.phase||!navigator.onLine)$('error').textContent='';render();};
 connection.onerror=()=>{$('error').textContent='Connection interrupted. Reconnecting… If the room has closed, leave and join a new room.';};
}
function leave(){
 connection?.close();sessionStorage.removeItem(sessionKey);session=null;state=null;resetQuestion();
 $('entry').hidden=false;$('room').hidden=true;$('error').textContent='';
}
$('join').onsubmit=action(async()=>connect(await api('join',{code:$('roomCode').value,name:$('nickname').value})));
$('create').onclick=action(async()=>connect(await api('create')));
$('leave').onclick=leave;
$('host').onsubmit=action(()=>api('start',{route:Number($('route').value),team:$('teams').checked}));
$('stop').onclick=action(()=>api('stop'));
$('lobby').onclick=action(()=>api('lobby'));
$('copy').onclick=action(async()=>{
 const joinURL=new URL(location.href);joinURL.search='';joinURL.searchParams.set('room',session.code);
 await navigator.clipboard.writeText(joinURL.href);$('notice').textContent='Join link copied.';
});
$('next').onclick=()=>{awaitingContinue=false;render();};
const move=direction=>{
 if(state?.phase==='race'&&!session.host&&state.players.find(p=>p.publicId===state.me)?.x<state.length)action(()=>api('move',{direction}))();
};
$('left').onclick=()=>move(-1);$('right').onclick=()=>move(1);
addEventListener('keydown',event=>{
 if(event.repeat||!['ArrowLeft','ArrowRight'].includes(event.key)||event.target.matches('input,select,textarea'))return;
 if(state?.phase==='race'&&!session.host){event.preventDefault();move(event.key==='ArrowLeft'?-1:1);}
});
function resetQuestion(){questionIndex=-1;waiting=false;awaitingContinue=false;$('question').hidden=true;$('next').hidden=true;}
function renderQuestion(){
 const q=state.question;
 if(awaitingContinue){$('question').hidden=false;return;}
 if(!q||state.phase==='lobby'){resetQuestion();return;}
 if(questionIndex===q.i)return;
 questionIndex=q.i;$('question').hidden=false;$('next').hidden=true;
 $('questionNum').textContent='Science gate · question '+(q.i+1)+' of 5';
 $('prompt').textContent=q.prompt;$('picture').replaceChildren();$('feedback').textContent='';
 if(q.picture)showSciencePicture(q.picture,$('picture'));
 $('answers').replaceChildren(...q.options.map(answer=>{
  const b=document.createElement('button');b.className='answer';b.textContent=answer;
  b.onclick=action(async()=>{
   if(waiting||awaitingContinue)return;
   waiting=true;awaitingContinue=true;
   try{
    const result=await api('answer',{answer,i:q.i});
    $('feedback').textContent=result.feedback;
    if(result.correct){
     $('answers').querySelectorAll('button').forEach(choice=>choice.disabled=true);
     $('next').textContent=q.i===4?'See race results':'Next question';$('next').hidden=false;$('next').focus();
    }else{awaitingContinue=false;}
   }catch(err){awaitingContinue=false;throw err;}finally{waiting=false;}
  });
  return b;
 }));
}
function rankRow(name,value,color){
 const row=document.createElement('li'),dot=document.createElement('span'),label=document.createElement('span'),score=document.createElement('strong');
 dot.className='dot';dot.style.background=color;label.textContent=name;score.textContent=value;
 row.append(dot,label,score);return row;
}
function render(){
 const {phase,players,me}=state,p=players.find(item=>item.publicId===me);
 const inLobby=phase==='lobby',results=phase==='results';
 $('start').disabled=!inLobby||!players.length;$('stop').disabled=inLobby||results;$('lobby').disabled=inLobby;
 $('route').disabled=!inLobby;$('teams').disabled=!inLobby;
 $('track').hidden=inLobby;$('controls').hidden=!(p&&phase==='race'&&p.x<state.length);
 $('count').hidden=phase!=='countdown';
 $('count').textContent=Math.max(1,Math.ceil((state.startAt-state.now)/1000));
 $('rankTitle').textContent=inLobby?'Players · '+players.length:'Live leaderboard';
 $('info').textContent=inLobby?(session.host?'Share the code. Start when the class has joined.':'You’re in. Wait for your teacher to start the race.'):results?'Round complete · '+state.title:state.title+(session.host?' · Spectating':'');
 $('playerStatus').textContent=p?'♥ '+p.lives+'/5 · '+(p.key?'Key found':'Find the key'):'';
 $('notice').textContent=inLobby?'':p?.notice||'';
 $('rank').replaceChildren(...players.map(x=>rankRow(x.name+(x.publicId===me?' (you)':'')+(!inLobby&&state.teamMode?' · '+teamNames[x.team]:''),inLobby?'Ready':x.finish?(x.finish/1000).toFixed(1)+' s':x.x>=state.length?x.question+'/5':Math.floor(x.x/state.length*100)+'%',x.color)));
 $('teamBoard').hidden=!state.teamMode||inLobby;
 $('teamRank').replaceChildren(...state.teams.map(t=>rankRow(t.name,t.points+' pts','#ccacf9')));
 if(inLobby){resetQuestion();return;}
 drawTrack(p);
 if(!session.host){
  if(results&&!awaitingContinue)resetQuestion();
  else renderQuestion();
 }
}
function drawTrack(me){
 const colors=[['#6251b2','#eedbff'],['#9e427d','#ffe0ed'],['#297c96','#d2f6fa'],['#ab5937','#ffebaa']];
 const [road,background]=colors[Math.floor(state.route/4)];
 const focus=me||state.players.find(p=>!p.finish)||state.players[0];
 const viewX=Math.min(state.length-470,(focus?.x||0)+290),scale=.86, lanes=[110,185,260];
 const xFor=x=>405+(x-viewX)*scale;
 g.fillStyle=background;g.fillRect(0,0,810,370);
 g.fillStyle=road;g.fillRect(0,70,810,225);
 g.strokeStyle='#fff9';g.setLineDash([12,10]);g.lineWidth=2;
 for(const y of [147,222]){g.beginPath();g.moveTo(0,y);g.lineTo(810,y);g.stroke();}
 g.setLineDash([]);
 function caption(text,x,y,color='#fff'){g.font='bold 14px system-ui';g.textAlign='center';g.fillStyle=color;g.fillText(text,x,y);}
 for(const cp of [1500,3000]){
  const x=xFor(cp);if(x<0||x>810)continue;
  g.fillStyle='#8affb0';g.fillRect(x-2,70,4,225);caption('CHECKPOINT',x,55,'#29475b');
 }
 const gate=xFor(state.length);
 if(gate<830){g.fillStyle='#ffd867';g.fillRect(gate-4,70,8,225);caption('SCIENCE GATE',gate,53,'#29475b');}
 for(const h of state.track){
  const x=xFor(h.x),y=lanes[h.lane];
  if(x<-30||x>840)continue;
  g.fillStyle='#3b245c';g.fillRect(x-11,y-25,22,50);
  g.fillStyle='#ffb96c';for(let i=0;i<3;i++)g.fillRect(x-8,y-20+i*15,16,7);
 }
 const keyX=xFor(state.keyAt),keyY=lanes[state.keyLane];
 if(keyX>-40&&keyX<850){
  g.fillStyle='#2b234d';g.fillRect(keyX-23,keyY-25,46,50);caption('KEY',keyX,keyY-2,'#ffe57c');caption('◆',keyX,keyY+16,'#ffe57c');
 }
 const visible=state.players.filter(p=>!p.finish&&xFor(p.x)>-35&&xFor(p.x)<845);
 visible.sort((a,b)=>Number(a.publicId===me?.publicId)-Number(b.publicId===me?.publicId));
 for(const p of visible){
  const x=xFor(p.x),y=lanes[p.lane]+(p.publicId===me?.publicId?0:(parseInt(p.publicId.slice(0,2),16)%21)-10);
  g.fillStyle=p.color;g.fillRect(x-15,y-10,30,20);
  g.fillStyle='#283052';g.fillRect(x+1,y-7,8,14);
  if(p.publicId===me?.publicId){g.strokeStyle='white';g.lineWidth=2;g.strokeRect(x-17,y-12,34,24);}
  caption(p.publicId===me?.publicId?'YOU':p.name,x,y-15);
 }
 g.fillStyle='#c0b4e1';g.fillRect(22,326,766,9);
 for(const p of state.players){g.fillStyle=p.color;g.fillRect(22+760*p.x/state.length,323,6,15);}
 caption('COURSE PROGRESS',405,356,'#322751');
}
fetch('/routes').then(r=>r.json()).then(titles=>{
 for(let i=0;i<groupNames.length;i++){
  const optgroup=document.createElement('optgroup');optgroup.label=groupNames[i];
  titles.slice(i*4,i*4+4).forEach((title,n)=>optgroup.append(new Option(title,i*4+n)));$('route').append(optgroup);
 }
}).catch(()=>{$('error').textContent='Could not load the science routes.';});
const code=new URLSearchParams(location.search).get('room');
if(/^\d{6}$/.test(code))$('roomCode').value=code;
else{try{const saved=JSON.parse(sessionStorage.getItem(sessionKey));if(saved)connect(saved);}catch{}}
