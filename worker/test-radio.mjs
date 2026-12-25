// Uji mode Radio PTT: satu TX per frekuensi, busy ditolak sopan,
// lepas PTT membuka frekuensi, TX putus saat pemegang keluar,
// peserta masuk/keluar real-time, radio tidak masuk daftar Room Aktif.
const BASE = process.env.VC_BASE || "https://voice.hozinking.my.id";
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
  return (await r.json()).token;
}
function connect(room, tok, rname) {
  return new Promise((resolve, reject) => {
    const url = `${WS}/ws?room=${room}&token=${encodeURIComponent(tok)}` +
      (rname ? `&rname=${encodeURIComponent(rname)}` : "");
    const ws = new WebSocket(url);
    const msgs = [], waiters = [];
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data); msgs.push(m);
      for (let i = waiters.length - 1; i >= 0; i--)
        if (waiters[i].pred(m)) { waiters[i].resolve(m); waiters.splice(i, 1); }
    };
    ws.onerror = () => reject(new Error("ws error"));
    ws.onopen = () => resolve({
      ws, msgs,
      waitFor(pred, ms = 8000) {
        const found = msgs.find(pred);
        if (found) return Promise.resolve(found);
        return new Promise((res, rej) => {
          waiters.push({ pred, resolve: res });
          setTimeout(() => rej(new Error("timeout")), ms);
        });
      },
    });
  });
}
const suffix = Math.random().toString(36).slice(2, 8);
const room = "radio-7070000-uji" + suffix;
const a = await connect(room, await token("uji-radio-a-" + suffix, "Uji A"), "Radio uji");
const wa = await a.waitFor((m) => m.type === "welcome");
check("welcome tx kosong", wa.tx === null);
const b = await connect(room, await token("uji-radio-b-" + suffix, "Uji B"), "Radio uji");
await b.waitFor((m) => m.type === "welcome");
await a.waitFor((m) => m.type === "peer-join");
check("peserta masuk real-time", true);

a.ws.send(JSON.stringify({ type: "ptt-request" }));
const grant = await b.waitFor((m) => m.type === "ptt" && m.on === true);
check("A dapat TX, B menerima", grant.uid === "uji-radio-a-" + suffix);

b.ws.send(JSON.stringify({ type: "ptt-request" }));
const busy = await b.waitFor((m) => m.type === "ptt-busy");
check("B ditolak busy saat A TX", busy.holder === "uji-radio-a-" + suffix);
await sleep(300);
check("tidak ada TX kedua", b.msgs.filter((m) => m.type === "ptt" && m.on).length === 1);

a.ws.send(JSON.stringify({ type: "ptt-release" }));
await b.waitFor((m) => m.type === "ptt" && m.on === false);
check("lepas PTT membuka frekuensi", true);

b.ws.send(JSON.stringify({ type: "ptt-request" }));
const grantB = await a.waitFor((m) => m.type === "ptt" && m.on && m.uid === "uji-radio-b-" + suffix);
check("B dapat TX setelah A lepas", !!grantB);

b.ws.close();
await a.waitFor((m) => m.type === "ptt" && m.on === false && m.uid === "uji-radio-b-" + suffix);
check("TX bebas saat pemegang keluar", true);
await a.waitFor((m) => m.type === "peer-leave");
check("peserta keluar real-time", true);

const rooms = await (await fetch(BASE + "/rooms")).json();
check("radio tidak di Room Aktif", !(rooms.rooms || []).some((r) => r.id === room));

a.ws.close();
console.log(failures ? failures + " GAGAL" : "SEMUA LULUS");
process.exit(failures ? 1 : 0);
