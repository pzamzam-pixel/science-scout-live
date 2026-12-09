'use strict';
const http=require('node:http');
const {randomBytes,randomInt}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const routes=require('./questions.json');
const rooms=new Map();
const port=Number(process.env.PORT||3000);
const length=4800,keyAt=2310,speed=158;
const palette=['#ffbc45','#68e5ff','#ff8fb2','#b1f192','#bd9afb','#fff497'];
const teamNames=['Comets','Auroras','Fireflies'];
const id=()=>randomBytes(18).toString('hex');
function fail(code,message){throw Object.assign(new Error(message),{status:code});}
function makeTrack(route){
 return Array.from({length:14},(_,i)=>({x:380+i*291+(route*17+i*23)%73,lane:(i*5+route+Math.floor(i/3))%3}))
 .filter(h=>Math.abs(h.x-keyAt)>200&&h.x<length-250);
}
function reset(p){
 Object.assign(p,{x:0,lane:1,lives:5,key:false,question:0,finish:0,notice:'',safeUntil:0});
}
function send(res,code,body){res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(body));}
async function body(req){
 let raw='';
 for await(const part of req){raw+=part;if(raw.length>4096)fail(413,'Request too large.');}
 try{return JSON.parse(raw||'{}')||{};}catch{fail(400,'Invalid request.');}
}
function view(room,token){
 const p=room.players.get(token);
 const q=p&&p.x===length&&!p.finish?room.questions[p.question]:null;
 const standings=[...room.players.values()].sort((a,b)=>(Number(Boolean(b.finish))-Number(Boolean(a.finish)))||(a.finish&&b.finish?a.finish-b.finish:0)||b.question-a.question||b.x-a.x);
 const teams=teamNames.map((name,i)=>({name,points:standings.filter(p=>p.team===i).reduce((sum,p)=>sum+p.question+(p.finish?5:0),0)})).sort((a,b)=>b.points-a.points);
 return {code:room.code,route:room.route,title:routes[room.route].title,phase:room.phase,teamMode:room.teamMode,
  startAt:room.startAt,now:Date.now(),length,keyAt,keyLane:room.route%3,track:room.track,
  players:standings.map(({publicId,name,color,x,lane,lives,key,question,finish,team})=>({publicId,name,color,x,lane,lives,key,question,finish,team})),
  teams,me:p?.publicId,notice:p?.notice,
  question:q?{i:p.question,prompt:q.prompt,picture:q.picture,options:q.options}:null};
}
function tick(){
 const now=Date.now();
 for(const [code,room] of rooms){
  if(now-room.active>3*60*60*1000){for(const s of room.streams)s.res.end();rooms.delete(code);continue;}
  if(room.phase==='countdown'&&now>=room.startAt)room.phase='race';
  if(room.phase==='race'){
   const dt=Math.min(.15,Math.max(0,(now-room.last)/1000));
   for(const p of room.players.values()){
    if(p.finish||p.x>=length||now-p.seen>16000)continue;
    const previous=p.x;
    p.x=Math.min(length,p.x+speed*dt);
    if(previous<keyAt&&p.x>=keyAt&&p.lane===room.route%3){p.key=true;p.notice='Key collected!';}
    if(now>p.safeUntil&&room.track.some(h=>h.lane===p.lane&&previous<h.x&&p.x>=h.x)){
     p.lives--;p.safeUntil=now+1000;
     if(p.lives===0){p.lives=5;p.x=previous>=3000&&p.key?3000:previous>=1500?1500:0;p.notice='Five lives refilled at your checkpoint.';}
     else{p.x=Math.max(0,p.x-130);p.notice='Crash! −1 life.';}
    }
    if(p.x===length&&!p.key){p.x=keyAt-370;p.notice='Find the key in the marked lane before reaching the gate.';}
   }
   if([...room.players.values()].every(p=>p.finish))room.phase='results';
  }
  room.last=now;
  for(const s of room.streams){
   if(s.res.writableLength>100000)continue;
   s.res.write('data: '+JSON.stringify(view(room,s.token))+'\n\n');
  }
 }
}
setInterval(tick,125).unref();
const files={'/':['index.html','text/html; charset=utf-8'],'/game.js':['game.js','text/javascript; charset=utf-8'],'/pictures.js':['pictures.js','text/javascript; charset=utf-8']};
const server=http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost');
  if(req.method==='GET'&&files[url.pathname]){
   const [filename,type]=files[url.pathname];
   res.writeHead(200,{'Content-Type':type});return res.end(fs.readFileSync(path.join(__dirname,'public',filename)));
  }
  if(req.method==='GET'&&url.pathname==='/routes')return send(res,200,routes.map(r=>r.title));
  if(req.method==='GET'&&url.pathname==='/stream'){
   const room=rooms.get(url.searchParams.get('code')),token=url.searchParams.get('token');
   if(!room||token!==room.host&&!room.players.has(token))fail(404,'Room or session not found.');
   room.active=Date.now();
   const player=room.players.get(token);
   res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform','X-Accel-Buffering':'no'});
   res.write('data: '+JSON.stringify(view(room,token))+'\n\n');
   const stream={res,token};room.streams.add(stream);
   const heartbeat=setInterval(()=>{if(player)player.seen=Date.now();room.active=Date.now();},5000);
   if(player)player.seen=Date.now();
   res.on('close',()=>{clearInterval(heartbeat);room.streams.delete(stream);});
   return;
  }
  if(req.method!=='POST'||!url.pathname.startsWith('/api/'))fail(404,'Page not found.');
  const data=await body(req),action=url.pathname.slice(5);
  if(action==='create'){
   if(rooms.size>=100)fail(503,'The server has reached its room limit.');
   let code;do{code=String(randomInt(100000,1000000));}while(rooms.has(code));
   const host=id();
   rooms.set(code,{code,host,route:0,phase:'lobby',players:new Map(),streams:new Set(),active:Date.now(),last:Date.now(),track:makeTrack(0)});
   return send(res,200,{code,token:host,host:true});
  }
  const room=rooms.get(String(data.code));
  if(!room)fail(404,'That room code was not found.');
  room.active=Date.now();
  if(action==='join'){
   if(room.phase!=='lobby')fail(409,'This race has started. Ask your teacher to open the next lobby.');
   if(room.players.size>=40)fail(409,'The room is full.');
   const name=String(data.name||'').trim().replace(/\s+/g,' ');
   if(!name||name.length>18)fail(400,'Use a nickname with 1–18 characters.');
   if([...room.players.values()].some(p=>p.name.toLowerCase()===name.toLowerCase()))fail(409,'That nickname is taken.');
   const token=id(),n=room.players.size;
   const p={name,publicId:id().slice(0,10),color:palette[n%palette.length],team:n%3,seen:Date.now()};
   reset(p);room.players.set(token,p);
   return send(res,200,{code:room.code,token,host:false});
  }
  if(['start','stop','lobby'].includes(action)){
   if(data.token!==room.host)fail(403,'Only the teacher can control the room.');
   if(action==='start'){
    if(room.phase!=='lobby'||!room.players.size)fail(409,'Wait for at least one player in the lobby.');
    const route=Number(data.route);
    if(!Number.isInteger(route)||!routes[route])fail(400,'Select a route.');
    room.route=route;room.teamMode=data.team===true;room.track=makeTrack(route);
    room.questions=routes[route].questions.map(q=>({...q,options:q.options.map(value=>({value,order:randomBytes(4).readUInt32BE()})).sort((a,b)=>a.order-b.order).map(o=>o.value)}));
    room.players.forEach(reset);room.startAt=Date.now()+3000;room.phase='countdown';
   }else if(action==='stop'){room.phase='results';}
   else{room.players.forEach(reset);room.phase='lobby';room.startAt=0;}
   return send(res,200,{ok:true});
  }
  const p=room.players.get(data.token);
  if(!p)fail(403,'Join the room first.');
  p.seen=Date.now();
  if(room.phase!=='race')fail(409,'The race is not running.');
  if(action==='move'){
   if(p.x<length&&(data.direction===1||data.direction===-1))p.lane=Math.max(0,Math.min(2,p.lane+data.direction));
   return send(res,200,{ok:true});
  }
  if(action==='answer'){
   if(p.x!==length||p.finish||data.i!==p.question)fail(409,'This question is no longer active.');
   const q=room.questions[p.question];
   if(!q.options.includes(data.answer))fail(400,'Choose an answer.');
   const correct=data.answer===q.answer;
   if(correct){p.question++;if(p.question===room.questions.length)p.finish=Date.now()-room.startAt;}
   return send(res,200,{correct,feedback:correct?q.why:'Try again. Read the question and compare the choices.'});
  }
  fail(404,'Unknown action.');
 }catch(err){
  if(res.headersSent){res.end();return;}
  send(res,err.status||500,{error:err.status?err.message:'Something went wrong. Please try again.'});
  if(!err.status)console.error(err);
 }
});
server.listen(port,'0.0.0.0',()=>console.log('Science Scout Live is listening on port '+server.address().port));
