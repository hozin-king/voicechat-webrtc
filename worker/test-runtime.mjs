// Uji runtime jalur asli Worker: health, token, dua klien WebSocket,
// relay offer, speaking, daftar room aktif, peer-leave, token salah ditolak.
const BASE = process.env.VC_BASE || "https://voicechat-signaling.muchammadhozin.workers.dev";
const WS = BASE.replace("https://", "wss://");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
function check(name, ok, extra = "") {
  console.log((ok ? "PASS" : "FAIL") + " " + name + (extra ? " " + extra : ""));
  if (!ok) failures++;
}

async function token(uid, name) {
  const r = await fetch(BASE + "/token", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ uid, name }),
  });
  const j = await r.json();
  return j.token;
}

function connect(room, tok, rname) {
  return new Promise((resolve, reject) => {
    const url = `${WS}/ws?room=${room}&token=${encodeURIComponent(tok)}` +
      (rname ? `&rname=${encodeURIComponent(rname)}` : "");
    const ws = new WebSocket(url);
    const msgs = [];
    const waiters = [];
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      msgs.push(m);
      for (let i = waiters.length - 1; i >= 0; i--) {
        if (waiters[i].pred(m)) { waiters[i].resolve(m); waiters.splice(i, 1); }
      }
    };
    ws.onerror = (e) => reject(new Error("ws error"));
    ws.onopen = () => resolve({
      ws, msgs,
      waitFor(pred, ms = 8000) {
        const found = msgs.find(pred);
        if (found) return Promise.resolve(found);
        return new Promise((res, rej) => {
          waiters.push({ pred, resolve: res });
          setTimeout(() => rej(new Error("timeout menunggu pesan")), ms);
        });
      },
    });
  });
}

const room = "room-uji" + Math.random().toString(36).slice(2, 8);
const health = await (await fetch(BASE + "/health")).json();
check("health ok", health.ok === true);

const tA = await token("uji-a", "Penguji A");
const tB = await token("uji-b", "Penguji B");
check("token terbit", !!tA && !!tB && tA !== tB);

const a = await connect(room, tA, "Room Uji");
const welcomeA = await a.waitFor((m) => m.type === "welcome");
check("A welcome, peers kosong", welcomeA.peers.length === 0);

const b = await connect(room, tB, "Room Uji");
const welcomeB = await b.waitFor((m) => m.type === "welcome");
check("B welcome melihat A", welcomeB.peers.some((p) => p.uid === "uji-a"));
await a.waitFor((m) => m.type === "peer-join" && m.uid === "uji-b");
check("A menerima peer-join B", true);

a.ws.send(JSON.stringify({ type: "offer", to: "uji-b", sdp: "v=0 uji" }));
const offer = await b.waitFor((m) => m.type === "offer");
check("relay offer A->B dengan from", offer.from === "uji-a" && offer.sdp === "v=0 uji");

b.ws.send(JSON.stringify({ type: "speaking", on: true }));
await a.waitFor((m) => m.type === "speaking" && m.uid === "uji-b" && m.on === true);
check("speaking B sampai ke A", true);

await sleep(600);
const rooms = (await (await fetch(BASE + "/rooms")).json()).rooms;
const mine = rooms.find((r) => r.id === room);
check("room aktif tampil count=2", !!mine && mine.count === 2, JSON.stringify(mine || null));

// Token salah harus ditolak (HTTP 401 saat upgrade).
const badStatus = await new Promise((resolve) => {
  const u = new URL(`${BASE}/ws?room=${room}&token=salah.token`);
  import("node:https").then(({ request }) => {
    const req = request(u, { headers: { Upgrade: "websocket", Connection: "Upgrade",
      "Sec-WebSocket-Key": "dGhlIHNhbXBsZSBub25jZQ==", "Sec-WebSocket-Version": "13" } },
      (res) => { res.resume(); resolve(res.statusCode); });
    req.on("error", () => resolve(0));
    req.end();
  });
});
check("token salah ditolak 401", badStatus === 401, "status=" + badStatus);

b.ws.close();
await a.waitFor((m) => m.type === "peer-leave" && m.uid === "uji-b");
check("A menerima peer-leave B", true);
a.ws.close();
await sleep(800);
const rooms2 = (await (await fetch(BASE + "/rooms")).json()).rooms;
check("room hilang setelah semua keluar", !rooms2.some((r) => r.id === room));

console.log(failures === 0 ? "SEMUA LULUS" : failures + " GAGAL");
process.exit(failures === 0 ? 0 : 1);
