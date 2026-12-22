#!/usr/bin/env python3
"""Audit: setiap kelas Java yang namanya tertanam di lib native (dicari JNI
saat JNI_OnLoad / registrasi native) harus terdefinisi di dex APK.
Pelajaran crash v2.0.1: R8 membuang org.jni_zero.JniInit karena keep rules
hanya menjaga org.webrtc, padahal native mencarinya."""
import re, struct, sys, zipfile

apk = sys.argv[1]
zf = zipfile.ZipFile(apk)

defined = set()
for n in zf.namelist():
    if n.startswith('classes') and n.endswith('.dex'):
        data = zf.read(n)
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
        defined.update(local[u32(coff + 32 * i)] for i in range(cdef))

needed = set()
for n in zf.namelist():
    if n.startswith('lib/') and n.endswith('.so'):
        blob = zf.read(n)
        for m in re.finditer(rb'org/(?:webrtc|jni_zero)/[A-Za-z0-9_$]+(?:/[A-Za-z0-9_$]+)*', blob):
            needed.add('L' + m.group(0).decode() + ';')

missing = sorted(c for c in needed if c not in defined)
print(f'{apk}: {len(needed)} kelas disebut native, {len(defined)} terdefinisi di dex')
if missing:
    print('FAIL kelas dicari native tapi tidak ada di dex:')
    for c in missing:
        print(' ', c)
    sys.exit(1)
print('PASS semua kelas yang dicari native ada di dex')
