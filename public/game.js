import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
const mount=document.querySelector("#scene");
const scene=new THREE.Scene();scene.background=new THREE.Color(0x070d17);scene.fog=new THREE.Fog(0x070d17,22,75);
const camera=new THREE.PerspectiveCamera(72,innerWidth/innerHeight,.1,120);camera.position.set(0,2.2,11);
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;mount.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0x9fc8ff,0x17101a,1.6));
const key=new THREE.DirectionalLight(0xffe1ad,3.2);key.position.set(-8,15,8);key.castShadow=true;scene.add(key);
function mat(c,metal=0,rough=.55){return new THREE.MeshStandardMaterial({color:c,metalness:metal,roughness:rough})}
function box(w,h,d,m,x,y,z){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;scene.add(o);return o}
const floor=box(52,.5,52,mat(0x101c2b,.35,.45),0,-.35,0);
const carpet=box(13,.04,27,mat(0x17283c),0,-.07,-1);
for(let i=0;i<12;i++){const line=box(.025,.015,25,mat(0x324b62,.2),-6+i*1.1,-.03,-1)}
// Stage, screens and dramatic truss
box(14,.65,5,mat(0x202c3b,.25),0,.15,-12);
box(12,4,.35,mat(0x05090f,.4,.25),0,3,-14.4);
box(11.5,3.5,.08,mat(0x102b42,.25,.25),0,3,-14.17);
for(let x=-5;x<=5;x+=.5){const l=box(.025,3.3,.025,mat(0x1b4865,.4),x,3,-14.08)}
const screenCanvas=document.createElement("canvas");screenCanvas.width=1024;screenCanvas.height=256;const ctx=screenCanvas.getContext("2d");ctx.fillStyle="#071625";ctx.fillRect(0,0,1024,256);ctx.fillStyle="#f4c45b";ctx.font="bold 92px Arial";ctx.textAlign="center";ctx.fillText("IPL AUCTION ARENA",512,112);ctx.fillStyle="#c7d9e9";ctx.font="bold 30px Arial";ctx.fillText("BID • BUILD • BECOME CHAMPIONS",512,174);const tex=new THREE.CanvasTexture(screenCanvas);const screen=new THREE.Mesh(new THREE.PlaneGeometry(11.4,2.85),new THREE.MeshBasicMaterial({map:tex}));screen.position.set(0,3,-14.0);scene.add(screen);
box(24,.22,.22,mat(0x65788b,.8),0,7,-12);box(.22,7,.22,mat(0x65788b,.8),-12,3.5,-12);box(.22,7,.22,mat(0x65788b,.8),12,3.5,-12);
const colors=[0xf5b73d,0x4c91d8,0xd84b4b,0x8d5bd6,0xef793f,0xe85b9b,0x8a9cae,0xc3b75b,0x3f9c82,0x68a4d6];
for(let i=0;i<10;i++){const a=i*Math.PI*2/10;const x=Math.sin(a)*10,z=Math.cos(a)*8-1;const c=colors[i];const table=box(3.3,.45,1.6,mat(c,.3,.35),x,.65,z);table.rotation.y=-a;const front=box(3.1,.05,.08,mat(0x111827),x,.88,z-.65);front.rotation.y=-a;for(let j=0;j<3;j++){const seat=box(.85,.35,.8,mat(0x172b40),x+(j-1)*1.1,0.05,z+1.6);seat.rotation.y=-a;box(.85,.8,.12,mat(0x263f58),x+(j-1)*1.1,.55,z+2).rotation.y=-a;}}
for(let i=0;i<24;i++){const a=i/24*Math.PI*2;const light=new THREE.PointLight(0x6ab8ff,1.1,13);light.position.set(Math.cos(a)*17,5,Math.sin(a)*17);scene.add(light)}
// Decorative overhead spotlights
for(let i=0;i<6;i++){const spot=new THREE.SpotLight(0xffd58a,45,35,Math.PI/7,.5,1);spot.position.set((i-2.5)*4,10,-7);spot.target.position.set((i-2.5)*1.5,0,-9);scene.add(spot,spot.target)}
let yaw=0,pitch=0,drag=false,lastX=0,lastY=0;renderer.domElement.addEventListener("pointerdown",e=>{drag=true;lastX=e.clientX;lastY=e.clientY;renderer.domElement.setPointerCapture(e.pointerId)});renderer.domElement.addEventListener("pointerup",()=>drag=false);renderer.domElement.addEventListener("pointermove",e=>{if(!drag)return;yaw-=(e.clientX-lastX)*.004;pitch=Math.max(-.8,Math.min(.65,pitch-(e.clientY-lastY)*.003));lastX=e.clientX;lastY=e.clientY});
const keys={};addEventListener("keydown",e=>keys[e.key.toLowerCase()]=true);addEventListener("keyup",e=>keys[e.key.toLowerCase()]=false);
function animate(){requestAnimationFrame(animate);const f=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw)),r=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));if(keys.w||keys.arrowup)camera.position.addScaledVector(f,.12);if(keys.s||keys.arrowdown)camera.position.addScaledVector(f,-.12);if(keys.a||keys.arrowleft)camera.position.addScaledVector(r,-.12);if(keys.d||keys.arrowright)camera.position.addScaledVector(r,.12);camera.position.x=THREE.MathUtils.clamp(camera.position.x,-19,19);camera.position.z=THREE.MathUtils.clamp(camera.position.z,-20,20);camera.rotation.order="YXZ";camera.rotation.y=yaw;camera.rotation.x=pitch;renderer.render(scene,camera)}animate();addEventListener("resize",()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
const socket=io();let room=null,isHost=false;
const $=s=>document.querySelector(s);function status(t){$("#roomStatus").textContent=t}
function showRoom(r){room=r;$("#lobby").classList.add("hide");$("#auctionHud").classList.remove("hide");$("#roster").classList.remove("hide");status("ROOM "+r.code+" • "+r.players.length+"/10 MANAGERS");$("#roster").innerHTML="<b>FRANCHISES</b>"+r.players.map(p=>"<div><b>"+p.team+"</b> — "+p.name+(p.id===socket.id?" (YOU)":"")+"</div>").join("");$("#startBtn").classList.toggle("hide",!isHost||r.started);$("#bidBtn").disabled=!r.started;$("#playerName").textContent=r.current?r.current.name:"Auction lobby";$("#playerRole").textContent=r.current?r.current.role+" • Base ₹"+r.current.base+" Cr":"Waiting for host to start";$("#bidPrice").textContent="₹"+Number(r.bid||0).toFixed(2)+" Cr";$("#bidTeam").textContent=r.bidder?"Leading bid: "+r.bidder:"No bids yet";if(r.current)$("#bidBtn").disabled=false;}
socket.on("room:joined",r=>{isHost=r.host===socket.id;showRoom(r)});socket.on("room:update",r=>{if(!room||room.code===r.code){isHost=r.host===socket.id;showRoom(r)}});
$("#createBtn").onclick=()=>socket.emit("room:create",{name:$("#roomName").value,team:$("#team").value},res=>{if(!res.ok)alert(res.error);else status("Created room "+res.code)});
$("#joinBtn").onclick=()=>socket.emit("room:join",{code:$("#roomCode").value,team:$("#team").value},res=>{if(!res.ok)alert(res.error)});
$("#refreshBtn").onclick=()=>socket.emit("rooms:list",list=>{$("#rooms").innerHTML=list.length?list.map(r=>"<div>"+r.name+" • "+r.players+"/10 • <b>"+r.code+"</b></div>").join(""):"No public rooms yet. Create one and invite friends."});
$("#startBtn").onclick=()=>socket.emit("auction:start");$("#bidBtn").onclick=()=>socket.emit("auction:bid");
$("#lookBtn").onclick=()=>alert("Drag anywhere on the 3D scene to look around. On desktop use W A S D to move.");
