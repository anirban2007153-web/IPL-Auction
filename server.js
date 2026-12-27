const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: true }, pingInterval: 25000, pingTimeout: 20000 });
const PORT = process.env.PORT || 3000;
app.use(express.json({ limit: "64kb" }));
app.use(express.static("public"));

const DATA_BASE = "https://raw.githubusercontent.com/iplt20players/ipl-auction-dataset/main";
const TEAM_CODES = ["CSK", "MI", "RCB", "KKR", "SRH", "RR", "DC", "PBKS", "GT", "LSG"];
const TEAM_NAMES = {
  CSK: "Chennai Super Kings", MI: "Mumbai Indians", RCB: "Royal Challengers Bengaluru",
  KKR: "Kolkata Knight Riders", SRH: "Sunrisers Hyderabad", RR: "Rajasthan Royals",
  DC: "Delhi Capitals", PBKS: "Punjab Kings", GT: "Gujarat Titans", LSG: "Lucknow Super Giants"
};
const DEFAULTS = { purseCr: 120, incrementCr: 0.2, lotSeconds: 20, squadLimit: 25, maxOverseas: 8, baseCr: 0.2 };

function parseCSV(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n") { row.push(field.replace(/\r$/, "")); rows.push(row); row = []; field = ""; }
    else field += ch;
  }
  if (field.length || row.length) { row.push(field.replace(/\r$/, "")); rows.push(row); }
  const headers = rows.shift() || [];
  return rows.filter(r => r.some(v => v !== "")).map(r =>
    Object.fromEntries(headers.map((h, i) => [h, r[i] ?? ""]))
  );
}
const num = v => v === "" || v == null || !Number.isFinite(Number(v)) ? null : Number(v);
let playerPool = [];
let poolStatus = { ready: false, count: 0, source: "iplt20players.com dataset", error: null };

async function loadPlayerPool() {
  try {
    const [peopleRes, seasonsRes] = await Promise.all([
      fetch(DATA_BASE + "/players.csv"),
      fetch(DATA_BASE + "/player_seasons.csv")
    ]);
    if (!peopleRes.ok || !seasonsRes.ok) throw new Error("Player data source returned " + peopleRes.status + "/" + seasonsRes.status);
    const [peopleText, seasonsText] = await Promise.all([peopleRes.text(), seasonsRes.text()]);
    const optional = await Promise.allSettled([
      fetch("https://iplt20players.com/players"),
      fetch("https://cricsheet.org/register/people.csv")
    ]);
    const directoryHtml = optional[0].status === "fulfilled" && optional[0].value.ok ? await optional[0].value.text() : "";
    const registerText = optional[1].status === "fulfilled" && optional[1].value.ok ? await optional[1].value.text() : "";
    const register = parseCSV(registerText);
    const norm = value => String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const registerByName = new Map();
    for (const person of register) {
      for (const key of [person.name, person.unique_name]) {
        if (key && !registerByName.has(norm(key))) registerByName.set(norm(key), person);
      }
    }
    const seasonsById = new Map();
    for (const s of parseCSV(seasonsText)) {
      const id = String(s.player_id);
      if (!seasonsById.has(id)) seasonsById.set(id, []);
      seasonsById.get(id).push({
        season: num(s.season), team: s.team, teamName: s.team_name,
        priceLakh: num(s.price_lakh), priceCr: num(s.price_lakh) == null ? null : num(s.price_lakh) / 100,
        how: s.how || null, matches: num(s.matches), runs: num(s.runs),
        wickets: num(s.wickets), strikeRate: num(s.strike_rate), economy: num(s.economy)
      });
    }
    playerPool = parseCSV(peopleText).map(p => ({
      id: String(p.player_id),
      name: p.name,
      fullName: p.full_name || p.name,
      country: p.country || "Unknown",
      role: p.role || "Player",
      born: p.born || null,
      battingHand: p.batting_hand || null,
      bowlingStyle: p.bowling_style || null,
      bowlingKind: p.bowling_kind || null,
      cricsheetId: p.cricsheet_id || null,
      espnId: p.espncricinfo_id || null,
      wikidataId: p.wikidata_id || null,
      profileUrl: p.url || null,
      seasons: (seasonsById.get(String(p.player_id)) || []).sort((a,b) => a.season-b.season),
      baseCr: DEFAULTS.baseCr
    }));
    const knownSlugs = new Set(playerPool.map(p => (p.profileUrl || "").split("/").pop()).filter(Boolean));
    const knownNames = new Set(playerPool.map(p => norm(p.name)));
    const anchorPattern = /<a\b[^>]*href=["']\/players\/([^"'?#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let match;
    while ((match = anchorPattern.exec(directoryHtml)) !== null) {
      const slug = match[1].replace(/\/$/, "");
      if (!slug || knownSlugs.has(slug) || ["compare"].includes(slug)) continue;
      let label = match[2].replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
      label = label.replace(/(Batter|Bowler|Wicketkeeper|All-rounder|Allrounder|overseas|has not played).*$/i, "").trim();
      if (label.length < 2 || label.length > 64 || knownNames.has(norm(label))) continue;
      const registered = registerByName.get(norm(label));
      playerPool.push({
        id: registered?.identifier ? "cricsheet-" + registered.identifier : "slug-" + slug,
        name: label, fullName: label, country: "Unknown", role: "Unknown",
        born: null, battingHand: null, bowlingStyle: null, bowlingKind: null,
        cricsheetId: registered?.identifier || null,
        espnId: registered?.key_cricinfo || null, wikidataId: null,
        profileUrl: "https://iplt20players.com/players/" + slug,
        seasons: [], baseCr: DEFAULTS.baseCr
      });
      knownSlugs.add(slug);
      knownNames.add(norm(label));
    }
    poolStatus = { ready: true, count: playerPool.length, detailedCount: parseCSV(peopleText).length, source: "iplt20players.com IPL player directory + auction dataset (CC BY 4.0)", error: null };
    console.log("Loaded " + playerPool.length + " real IPL player profiles");
  } catch (error) {
    poolStatus = { ready: false, count: 0, source: "iplt20players.com dataset", error: error.message };
    console.error("Could not load IPL player pool:", error.message);
  }
  io.emit("players:status", poolStatus);
}

const rooms = new Map();
function roomCode() { return crypto.randomBytes(3).toString("hex").toUpperCase(); }
function cleanText(value, fallback, max = 32) {
  return String(value || fallback).replace(/[<>]/g, "").trim().slice(0, max) || fallback;
}
const RENOWNED_PLAYERS = new Set(["virat kohli","ms dhoni","rohit sharma","suresh raina","ab de villiers","chris gayle","lasith malinga","sunil narine","andre russell","jasprit bumrah","hardik pandya","ravindra jadeja","david warner","kane williamson","shikhar dhawan","yuvraj singh","shane watson","bhuvneshwar kumar","rashid khan","suresh raina","gautam gambhir","brendon mccullum","zaheer khan","sachin tendulkar"]);
function playerBasePrice(player, config) {
  const key = String(player.name || "").toLowerCase().trim();
  if (RENOWNED_PLAYERS.has(key)) return 2.00;
  const hasIplAppearances = (player.seasons || []).some(season => Number(season.matches) > 0);
  if (player.country === "India" && !hasIplAppearances) return config.uncappedIndianBaseCr;
  if (player.country === "India" && hasIplAppearances) return 1.00;
  return config.baseCr;
}
function normaliseConfig(input = {}) {
  const c = {};
  c.purseCr = Math.max(10, Math.min(300, Number(input.purseCr) || DEFAULTS.purseCr));
  c.incrementCr = Math.max(0.05, Math.min(5, Number(input.incrementCr) || DEFAULTS.incrementCr));
  c.lotSeconds = [2,3,5,10,20].includes(Number(input.lotSeconds)) ? Number(input.lotSeconds) : DEFAULTS.lotSeconds;
  c.uncappedIndianBaseCr = Number(input.uncappedIndianBaseCr) === 0.5 ? 0.5 : 0.75;
  c.squadLimit = Math.max(11, Math.min(30, Math.round(Number(input.squadLimit) || DEFAULTS.squadLimit)));
  c.maxOverseas = Math.max(1, Math.min(10, Math.round(Number(input.maxOverseas) || DEFAULTS.maxOverseas)));
  c.baseCr = Math.max(0.05, Math.min(10, Number(input.baseCr) || DEFAULTS.baseCr));
  c.roles = Array.isArray(input.roles) ? input.roles.filter(x => ["Batter","Wicketkeeper","Bowler","All-rounder","Batting all-rounder","Bowling all-rounder"].includes(x)) : [];
  c.country = cleanText(input.country, "", 40);
  c.season = num(input.season);
  c.shuffle = input.shuffle !== false;
  return c;
}
function publicRoom(r) {
  return { code:r.code, name:r.name, players:r.players.length, maxPlayers:10, started:r.started, paused:!!r.paused, host:r.host, poolCount:r.pool.length };
}
function teamSnapshot(r) {
  return TEAM_CODES.map(code => ({
    code, name: TEAM_NAMES[code], purse: r.purse[code], squad: r.squads[code],
    count: r.squads[code].length, overseas: r.squads[code].filter(p => p.country !== "India").length,
    manager: r.players.find(p => p.team === code)?.name || "CPU / Available"
  }));
}
function snapshot(r) {
  return {
    ...publicRoom(r), teams: TEAM_CODES, teamData: teamSnapshot(r),
    players: r.players.map(p => ({ id:p.id, name:p.name, team:p.team })),
    auction: r.auctionIndex, poolCount: r.pool.length, soldCount:r.history.filter(x=>x.status==="SOLD").length,
    unsoldCount:r.history.filter(x=>x.status==="UNSOLD").length,
    config:r.config, current:r.current, bid:r.bid, bidder:r.bidder, endsAt:r.endsAt, paused:!!r.paused, remainingMs:r.paused?r.remainingMs:null,
    purse:r.purse, squads:r.squads, history:r.history.slice(0, 30), auctioneer:r.auctioneerLine
  };
}
function emitRoom(r) { io.to(r.code).emit("room:update", snapshot(r)); }
function emitAnnouncement(r, line, kind = "info") {
  r.auctioneerLine = line;
  io.to(r.code).emit("auction:announcement", { line, kind, at: Date.now() });
}
function stopTimer(r) { if (r.timer) clearTimeout(r.timer); r.timer = null; }
function nextLot(r) {
  stopTimer(r);
  r.paused = false; r.remainingMs = null;
  if (r.auctionIndex >= r.pool.length) {
    r.current = null; r.started = false; r.endsAt = null;
    emitAnnouncement(r, "That concludes the auction. Congratulations, franchises!", "complete");
    emitRoom(r); return;
  }
  r.current = r.pool[r.auctionIndex];
  r.paused = false; r.remainingMs = null;
  r.bid = Number(r.current.baseCr || r.config.baseCr);
  r.bidder = null;
  r.endsAt = Date.now() + r.config.lotSeconds * 1000;
  emitAnnouncement(r, "Up next: " + r.current.name + ", " + r.current.role + ". Base price " + r.bid.toFixed(2) + " crore.", "player");
  emitRoom(r);
  r.timer = setTimeout(() => sellLot(r), r.config.lotSeconds * 1000);
}
function sellLot(r) {
  if (!r.current || r.paused) return;
  stopTimer(r);
  const player = r.current;
  if (r.bidder) {
    const squad = r.squads[r.bidder];
    squad.push({ id:player.id, name:player.name, role:player.role, country:player.country, price:r.bid, espnId:player.espnId, cricsheetId:player.cricsheetId, battingHand:player.battingHand, bowlingStyle:player.bowlingStyle, seasons:player.seasons });
    r.purse[r.bidder] = Number((r.purse[r.bidder] - r.bid).toFixed(2));
    r.history.unshift({ id:player.id, player:player.name, team:r.bidder, price:r.bid, status:"SOLD" });
    emitAnnouncement(r, "SOLD! " + player.name + " goes to " + r.bidder + " for " + r.bid.toFixed(2) + " crore.", "sold");
  } else {
    r.history.unshift({ id:player.id, player:player.name, team:null, price:0, status:"UNSOLD" });
    emitAnnouncement(r, "UNSOLD. " + player.name + " will return to the unsold pool.", "unsold");
  }
  r.auctionIndex++;
  emitRoom(r);
  setTimeout(() => nextLot(r), 2200);
}
function roomFor(socket) {
  for (const r of rooms.values()) if (r.players.some(p => p.id === socket.id)) return r;
  return null;
}
function join(r, socket, team, name) {
  const used = r.players.map(p => p.team);
  const chosen = TEAM_CODES.includes(team) && !used.includes(team) ? team : TEAM_CODES.find(t => !used.includes(t)) || "";
  r.players.push({ id:socket.id, name:cleanText(name, "Manager " + (r.players.length+1), 24), team:chosen });
  socket.join(r.code);
  socket.emit("room:joined", snapshot(r));
  emitRoom(r);
}

app.get("/health", (_, res) => res.json({ ok:true, game:"IPL Auction Arena", players:poolStatus }));
app.get("/api/players", (req, res) => {
  if (!poolStatus.ready) return res.status(503).json({ error:"Player data is not ready", status:poolStatus });
  const q = String(req.query.q || "").toLowerCase();
  const role = String(req.query.role || "");
  const country = String(req.query.country || "");
  const players = playerPool.filter(p =>
    (!q || (p.name+" "+p.fullName).toLowerCase().includes(q)) &&
    (!role || p.role === role) && (!country || p.country === country)
  );
  res.json({ count:players.length, total:playerPool.length, players:players.slice(0, 250) });
});
app.get("/api/teams", (_, res) => res.json(teamSnapshotForApi()));

function teamSnapshotForApi() {
  return TEAM_CODES.map(code => ({ code, name:TEAM_NAMES[code] }));
}

io.on("connection", socket => {
  socket.emit("players:status", poolStatus);
  socket.on("room:create", ({ name, team, managerName, config } = {}, cb = () => {}) => {
    if (!poolStatus.ready) return cb({ ok:false, error:"Real IPL player data is still loading. Please retry in a moment." });
    const settings = normaliseConfig(config);
    let pool = playerPool.filter(p =>
      (!settings.roles.length || settings.roles.includes(p.role)) &&
      (!settings.country || p.country.toLowerCase() === settings.country.toLowerCase()) &&
      (!settings.season || p.seasons.some(s => s.season === settings.season))
    );
    if (settings.shuffle) pool = [...pool].sort(() => Math.random() - 0.5);
    else pool = [...pool].sort((a,b) => a.name.localeCompare(b.name));
    pool = pool.map(p => ({ ...p, baseCr: playerBasePrice(p, settings) }));
    const code = roomCode();
    const r = {
      code, name:cleanText(name,"Auction Room"), host:socket.id, players:[], started:false, paused:false, remainingMs:null,
      pool, auctionIndex:0, current:null, bid:0, bidder:null, endsAt:null, timer:null,
      config:settings, purse:Object.fromEntries(TEAM_CODES.map(t=>[t,settings.purseCr])),
      squads:Object.fromEntries(TEAM_CODES.map(t=>[t,[]])), history:[],
      auctioneerLine:"Welcome to IPL Auction Arena. The auction will begin shortly."
    };
    rooms.set(code,r); join(r,socket,team,managerName); cb({ok:true,code,poolCount:pool.length});
  });
  socket.on("room:join", ({ code, team, managerName } = {}, cb = () => {}) => {
    const r = rooms.get(String(code || "").toUpperCase());
    if (!r) return cb({ok:false,error:"Room not found"});
    if (r.started) return cb({ok:false,error:"Auction already started"});
    if (r.players.length >= 10) return cb({ok:false,error:"Room is full"});
    join(r,socket,team,managerName); cb({ok:true,code:r.code,poolCount:r.pool.length});
  });
  socket.on("rooms:list", cb => {
    if (typeof cb === "function") cb([...rooms.values()].filter(r => !r.started).map(publicRoom));
  });
  socket.on("auction:start", () => {
    const r = roomFor(socket);
    if (!r || r.host !== socket.id || r.started || !r.pool.length) return;
    r.started = true; r.auctionIndex = 0;
    emitAnnouncement(r, "Ladies and gentlemen, welcome to the IPL Auction Arena!", "welcome");
    nextLot(r);
  });
  socket.on("auction:pause", () => {
    const r = roomFor(socket);
    if (!r || r.host !== socket.id || !r.started || r.paused || !r.current) return;
    r.remainingMs = Math.max(0, r.endsAt - Date.now()); r.paused = true; r.endsAt = null;
    stopTimer(r); emitAnnouncement(r, "Auction paused by the host.", "info"); emitRoom(r);
  });
  socket.on("auction:resume", () => {
    const r = roomFor(socket);
    if (!r || r.host !== socket.id || !r.started || !r.paused || !r.current) return;
    const resumeMs = Math.max(0, r.remainingMs || 0); r.remainingMs = null; r.paused = false;
    r.endsAt = Date.now() + resumeMs; stopTimer(r); r.timer = setTimeout(() => sellLot(r), resumeMs);
    emitAnnouncement(r, "The auction has resumed. Bidding is live!", "welcome"); emitRoom(r);
  });
  socket.on("auction:bid", () => {
    const r = roomFor(socket);
    if (!r || !r.started || r.paused || !r.current) return;
    const manager = r.players.find(p => p.id === socket.id);
    if (!manager || !manager.team) return;
    const team = manager.team;
    const squad = r.squads[team];
    const overseas = squad.filter(p => p.country && p.country !== "India" && p.country !== "Unknown").length;
    const nextBid = r.bidder ? Number((r.bid + r.config.incrementCr).toFixed(2)) : r.bid;
    const minPlayersNeeded = Math.max(0, 11 - squad.length - 1);
    if (squad.length >= r.config.squadLimit || overseas >= r.config.maxOverseas && r.current.country && r.current.country !== "India" && r.current.country !== "Unknown") return;
    if (r.purse[team] < nextBid + minPlayersNeeded * r.config.baseCr) return;
    r.bid = nextBid; r.bidder = team;
    r.endsAt = Date.now() + r.config.lotSeconds * 1000;
    stopTimer(r); r.timer = setTimeout(() => sellLot(r), r.config.lotSeconds * 1000);
    emitAnnouncement(r, team + " bids " + r.bid.toFixed(2) + " crore for " + r.current.name + ".", "bid");
    emitRoom(r);
  });
  socket.on("auction:skip", () => {
    const r = roomFor(socket);
    if (!r || r.host !== socket.id || !r.started || r.paused || !r.current) return;
    emitAnnouncement(r, "The lot is passed by the auctioneer.", "skip");
    sellLot(r);
  });
  socket.on("auction:reopen-unsold", () => {
    const r = roomFor(socket);
    if (!r || r.host !== socket.id || r.started) return;
    const unsoldIds = new Set(r.history.filter(h => h.status === "UNSOLD").map(h => String(h.id)));
    const unsold = playerPool.filter(p => unsoldIds.has(String(p.id)));
    if (!unsold.length) return;
    r.pool = unsold; r.auctionIndex = 0; r.history = r.history.filter(h => h.status !== "UNSOLD");
    r.started = true; emitAnnouncement(r, "The unsold players are back in the room.", "welcome"); nextLot(r);
  });
  socket.on("disconnect", () => {
    const r = roomFor(socket); if (!r) return;
    r.players = r.players.filter(p => p.id !== socket.id);
    if (r.host === socket.id && r.players.length) r.host = r.players[0].id;
    if (!r.players.length) { stopTimer(r); rooms.delete(r.code); }
    else emitRoom(r);
  });
});

loadPlayerPool();
server.listen(PORT, "0.0.0.0", () => console.log("IPL Auction Arena running on port " + PORT));
