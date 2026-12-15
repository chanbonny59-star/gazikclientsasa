const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || "0.0.0.0";
const SECRET = process.env.GAZIK_SECRET || "";
if (SECRET.length < 32) { console.error("Ustaw GAZIK_SECRET (minimum 32 znaki) w zmiennych środowiskowych."); process.exit(1); }
const DATA_DIR = path.join(__dirname, "..", "data");
const DB_FILE = path.join(process.env.GAZIK_DATA_DIR || DATA_DIR, "db.json");

fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
if (!fs.existsSync(DB_FILE)) fs.writeFileSync(DB_FILE, JSON.stringify({ users: [], sessions: [], catalog: defaultCatalog() }, null, 2));

function defaultCatalog() {
  return [
    { id:"hat_classic", name:"Czapka klasyczna", type:"hat", price:0, enabled:true },
    { id:"cape_red", name:"Peleryna Gazik Red", type:"cape", price:0, enabled:true },
    { id:"pet_shoulder_dragon", name:"Smok na ramieniu", type:"pet", price:0, enabled:true },
    { id:"boots_neon", name:"Neonowe buty", type:"boots", price:0, enabled:true }
  ];
}
function readDb() { return JSON.parse(fs.readFileSync(DB_FILE, "utf8")); }
function writeDb(db) { fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2)); }
function send(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, { "content-type":"application/json; charset=utf-8", "access-control-allow-origin":"*", "access-control-allow-headers":"content-type, authorization", "access-control-allow-methods":"GET,POST,PUT,OPTIONS", "content-length":Buffer.byteLength(body) });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", chunk => { raw += chunk; if (raw.length > 64 * 1024) reject(new Error("Body too large")); });
    req.on("end", () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { reject(new Error("Invalid JSON")); } });
    req.on("error", reject);
  });
}
function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, hash };
}
function safeEqual(a,b) {
  const aa = Buffer.from(a || "", "hex"), bb = Buffer.from(b || "", "hex");
  return aa.length === bb.length && crypto.timingSafeEqual(aa,bb);
}
function tokenFor(userId) {
  const payload = Buffer.from(JSON.stringify({ sub:userId, exp:Date.now()+30*24*60*60*1000 })).toString("base64url");
  const sig = crypto.createHmac("sha256", SECRET).update(payload).digest("base64url");
  return payload + "." + sig;
}
function userFromToken(req, db) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = crypto.createHmac("sha256", SECRET).update(payload).digest("base64url");
  if (sig !== expected) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (data.exp < Date.now()) return null;
    return db.users.find(u => u.id === data.sub) || null;
  } catch { return null; }
}
function publicUser(user) { return { id:user.id, username:user.username, minecraftUsername:user.minecraftUsername || null, equipped:user.equipped || {} }; }
function validName(s) { return typeof s === "string" && /^[A-Za-z0-9_]{3,16}$/.test(s); }

const server = http.createServer(async (req,res) => {
  if (req.method === "OPTIONS") { res.writeHead(204, { "access-control-allow-origin":"*", "access-control-allow-headers":"content-type, authorization", "access-control-allow-methods":"GET,POST,PUT,OPTIONS" }); return res.end(); }
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  try {
    const db = readDb();
    if (req.method === "GET" && url.pathname === "/health") return send(res,200,{ ok:true, service:"GazikClient Cosmetics API", version:"1.0.0" });
    if (req.method === "POST" && url.pathname === "/v1/register") {
      const body = await readBody(req);
      const username = String(body.username || "").trim();
      const password = String(body.password || "");
      if (!/^[A-Za-z0-9_]{3,16}$/.test(username)) return send(res,400,{ error:"Nick musi mieć 3–16 znaków: litery, cyfry lub _." });
      if (password.length < 10) return send(res,400,{ error:"Hasło musi mieć co najmniej 10 znaków." });
      if (db.users.some(u => u.username.toLowerCase() === username.toLowerCase())) return send(res,409,{ error:"Ten nick jest już zajęty." });
      const pw = hashPassword(password);
      const minecraftUsername = validName(body.minecraftUsername) ? body.minecraftUsername : null;
      const user = { id:crypto.randomUUID(), username, minecraftUsername, ...pw, equipped:{} };
      db.users.push(user); writeDb(db);
      return send(res,201,{ token:tokenFor(user.id), user:publicUser(user) });
    }
    if (req.method === "POST" && url.pathname === "/v1/login") {
      const body = await readBody(req);
      const username = String(body.username || "").trim();
      const user = db.users.find(u => u.username.toLowerCase() === username.toLowerCase());
      if (!user || !safeEqual(hashPassword(String(body.password || ""), user.salt).hash, user.hash)) return send(res,401,{ error:"Nieprawidłowy nick lub hasło." });
      return send(res,200,{ token:tokenFor(user.id), user:publicUser(user) });
    }
    if (req.method === "GET" && url.pathname === "/v1/cosmetics") return send(res,200,{ cosmetics:db.catalog.filter(c => c.enabled) });
    if (req.method === "PUT" && url.pathname === "/v1/me/link-minecraft") {
      const user = userFromToken(req,db);
      if (!user) return send(res,401,{ error:"Zaloguj się ponownie." });
      const body = await readBody(req);
      const minecraftUsername = String(body.minecraftUsername || "").trim();
      if (!validName(minecraftUsername)) return send(res,400,{ error:"Nick Minecraft musi mieć 3–16 znaków." });
      if (db.users.some(u => u.id !== user.id && u.minecraftUsername && u.minecraftUsername.toLowerCase() === minecraftUsername.toLowerCase())) return send(res,409,{ error:"Ten nick Minecraft jest już połączony z innym kontem GazikClient." });
      user.minecraftUsername = minecraftUsername; writeDb(db);
      return send(res,200,{ user:publicUser(user), minecraftUsername });
    }
    if (req.method === "GET" && url.pathname.startsWith("/v1/player/")) {
      const nick = decodeURIComponent(url.pathname.slice("/v1/player/".length));
      const user = db.users.find(u => (u.minecraftUsername || "").toLowerCase() === nick.toLowerCase());
      if (!user) return send(res,404,{ error:"Nie znaleziono gracza." });
      return send(res,200,{ player:publicUser(user) });
    }
    if (req.method === "GET" && url.pathname === "/v1/me") {
      const user = userFromToken(req,db);
      if (!user) return send(res,401,{ error:"Zaloguj się ponownie." });
      return send(res,200,{ user:publicUser(user) });
    }
    if (req.method === "PUT" && url.pathname === "/v1/me/equipped") {
      const user = userFromToken(req,db);
      if (!user) return send(res,401,{ error:"Zaloguj się ponownie." });
      const body = await readBody(req);
      const next = {};
      for (const [slot,id] of Object.entries(body.equipped || {})) {
        if (!["hat","cape","pet","boots"].includes(slot)) return send(res,400,{ error:"Nieznany slot kosmetyku." });
        if (id !== null && !db.catalog.some(c => c.id === id && c.type === slot && c.enabled)) return send(res,400,{ error:`Kosmetyk ${id} nie pasuje do slotu ${slot}.` });
        if (id !== null) next[slot] = id;
      }
      user.equipped = next; writeDb(db);
      return send(res,200,{ user:publicUser(user) });
    }
    return send(res,404,{ error:"Nie znaleziono endpointu." });
  } catch (e) { return send(res,400,{ error:e.message || "Błąd żądania." }); }
});
server.listen(PORT,HOST,() => console.log(`GazikClient Cosmetics API działa: http://${HOST}:${PORT}`));
