#!/usr/bin/env python3
"""Audit dex Voice Chat: kelas yang dirujuk dari paket aplikasi/dependensi
harus terdefinisi di dex (pelajaran crash buka aplikasi Kepret/Player)."""
import struct, sys, zipfile

apk = sys.argv[1]
zf = zipfile.ZipFile(apk)
dexes = [zf.read(n) for n in zf.namelist() if n.startswith('classes') and n.endswith('.dex')]
types, defined = set(), set()
for data in dexes:
    u32 = lambda o: struct.unpack_from('<I', data, o)[0]
    sids, soff, tids, toff, cdef, coff = u32(56), u32(60), u32(64), u32(68), u32(96), u32(100)
    strings = []
    for i in range(sids):
        p = u32(soff + 4 * i)
        while data[p] & 0x80:
            p += 1
        p += 1
        strings.append(data[p:data.index(b'\0', p)].decode('utf-8', 'replace'))
    local = [strings[u32(toff + 4 * i)] for i in range(tids)]
    types.update(local)
    defined.update(local[u32(coff + 32 * i)] for i in range(cdef))

prefixes = ('Lid/hozinking/', 'Lorg/webrtc/', 'Lorg/jni_zero/', 'Lokhttp3/', 'Lokio/', 'Lkotlin/')
missing = sorted(t for t in types if t.startswith(prefixes) and t not in defined)
required = [
    'Lid/hozinking/voicechat/MainActivity;',
    'Lorg/webrtc/PeerConnectionFactory;',
    'Lorg/jni_zero/JniInit;',
    'Lokhttp3/OkHttpClient;',
]
for r in required:
    if r not in defined:
        missing.append('WAJIB HILANG: ' + r)
if missing:
    print('FAIL kelas dirujuk tapi tidak ada di dex:')
    for t in missing:
        print(' ', t)
    sys.exit(1)
print(f'PASS {apk}: {len(defined)} kelas terdefinisi, tidak ada kelas aplikasi/dependensi hilang')
