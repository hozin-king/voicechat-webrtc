# Voice Chat v2.0.2

- Perbaikan crash saat buka aplikasi di v2.0.1: R8 membuang kelas
  `org.jni_zero.JniInit` yang dicari native saat `JNI_OnLoad`.
  `keep-rules.pro` kini menjaga `org.jni_zero.**` juga, dan audit baru
  `test-native-classes.py` memastikan semua kelas yang disebut lib native
  ada di dex (merah di v2.0.1, hijau di v2.0.2).
- Open Mic dimatikan kini menghentikan track mic sungguhan (web dan APK),
  jadi indikator mic hijau di HP ikut hilang. Menyalakan lagi mengambil
  track baru dan memasangnya ke peer tanpa negosiasi ulang.
- Keluar room juga melepas mic.
- APK 5.939.815 byte, arm64-v8a, tanda tangan sama dengan versi sebelumnya
  (bisa upgrade). Belum terbukti di perangkat.
