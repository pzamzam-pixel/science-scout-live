function showSciencePicture(name,container){
 const card=document.createElement('canvas');
 card.width=300;card.height=140;card.className='science-picture';
 card.setAttribute('role','img');
 const descriptions={
  cylinder:'A tall narrow container with scale marks and a flat stand.',
  beaker:'A wide open container with straight sides and a pouring lip.',
  testtube:'A narrow open container with a rounded bottom.',
  funnel:'A wide cone narrowing into a long stem.',
  orange:'A tall yellow-orange flame.',
  blue:'A blue flame with a darker blue inner cone.',
  burner:'A metal tube on a flat base with a gas hose.',
  solid:'Particles packed closely in straight rows.',
  liquid:'Particles close together in an uneven group.',
  gas:'Particles spread out with large gaps between them.',
  filter:'A funnel holding a folded sheet above a collection cup.'
 };
 card.setAttribute('aria-label',descriptions[name]);container.append(card);
 const g=card.getContext('2d');
 g.fillStyle='#eaf9fd';g.fillRect(0,0,300,140);
 function path(points,fill){
  g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
  if(fill){g.closePath();g.fillStyle=fill;g.fill();}
  g.strokeStyle='#24426e';g.lineWidth=3;g.lineCap='round';g.lineJoin='round';g.stroke();
 }
 function dot(x,y,colour,r=8){g.fillStyle=colour;g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fill();}
 if(name==='cylinder'){
  path([[132,21],[132,109],[169,109],[169,21]]);
  path([[120,112],[180,112],[188,120],[112,120]],'#81cfe7');
  for(let y=34;y<106;y+=10)path([[148,y],[164,y]]);
 }else if(name==='beaker'){
  path([[110,35],[110,108],[190,108],[190,46],[200,35]]);
  path([[113,75],[187,75],[187,105],[113,105]],'#aee7f5');
 }else if(name==='testtube'){
  g.beginPath();g.moveTo(130,21);g.lineTo(130,96);g.quadraticCurveTo(130,120,150,120);g.quadraticCurveTo(170,120,170,96);g.lineTo(170,21);g.strokeStyle='#24426e';g.lineWidth=3;g.stroke();
  path([[124,21],[176,21]]);
 }else if(name==='funnel'||name==='filter'){
  path([[106,27],[143,64],[143,92],[156,92],[156,64],[193,27]]);
  path([[106,27],[193,27]]);
  if(name==='filter'){
   path([[112,32],[186,32],[150,61]],'#fffdf0');
   path([[123,94],[123,123],[177,123],[177,94]]);
   dot(150,101,'#41b7db',3);
  }
 }else if(['orange','blue','burner'].includes(name)){
  path([[117,125],[183,125],[191,132],[109,132]],'#7ca4c3');
  path([[139,79],[162,79],[162,125],[139,125]],'#c6d9e9');
  path([[162,115],[182,115],[208,130]]);
  if(name!=='burner'){
   const flame=name==='orange'?'#ffb23d':'#4b9dff';
   g.fillStyle=flame;g.beginPath();g.moveTo(150,10);g.bezierCurveTo(157,33,184,58,164,76);g.quadraticCurveTo(150,89,136,76);g.bezierCurveTo(118,60,142,39,150,10);g.fill();
   g.fillStyle=name==='orange'?'#ffe86b':'#225cce';g.beginPath();g.moveTo(150,42);g.quadraticCurveTo(175,82,150,80);g.quadraticCurveTo(125,82,150,42);g.fill();
  }
 }else{
  const particles={
   solid:Array.from({length:18},(_,i)=>[89+(i%6)*24,46+Math.floor(i/6)*24]),
   liquid:[[96,86],[115,99],[136,91],[159,102],[183,88],[205,98],[104,113],[128,117],[150,116],[173,119],[195,116],[116,76],[144,70],[169,78],[191,66]],
   gas:[[47,28],[117,42],[251,30],[52,118],[158,105],[221,85],[104,94],[203,49],[253,122]]
  };
  path([[25,15],[275,15],[275,129],[25,129]],'#fff');
  particles[name].forEach(([x,y])=>dot(x,y,'#2979c9',7));
 }
}
