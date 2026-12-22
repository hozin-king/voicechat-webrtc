const BASE="https://voice.hozinking.my.id"; let fail=0;
const check=(n,ok,x="")=>{console.log((ok?"PASS":"FAIL")+" "+n+" "+x); if(!ok)fail++};
// web: first visit legacy migration + cookie
let r=await fetch(BASE+"/identity",{method:"POST",headers:{"content-type":"application/json"},
 body:JSON.stringify({legacyUid:"web-lama123",legacyName:"Anonim PP2K",client:"web"})});
let j=await r.json(); const cookie=r.headers.get("set-cookie")||"";
check("identity terbit", !!j.id && j.username==="Anonim PP2K", JSON.stringify(j));
check("cookie HttpOnly+SameSite+umur panjang", /HttpOnly/.test(cookie)&&/SameSite=Lax/.test(cookie)&&/Max-Age=315360000/.test(cookie)&&/Secure/.test(cookie));
check("deviceId tidak bocor ke web", !j.deviceId);
const ck=cookie.split(";")[0];
// return visit same cookie -> same id/username
r=await fetch(BASE+"/identity",{method:"POST",headers:{"content-type":"application/json",cookie:ck},
 body:JSON.stringify({legacyName:"Nama Lain",client:"web"})});
let j2=await r.json();
check("kembali: ID+username sama", j2.id===j.id && j2.username==="Anonim PP2K", JSON.stringify(j2));
// rename
r=await fetch(BASE+"/identity/username",{method:"POST",headers:{"content-type":"application/json",cookie:ck},
 body:JSON.stringify({username:"Kas Uji"})});
let j3=await r.json();
check("ganti nama tersimpan", j3.username==="Kas Uji" && j3.id===j.id);
r=await fetch(BASE+"/identity",{method:"POST",headers:{"content-type":"application/json",cookie:ck},body:"{}"});
let j4=await r.json();
check("nama baru tampil saat kembali", j4.username==="Kas Uji" && j4.id===j.id);
// token authoritative from cookie despite bogus uid/name
r=await fetch(BASE+"/token",{method:"POST",headers:{"content-type":"application/json",cookie:ck},
 body:JSON.stringify({uid:"palsu",name:"Palsu"})});
let tj=await r.json();
const payload=JSON.parse(Buffer.from(tj.token.split(".")[0],"base64url").toString());
check("token memakai identitas D1", payload.uid===j.id && payload.name==="Kas Uji", JSON.stringify(payload));
// APK deviceId flow
const dev=crypto.randomUUID();
r=await fetch(BASE+"/identity",{method:"POST",headers:{"content-type":"application/json"},
 body:JSON.stringify({deviceId:dev,legacyName:"Pengguna APK",client:"apk"})});
let aj=await r.json();
check("APK identity+deviceId kembali", !!aj.id && aj.deviceId===dev && aj.username==="Pengguna APK");
r=await fetch(BASE+"/identity",{method:"POST",headers:{"content-type":"application/json"},
 body:JSON.stringify({deviceId:dev,client:"apk"})});
let aj2=await r.json();
check("APK kembali ID sama", aj2.id===aj.id && aj2.username==="Pengguna APK");
console.log(fail?fail+" GAGAL":"SEMUA LULUS"); process.exit(fail?1:0);
