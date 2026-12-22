# Voice Chat v2.0.3 — identitas anonim persisten

- ID anonim (`vc-xxxxxx`) dan username disimpan di database Cloudflare D1
  `stopwatch-db`, tabel khusus `voicechat_identities` (tabel lama tidak disentuh).
- Web: ID perangkat UUID acak di cookie persisten HttpOnly + Secure +
  SameSite=Lax, umur 10 tahun. Username bisa diganti lewat tombol
  "Ganti nama" dan tampil sama saat kembali.
- APK: ID perangkat UUID tersimpan lokal, username diganti dari ketuk nama
  dan tersimpan di server.
- Di D1 hanya hash HMAC ID perangkat yang disimpan; secret tetap hanya di
  Worker. Pengguna lama termigrasi: nama lama dipertahankan.
- Tanpa fingerprint invasif; menghapus cookie/data aplikasi membuat identitas baru.
