# Voice Chat v2.0.5 — real-time tanpa refresh

- Room Aktif, Pengguna Online, ganti nama, status mic/bicara, dan report
  admin berubah langsung lewat push WebSocket dari server. Polling daftar
  room 8 detik di web dihapus; APK tidak perlu tombol Segarkan lagi
  (tetap ada sebagai cadangan).
- Pengguna Online: terbaru di atas, satu baris per ID anonim (dedupe sesi
  perangkat yang sama), tampil maksimal 30 + keterangan sisanya.
- Report baru langsung masuk ke panel/dialog admin yang sedang terbuka;
  hanya admin yang menerima push report.
- Halaman web kini `no-cache` supaya kode terbaru selalu termuat.

Bukti: uji dua klien live `worker/test-realtime.mjs` 15/15 lulus
(termasuk push report ke admin sementara yang lalu dibersihkan dari D1),
regresi `worker/test-runtime.mjs` 25/25 lulus. Audit dex + kelas native
APK lulus. Belum terbukti di perangkat Kas.
