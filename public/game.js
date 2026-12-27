import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const $ = s => document.querySelector(s);
const mount = $("#scene");
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x07101b);
scene.fog = new THREE.FogExp2(0x07101b, mobile ? 0.012 : 0.018);
const camera = new THREE.PerspectiveCamera(66, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 2.25, 12);
camera.rotation.order = "YXZ";
const mobile = matchMedia("(max-width: 700px)").matches;
const renderer = new THREE.WebGLRenderer({ antialias: !mobile, powerPreference: "high-performance", alpha: false });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 0.78 : 1.1));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = !mobile;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
mount.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xa9cfff, 0x1b1420, 1.7));
const keyLight = new THREE.DirectionalLight(0xffdca7, 2.2);
keyLight.position.set(-7, 12, 9);
keyLight.castShadow = !mobile;
keyLight.shadow.mapSize.set(512,512);
keyLight.shadow.camera.left=-24; keyLight.shadow.camera.right=24;
keyLight.shadow.camera.top=20; keyLight.shadow.camera.bottom=-20;
scene.add(keyLight);
const stageLight = new THREE.DirectionalLight(0x6caeff, 1.1);
stageLight.position.set(7, 8, -10);
scene.add(stageLight);

// Subtle procedural surface detail: noise-based roughness, normal and AO maps.
function makeNoiseMap(size, mode="roughness") {
 const data=new Uint8Array(size*size*4);
 for(let i=0;i<size*size;i++){
  const n=(Math.random()*255)|0, j=i*4;
  data[j]=mode==="normal"?128:n; data[j+1]=mode==="normal"?128:n;
  data[j+2]=mode==="normal"?255:n; data[j+3]=255;
 }
 const tex=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
 tex.wrapS=tex.wrapT=THREE.RepeatWrapping; tex.repeat.set(3,3); tex.needsUpdate=true;
 return tex;
}
const roughnessNoise=makeNoiseMap(128), normalNoise=makeNoiseMap(128,"normal"), aoNoise=makeNoiseMap(64);
const material = (color, metalness=0.05, roughness=0.6) => new THREE.MeshStandardMaterial({
 color, metalness, roughness, roughnessMap:roughnessNoise, normalMap:normalNoise,
 aoMap:aoNoise, aoMapIntensity:.18, envMapIntensity:.6
});
const mat = {
  floor: material(0x111d2b, .18, .72), carpet: material(0x182b40, .08, .8),
  gold: material(0xd9a84c, .65, .3), dark: material(0x0b1420, .25, .48),
  wood: material(0x29384a, .28, .4), screen: new THREE.MeshBasicMaterial({ color:0x10273c })
};
function addBox(w,h,d,m,x,y,z,parent=scene) {
  const geo=new THREE.BoxGeometry(w,h,d); geo.setAttribute("uv2",geo.attributes.uv);
  const mesh = new THREE.Mesh(geo,m); mesh.castShadow=!mobile; mesh.receiveShadow=!mobile;
  mesh.position.set(x,y,z); parent.add(mesh); return mesh;
}
function addCylinder(rt,rb,h,m,x,y,z,parent=scene,segments=10) {
  const geo=new THREE.CylinderGeometry(rt,rb,h,segments); geo.setAttribute("uv2",geo.attributes.uv);
  const mesh = new THREE.Mesh(geo,m); mesh.castShadow=!mobile; mesh.receiveShadow=!mobile;
  mesh.position.set(x,y,z); parent.add(mesh); return mesh;
}
function makeTextTexture(lines, accent="#e9bd61") {
  const canvas = document.createElement("canvas"); canvas.width=512; canvas.height=192;
  const c=canvas.getContext("2d");
  c.fillStyle="#081625"; c.fillRect(0,0,512,192);
  c.fillStyle=accent; c.fillRect(0,0,512,8);
  c.textAlign="center"; c.fillStyle="#f8f5ed"; c.font="800 54px Arial"; c.fillText(lines[0]||"",256,83);
  c.fillStyle="#b8c9d8"; c.font="bold 25px Arial"; c.fillText(lines[1]||"",256,133);
  c.fillStyle=accent; c.font="bold 20px Arial"; c.fillText(lines[2]||"",256,169);
  const texture=new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace;
  return texture;
}

// Stadium-style auction hall shell and stage.
addBox(48,.5,48,mat.floor,0,-.38,0);
addBox(15,.08,31,mat.carpet,0,-.1,-1);
for(let i=0;i<9;i++) addBox(.025,.012,28,material(0x30445a),-5.5+i*1.4,-.045,-1);
addBox(17,.55,5.5,material(0x26374a,.35,.42),0,.18,-13);
addBox(16,.18,.35,mat.gold,0,.55,-10.2);
addBox(14,5,.35,mat.dark,0,3.2,-15.5);
// Layered stage architecture, illuminated fascia, and side information towers.
addBox(18,.22,.42,mat.gold,0,.72,-12.2);
addBox(18,.12,.3,material(0x102c48,.25,.35),0,.88,-12.2);
for(const x of [-8.2,8.2]){
 addBox(.28,5.6,.55,mat.gold,x,3.25,-15.1);
 addBox(1.55,3.5,.12,mat.dark,x,3.45,-14.92);
 const sideTex=makeTextTexture([x<0?"PLAYER":"BID ROOM",x<0?"PROFILE":"LIVE STATUS","IPL AUCTION"]);
 const side=new THREE.Mesh(new THREE.PlaneGeometry(1.35,2.8),new THREE.MeshBasicMaterial({map:sideTex}));
 side.position.set(x,3.45,-14.83);scene.add(side);
}
for(let i=0;i<24;i++){const led=addBox(.34,.07,.16,material(i%2?0x4c9bff:0xe2b65b,.2,.3),-8.4+i*.73,.68,-12.1);}
addBox(13.2,4.2,.06,material(0x102a42,.3,.3),0,3.35,-15.28);
const mainTexture=makeTextTexture(["IPL AUCTION ARENA","BID • BUILD • BECOME CHAMPIONS","LIVE FRANCHISE AUCTION"]);
const mainScreen=new THREE.Mesh(new THREE.PlaneGeometry(12.8,3.6),new THREE.MeshBasicMaterial({map:mainTexture}));
mainScreen.position.set(0,3.45,-15.22); scene.add(mainScreen);
// High-resolution live auction display, updated whenever the lot changes.
function makeHeroTexture(player=null,bid="—",leader="OPEN BIDDING"){
 const c=document.createElement("canvas");c.width=1024;c.height=512;const g=c.getContext("2d");
 const grad=g.createLinearGradient(0,0,1024,512);grad.addColorStop(0,"#071526");grad.addColorStop(.55,"#163653");grad.addColorStop(1,"#080f1b");g.fillStyle=grad;g.fillRect(0,0,1024,512);
 g.strokeStyle="#d9a84c";g.lineWidth=10;g.strokeRect(14,14,996,484);
 g.fillStyle="#d9a84c";g.font="bold 28px Arial";g.fillText("IPL AUCTION ARENA  /  LIVE LOT",48,62);
 g.fillStyle="#f7f4eb";g.font="900 62px Arial";g.fillText((player?.name||"WELCOME TO THE AUCTION").toUpperCase().slice(0,24),48,165);
 g.fillStyle="#b9ccdf";g.font="bold 30px Arial";
 const details=player?[player.role||"PLAYER",player.country||"COUNTRY UNKNOWN",player.battingHand||"BATTING INFO PENDING",player.bowlingStyle||"BOWLING INFO PENDING"].join("  •  "):"THE NEXT GENERATION OF FRANCHISE CHAMPIONS";
 g.fillText(details.slice(0,58),48,225);
 g.fillStyle="#d9a84c";g.font="bold 32px Arial";g.fillText("CURRENT BID  ₹"+bid+" CR",48,330);
 g.fillStyle="#f7f4eb";g.font="bold 26px Arial";g.fillText(leader.toUpperCase().slice(0,45),48,390);
 g.fillStyle="#8da9c1";g.font="20px Arial";g.fillText(player?.espnId?"ESPNcricinfo ID  "+player.espnId:"BUILD YOUR DREAM SQUAD",48,455);
 const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;return tex;
}
const heroScreen=new THREE.Mesh(new THREE.PlaneGeometry(11.6,2.8),new THREE.MeshBasicMaterial({map:makeHeroTexture()}));
heroScreen.position.set(0,3.35,-15.12);scene.add(heroScreen);


// Auctioneer: low-poly 3D character on the stage, with a raised auction paddle.
const auctioneer=new THREE.Group(); auctioneer.position.set(0,.65,-11.4); scene.add(auctioneer);
const suit=material(0x142234,.22,.4), shirt=material(0xf0eee5,.02,.5), skin=material(0xb87955), trousers=material(0x101a27), tie=material(0xc69a48,.45,.3);
addCylinder(.38,.46,1.15,suit,0,1.05,0,auctioneer,8);
addCylinder(.19,.22,.9,trousers,-.2,.12,0,auctioneer,8);
addCylinder(.19,.22,.9,trousers,.2,.12,0,auctioneer,8);
const neck=addCylinder(.12,.12,.22,skin,0,1.68,0,auctioneer,8);
const head=new THREE.Mesh(new THREE.SphereGeometry(.31,12,10),skin); head.position.set(0,2.05,0); auctioneer.add(head);
const hair=new THREE.Mesh(new THREE.SphereGeometry(.315,12,6,0,Math.PI*2,0,Math.PI*.48),material(0x1a1514)); hair.position.set(0,2.15,0); auctioneer.add(hair);
addBox(.1,.58,.045,tie,0,1.17,.405,auctioneer);
function limb(x1,y1,z1,x2,y2,z2,r,m,parent) {
  const a=new THREE.Vector3(x1,y1,z1), b=new THREE.Vector3(x2,y2,z2), d=new THREE.Vector3().subVectors(b,a);
  const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r*.8,r,d.length(),8),m);
  mesh.position.copy(a.add(b).multiplyScalar(.5)); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()); parent.add(mesh); return mesh;
}
limb(-.34,1.45,0,-.72,.95,.08,.14,suit,auctioneer);
limb(-.72,.95,.08,-.85,.63,.2,.12,skin,auctioneer);
limb(.34,1.45,0,.7,1.78,.12,.14,suit,auctioneer);
limb(.7,1.78,.12,.92,2.05,.22,.12,skin,auctioneer);
const paddle=addBox(.42,.55,.06,mat.gold,.92,2.45,.22,auctioneer);
const paddleText=makeTextTexture(["BID",""]); const paddleMesh=new THREE.Mesh(new THREE.PlaneGeometry(.36,.46),new THREE.MeshBasicMaterial({map:paddleText})); paddleMesh.position.set(.92,2.45,.255); auctioneer.add(paddleMesh);
addBox(1.5,1.05,.8,material(0x14263a,.25,.35),0,.55,-.75,auctioneer);
addBox(1.35,.08,.68,mat.gold,0,1.1,-.75,auctioneer);
const micStand=addCylinder(.025,.025,1.1,mat.gold,.62,1.5,-.25,auctioneer,8);
const micHead=new THREE.Mesh(new THREE.SphereGeometry(.07,8,6),mat.gold); micHead.position.set(.62,2.05,-.25); auctioneer.add(micHead);

// Ten franchise tables, individual nameplates and small screens.
const teamCodes=["CSK","MI","RCB","KKR","SRH","RR","DC","PBKS","GT","LSG"];
const teamNames=["CHENNAI SUPER KINGS","MUMBAI INDIANS","ROYAL CHALLENGERS","KOLKATA KNIGHT RIDERS","SUNRISERS HYDERABAD","RAJASTHAN ROYALS","DELHI CAPITALS","PUNJAB KINGS","GUJARAT TITANS","LUCKNOW SUPER GIANTS"];
const teamColors=[0xf0c342,0x2689d8,0xc93a43,0x7c4ec4,0xf07b32,0xe75b9d,0x8cabc8,0xd84a4a,0x4aa68a,0x57a5d8];
const teamDisplays=[];
for(let i=0;i<10;i++){
  const a=(i/10)*Math.PI*2, x=Math.sin(a)*10.4, z=Math.cos(a)*8.4-1;
  const group=new THREE.Group(); group.position.set(x,0,z); group.rotation.y=-a; scene.add(group);
  const accent=material(teamColors[i],.28,.34);
  addBox(3.2,.48,1.7,material(0x172638,.28,.35),0,.68,0,group);
  addBox(3.05,.09,1.58,accent,0,.96,0,group);
  for(const dx of [-1.35,1.35]) for(const dz of [-.65,.65]) addBox(.12,.68,.12,material(0x25384b),dx,.28,dz,group);
  addBox(1.1,.12,.75,mat.dark,0,1.08,-.15,group);
  const nameTexture=makeTextTexture([teamCodes[i],teamNames[i],"PURSE ₹120.00 CR"],"#"+teamColors[i].toString(16).padStart(6,"0"));
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(2.5,.92),new THREE.MeshBasicMaterial({map:nameTexture}));
  sign.position.set(0,1.95,-.7); group.add(sign);
  const monitor=addBox(.8,.5,.06,material(0x0b1521,.1,.25),0,1.4,-.1,group);
  const monitorScreen=new THREE.Mesh(new THREE.PlaneGeometry(.7,.38),new THREE.MeshBasicMaterial({map:makeTextTexture(["SQUAD 0","PURSE 120 CR","READY"])}));
  monitorScreen.position.set(0,1.4,-.065); group.add(monitorScreen);
  teamDisplays.push({group,sign,monitorScreen,index:i});
}
// Human presence: franchise delegates at tables and a seated audience around the auction floor.
const personMaterials=[material(0x253e59),material(0x7c3d35),material(0x315c4c),material(0x5a4a75),material(0x9b7445),material(0x365b7c)];
const skinMaterials=[0xb87955,0x8f5b43,0xd19a70,0x70452f].map(color=>new THREE.MeshPhysicalMaterial({color,roughness:.72,sheen:.22,sheenRoughness:.85})); // lightweight skin-like subsurface approximation
const headGeo=new THREE.SphereGeometry(.17,8,7), torsoGeo=new THREE.CapsuleGeometry(.22,.48,3,6);
function makePerson(x,y,z,rotation=0,variant=0,seated=true){
 const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=rotation;
 const body=new THREE.Mesh(torsoGeo,personMaterials[variant%personMaterials.length]);body.position.y=seated?.73:1.05;g.add(body);
 const head=new THREE.Mesh(headGeo,skinMaterials[variant%skinMaterials.length]);head.position.set(0,seated?1.18:1.62,.02);g.add(head);
 const hair=new THREE.Mesh(new THREE.SphereGeometry(.175,8,5,0,Math.PI*2,0,Math.PI*.48),material(0x17191d));hair.position.set(0,seated?1.23:1.68,.02);g.add(hair);
 if(seated){const legs=material(0x182331);for(const side of [-1,1]){const leg=new THREE.Mesh(new THREE.CylinderGeometry(.09,.1,.48,6),legs);leg.position.set(side*.14,.27,.22);leg.rotation.x=1.05;g.add(leg);}}
 else {const legMat=material(0x182331);for(const side of [-1,1]){const leg=new THREE.Mesh(new THREE.CylinderGeometry(.09,.1,.62,6),legMat);leg.position.set(side*.13,.35,0);g.add(leg);}}
 scene.add(g);return g;
}
const crowdPeople=[];
const audienceSeats=material(0x17283b,.18,.52), seatGold=material(0x9b743d,.25,.48);
function addAudienceSeat(x,z,rot=0){
 const seat=new THREE.Group();seat.position.set(x,0,z);seat.rotation.y=rot;scene.add(seat);
 addBox(.78,.12,.72,audienceSeats,0,.52,0,seat);
 addBox(.78,.72,.12,audienceSeats,0,.91,-.29,seat);
 for(const dx of [-.3,.3])addBox(.07,.5,.07,seatGold,dx,.25,.22,seat);
}

for(let i=0;i<10;i++){const a=(i/10)*Math.PI*2,x=Math.sin(a)*10.4,z=Math.cos(a)*8.4-1;const rot=-a;crowdPeople.push(makePerson(x-0.65,.95,z+0.35,rot,i,true),makePerson(x+0.65,.95,z+0.35,rot,i+2,true));}
for(let row=0;row<3;row++){for(let i=0;i<16;i++){const x=(i-7.5)*2.05;const z=row===0?-22:row===1?21:23.2;addAudienceSeat(x,z);crowdPeople.push(makePerson(x,.35,z+.05,Math.PI,i+row*3,true));}}
for(let i=0;i<8;i++){const x=i<4?-21:21;const z=(i%4)*4-6;crowdPeople.push(makePerson(x,.35,z,x<0?Math.PI/2:-Math.PI/2,i+1,true));}
// Franchise colleagues: a manager and two scouting colleagues at every team desk.
const colleagueGroups=[];
for(let i=0;i<10;i++){
 const a=(i/10)*Math.PI*2,x=Math.sin(a)*10.4,z=Math.cos(a)*8.4-1,rot=-a;
 colleagueGroups.push(makePerson(x-1.25,.05,z+1.55,rot,i+1,false));
 colleagueGroups.push(makePerson(x+1.25,.05,z+1.55,rot,i+3,false));
}
// Rival franchise delegations face inward across the auction floor.
for(let i=0;i<5;i++){
 const x=(i-2)*4.2;
 makePerson(x,.05,5.5,Math.PI,i+2,false);
}
// Ceiling truss and soft architectural lights.
addBox(34,.18,.18,mat.gold,0,8,-1);
addBox(.18,.18,28,mat.gold,-16,8,-1); addBox(.18,.18,28,mat.gold,16,8,-1);
for(let i=0;i<5;i++){
  const lamp=new THREE.PointLight(i%2?0x6eaaff:0xffd58a,1.1,17);
  lamp.position.set((i-2)*7,6,-7); scene.add(lamp);
}
for(let i=0;i<14;i++){
  const x=(i%7-3)*4.5, z=i<7?-17:15;
  addBox(.16,.16,.16,mat.gold,x,7.7,z);
}

// Camera: drag to look, WASD / arrows on desktop, on-screen controls on mobile.
let yaw=0,pitch=-.04,drag=false,lastX=0,lastY=0;
renderer.domElement.addEventListener("pointerdown",e=>{drag=true;lastX=e.clientX;lastY=e.clientY;renderer.domElement.setPointerCapture(e.pointerId)});
renderer.domElement.addEventListener("pointerup",()=>drag=false);
renderer.domElement.addEventListener("pointercancel",()=>drag=false);
renderer.domElement.addEventListener("pointermove",e=>{
  if(!drag)return;
  yaw-=(e.clientX-lastX)*.004;
  pitch=THREE.MathUtils.clamp(pitch-(e.clientY-lastY)*.003,-.65,.55);
  lastX=e.clientX;lastY=e.clientY;
});
const keys={}; addEventListener("keydown",e=>keys[e.key.toLowerCase()]=true); addEventListener("keyup",e=>keys[e.key.toLowerCase()]=false);
let lastFrame=0;
function animate(t){
  requestAnimationFrame(animate);
  if(t-lastFrame<(mobile?32:16))return;
  lastFrame=t;
  const forward=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));
  const right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
  const speed=mobile ? 0.13 : 0.16;
  if(keys.w||keys.arrowup)camera.position.addScaledVector(forward,speed);
  if(keys.s||keys.arrowdown)camera.position.addScaledVector(forward,-speed);
  if(keys.a||keys.arrowleft)camera.position.addScaledVector(right,-speed);
  if(keys.d||keys.arrowright)camera.position.addScaledVector(right,speed);
  camera.position.x=THREE.MathUtils.clamp(camera.position.x,-18,18);
  camera.position.z=THREE.MathUtils.clamp(camera.position.z,-19,20);
  camera.rotation.y=yaw; camera.rotation.x=pitch;
  auctioneer.rotation.y=Math.sin(t*.0007)*.045;
  auctioneer.position.y=.65+Math.sin(t*.0018)*.025;
  // Keep the crowd static: animating hundreds of separate meshes wastes mobile GPU time.
  renderer.render(scene,camera);
}
requestAnimationFrame(animate);
addEventListener("resize",()=>{
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,innerWidth<700?0.78:1.1));
  renderer.setSize(innerWidth,innerHeight);
});

// Multiplayer auction state.
const socket=io({transports:["websocket","polling"]});
let room=null,isHost=false;
function status(text){$("#roomStatus").textContent=text;}
function refreshCountdown(){
 const box=$("#countdownBox"),label=$("#countdown");
 if(room?.paused){label.textContent=String(Math.ceil((room.remainingMs||0)/1000)).padStart(2,"0");box.classList.add("paused");box.classList.remove("urgent");return;}
 box.classList.remove("paused");
 if(!room?.started||!room.current||!room.endsAt){label.textContent="--";box.classList.remove("urgent");return;}
 const left=Math.max(0,Math.ceil((room.endsAt-Date.now())/1000));
 label.textContent=String(left).padStart(2,"0");
 box.classList.toggle("urgent",left<=5);
}
setInterval(refreshCountdown,100);
let speechMuted=false;
function announce(line,kind="info",speak=true){
  const box=$("#announcement");box.textContent="AUCTIONEER  •  "+line;box.classList.remove("hide");
  box.style.borderColor=kind==="sold"?"#e5bd62":kind==="unsold"?"#db6e6e":"#ffffff24";
  if(speak && !speechMuted && "speechSynthesis" in window){
    window.speechSynthesis.cancel();
    const utterance=new SpeechSynthesisUtterance(line);
    utterance.rate=1.02;utterance.pitch=.9;utterance.volume=.75;
    window.speechSynthesis.speak(utterance);
  }
}
let lastHeroKey="";
function updateHeroScreen(data){
 const p=data?.current||null;const key=[p?.id,data?.bid,data?.bidder].join("|");
 if(key===lastHeroKey)return;lastHeroKey=key;
 const next=makeHeroTexture(p,data?.bid?Number(data.bid).toFixed(2):"—",data?.bidder||"OPEN BIDDING");
 heroScreen.material.map.dispose();heroScreen.material.map=next;heroScreen.material.needsUpdate=true;
}
function updateTableScreens(data){
  if(!data?.teamData)return;
  data.teamData.forEach((team,i)=>{
    const display=teamDisplays[i]; if(!display)return;
    const tex=makeTextTexture([team.code,team.name.toUpperCase().slice(0,24),"PURSE ₹"+Number(team.purse).toFixed(2)+" CR"],"#"+teamColors[i].toString(16).padStart(6,"0"));
    display.sign.material.map.dispose();display.sign.material.map=tex;display.sign.material.needsUpdate=true;
    const screen=makeTextTexture(["SQUAD "+team.count,"PURSE "+Number(team.purse).toFixed(1)+" CR",team.manager.toUpperCase().slice(0,18)]);
    display.monitorScreen.material.map.dispose();display.monitorScreen.material.map=screen;display.monitorScreen.material.needsUpdate=true;
  });
}
function showRoom(data){
  room=data;isHost=data.host===socket.id;
  refreshCountdown();
  updateHeroScreen(data);
  $("#lobby").classList.add("hide");$("#auctionHud").classList.remove("hide");
  $("#teamBoard").classList.remove("hide");$("#roster").classList.remove("hide");
  status("ROOM "+data.code+"  •  "+data.players.length+"/10 MANAGERS");
  $("#teamRows").innerHTML=(data.teamData||[]).map(t=>{const slots=[["BATTERS",p=>p.role==="Batter"],["BOWLERS",p=>p.role==="Bowler"],["ALL-ROUNDERS",p=>/all.?rounder/i.test(p.role||"")],["WICKETKEEPERS",p=>/wicket.?keeper/i.test(p.role||"")]];const grouped=slots.map(([label,test])=>{const names=(t.squad||[]).filter(test).map(p=>p.name);return '<div class="slot-title">'+label+' · '+names.length+'</div><div class="slot-list">'+(names.length?names.join(", "):"Empty")+"</div>";}).join("");return '<div class="teamrow"><b>'+t.code+'</b><span>'+t.count+' players</span><em>'+Number(t.purse).toFixed(1)+'</em><div class="teamplayers">'+grouped+'</div></div>';}).join("");
  $("#roster").innerHTML="<b>MANAGERS / FRANCHISES</b>"+data.players.map(p=>"<div><b>"+p.team+"</b> — "+p.name+(p.id===socket.id?" (YOU)":"")+"</div>").join("");
  $("#startBtn").classList.toggle("hide",!isHost||data.started);
  $("#skipBtn").disabled=!isHost||!data.started||data.paused;
  $("#pauseBtn").classList.toggle("hide",!isHost||!data.started);
  $("#pauseBtn").disabled=!data.current;
  $("#pauseBtn").textContent=data.paused?"▶ RESUME AUCTION":"⏸ PAUSE AUCTION";
  $("#bidBtn").disabled=!data.started||!data.current||data.paused;
  $("#playerName").textContent=data.current?data.current.name:"Auction lobby";
  const photo=$("#playerPhoto");
  if(data.current?.espnId){photo.src="https://a.espncdn.com/i/headshots/cricket/players/full/"+encodeURIComponent(data.current.espnId)+".png";photo.classList.remove("hide");photo.onerror=()=>{photo.onerror=null;photo.src="https://ui-avatars.com/api/?name="+encodeURIComponent(data.current.name)+"&background=14283d&color=ffffff&size=256";};}else{photo.removeAttribute("src");photo.classList.add("hide");}
  $("#playerRole").textContent=data.current?[data.current.role,data.current.country,data.current.fullName].filter(Boolean).join(" • "):"Real IPL player pool • "+data.poolCount+" players";
  $("#playerIds").textContent=data.current?"IPL DB ID: "+data.current.id+" • ESPNcricinfo ID: "+(data.current.espnId||"—")+" • Cricsheet ID: "+(data.current.cricsheetId||"—"):"";
  const seasons=data.current?.seasons||[];const totals=seasons.reduce((a,x)=>({matches:a.matches+(Number(x.matches)||0),runs:a.runs+(Number(x.runs)||0),wickets:a.wickets+(Number(x.wickets)||0)}),{matches:0,runs:0,wickets:0});
  $("#playerStats").textContent=data.current?[data.current.battingHand?("Bat: "+data.current.battingHand):"",data.current.bowlingStyle?("Bowl: "+data.current.bowlingStyle):"",seasons.length?("IPL: "+totals.matches+" matches • "+totals.runs+" runs • "+totals.wickets+" wickets"):"IPL stats unavailable"].filter(Boolean).join(" | "):"";
  $("#bidPrice").textContent="₹"+Number(data.bid||0).toFixed(2)+" Cr";
  $("#bidTeam").textContent=data.bidder?"Leading bid: "+data.bidder:"Base price • No bids yet";
  $("#progress").textContent=(data.auction||0)+" / "+data.poolCount+" players • "+data.soldCount+" SOLD • "+data.unsoldCount+" UNSOLD";
  if(data.current)$("#bidBtn").disabled=!!data.paused;
  updateTableScreens(data);
}
socket.on("connect",()=>status("CONNECTED • LOADING PLAYER DATABASE"));
socket.on("connect_error",()=>status("SERVER CONNECTION ERROR"));
socket.on("players:status",s=>{
  $("#dataStatus").textContent=s.ready?"Loaded "+s.count+" real player profiles • Ready to create a custom auction.":"Player database loading… "+(s.error||"");
  if(s.ready)$("#createBtn").disabled=false;else $("#createBtn").disabled=true;
});
socket.on("room:joined",showRoom);
socket.on("room:update",data=>{if(!room||room.code===data.code)showRoom(data)});
socket.on("auction:announcement",a=>announce(a.line,a.kind,true));

$("#createBtn").disabled=true;
$("#createBtn").onclick=()=>{
  const config={
    purseCr:Number($("#purse").value),incrementCr:Number($("#increment").value),
    baseCr:Number($("#base").value),uncappedIndianBaseCr:Number($("#uncappedBase").value),lotSeconds:Number($("#timer").value),
    squadLimit:Number($("#squadLimit").value),maxOverseas:Number($("#overseas").value),
    season:Number($("#poolSeason").value)||null,
    roles:$("#poolRole").value ? [$("#poolRole").value] : [],
    shuffle:true
  };
  socket.emit("room:create",{name:$("#roomName").value,team:$("#team").value,managerName:$("#managerName").value,config},res=>{
    if(!res?.ok)alert(res?.error||"Could not create room.");
    else {status("ROOM "+res.code+" CREATED • "+res.poolCount+" REAL PLAYERS");announce("Your auction room is ready. Invite the other franchise managers.","welcome",false);}
  });
};
$("#joinBtn").onclick=()=>socket.emit("room:join",{code:$("#roomCode").value,team:$("#team").value,managerName:$("#managerName").value},res=>{if(!res?.ok)alert(res?.error||"Could not join room.")});
$("#refreshBtn").onclick=()=>socket.emit("rooms:list",list=>{
  $("#rooms").innerHTML=list.length?list.map(r=>"<div>"+r.name+" • "+r.players+"/10 • <b>"+r.code+"</b> • "+r.poolCount+" players</div>").join(""):"No public rooms yet. Create one and invite friends.";
});
$("#startBtn").onclick=()=>socket.emit("auction:start");
$("#muteBtn").onclick=()=>{speechMuted=!speechMuted;if(speechMuted&&"speechSynthesis" in window)window.speechSynthesis.cancel();$("#muteBtn").textContent=speechMuted?"🔇 UNMUTE":"🔊 MUTE";};
$("#skipBtn").onclick=()=>socket.emit("auction:skip");
$("#pauseBtn").onclick=()=>socket.emit(room?.paused?"auction:resume":"auction:pause");
$("#bidBtn").onclick=()=>socket.emit("auction:bid");
$("#lookBtn").onclick=()=>announce(mobile?"Drag the screen to look around.":"Drag to look around. Use W A S D or arrow keys to move.", "info",false);
