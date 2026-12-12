/* Built-in venue models made of named parts, so every element maps to a software function.
   Stadium, office building (TFF HQ, club headquarters) and training ground.
   An admin can upload a real model per venue on its 3D page; these stay the default until switched. */
import * as THREE from 'three';
export const M=c=>new THREE.MeshStandardMaterial({color:c,roughness:.85});
function stadiumShape(r,L=84.39){const s=new THREE.Shape();const h=L/2;s.moveTo(-h,-r);s.lineTo(h,-r);s.absarc(h,0,r,-Math.PI/2,Math.PI/2,false);s.lineTo(-h,r);s.absarc(-h,0,r,Math.PI/2,Math.PI*1.5,false);return s}
function ringShape(r1,r2){const s=stadiumShape(r2);s.holes.push(stadiumShape(r1));return s}
function flat(shape,y,mat,name,fn){const g=new THREE.ShapeGeometry(shape,48);g.rotateX(-Math.PI/2);const m=new THREE.Mesh(g,mat);m.position.y=y;m.name=name;m.receiveShadow=true;if(fn)m.userData.fn=fn;return m}
function box(g,w,h,d,x,y,z,mat,name,fn,coll=true){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y+h/2,z);m.name=name;m.castShadow=m.receiveShadow=true;if(fn)m.userData.fn=fn;g.add(m);if(coll)m.userData.coll=1;return m}
function room(g,name,fn,x1,x2,z1,z2,col,floorY=0,h=3.2,doorX=null){
  const w=x2-x1,d=z2-z1,cx=(x1+x2)/2,cz=(z1+z2)/2,wall=M('#eef1f5'),t=.25;
  const fl=box(g,w,.1,d,cx,floorY,cz,M(col),name+'_FLOOR',fn,false);fl.userData.floor=1;
  box(g,w,h,t,cx,floorY,z2,wall,name+'_WALL_BACK',fn);box(g,t,h,d,x1,floorY,cz,wall,name+'_WALL_L',fn);box(g,t,h,d,x2,floorY,cz,wall,name+'_WALL_R',fn);
  const dx=doorX??cx,dw=2.2;box(g,(dx-dw/2)-x1,h,t,(x1+dx-dw/2)/2,floorY,z1,wall,name+'_WALL_FRONT',fn);box(g,x2-(dx+dw/2),h,t,(dx+dw/2+x2)/2,floorY,z1,wall,name+'_WALL_FRONT2',fn);
  const sign=box(g,Math.min(5,w-1),.6,.08,cx,floorY+h-.9,z1-.18,M(col),name+'_SIGN',fn,false);
  return fl}
export function canvasTex(lines,w=1024,h=384,bg='#0b1526'){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle=bg;x.fillRect(0,0,w,h);x.fillStyle='#f2711c';x.font='800 54px Manrope, sans-serif';x.fillText(lines[0],40,90);x.fillStyle='#fff';x.font='700 92px Space Grotesk, sans-serif';x.fillText(lines[1],40,210);x.font='600 40px Manrope, sans-serif';x.fillStyle='#cbd5e1';x.fillText(lines[2]||'',40,300);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
export function makeStandIn(opts={}){
  const g=new THREE.Group();g.name='STAND_IN_STADIUM';
  /* track + pitch */
  g.add(flat(stadiumShape(46.3),0.02,M(opts.track===0?'#3a8a42':'#b4583f'),'TRACK','pitch'));
  const P=new THREE.Group();P.name='PITCH';for(let i=0;i<10;i++){const s=new THREE.Mesh(new THREE.PlaneGeometry(10.5,68),M(i%2?'#4aa552':'#3f9748'));s.rotation.x=-Math.PI/2;s.position.set(-52.5+5.25+i*10.5,.05,0);s.receiveShadow=true;s.name='PITCH_STRIPE_'+i;s.userData.fn='pitch';s.userData.floor=1;P.add(s)}g.add(P);
  const lm=new THREE.LineBasicMaterial({color:'#fff'}),L=pts=>{const l=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(p=>new THREE.Vector3(p[0],.08,p[1]))),lm);l.name='PITCH_LINES';g.add(l)};
  L([[-52.5,-34],[52.5,-34],[52.5,34],[-52.5,34],[-52.5,-34]]);L([[0,-34],[0,34]]);L(Array.from({length:41},(_,k)=>[9.15*Math.cos(k/40*Math.PI*2),9.15*Math.sin(k/40*Math.PI*2)]));
  [[-1],[1]].forEach(([s])=>{L([[52.5*s,-20.16],[36*s,-20.16],[36*s,20.16],[52.5*s,20.16]]);box(g,.2,2.44,7.32,52.6*s+s*.6,0,0,M('#ffffff'),'GOAL_'+(s>0?'E':'W'),'pitch',false)});
  /* bowl: raked concrete slabs (empty underneath, so rooms fit below) */
  const R0=49,D=2.6,N=11,seatA=M('#c9d1dc'),seatB=M('#d6dde6'),conc=M('#a7b0bb'),hk=k=>1.2+k*1.1;
  for(let k=0;k<N;k++){const r1=R0+k*D,r2=r1+D,y=hk(k);
    [[1],[-1]].forEach(([s])=>{const sh=new THREE.Shape();sh.absarc(0,0,r2,-Math.PI/2,Math.PI/2,false);sh.absarc(0,0,r1,Math.PI/2,-Math.PI/2,true);
      const ge=new THREE.ExtrudeGeometry(sh,{depth:.6,bevelEnabled:false,curveSegments:40});ge.rotateX(-Math.PI/2);const m=new THREE.Mesh(ge,k%2?seatA:seatB);m.position.set(42.195*s,y-.6,0);if(s<0)m.rotation.y=Math.PI;m.name=`STAND_${s>0?'EAST':'WEST'}_ROW${k}`;m.userData.fn='stands';m.userData.coll=1;m.castShadow=m.receiveShadow=true;g.add(m)});
    box(g,84.39,.6,D,0,y-.6,R0+k*D+D/2,k%2?seatA:seatB,'STAND_NORTH_ROW'+k,'stands');
    if(k<4){box(g,42.2-3,.6,D,-(3+(42.2-3)/2),y-.6,-(R0+k*D+D/2),k%2?seatA:seatB,'STAND_MAIN_ROW'+k,'stands');box(g,42.2-3,.6,D,(3+(42.2-3)/2),y-.6,-(R0+k*D+D/2),k%2?seatA:seatB,'STAND_MAIN_ROW'+k+'b','stands')}
    else box(g,84.39,.6,D,0,y-.6,-(R0+k*D+D/2),k%2?seatA:seatB,'STAND_MAIN_ROW'+k,'stands');}
  /* main stand upper tier + roof */
  for(let k=0;k<8;k++){const z=-(R0+N*D+4+k*D);box(g,84.39,.6,D,0,17+k*1.25,z-D/2,k%2?seatA:seatB,'STAND_MAIN_UPPER_ROW'+k,'stands')}
  const roof=box(g,96,.7,46,0,30,-(R0+22),M('#f4f6f8'),'ROOF_MAIN_STAND',null,false);roof.rotation.x=.06;
  box(g,96,.5,1,0,29.6,-(R0-1),M('#f2711c'),'ROOF_EDGE',null,false);
  for(let i=-3;i<=3;i++)box(g,.8,30,.8,i*15,0,-(R0+44),conc,'ROOF_COLUMN',null);
  /* tunnel + corridor + rooms under the main stand */
  box(g,.3,3.2,13,-3,0,-(R0+6.5),M('#dfe4ea'),'TUNNEL_WALL_W','waiting');box(g,.3,3.2,13,3,0,-(R0+6.5),M('#dfe4ea'),'TUNNEL_WALL_E','waiting');
  box(g,6.3,.3,13,0,3.2,-(R0+6.5),M('#cbd5e1'),'TUNNEL_CEILING',null,false);
  const cz1=-62,cz2=-66,wall=M('#eef1f5');
  box(g,39,3.2,.25,-22.5,0,cz1,wall,'CORRIDOR_WALL_N1',null);box(g,39,3.2,.25,22.5,0,cz1,wall,'CORRIDOR_WALL_N2',null);
  box(g,.25,3.2,18,-42,0,-71,wall,'CORRIDOR_END_W',null);box(g,.25,3.2,18,42,0,-71,wall,'CORRIDOR_END_E',null);
  const cf=box(g,84,.08,4,0,0,-64,M('#d8dde4'),'CORRIDOR_FLOOR',null,false);cf.userData.floor=1;
  room(g,'DRESSING_HOME','dressing',-42,-28,cz2,-80,'#f3c9cc');room(g,'DRESSING_AWAY','dressing',-28,-14,cz2,-80,'#f3c9cc');
  room(g,'MEDICAL_ROOM','medical',-14,-4,cz2,-80,'#c9f0df');
  const lift=box(g,3,3,3,0,0,-70,M('#13233a'),'LIFT_TO_CONTROL_ROOM','control',false);lift.userData.lift='up';
  room(g,'STADIUM_OFFICE','office',4,14,cz2,-80,'#f6e7b8');room(g,'SERVER_ROOM','server',14,24,cz2,-80,'#bff0ea');
  room(g,'SPECTATOR_WAITING_AREA','waiting',24,42,cz2,-80,'#ffe0c9');
  for(let i=0;i<3;i++){const ad=new THREE.Mesh(new THREE.PlaneGeometry(4,2.2),new THREE.MeshBasicMaterial({map:canvasTex(['ADVERTISING','Your brand here','Fan zone screen '+(i+1)],1024,560)}));ad.position.set(27+i*5.5,1.9,-79.8);ad.name='AD_SCREEN_'+i;ad.userData.fn='waiting';g.add(ad)}
  /* server racks + dressing benches (so rooms read as rooms) */
  for(let i=0;i<4;i++)box(g,.8,2.2,1.2,16+i*2,0,-76,M('#1f2937'),'SERVER_RACK_'+i,'server');
  [[-35],[-21]].forEach(([x])=>box(g,10,.5,.6,x,0,-79,M('#8b5e3c'),'BENCH','dressing'));
  box(g,2,.9,1,-9,0,-75,M('#ffffff'),'MEDICAL_BED','medical');box(g,3,.8,1.2,9,0,-76,M('#8b5e3c'),'OFFICE_DESK','office');
  /* control room: glass box high in the main stand, reached by lift */
  const glass=new THREE.MeshStandardMaterial({color:'#9fd8ff',transparent:true,opacity:.35,roughness:.1});
  const crf=box(g,14,.2,7,0,14,-79,M('#334155'),'CONTROL_ROOM_FLOOR','control',false);crf.userData.floor=1;
  box(g,14,3,.15,0,14.2,-75.5,glass,'CONTROL_ROOM_GLASS','control');box(g,14,3,.15,0,14.2,-82.5,M('#cbd5e1'),'CONTROL_ROOM_BACK','control');box(g,.15,3,7,-7,14.2,-79,M('#cbd5e1'),'CONTROL_ROOM_W','control');box(g,.15,3,7,7,14.2,-79,M('#cbd5e1'),'CONTROL_ROOM_E','control');
  box(g,8,.9,1,0,14.2,-77,M('#0f172a'),'CONTROL_DESK','control');box(g,14,.2,7,0,17.2,-79,M('#e2e8f0'),'CONTROL_ROOM_ROOF',null,false);
  const lift2=box(g,2,2.6,.3,-5.5,14.2,-82.2,M('#13233a'),'LIFT_DOWN','control',false);lift2.userData.lift='down';
  /* technical area */
  [[-1],[1]].forEach(([s])=>{box(g,7,1.2,2,s*9,0,-40,M('#f8fafc'),'DUGOUT_'+(s>0?'AWAY':'HOME'),'technical');const r=box(g,7.4,.15,2.6,s*9,2.4,-40,new THREE.MeshStandardMaterial({color:'#bfe3ff',transparent:true,opacity:.55}),'DUGOUT_ROOF','technical',false)});
  const ta=flat(new THREE.Shape([new THREE.Vector2(-15,0),new THREE.Vector2(15,0),new THREE.Vector2(15,4),new THREE.Vector2(-15,4)]),.07,new THREE.MeshBasicMaterial({color:'#7c3aed',transparent:true,opacity:.25}),'TECHNICAL_AREA_MARKING','technical');ta.position.z=-37;g.add(ta);
  /* scoreboard + floodlights */
  const sbX=42.195+R0+N*D+8;box(g,1.5,10,3,sbX,0,-9,conc,'SCOREBOARD_LEG',null);box(g,1.5,10,3,sbX,0,9,conc,'SCOREBOARD_LEG',null);
  box(g,1.6,11,30,sbX,10,0,M('#0b1526'),'SCOREBOARD','scoreboard');
  const scr=new THREE.Mesh(new THREE.PlaneGeometry(28,10),new THREE.MeshBasicMaterial({map:canvasTex(opts.board||['LIGI','Welcome','Matchday information'])}));scr.position.set(sbX-.85,15.5,0);scr.rotation.y=-Math.PI/2;scr.name='SCOREBOARD_SCREEN';scr.userData.fn='scoreboard';g.add(scr);
  [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(([a,b])=>{box(g,1.2,42,1.2,a*95,0,b*72,conc,'FLOODLIGHT_MAST',null);box(g,8,3,1,a*95,42,b*72,M('#f8fafc'),'FLOODLIGHT_HEAD',null,false)});
  /* roof over corridor/rooms hides interiors from above in orbit unless a room is focused */
  g.userData.tags=[['pitch',[0,3,0]],['scoreboard',[155,24,0]],['dressing',[-28,5,-72]],['medical',[-9,5,-72]],['office',[9,5,-72]],['server',[19,5,-72]],['waiting',[33,5,-72]],['control',[0,19,-79]],['technical',[0,4,-40]]];
  g.userData.spawn={pos:[0,1.7,-44],look:[0,1.7,-80]};
  g.userData.cams=[['Main stand, halfway',[0,16,-70],[0,0,0]],['Behind the goal',[-110,12,0],[0,0,0]],['Tactical cam (high)',[0,85,-115],[0,0,0]],['Corner flag',[54,1.8,36],[0,1,0]],['Tunnel',[0,1.7,-60],[0,1.7,-20]],['Under the scoreboard',[135,6,0],[0,0,0]]];
  return g}


/* a full-size pitch with markings and goals, for training grounds */
function pitch(g,z0=0){
  for(let i=0;i<10;i++){const s=new THREE.Mesh(new THREE.PlaneGeometry(10.5,68),M(i%2?'#4aa552':'#3f9748'));s.rotation.x=-Math.PI/2;s.position.set(-52.5+5.25+i*10.5,.05,z0);s.receiveShadow=true;s.name='PITCH_STRIPE_'+i;s.userData.fn='pitch';s.userData.floor=1;g.add(s)}
  const lm=new THREE.LineBasicMaterial({color:'#fff'}),L=pts=>{const l=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(p=>new THREE.Vector3(p[0],.08,p[1]+z0))),lm);l.name='PITCH_LINES';g.add(l)};
  L([[-52.5,-34],[52.5,-34],[52.5,34],[-52.5,34],[-52.5,-34]]);L([[0,-34],[0,34]]);L(Array.from({length:41},(_,k)=>[9.15*Math.cos(k/40*Math.PI*2),9.15*Math.sin(k/40*Math.PI*2)]));
  [[-1],[1]].forEach(([s])=>{L([[52.5*s,-20.16],[36*s,-20.16],[36*s,20.16],[52.5*s,20.16]]);box(g,.2,2.44,7.32,52.6*s+s*.6,0,z0,M('#ffffff'),'GOAL_'+(s>0?'E':'W'),'pitch',false)});
}

/* office building: TFF headquarters or a club headquarters, glass upper floors so the rooms show from outside */
export function makeBuildingStandIn(opts={}){
  const hq=opts.kind!=='club',accent=opts.color||'#f2711c',g=new THREE.Group();g.name=hq?'STAND_IN_HQ':'STAND_IN_CLUB';
  const W=30,front=6,wall=M('#eef1f5'),floors=hq?4:2;
  const lobby=box(g,2*W,.1,10,0,0,1,M('#e2e8f0'),'LOBBY_FLOOR','waiting',false);lobby.userData.floor=1;
  box(g,W-3,3.2,.3,-(3+(W-3)/2),0,front,wall,'FRONT_WALL_W','waiting');box(g,W-3,3.2,.3,3+(W-3)/2,0,front,wall,'FRONT_WALL_E','waiting');
  box(g,.3,3.2,10,-W,0,1,wall,'LOBBY_WALL_W','waiting');box(g,.3,3.2,10,W,0,1,wall,'LOBBY_WALL_E','waiting');
  const rooms=hq?[['RECEPTION','waiting','#ffe0c9'],['OPERATIONS_ROOM','control','#cfeafe'],['RECORDS_ROOM','server','#bff0ea'],['REGISTRATIONS_OFFICE','office','#f6e7b8']]
               :[['DRESSING_ROOM','dressing','#f3c9cc'],['MEDICAL_ROOM','medical','#c9f0df'],['TACTICS_ROOM','technical','#e4d7fb'],['CLUB_OFFICE','office','#f6e7b8'],['RECORDS_ROOM','server','#bff0ea']];
  const rw=2*W/rooms.length,tags=[];
  rooms.forEach(([n,fn,col],i)=>{const x1=-W+i*rw;room(g,n,fn,x1,x1+rw,-4,-20,col);tags.push([fn,[x1+rw/2,5,-12]])});
  if(!hq){box(g,2.4,1.1,1,-W+rw*.5,0,-18,M('#8b5e3c'),'BENCH','dressing');box(g,2,.9,1,-W+rw*1.5,0,-16,M('#ffffff'),'MEDICAL_BED','medical')}
  for(let i=0;i<4;i++)box(g,.8,2.2,1.2,(hq?W-rw*1.5:W-rw*.5)-1.5+i*1,0,-17,M('#1f2937'),'SERVER_RACK_'+i,'server');
  const scr=new THREE.Mesh(new THREE.PlaneGeometry(7,3),new THREE.MeshBasicMaterial({map:canvasTex(opts.board||[hq?'TFF HQ':'CLUB HQ','Announcements','League information'])}));
  scr.position.set(-14,2,front-.25);scr.rotation.y=Math.PI;scr.name='LOBBY_SCREEN';scr.userData.fn='scoreboard';g.add(scr);tags.push(['scoreboard',[-14,5,front]]);
  const glass=new THREE.MeshStandardMaterial({color:'#bfe1f7',transparent:true,opacity:.28,roughness:.1,metalness:.2});
  for(let f=1;f<floors;f++){const y=3.3+(f-1)*3.6;box(g,2*W,.25,26,0,y,-7,M('#cbd5e1'),'FLOOR_SLAB_'+f,null,false);box(g,2*W,3.3,26,0,y+.25,-7,glass,'UPPER_FLOOR_'+f,null,false)}
  const top=3.3+(floors-1)*3.6;box(g,2*W+1,.8,27,0,top,-7,M(accent),'ROOF_BAND',null,false);
  if(hq){const sign=new THREE.Mesh(new THREE.PlaneGeometry(16,2.6),new THREE.MeshBasicMaterial({map:canvasTex(['TANZANIA','TFF','Football Federation'],1024,300)}));sign.position.set(0,top-1.4,6.2);sign.name='FACADE_SIGN';g.add(sign)}
  box(g,2*W+20,.06,40,0,-.02,0,M('#d6dbe1'),'FORECOURT',null,false).userData.floor=1;
  g.userData.tags=tags;g.userData.spawn={pos:[0,1.7,16],look:[0,1.7,0]};
  g.userData.cams=[['Front entrance',[0,9,46],[0,3,-6]],['Aerial',[55,60,60],[0,0,-6]],['Lobby',[0,1.7,4],[0,1.7,-12]],['Behind the building',[0,14,-55],[0,2,-6]]];
  return g}

/* training ground: full-size pitch and a clubhouse with dressing room, medical room and office */
export function makeTrainingStandIn(){
  const g=new THREE.Group();g.name='STAND_IN_TRAINING_GROUND';pitch(g);
  const grass=new THREE.Mesh(new THREE.PlaneGeometry(150,120),M('#62a75a'));grass.rotation.x=-Math.PI/2;grass.position.set(0,.01,-10);grass.receiveShadow=true;grass.name='SURROUND';grass.userData.floor=1;g.add(grass);
  room(g,'DRESSING_ROOM','dressing',-20,-6,-46,-60,'#f3c9cc');room(g,'MEDICAL_ROOM','medical',-6,4,-46,-60,'#c9f0df');room(g,'GROUND_OFFICE','office',4,18,-46,-60,'#f6e7b8');
  box(g,40,.4,16,-1,3.2,-53,M('#f4f6f8'),'CLUBHOUSE_ROOF',null,false);
  const ta=new THREE.Mesh(new THREE.PlaneGeometry(30,4),new THREE.MeshBasicMaterial({color:'#7c3aed',transparent:true,opacity:.25}));ta.rotation.x=-Math.PI/2;ta.position.set(0,.07,-37);ta.name='TECHNICAL_AREA_MARKING';ta.userData.fn='technical';g.add(ta);
  [[1],[-1]].forEach(([s])=>box(g,5,1.1,1.6,s*8,0,-39,M('#f8fafc'),'BENCH_'+(s>0?'B':'A'),'technical'));
  g.userData.tags=[['pitch',[0,3,0]],['dressing',[-13,5,-53]],['medical',[-1,5,-53]],['office',[11,5,-53]],['technical',[0,3,-37]]];
  g.userData.spawn={pos:[0,1.7,-40],look:[0,1.7,-60]};
  g.userData.cams=[['Touchline',[0,7,-46],[0,0,0]],['High',[0,85,-95],[0,0,-5]],['Corner flag',[54,1.8,36],[0,1,0]]];
  return g}
