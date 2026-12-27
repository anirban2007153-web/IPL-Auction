const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");
const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 3000;
app.use(express.static("public"));
app.get("/health", (_, res) => res.json({ ok: true, game: "IPL Auction Arena" }));

const teams = ["CSK","MI","RCB","KKR","SRH","RR","DC","PBKS","GT","LSG"];
const players = [
  {name:"Aarav Mehta",role:"Batter",base:2},{name:"Dev Sharma",role:"Fast Bowler",base:1.5},
  {name:"Kabir Singh",role:"All-rounder",base:2},{name:"Ishaan Roy",role:"Wicketkeeper",base:1},
  {name:"Rohan Das",role:"Spinner",base:1.5},{name:"Vihaan Kapoor",role:"Batter",base:1.5},
  {name:"Arjun Nair",role:"Fast Bowler",base:2},{name:"Neel Verma",role:"All-rounder",base:1}
];
const rooms = new Map();
function roomCode(){ return crypto.randomBytes(3).toString("hex").toUpperCase(); }
function publicRoom(r){ return {code:r.code,name:r.name,players:r.players.length,maxPlayers:10,started:r.started,host:r.host}; }
function snapshot(r){ return { ...publicRoom(r), teams, players:r.players.map(p=>({id:p.id,name:p.name,team:p.team})), auction:r.auction, current:r.current, bid:r.bid, bidder:r.bidder, endsAt:r.endsAt, purse:r.purse, squads:r.squads, history:r.history }; }
function emitRoom(r){ io.to(r.code).emit("room:update",snapshot(r)); }
function nextLot(r){
  if(r.timer) clearTimeout(r.timer);
  if(r.auction >= players.length){ r.current=null; r.started=false; emitRoom(r); return; }
  r.current=players[r.auction]; r.bid=r.current.base; r.bidder=null; r.endsAt=Date.now()+25000;
  emitRoom(r);
  r.timer=setTimeout(()=>sellLot(r),25000);
}
function sellLot(r){
  if(!r.current) return;
  if(r.bidder){
    r.squads[r.bidder].push({name:r.current.name,role:r.current.role,price:r.bid});
    r.purse[r.bidder]=+(r.purse[r.bidder]-r.bid).toFixed(2);
    r.history.unshift({player:r.current.name,team:r.bidder,price:r.bid});
  } else r.history.unshift({player:r.current.name,team:"UNSOLD",price:0});
  r.auction++; nextLot(r);
}
io.on("connection", socket=>{
  socket.on("room:create",({name,team},cb={})=>{
    const code=roomCode(); const r={code,name:(name||"Auction Room").slice(0,32),host:socket.id,players:[],started:false,auction:0,current:null,bid:0,bidder:null,endsAt:null,timer:null,purse:Object.fromEntries(teams.map(t=>[t,120])),squads:Object.fromEntries(teams.map(t=>[t,[]])),history:[]};
    rooms.set(code,r); join(r,socket,team); if(typeof cb==="function") cb({ok:true,code});
  });
  socket.on("room:join",({code,team},cb={})=>{
    const r=rooms.get(String(code||"").toUpperCase());
    if(!r) return typeof cb==="function"&&cb({ok:false,error:"Room not found"});
    if(r.started) return typeof cb==="function"&&cb({ok:false,error:"Auction already started"});
    if(r.players.length>=10) return typeof cb==="function"&&cb({ok:false,error:"Room is full"});
    join(r,socket,team); if(typeof cb==="function") cb({ok:true,code:r.code});
  });
  socket.on("rooms:list",cb=>{ if(typeof cb==="function") cb([...rooms.values()].filter(r=>!r.started).map(publicRoom)); });
  socket.on("auction:start",()=>{
    const r=roomFor(socket); if(!r||r.host!==socket.id||r.started) return;
    r.started=true; r.auction=0; nextLot(r);
  });
  socket.on("auction:bid",()=>{
    const r=roomFor(socket); if(!r||!r.started||!r.current||!r.players.some(p=>p.id===socket.id)) return;
    const team=r.players.find(p=>p.id===socket.id).team;
    if(!team||r.purse[team]<r.bid+0.2||r.squads[team].length>=25) return;
    r.bid=+(r.bid+(r.bid<5?0.2:0.5)).toFixed(2); r.bidder=team; r.endsAt=Date.now()+12000;
    if(r.timer) clearTimeout(r.timer); r.timer=setTimeout(()=>sellLot(r),12000); emitRoom(r);
  });
  socket.on("disconnect",()=>{
    const r=roomFor(socket); if(!r)return;
    r.players=r.players.filter(p=>p.id!==socket.id);
    if(r.host===socket.id&&r.players.length) r.host=r.players[0].id;
    if(!r.players.length){ if(r.timer)clearTimeout(r.timer); rooms.delete(r.code); } else emitRoom(r);
  });
});
function join(r,socket,team){
  const used=r.players.map(p=>p.team);
  const chosen=teams.includes(team)&&!used.includes(team)?team:teams.find(t=>!used.includes(t))||"";
  r.players.push({id:socket.id,name:"Manager "+(r.players.length+1),team:chosen});
  socket.join(r.code); socket.emit("room:joined",snapshot(r)); emitRoom(r);
}
function roomFor(socket){ for(const r of rooms.values()) if(r.players.some(p=>p.id===socket.id)) return r; return null; }
server.listen(PORT,"0.0.0.0",()=>console.log("IPL Auction Arena running on port "+PORT));
