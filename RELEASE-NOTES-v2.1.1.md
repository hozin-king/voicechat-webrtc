# Voice Chat WebRTC v2.1.1 — PTT tanpa delay buka mic

Perbaikan delay saat menahan tombol PTT di mode Radio (web saja, APK tidak berubah).

## Penyebab

Versi sebelumnya membuka mic dari nol pada setiap tekanan PTT: `getUserMedia` dulu,
baru minta izin TX ke server, lalu memasang track ke peer. Izin TX server sendiri
terukur ±68 ms; sisanya adalah waktu browser/HP menyalakan mic berulang kali.

## Perbaikan

- Mic disiapkan sekali saat masuk frekuensi, track mati (`enabled=false`) sampai
  server memberi TX, jadi tidak ada suara terkirim sebelum giliran.
- Menekan PTT langsung meminta TX ke server: tanpa `getUserMedia` dan tanpa
  renegosiasi WebRTC tiap tekan. Track sudah terpasang ke semua peer sejak awal.
- Lepas PTT langsung mematikan track dan melepas TX; keluar frekuensi
  menghentikan track mic sungguhan.
- AudioContext dipakai ulang selama sesi radio (tidak dibuat/ditutup tiap tekan).
- Indikator TX menampilkan waktu tekan→TX aktif dalam ms.
- Halaman tidak lagi di-cache 5 menit (`cache-control: no-cache`), jadi
  perbaikan langsung sampai ke browser.

Catatan privasi: selama berada di frekuensi radio, mic disiapkan sehingga
indikator mic browser/HP bisa menyala, tetapi audio hanya terkirim selama TX.
Keluar dari frekuensi mematikan mic sungguhan.

## Bukti

- Deploy Worker `voicechat-signaling` sukses 25 Des 2026 21:27 WIB, binding
  lama dipertahankan, cache halaman lama dibersihkan.
- Tes live radio 10/10 lulus, regresi runtime 25/25 lulus.
- Izin TX server terukur 67–69 ms dari VM uji.
- Belum terbukti: suara dan rasa delay dua perangkat nyata di HP Kas.
