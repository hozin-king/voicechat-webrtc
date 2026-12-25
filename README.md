# Voice Chat

Voice chat anonim milik sendiri, tanpa akun dan tanpa mengetik: room ramai,
telepon 1 lawan 1, Gabung Random, Room Paling Ramai, dan daftar Room Aktif.
Tersedia sebagai aplikasi Android dan versi web di
[voice.hozinking.my.id](https://voice.hozinking.my.id).

Suara memakai WebRTC langsung antarperangkat (mesh, maks 12 orang per room).
Signaling, daftar room aktif, dan daftar pengguna online memakai Cloudflare
Worker + Durable Objects. Suara tidak direkam dan tidak disimpan.

## Fitur

- **Gabung Random** — masuk room aktif paling ramai yang belum penuh; kalau
  kosong, room baru dibuatkan.
- **Room Paling Ramai** dan **Buat Room** berkode acak.
- **Room Aktif** terurut dari yang paling ramai, lengkap jumlah orang.
- **Pengguna Online** dengan tombol Telepon 1 lawan 1 (terima/tolak).
- **Radio PTT** (web) — frekuensi bersama gaya radio amatir: preset
  band, talkgroup, callsign otomatis, tekan-tahan PTT satu TX per
  frekuensi, indikator TX/RX/QRV, spektrum + S-meter dari audio nyata.
- **Open Mic / Dengar** — mematikan Open Mic menghentikan track mic
  sungguhan, jadi indikator mic hijau di HP ikut hilang.
- Mode gelap/terang, skeleton loading, UI satu layar yang tenang dan rapi,
  nyaman di HP maupun desktop (web).

## Keamanan

- Tidak ada secret/appkey di APK maupun halaman web. Klien meminta token
  bertanda tangan berumur 10 menit dari `POST /token`; secret penandatangan
  hanya ada sebagai secret di Cloudflare Worker.
- WebSocket signaling menolak token salah atau kedaluwarsa.
- Server hanya meneruskan signaling (offer/answer/ICE) dan menyimpan nama
  room + jumlah orang. Room telepon berkode acak dan tidak tampil di daftar
  room aktif.
- Mic hanya menyala saat Open Mic dinyalakan pengguna.

## Struktur repo

```
app/                  Sumber aplikasi Android (satu MainActivity)
worker/
  web.html            Versi web (satu halaman, tanpa aset eksternal)
  worker.js           Cloudflare Worker: signaling + registry + halaman web
  build-web.py        Menyematkan web.html ke worker.js
  test-runtime.mjs    Uji runtime Worker jalur asli
  test-radio.mjs      Uji mode Radio PTT satu-TX
build-manual.sh       Build APK tanpa Gradle
keep-rules.pro        Aturan R8 (kelas JNI tidak boleh dibuang)
test-dex.py           Audit kelas dex yang dirujuk harus terdefinisi
test-native-classes.py Audit kelas yang dicari native harus ada di dex
```

## Build Android

Butuh Android SDK (build-tools 34), JDK 17, dan dependensi di `deps/`
(WebRTC Android AAR, OkHttp, Okio, Kotlin stdlib — tidak ikut repo karena
besar). Lalu:

```bash
./build-manual.sh
python3 test-dex.py VoiceChat-v2.0.2-arm64-v8a.apk
python3 test-native-classes.py VoiceChat-v2.0.2-arm64-v8a.apk
```

APK arm64-v8a saja, sekitar 5,9 MB. Keystore penandatangan dibuat lokal di
`.secret/` (tidak ikut repo).

> Catatan R8: `keep-rules.pro` wajib menjaga `org.webrtc.**` **dan**
> `org.jni_zero.**`. Native mencari `org/jni_zero/JniInit` saat
> `JNI_OnLoad`; membuangnya membuat aplikasi crash saat dibuka (v2.0.1).

## Deploy web + server

```bash
python3 worker/build-web.py   # sematkan web.html terbaru ke worker.js
# unggah worker/worker.js sebagai Worker "voicechat-signaling"
# dengan binding Durable Object REGISTRY (RegistryDO) dan ROOMS (RoomDO),
# secret TOKEN_SECRET, dan domain voice.hozinking.my.id.
VC_BASE=https://voice.hozinking.my.id node worker/test-runtime.mjs
```

## Batas jujur

- Belum ada server TURN, jadi sebagian jaringan NAT ketat bisa gagal
  menyambungkan suara; aplikasi menampilkan sebabnya di status.
- Room mesh dibatasi 12 orang agar suara tetap ringan.
