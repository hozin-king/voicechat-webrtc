# Voice Chat v2.1.0 — Mode Radio PTT (web saja)

- Mode **Radio PTT** di web voice.hozinking.my.id, gaya radio amatir:
  preset frekuensi 80m/40m/20m/15m/10m/2m/70cm, talkgroup, callsign
  otomatis dari ID anonim persisten, nama tampil tetap bisa diganti.
- Tombol PTT besar tekan-tahan (sentuh, mouse, atau spasi): hanya satu
  TX per frekuensi, yang lain menerima penolakan sopan "frekuensi
  dipakai", lepas PTT membuka frekuensi. Indikator TX/RX/QRV, beep
  awal TX dan roger beep akhir transmisi.
- Spektrum, S-meter, dan bar sinyal peserta dari level audio nyata
  (analyser WebAudio pada stream kirim/terima), diam bila tidak ada audio.
- Server (RoomDO) memegang pemegang TX; TX bebas otomatis bila pemegang
  keluar, di-kick, atau koneksinya diganti. Frekuensi radio tidak masuk
  daftar Room Aktif. Mode room/open-mic/telepon lama tidak berubah.
- APK tidak diubah untuk fitur ini, sesuai perintah Kas.

Bukti: `worker/test-radio.mjs` 10/10 lulus live di voice.hozinking.my.id
(satu TX, busy ditolak, lepas membuka, TX bebas saat pemegang keluar,
peserta real-time, radio tidak di Room Aktif); regresi
`worker/test-runtime.mjs` 25/25 lulus. Belum uji dua perangkat nyata
dengan suara.
