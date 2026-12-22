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


// --- telepon 1-1 dua klien: invite -> accept -> room yang sama ---
const sfx = Math.random().toString(36).slice(2, 8);
const uidA = "uji-a-" + sfx, uidB = "uji-b-" + sfx, uidC = "uji-c-" + sfx;
const [tkA, tkB, tkC] = [await token(uidA, "Penguji A"), await token(uidB, "Penguji B"),
  await token(uidC, "Penguji C")];
const lobbyA = await connect("lobby", tkA);
const lobbyB = await connect("lobby", tkB);
await lobbyA.waitFor((m) => m.type === "welcome");
const welcomeLobbyB = await lobbyB.waitFor((m) => m.type === "welcome");
check("lobby B melihat A online", welcomeLobbyB.peers.some((p) => p.uid === uidA));
const callRoom = "call-uji" + sfx;
lobbyA.ws.send(JSON.stringify({ type: "call-invite", to: uidB, room: callRoom }));
const invite = await lobbyB.waitFor((m) => m.type === "call-invite");
check("invite telepon sampai ke B", invite.from === uidA && invite.room === callRoom);
lobbyB.ws.send(JSON.stringify({ type: "call-accept", to: uidA, room: callRoom }));
const accept = await lobbyA.waitFor((m) => m.type === "call-accept");
check("accept telepon sampai ke A", accept.from === uidB && accept.room === callRoom);
const callB = await connect(callRoom, tkB, "Telepon");
await callB.waitFor((m) => m.type === "welcome");
const callA = await connect(callRoom, tkA, "Telepon");
const welcomeCallA = await callA.waitFor((m) => m.type === "welcome");
check("telepon: A melihat B di daftar peer", welcomeCallA.peers.some((p) => p.uid === uidB));
await callB.waitFor((m) => m.type === "peer-join" && m.uid === uidA);
check("telepon: B menerima peer-join A", true);
callA.ws.send(JSON.stringify({ type: "offer", to: uidB, sdp: "v=0 telepon" }));
const callOffer = await callB.waitFor((m) => m.type === "offer");
callB.ws.send(JSON.stringify({ type: "answer", to: uidA, sdp: "v=0 jawab" }));
const callAnswer = await callA.waitFor((m) => m.type === "answer");
callA.ws.send(JSON.stringify({ type: "ice", to: uidB, candidate: "candidate:uji",
  sdpMid: "0", sdpMLineIndex: 0 }));
const callIce = await callB.waitFor((m) => m.type === "ice");
check("telepon: offer/answer/ice ter-relay",
  callOffer.from === uidA && callAnswer.from === uidB && callIce.from === uidA);
callA.ws.close(); callB.ws.close(); lobbyA.ws.close(); lobbyB.ws.close();
await sleep(500);

// --- kick: hanya pemilik room ---
const kickRoom = "room-kick" + sfx;
const owner = await connect(kickRoom, tkA, "Room Kick");
const welcomeOwner = await owner.waitFor((m) => m.type === "welcome");
check("pemilik room = peserta pertama", welcomeOwner.owner === uidA);
const peerB = await connect(kickRoom, tkB, "Room Kick");
await peerB.waitFor((m) => m.type === "welcome");
const peerC = await connect(kickRoom, tkC, "Room Kick");
await peerC.waitFor((m) => m.type === "welcome");
peerB.ws.send(JSON.stringify({ type: "kick", to: uidC }));
await sleep(700);
check("bukan pemilik tidak bisa kick",
  !peerC.msgs.some((m) => m.type === "kicked"));
owner.ws.send(JSON.stringify({ type: "kick", to: uidB }));
await peerB.waitFor((m) => m.type === "kicked");
check("pemilik kick: target menerima kicked", true);
await owner.waitFor((m) => m.type === "peer-leave" && m.uid === uidB);
check("pemilik kick: peer-leave tersiar", true);
const rejoin = await connect(kickRoom, tkB, "Room Kick");
const rejoinMsg = await rejoin.waitFor((m) => m.type === "error" || m.type === "welcome");
check("yang di-kick tidak bisa masuk lagi", rejoinMsg.type === "error");
rejoin.ws.close(); peerC.ws.close(); owner.ws.close();
await sleep(500);

// --- report tersimpan, daftar report hanya admin ---
const rep = await fetch(BASE + "/report", { method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ token: tkA, targetUid: uidB, targetName: "Penguji B",
    room: kickRoom, reason: "uji-runtime" }) });
check("report terkirim", rep.ok && (await rep.json()).ok === true);
const noAdmin = await fetch(BASE + "/admin/reports",
  { headers: { authorization: "Bearer " + tkA } });
check("bukan admin tidak bisa lihat report", noAdmin.status === 403);

// --- halaman: diri sendiri di online, teks footer lama hilang ---
const page = await (await fetch(BASE + "/")).text();
check("halaman menampilkan diri sendiri (kamu)", page.includes("(kamu)"));
check("teks footer lama hilang",
  !page.includes("Suara langsung antarperangkat dan tidak direkam"));

console.log(failures === 0 ? "SEMUA LULUS" : failures + " GAGAL");
process.exit(failures === 0 ? 0 : 1);
