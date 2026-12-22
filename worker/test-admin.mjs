// Uji admin: butuh VC_ADMIN_DEVICE = deviceId identitas yang sudah
// ditandai admin di D1 oleh pengelola. Tanpa itu uji dilewati.
const BASE = process.env.VC_BASE || "https://voice.hozinking.my.id";
const WS = BASE.replace("https://", "wss://");
const deviceId = process.env.VC_ADMIN_DEVICE;
if (!deviceId) { console.log("SKIP VC_ADMIN_DEVICE tidak ada"); process.exit(0); }
let failures = 0;
const check = (n, ok) => { console.log((ok ? "PASS " : "FAIL ") + n); if (!ok) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function token(body) {
  const r = await fetch(BASE + "/token", { method: "POST",
    headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return (await r.json()).token;
}
function connect(room, tok) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`${WS}/ws?room=${room}&token=${encodeURIComponent(tok)}`);
    const msgs = [], waiters = [];
    ws.onmessage = (e) => { const m = JSON.parse(e.data); msgs.push(m);
      for (let i = waiters.length - 1; i >= 0; i--)
        if (waiters[i].pred(m)) { waiters[i].resolve(m); waiters.splice(i, 1); } };
    ws.onerror = () => reject(new Error("ws error"));
    ws.onopen = () => resolve({ ws, msgs, waitFor(pred, ms = 8000) {
      const f = msgs.find(pred); if (f) return Promise.resolve(f);
      return new Promise((res, rej) => { waiters.push({ pred, resolve: res });
        setTimeout(() => rej(new Error("timeout")), ms); }); } });
  });
}

const sfx = Math.random().toString(36).slice(2, 8);
const ownerUid = "uji-owner-" + sfx, peerUid = "uji-peer-" + sfx;
const [tAdmin, tOwner, tPeer] = [
  await token({ deviceId }), await token({ uid: ownerUid, name: "Pemilik Uji" }),
  await token({ uid: peerUid, name: "Peer Uji" })];
check("token admin terbit", !!tAdmin);
const room = "room-admin" + sfx;
const owner = await connect(room, tOwner);
await owner.waitFor((m) => m.type === "welcome");
const peer = await connect(room, tPeer);
await peer.waitFor((m) => m.type === "welcome");
const admin = await connect(room, tAdmin);
const welcomeAdmin = await admin.waitFor((m) => m.type === "welcome");
check("admin masuk room orang lain, bukan pemilik", welcomeAdmin.owner === ownerUid);
admin.ws.send(JSON.stringify({ type: "mute", to: peerUid, on: true }));
const muted = await peer.waitFor((m) => m.type === "muted");
check("admin bisukan peer", muted.on === true);
admin.ws.send(JSON.stringify({ type: "mute", to: peerUid, on: false }));
await peer.waitFor((m) => m.type === "muted" && m.on === false);
check("admin bunyikan lagi peer", true);
admin.ws.send(JSON.stringify({ type: "kick", to: ownerUid }));
await owner.waitFor((m) => m.type === "kicked");
check("admin kick pemilik room mana pun", true);
const reports = await fetch(BASE + "/admin/reports",
  { headers: { authorization: "Bearer " + tAdmin } });
const rj = await reports.json();
check("admin lihat report", reports.ok && Array.isArray(rj.reports));
admin.ws.close(); peer.ws.close(); owner.ws.close();
await sleep(400);
console.log(failures === 0 ? "SEMUA LULUS" : failures + " GAGAL");
process.exit(failures === 0 ? 0 : 1);
