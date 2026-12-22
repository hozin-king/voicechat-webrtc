# Voice Chat v2.0.4 — telepon, moderasi, reconnect, latensi

- Pengguna Online menampilkan diri sendiri bertanda "(kamu)", tanpa tombol
  Telepon untuk diri sendiri (web + APK).
- Telepon 1-1 diperbaiki: inisiator offer deterministik (uid lebih kecil),
  antrean ICE sampai remote description siap, transceiver audio selalu ada
  walau mic mati, dan audio remote memakai track langsung bila stream kosong.
- Report pengguna tersimpan di D1 `stopwatch-db`, tabel khusus
  `voicechat_reports`. Kick hanya pemilik room (peserta pertama) atau admin;
  yang di-kick benar-benar dikeluarkan dan tidak bisa masuk lagi selama
  30 menit. Admin bisa kick di room mana pun, membisukan/membunyikan
  pengguna, dan melihat daftar report. Tombol admin hanya tampil untuk admin.
- Auto-reconnect room/telepon dan lobby saat jaringan jelek/mati, jeda
  bertingkat 1–15 detik, token segar tiap sambung ulang.
- Latensi suara tampil ringkas di baris status room: ms + Bagus/Sedang/Jelek.
- Tombol dan UI ditata ulang: aksi sekunder tenang, baris membungkus rapi di
  HP, dua kolom di desktop, target sentuh minimal 44px.
- Teks footer lama dihapus dari web (APK memang tidak memilikinya).

Bukti: uji runtime live 25/25, uji identitas 9/9, uji admin 6/6,
audit dex + kelas native APK lulus. Suara dua perangkat asli dan
auto-reconnect di jaringan Kas belum terbukti di perangkat.
