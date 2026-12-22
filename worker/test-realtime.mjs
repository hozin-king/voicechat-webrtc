// Uji real-time dua klien: perubahan tampil lewat push WebSocket tanpa
// refresh/polling — Room Aktif, Pengguna Online, ganti nama, report admin.
const BASE = process.env.VC_BASE || "https://voice.hozinking.my.id";
const WS = BASE.replace("https://", "wss://");
let failures = 0;
const check = (n, ok, extra = "") => {
  console.log((ok ? "PASS " : "FAIL ") + n + (extra ? " " + extra : ""));
  if (!ok) failures++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function post(path, body, headers = {}) {
  const r = await fetch(BASE + path, { method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => ({})),
    cookie: r.headers.get("set-cookie") || "" };
}
async function token(body) { return (await post("/token", body)).json.token; }

function connect(room, tok, rname) {
  return new Promise((resolve, reject) => {
    const url = `${WS}/ws?room=${room}&token=${tok}` +
      (rname ? `&rname=${encodeURIComponent(rname)}` : "");
    const ws = new WebSocket(url);
    const msgs = [], waiters = [];
    ws.onmessage = (e) => { const m = JSON.parse(e.data); msgs.push(m);
      for (let i = waiters.length - 1; i >= 0; i--)
        if (waiters[i].pred(m)) { waiters[i].resolve(m); waiters.splice(i, 1); } };
    ws.onerror = () => reject(new Error("ws error"));
    ws.onopen = () => resolve({ ws, msgs,
      // Hanya pesan yang tiba SETELAH titik ini (bukti push, bukan welcome).
      waitNext(pred, ms = 8000) {
        return new Promise((res, rej) => {
          const w = { pred, resolve: res }; waiters.push(w);
          setTimeout(() => { const i = waiters.indexOf(w);
            if (i >= 0) waiters.splice(i, 1); rej(new Error("timeout push")); }, ms);
        });
      },
      waitFor(pred, ms = 8000) {
        const f = msgs.find(pred); if (f) return Promise.resolve(f);
        return this.waitNext(pred, ms);
      } });
  });
}

const sfx = Math.random().toString(36).slice(2, 8);
// Identitas persisten B (untuk uji ganti nama real-time).
const deviceB = crypto.randomUUID();
const identB = (await post("/identity",
  { deviceId: deviceB, legacyName: "Penguji RT B", client: "apk" })).json;
check("identitas B terbit", !!identB.id);
const uidA = "uji-rt-a-" + sfx;
const [tA, tB] = [await token({ uid: uidA, name: "Penguji RT A" }),
  await token({ deviceId: deviceB })];

// Klien A hanya diam di lobby: semua perubahan harus datang sebagai push.
const lobbyA = await connect("lobby", tA);
const welcomeA = await lobbyA.waitFor((m) => m.type === "welcome");
check("welcome lobby membawa daftar room awal", Array.isArray(welcomeA.rooms));

const joinWait = lobbyA.waitNext(
  (m) => m.type === "peer-join" && m.uid === identB.id).catch(() => null);
const lobbyB = await connect("lobby", tB);
await lobbyB.waitFor((m) => m.type === "welcome");
const joinPush = await joinWait;
check("online: A menerima push B masuk tanpa refresh", !!joinPush);

// B membuat room -> Room Aktif di A berubah lewat push.
const room = "room-rt" + sfx;
const roomsWait = lobbyA.waitNext((m) => m.type === "rooms" &&
  (m.rooms || []).some((r) => r.id === room && r.count === 1)).catch(() => null);
const roomB = await connect(room, tB, "Room RT Uji");
await roomB.waitFor((m) => m.type === "welcome");
const roomsPush = await roomsWait;
check("room aktif: A menerima push room baru count=1", !!roomsPush);

// A ikut masuk room yang sama -> count naik jadi 2 di push berikutnya.
const roomsWait2 = lobbyA.waitNext((m) => m.type === "rooms" &&
  (m.rooms || []).some((r) => r.id === room && r.count === 2)).catch(() => null);
const roomA = await connect(room, tA, "Room RT Uji");
await roomA.waitFor((m) => m.type === "welcome");
const roomsPush2 = await roomsWait2;
check("room aktif: push count naik 2", !!roomsPush2);

// Status room: mic B nyala sampai ke A di room yang sama.
roomB.ws.send(JSON.stringify({ type: "mic", on: true }));
const micPush = await roomA.waitNext(
  (m) => m.type === "mic" && m.uid === identB.id && m.on === true).catch(() => null);
check("status room: push mic B nyala", !!micPush);

// Ganti nama B -> A melihat nama baru di online DAN di room, tanpa refresh.
const newName = "RT Baru " + sfx;
const nameWait = lobbyA.waitNext((m) => m.type === "peer-update" &&
  m.uid === identB.id && m.name === newName).catch(() => null);
const nameWaitRoom = roomA.waitNext((m) => m.type === "peer-update" &&
  m.uid === identB.id && m.name === newName).catch(() => null);
await post("/identity/username", { deviceId: deviceB, username: newName });
const namePush = await nameWait;
check("ganti nama: push peer-update ke lobby A", !!namePush);
const namePushRoom = await nameWaitRoom;
check("ganti nama: push peer-update ke room A", !!namePushRoom);

// Report: bukan admin tidak menerima push report; admin menerima bila
// VC_ADMIN_DEVICE disediakan (identitas admin pengelola).
const before = lobbyA.msgs.length;
await post("/report", { token: tA, targetUid: identB.id,
  targetName: newName, room, reason: "uji-realtime-" + sfx });
await sleep(1200);
check("report: bukan admin tidak menerima push report",
  !lobbyA.msgs.slice(before).some((m) => m.type === "report-new"));
if (process.env.VC_ADMIN_DEVICE) {
  const tAdmin = await token({ deviceId: process.env.VC_ADMIN_DEVICE });
  const lobbyAdmin = await connect("lobby", tAdmin);
  await lobbyAdmin.waitFor((m) => m.type === "welcome");
  const repWait = lobbyAdmin.waitNext((m) => m.type === "report-new" &&
    m.report && m.report.reason === "uji-realtime-admin-" + sfx).catch(() => null);
  await post("/report", { token: tA, targetUid: identB.id,
    targetName: newName, room, reason: "uji-realtime-admin-" + sfx });
  const repPush = await repWait;
  check("report: admin menerima push report baru", !!repPush);
  lobbyAdmin.ws.close();
} else {
  console.log("SKIP push report admin (VC_ADMIN_DEVICE tidak ada)");
}

// Semua keluar -> room hilang dari push Room Aktif.
const goneWait = lobbyA.waitNext((m) => m.type === "rooms" &&
  !(m.rooms || []).some((r) => r.id === room)).catch(() => null);
roomA.ws.close(); roomB.ws.close();
const roomsGone = await goneWait;
check("room aktif: push room hilang setelah semua keluar", !!roomsGone);

const leaveWait = lobbyA.waitNext(
  (m) => m.type === "peer-leave" && m.uid === identB.id).catch(() => null);
lobbyB.ws.close();
const leavePush = await leaveWait;
check("online: A menerima push B keluar", !!leavePush);
lobbyA.ws.close();
await sleep(400);

// Halaman web tidak lagi polling daftar room.
const page = await (await fetch(BASE + "/")).text();
check("web tanpa polling refreshRooms berkala",
  !page.includes("setInterval(refreshRooms"));
check("web menangani push rooms/report-new",
  page.includes('"rooms"') && page.includes("report-new"));

console.log(failures === 0 ? "SEMUA LULUS" : failures + " GAGAL");
process.exit(failures === 0 ? 0 : 1);
