// Voice Chat signaling + registry. Secret penandatangan token hanya di
// env.TOKEN_SECRET (secret Worker), tidak pernah ada di APK.
const TOKEN_TTL = 600; // detik
const MAX_PEERS = 12;
const MAX_MSG = 64 * 1024;
const PAGE = "<!doctype html>\n<html lang=\"id\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\">\n<meta name=\"color-scheme\" content=\"light dark\">\n<title>Voice Chat</title>\n<meta name=\"description\" content=\"Voice chat anonim: gabung random, room paling ramai, atau buat room sendiri.\">\n<style>\n:root{--bg:#f7f3ec;--card:#fffdf8;--ink:#1d2422;--muted:#68736e;--line:#e3dccd;--accent:#0f766e;--accent-ink:#fff;--danger:#b3261e;--skel:#e9e2d2;--skel2:#f2ecdd}\nhtml[data-theme=dark]{--bg:#14161a;--card:#1e2126;--ink:#ece7dd;--muted:#9aa3ab;--line:#2e333b;--accent:#2dd4bf;--accent-ink:#06231f;--danger:#f28b82;--skel:#262b32;--skel2:#30363f}\n*{box-sizing:border-box}\nbody{margin:0;background:var(--bg);color:var(--ink);font:16px/1.45 system-ui,-apple-system,\"Segoe UI\",Roboto,sans-serif;-webkit-tap-highlight-color:transparent}\n.wrap{max-width:960px;margin:0 auto;padding:20px 16px 96px}\nheader{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:8px 0 4px}\n.headbtns{display:flex;gap:8px;flex-wrap:wrap;margin-left:auto}\nh1{font-size:28px;margin:0;letter-spacing:-.02em}\n.sub{color:var(--muted);margin:2px 0 18px;font-size:14px}\nbutton{font:inherit;cursor:pointer;border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:12px;padding:12px 16px;min-height:48px}\nbutton:active{transform:translateY(1px)}\nbutton.primary{background:var(--accent);border-color:var(--accent);color:var(--accent-ink);font-weight:650}\nbutton.danger{background:var(--danger);border-color:var(--danger);color:#fff}\nhtml[data-theme=dark] button.danger{color:#2b0d0b}\nbutton:disabled{opacity:.55;cursor:default}\n.theme{padding:8px 14px;min-height:40px;border-radius:999px;font-size:14px}\n.actions{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px}\n.actions .primary{grid-column:1/-1;font-size:17px;padding:16px}\n.grid{display:grid;grid-template-columns:1fr;gap:14px}\n@media(min-width:760px){.grid{grid-template-columns:1fr 1fr}.wrap{padding-top:32px}h1{font-size:34px}}\n.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px}\n.card h2{font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin:0 0 10px}\n.row{display:flex;align-items:center;gap:8px 10px;flex-wrap:wrap;padding:10px 0;border-top:1px solid var(--line)}\n.row .acts{display:flex;gap:6px;flex-wrap:wrap;margin-left:auto}\n.row .acts button{min-height:44px;padding:8px 12px;font-size:14px}\nbutton.ghost{border-color:transparent;background:transparent;color:var(--muted)}\nbutton.danger-ghost{border-color:transparent;background:transparent;color:var(--danger)}\n@media(max-width:600px){.row .acts{width:100%;margin-left:20px}}\n.row:first-of-type{border-top:0}\n.row .grow{flex:1;min-width:0}\n.row .name{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.row .meta{color:var(--muted);font-size:13px}\n.row button{padding:8px 14px;min-height:40px}\n.dot{width:10px;height:10px;border-radius:50%;background:var(--line);flex:none}\n.dot.on{background:var(--accent)}\n.empty{color:var(--muted);font-size:14px;padding:6px 0}\n.skel{border-radius:10px;background:linear-gradient(90deg,var(--skel),var(--skel2),var(--skel));background-size:200% 100%;animation:sh 1.2s infinite;height:44px;margin:8px 0}\n@keyframes sh{to{background-position:-200% 0}}\n@media(prefers-reduced-motion:reduce){.skel{animation:none}}\n#status{color:var(--muted);font-size:14px;margin-top:14px;min-height:20px}\n.hidden{display:none!important}\n.roomhead h2{font-size:24px;text-transform:none;letter-spacing:0;color:var(--ink);margin:0}\n.controls{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-top:14px}\n@media(max-width:759px){.controls{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));margin:0}\n.controls button{box-shadow:0 4px 18px rgba(0,0,0,.18)}}\n.callbar{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));background:var(--card);border:1px solid var(--line);border-radius:16px;padding:14px;display:flex;gap:10px;align-items:center;box-shadow:0 8px 28px rgba(0,0,0,.22);max-width:560px;margin:0 auto}\n.callbar .grow{flex:1}\n/* Mode Radio PTT: panel perangkat radio, angka frekuensi monospace karena\n   ini pembacaan alat, bukan hiasan. Warna TX merah hanya untuk status kirim. */\n.radioform{display:grid;grid-template-columns:1fr 110px;gap:10px}\n.radioform select,.radioform input{font:inherit;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:12px;min-height:48px;width:100%}\n.radioform .primary{grid-column:1/-1}\n.freq{font:700 34px/1.1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.02em}\n.freq small{font-size:14px;color:var(--muted);font-weight:600}\n.lamps{display:flex;gap:14px;flex-wrap:wrap;margin:10px 0;font:700 13px ui-monospace,Menlo,monospace}\n.lamp{color:var(--muted)}\n.lamp i{display:inline-block;width:11px;height:11px;border-radius:50%;background:var(--line);margin-right:6px;vertical-align:-1px}\n.lamp.txon{color:var(--danger)}.lamp.txon i{background:var(--danger)}\n.lamp.rxon{color:var(--accent)}.lamp.rxon i{background:var(--accent)}\n#spec{width:100%;height:72px;display:block;background:var(--bg);border:1px solid var(--line);border-radius:10px}\n.smeter{height:10px;background:var(--bg);border:1px solid var(--line);border-radius:5px;overflow:hidden;margin:8px 0 2px}\n.smeter div{height:100%;width:0;background:var(--accent)}\n.slabels{display:flex;justify-content:space-between;color:var(--muted);font:11px ui-monospace,Menlo,monospace}\n#pttBtn{width:100%;min-height:96px;margin-top:14px;font-size:20px;font-weight:750;border-radius:16px;touch-action:none;user-select:none;-webkit-user-select:none}\n#pttBtn.tx{background:var(--danger);border-color:var(--danger);color:#fff}\n.sig{display:inline-block;width:64px;height:8px;background:var(--bg);border:1px solid var(--line);border-radius:4px;overflow:hidden;vertical-align:middle}\n.sig div{height:100%;width:0;background:var(--accent)}\n</style>\n<script>\n(function(){var t=null;try{t=localStorage.getItem(\"vc-theme\")}catch(e){}\nif(!t)t=matchMedia(\"(prefers-color-scheme: dark)\").matches?\"dark\":\"light\";\ndocument.documentElement.dataset.theme=t})();\n</script>\n</head>\n<body>\n<div class=\"wrap\">\n<header>\n<div><h1>Voice Chat</h1><p class=\"sub\" id=\"me\">Menyiapkan nama anonim\u2026</p></div>\n<div class=\"headbtns\"><button class=\"theme hidden\" id=\"adminBtn\" type=\"button\">Report</button><button class=\"theme\" id=\"nameBtn\" type=\"button\">Ganti nama</button><button class=\"theme\" id=\"themeBtn\" type=\"button\">Mode gelap</button></div>\n</header>\n\n<main id=\"home\">\n<div class=\"actions\">\n<button class=\"primary\" id=\"randomBtn\" type=\"button\">Gabung Random</button>\n<button id=\"busiestBtn\" type=\"button\">Room Paling Ramai</button>\n<button id=\"createBtn\" type=\"button\">Buat Room</button>\n</div>\n<section class=\"card\" style=\"margin-bottom:14px\"><h2>Radio PTT</h2>\n<div class=\"radioform\">\n<select id=\"freqSel\" aria-label=\"Frekuensi\">\n<option value=\"3500000|80m|LSB\">3.500.000 MHz \u00b7 80m LSB</option>\n<option value=\"7070000|40m|LSB\" selected>7.070.000 MHz \u00b7 40m LSB</option>\n<option value=\"14200000|20m|USB\">14.200.000 MHz \u00b7 20m USB</option>\n<option value=\"21300000|15m|USB\">21.300.000 MHz \u00b7 15m USB</option>\n<option value=\"28500000|10m|USB\">28.500.000 MHz \u00b7 10m USB</option>\n<option value=\"145500000|2m|FM\">145.500.000 MHz \u00b7 2m FM</option>\n<option value=\"433500000|70cm|FM\">433.500.000 MHz \u00b7 70cm FM</option>\n</select>\n<input id=\"tgInput\" inputmode=\"numeric\" value=\"1\" aria-label=\"Talkgroup\" placeholder=\"TG\">\n<button class=\"primary\" id=\"radioBtn\" type=\"button\">Masuk Frekuensi</button>\n</div>\n<p class=\"empty\" id=\"callsignLine\">Callsign dibuat dari ID anonimmu. Tekan dan tahan PTT untuk bicara, satu orang dalam satu waktu.</p>\n</section>\n<div class=\"grid\">\n<section class=\"card\"><h2>Room Aktif</h2><div id=\"rooms\"><div class=\"skel\"></div><div class=\"skel\"></div><div class=\"skel\"></div></div></section>\n<section class=\"card\"><h2>Pengguna Online</h2><div id=\"online\"><div class=\"skel\"></div><div class=\"skel\"></div><div class=\"skel\"></div></div></section>\n</div>\n<section class=\"card hidden\" id=\"adminPanel\" style=\"margin-top:14px\"><h2>Report Pengguna</h2><div id=\"reports\"><p class=\"empty\">Memuat\u2026</p></div></section>\n</main>\n\n<main id=\"roomView\" class=\"hidden\">\n<section class=\"card roomhead\">\n<h2 id=\"roomTitle\">Room</h2>\n<p class=\"sub\" id=\"roomSub\">Menghubungkan\u2026</p>\n<div id=\"radioPanel\" class=\"hidden\">\n<div class=\"freq\" id=\"freqRead\">7.070.000 <small>MHz \u00b7 40m LSB \u00b7 TG 1</small></div>\n<div class=\"lamps\"><span class=\"lamp\" id=\"lampTx\"><i></i>TX</span><span class=\"lamp\" id=\"lampRx\"><i></i>RX</span><span class=\"lamp\" id=\"lampQrv\"><i></i>QRV</span><span class=\"lamp\" id=\"txWho\"></span></div>\n<canvas id=\"spec\" width=\"640\" height=\"144\" aria-label=\"Spektrum audio\"></canvas>\n<div class=\"smeter\"><div id=\"sFill\"></div></div>\n<div class=\"slabels\"><span>S0</span><span>S3</span><span>S5</span><span>S7</span><span>S9</span><span>+20</span></div>\n<button id=\"pttBtn\" type=\"button\">TEKAN &amp; TAHAN UNTUK BICARA</button>\n</div>\n<h2 style=\"margin-top:14px\">Terhubung</h2>\n<div id=\"peers\"><div class=\"skel\"></div><div class=\"skel\"></div></div>\n</section>\n<div class=\"controls\">\n<button id=\"micBtn\" type=\"button\">Open Mic: Mati</button>\n<button id=\"hearBtn\" type=\"button\">Dengar: Nyala</button>\n<button class=\"danger\" id=\"leaveBtn\" type=\"button\">Keluar</button>\n</div>\n</main>\n\n<p id=\"status\" role=\"status\"></p>\n</div>\n\n<div id=\"callBar\" class=\"callbar hidden\">\n<div class=\"grow\"><strong id=\"callWho\">Panggilan masuk</strong><div class=\"meta\" id=\"callMeta\" style=\"color:var(--muted);font-size:13px\">Telepon 1 lawan 1</div></div>\n<button class=\"primary\" id=\"acceptBtn\" type=\"button\">Terima</button>\n<button id=\"rejectBtn\" type=\"button\">Tolak</button>\n</div>\n\n<script>\n\"use strict\";\nvar $=function(id){return document.getElementById(id)};\nfunction esc(s){return String(s).replace(/[&<>\"']/g,function(c){return{\"&\":\"&amp;\",\"<\":\"&lt;\",\">\":\"&gt;\",'\"':\"&quot;\",\"'\":\"&#39;\"}[c]})}\nfunction rand(n){var a=\"ABCDEFGHJKMNPQRSTUVWXYZ23456789\",s=\"\";var b=new Uint8Array(n);crypto.getRandomValues(b);for(var i=0;i<n;i++)s+=a[b[i]%a.length];return s}\nvar legacyUid=localStorage.getItem(\"vc-uid\");\nvar uid=localStorage.getItem(\"vc-anon-id\")||legacyUid||(\"web-\"+rand(10).toLowerCase());\nvar isAdmin=false;\nvar myName=localStorage.getItem(\"vc-name\");if(!myName){myName=\"Anonim \"+rand(4);localStorage.setItem(\"vc-name\",myName)}\nfunction showMe(){$(\"me\").textContent=\"Kamu: \"+myName+\" \u00b7 ID \"+uid+\" \u00b7 anonim, tanpa akun\"}\nshowMe();\n/* Identitas anonim persisten: ID perangkat ada di cookie HttpOnly server,\n   username + ID anonim disimpan di database Cloudflare (D1). */\nfunction initIdentity(){\nreturn fetch(\"/identity\",{method:\"POST\",credentials:\"same-origin\",headers:{\"content-type\":\"application/json\"},\nbody:JSON.stringify({legacyUid:legacyUid,legacyName:myName,client:\"web\"})})\n.then(function(r){return r.json()}).then(function(j){\nif(j.id){uid=j.id;myName=j.username;isAdmin=!!j.admin;$(\"adminBtn\").classList.toggle(\"hidden\",!isAdmin);\ntry{localStorage.setItem(\"vc-anon-id\",uid);localStorage.setItem(\"vc-name\",myName)}catch(e){}\nshowMe();showCallsign()}\n}).catch(function(){});\n}\n$(\"nameBtn\").onclick=function(){\nvar n=prompt(\"Nama tampilan\",myName);if(n===null)return;n=n.trim().slice(0,32);if(!n)return;\nfetch(\"/identity/username\",{method:\"POST\",credentials:\"same-origin\",headers:{\"content-type\":\"application/json\"},\nbody:JSON.stringify({username:n})}).then(function(r){return r.json()}).then(function(j){\nif(j.username){myName=j.username;try{localStorage.setItem(\"vc-name\",myName)}catch(e){}\nshowMe();renderOnline();showCallsign();token=null;status(\"Nama tersimpan: \"+myName)}\nelse status(\"Nama gagal disimpan.\");\n}).catch(function(){status(\"Nama gagal disimpan.\")});\n};\nfunction status(t){$(\"status\").textContent=t||\"\"}\n\n/* tema */\nfunction themeLabel(){$(\"themeBtn\").textContent=document.documentElement.dataset.theme===\"dark\"?\"Mode terang\":\"Mode gelap\"}\nthemeLabel();\n$(\"themeBtn\").onclick=function(){var t=document.documentElement.dataset.theme===\"dark\"?\"light\":\"dark\";\ndocument.documentElement.dataset.theme=t;try{localStorage.setItem(\"vc-theme\",t)}catch(e){}themeLabel()};\n\n/* token singkat dari server */\nvar token=null,tokenExp=0;\nfunction getToken(){\nif(token&&Date.now()/1000<tokenExp-30)return Promise.resolve(token);\nreturn fetch(\"/token\",{method:\"POST\",headers:{\"content-type\":\"application/json\"},\nbody:JSON.stringify({uid:uid,name:myName})}).then(function(r){return r.json()}).then(function(j){\nif(!j.token)throw new Error(\"token gagal\");token=j.token;tokenExp=j.exp;return token});\n}\nfunction wsUrl(room,rname,tok){return (location.protocol===\"https:\"?\"wss://\":\"ws://\")+location.host+\n\"/ws?room=\"+encodeURIComponent(room)+\"&token=\"+encodeURIComponent(tok)+\n(rname?\"&rname=\"+encodeURIComponent(rname):\"\")}\n\n/* ---------- lobby: presence + telepon 1-1 ---------- */\nvar lobby=null,online={},onlineOrder=[],pendingCall=null,lobbyGen=0,onlineReady=false,lobbyKicked=false,lobbyAttempt=0;\nvar ONLINE_MAX=30;\nfunction touchOnline(id,name){online[id]=name;onlineOrder=onlineOrder.filter(function(x){return x!==id});onlineOrder.unshift(id)}\nfunction connectLobby(){\nvar gen=++lobbyGen;\ngetToken().then(function(tok){\nif(gen!==lobbyGen||lobbyKicked)return;\nvar ws=new WebSocket(wsUrl(\"lobby\",null,tok));lobby=ws;\nws.onmessage=function(e){if(gen!==lobbyGen)return;var m;try{m=JSON.parse(e.data)}catch(x){return}\nif(m.type===\"welcome\"){online={};onlineOrder=[];onlineReady=true;lobbyAttempt=0;(m.peers||[]).slice().reverse().forEach(function(p){if(p.uid!==uid)touchOnline(p.uid,p.name)});renderOnline();if(m.rooms)renderRooms(m.rooms)}\nelse if(m.type===\"peer-join\"){if(m.uid!==uid){touchOnline(m.uid,m.name);renderOnline()}}\nelse if(m.type===\"peer-update\"){if(m.uid!==uid&&online[m.uid]!==undefined){touchOnline(m.uid,m.name);renderOnline()}}\nelse if(m.type===\"rooms\"){renderRooms(m.rooms||[])}\nelse if(m.type===\"report-new\"){onReportNew(m.report)}\nelse if(m.type===\"peer-leave\"){delete online[m.uid];onlineOrder=onlineOrder.filter(function(x){return x!==m.uid});renderOnline()}\nelse if(m.type===\"kicked\"){lobbyKicked=true;onlineReady=false;status(\"Kamu dikeluarkan oleh admin.\");try{ws.close()}catch(x){}}\nelse if(m.type===\"call-invite\"){pendingCall={from:m.from,fromName:m.fromName||\"Pengguna\",room:m.room};\n$(\"callWho\").textContent=\"Panggilan dari \"+pendingCall.fromName;$(\"callBar\").classList.remove(\"hidden\")}\nelse if(m.type===\"call-accept\"){status(\"Panggilan diterima.\");joinRoom(m.room,\"Telepon dengan \"+(m.fromName||\"Pengguna\"))}\nelse if(m.type===\"call-reject\"){status(\"Panggilan ditolak.\")}};\nws.onclose=function(e){if(gen!==lobbyGen||lobbyKicked)return;\nif(e&&e.reason===\"replaced\")return; /* tab lain dengan identitas sama mengambil alih */\nvar delay=Math.min(15000,1000*Math.pow(2,Math.min(lobbyAttempt++,4)));\nsetTimeout(function(){if(gen===lobbyGen)connectLobby()},delay)};\n}).catch(function(){var delay=Math.min(15000,1000*Math.pow(2,Math.min(lobbyAttempt++,4)));\nsetTimeout(function(){if(gen===lobbyGen)connectLobby()},delay)});\n}\nfunction sendLobby(o){try{if(lobby&&lobby.readyState===1)lobby.send(JSON.stringify(o))}catch(e){}}\nfunction reportUser(targetId,targetName,roomId){\nvar reason=prompt(\"Laporkan \"+targetName+\". Alasan (boleh kosong):\",\"\");if(reason===null)return;\ngetToken().then(function(tok){\nreturn fetch(\"/report\",{method:\"POST\",headers:{\"content-type\":\"application/json\"},\nbody:JSON.stringify({token:tok,targetUid:targetId,targetName:targetName,room:roomId||\"\",reason:reason.slice(0,200)})});\n}).then(function(r){return r.json()}).then(function(j){\nstatus(j.ok?\"Report terkirim. Terima kasih.\":\"Report gagal terkirim.\");\n}).catch(function(){status(\"Report gagal terkirim.\")});\n}\nfunction renderOnline(){\nif(!onlineReady)return;\n/* Terbaru di atas, satu baris per ID anonim, dibatasi supaya tidak ramai. */\nvar seen={},allIds=onlineOrder.filter(function(id){\nif(id===uid||seen[id]||online[id]===undefined)return false;seen[id]=1;return true});\nvar ids=allIds.slice(0,ONLINE_MAX);\nvar html='<div class=\"row\"><span class=\"dot on\"></span><div class=\"grow\"><div class=\"name\">'+esc(myName)+\n' (kamu)</div><div class=\"meta\">Online</div></div></div>';\nhtml+=ids.map(function(id){\nreturn '<div class=\"row\"><span class=\"dot on\"></span><div class=\"grow\"><div class=\"name\">'+esc(online[id])+\n'</div><div class=\"meta\">Online</div></div><div class=\"acts\"><button type=\"button\" class=\"ghost\" data-report=\"'+esc(id)+'\">Laporkan</button>'+\n(isAdmin?'<button type=\"button\" class=\"danger-ghost\" data-kick-online=\"'+esc(id)+'\">Keluarkan</button>':'')+\n'<button type=\"button\" data-call=\"'+esc(id)+'\">Telepon</button></div></div>'}).join(\"\");\nif(allIds.length>ids.length)html+='<p class=\"empty\">+'+(allIds.length-ids.length)+' pengguna lain online</p>';\n$(\"online\").innerHTML=html;\nArray.prototype.forEach.call($(\"online\").querySelectorAll(\"[data-call]\"),function(b){\nb.onclick=function(){var room=\"call-\"+rand(12).toLowerCase();\nsendLobby({type:\"call-invite\",to:b.dataset.call,room:room});status(\"Memanggil \"+online[b.dataset.call]+\"\u2026\")}});\nArray.prototype.forEach.call($(\"online\").querySelectorAll(\"[data-report]\"),function(b){\nb.onclick=function(){reportUser(b.dataset.report,online[b.dataset.report],\"lobby\")}});\nArray.prototype.forEach.call($(\"online\").querySelectorAll(\"[data-kick-online]\"),function(b){\nb.onclick=function(){if(confirm(\"Keluarkan \"+online[b.dataset.kickOnline]+\"?\"))\nsendLobby({type:\"kick\",to:b.dataset.kickOnline})}});\n}\nfunction reportRow(r){\nreturn '<div class=\"row\"><div class=\"grow\"><div class=\"name\">'+esc(r.target_name||r.target_id)+\n'</div><div class=\"meta\">dari '+esc(r.reporter_name||r.reporter_id)+' \u00b7 '+esc(r.room||\"-\")+\n(r.reason?' \u00b7 '+esc(r.reason):'')+'</div></div></div>'}\nfunction onReportNew(r){\nif(!isAdmin||!r)return;\nstatus(\"Report baru masuk.\");\nvar panel=$(\"adminPanel\");\nif(panel.classList.contains(\"hidden\"))return;\nvar box=$(\"reports\"),empty=box.querySelector(\".empty\");\nif(empty)box.innerHTML=\"\";\nbox.insertAdjacentHTML(\"afterbegin\",reportRow(r));\n}\n$(\"adminBtn\").onclick=function(){\nvar panel=$(\"adminPanel\");panel.classList.toggle(\"hidden\");\nif(panel.classList.contains(\"hidden\"))return;\n$(\"reports\").innerHTML='<div class=\"skel\"></div>';\ngetToken().then(function(tok){\nreturn fetch(\"/admin/reports\",{headers:{\"authorization\":\"Bearer \"+tok}});\n}).then(function(r){return r.json()}).then(function(j){\nif(!j.reports||!j.reports.length){$(\"reports\").innerHTML='<p class=\"empty\">Belum ada report.</p>';return}\n$(\"reports\").innerHTML=j.reports.map(reportRow).join(\"\");\n}).catch(function(){$(\"reports\").innerHTML='<p class=\"empty\">Report gagal dimuat.</p>'});\n};\n$(\"acceptBtn\").onclick=function(){if(!pendingCall)return;$(\"callBar\").classList.add(\"hidden\");\nsendLobby({type:\"call-accept\",to:pendingCall.from,room:pendingCall.room});\njoinRoom(pendingCall.room,\"Telepon dengan \"+pendingCall.fromName);pendingCall=null};\n$(\"rejectBtn\").onclick=function(){if(!pendingCall)return;$(\"callBar\").classList.add(\"hidden\");\nsendLobby({type:\"call-reject\",to:pendingCall.from,room:pendingCall.room});pendingCall=null};\n\n/* ---------- room aktif ---------- */\nvar roomsCache=[];\nfunction renderRooms(list){\nroomsCache=(list||[]).slice().sort(function(a,b){return b.count-a.count});\nif(!roomsCache.length){$(\"rooms\").innerHTML='<p class=\"empty\">Belum ada room yang terisi. Gabung Random akan membuat room baru.</p>';return}\n$(\"rooms\").innerHTML=roomsCache.map(function(r,i){\nreturn '<div class=\"row\"><span class=\"dot on\"></span><div class=\"grow\"><div class=\"name\">'+esc(r.name)+\n(i===0?' \u00b7 paling ramai':'')+'</div><div class=\"meta\">'+r.count+' orang</div></div>'+\n'<div class=\"acts\"><button type=\"button\" data-join=\"'+esc(r.id)+'\" data-name=\"'+esc(r.name)+'\">Gabung</button></div></div>'}).join(\"\");\nArray.prototype.forEach.call($(\"rooms\").querySelectorAll(\"[data-join]\"),function(b){\nb.onclick=function(){joinRoom(b.dataset.join,b.dataset.name)}});\n}\nfunction refreshRooms(){\nreturn fetch(\"/rooms\").then(function(r){return r.json()}).then(function(j){\nrenderRooms(j.rooms||[]);\n}).catch(function(){if(!roomsCache.length)$(\"rooms\").innerHTML='<p class=\"empty\">Daftar room gagal dimuat.</p>'});\n}\nfunction busiest(){return roomsCache.filter(function(r){return r.count<12})[0]||null}\n$(\"randomBtn\").onclick=function(){refreshRooms().then(function(){var r=busiest();\nif(r)joinRoom(r.id,r.name);else createRoom()})};\n$(\"busiestBtn\").onclick=function(){refreshRooms().then(function(){var r=busiest();\nif(r)joinRoom(r.id,r.name);else status(\"Belum ada room aktif. Buat room dulu, atau Gabung Random.\")})};\nfunction createRoom(){var code=rand(8);joinRoom(\"room-\"+code.toLowerCase(),\"Room \"+code)}\n$(\"createBtn\").onclick=createRoom;\n\n/* ---------- room + WebRTC mesh ---------- */\nvar roomWs=null,pcs={},senders={},peerNames={},speaking={},peerMic={},peerMuted={},iceQueue={},localStream=null,micOn=false,hearOn=true,inRoom=false,analyser=null,analyserSrc=null,audioCtx=null,speakTimer=null,micGen=0,roomGen=0,currentRoomId=null,roomOwner=null,selfMuted=false,roomAttempt=0,roomHeartbeat=null,latencyTimer=null,lastLatency=null,reconnecting=false;\nvar radioMode=false,radioInfo=null,txHolder=null,pttHeld=false,pttGranted=false,remoteAnalysers={},drawTimer=null,micPreparing=false,pttPressAt=0,lastPttMs=null;\nfunction callsign(id){var h=0;for(var i=0;i<id.length;i++)h=(h*31+id.charCodeAt(i))>>>0;var pre=[\"YB\",\"YC\",\"YD\",\"YE\",\"YF\",\"YG\"][h%6];var d=(h>>3)%10;var L=\"ABCDEFGHJKLMNPQRSTUVWXYZ\";return pre+d+L[(h>>6)%24]+L[(h>>11)%24]+L[(h>>16)%24]}\nfunction joinRoom(roomId,roomName,radio){\nif(inRoom&&currentRoomId===roomId)return;\nif(inRoom)leaveRoom(false);\nvar gen=++roomGen;\ninRoom=true;currentRoomId=roomId;roomOwner=null;selfMuted=false;peerMuted={};iceQueue={};\nradioMode=!!radio;radioInfo=radio||null;txHolder=null;pttHeld=false;pttGranted=false;\n$(\"radioPanel\").classList.toggle(\"hidden\",!radioMode);\n$(\"micBtn\").classList.toggle(\"hidden\",radioMode);\nif(radioMode){$(\"freqRead\").innerHTML=esc(radioInfo.label)+' <small>MHz \u00b7 '+esc(radioInfo.band)+' '+esc(radioInfo.mode)+' \u00b7 TG '+esc(radioInfo.tg)+'</small>';updateLamps();startDraw();prepareRadioMic()}\nroomAttempt=0;lastLatency=null;reconnecting=false;\n$(\"home\").classList.add(\"hidden\");$(\"roomView\").classList.remove(\"hidden\");\n$(\"roomTitle\").textContent=roomName;\n$(\"peers\").innerHTML='<div class=\"skel\"></div><div class=\"skel\"></div>';\nstatus(\"\");updateRoomSub();\nconnectRoom(gen,roomId,roomName);\n}\nfunction updateRoomSub(){\nif(!inRoom)return;\nvar t=reconnecting?\"Koneksi putus. Menyambung lagi otomatis\u2026\":\n\"Terhubung \u00b7 mic \"+(micOn?\"nyala\":\"mati\");\nif(!reconnecting&&lastLatency!==null){\nvar q=lastLatency<100?\"Bagus\":(lastLatency<250?\"Sedang\":\"Jelek\");\nt+=\" \u00b7 \"+Math.round(lastLatency)+\" ms \u00b7 \"+q}\n$(\"roomSub\").textContent=t;\n}\nfunction connectRoom(gen,roomId,roomName){\nif(roomAttempt>0)token=null; /* token segar tiap sambung ulang */\ngetToken().then(function(tok){\nif(gen!==roomGen||!inRoom)return;\nvar ws=new WebSocket(wsUrl(roomId,roomName,tok));roomWs=ws;\nws.onopen=function(){if(gen!==roomGen)return;roomAttempt=0;reconnecting=false;\nsendRoom({type:\"mic\",on:micOn});renderPeers();updateRoomSub();\nif(roomHeartbeat)clearInterval(roomHeartbeat);\nroomHeartbeat=setInterval(function(){sendRoom({type:\"mic\",on:micOn})},20000);\nstartLatencyPoll(gen)};\nws.onmessage=function(e){if(gen!==roomGen)return;var m;try{m=JSON.parse(e.data)}catch(x){return}onRoom(m)};\nws.onclose=function(e){if(gen!==roomGen||!inRoom)return;\nif(e&&(e.reason===\"replaced\"||e.reason===\"kicked\"))return;\nreconnecting=true;lastLatency=null;updateRoomSub();\npttHeld=false;pttGranted=false;txHolder=null;micOn=false;\nif(localStream)localStream.getAudioTracks().forEach(function(t){t.enabled=false});\nupdateLamps();\nObject.keys(pcs).forEach(closePeer);peerNames={};speaking={};peerMic={};\nvar delay=Math.min(15000,1000*Math.pow(2,Math.min(roomAttempt++,4)));\nsetTimeout(function(){if(gen===roomGen&&inRoom)connectRoom(gen,roomId,roomName)},delay)};\n}).catch(function(){if(gen!==roomGen||!inRoom)return;reconnecting=true;updateRoomSub();\nvar delay=Math.min(15000,1000*Math.pow(2,Math.min(roomAttempt++,4)));\nsetTimeout(function(){if(gen===roomGen&&inRoom)connectRoom(gen,roomId,roomName)},delay)});\n}\nfunction startLatencyPoll(gen){\nif(latencyTimer)clearInterval(latencyTimer);\nlatencyTimer=setInterval(function(){\nif(gen!==roomGen||!inRoom)return;\nvar ids=Object.keys(pcs);if(!ids.length){lastLatency=null;updateRoomSub();return}\nvar vals=[];\nids.forEach(function(id){\npcs[id].getStats().then(function(report){\nreport.forEach(function(st){\nif(st.type===\"candidate-pair\"&&(st.nominated||st.state===\"succeeded\")&&\ntypeof st.currentRoundTripTime===\"number\")vals.push(st.currentRoundTripTime*1000);\nelse if(st.type===\"remote-inbound-rtp\"&&typeof st.roundTripTime===\"number\")\nvals.push(st.roundTripTime*1000)});\nif(vals.length){lastLatency=vals.reduce(function(a,b){return a+b},0)/vals.length;updateRoomSub()}\n}).catch(function(){})});\n},2000);\n}\nfunction sendRoom(o){try{if(roomWs&&roomWs.readyState===1)roomWs.send(JSON.stringify(o))}catch(e){}}\nfunction flushIce(id){\nvar pc=pcs[id];if(!pc||!pc.remoteDescription)return;\nvar q=iceQueue[id]||[];iceQueue[id]=[];\nq.forEach(function(c){pc.addIceCandidate(c).catch(function(){})});\n}\nfunction onRoom(m){\nif(m.type===\"welcome\"){peerNames={};roomOwner=m.owner||null;peerMuted={};txHolder=m.tx||null;updateLamps();\n(m.muted||[]).forEach(function(id){peerMuted[id]=true});selfMuted=!!peerMuted[uid];\n(m.peers||[]).forEach(function(p){if(p.uid!==uid){peerNames[p.uid]=p.name;\n/* Inisiator deterministik: uid lebih kecil membuat offer, dari welcome\n   maupun peer-join, jadi tidak tergantung siapa masuk duluan. */\nif(uid<p.uid)makePeer(p.uid,true)}});renderPeers()}\nelse if(m.type===\"peer-join\"){if(m.uid===uid)return;peerNames[m.uid]=m.name;\nif(m.owner)roomOwner=m.owner;renderPeers();if(uid<m.uid)makePeer(m.uid,true)}\nelse if(m.type===\"peer-leave\"){delete peerNames[m.uid];delete speaking[m.uid];\ndelete peerMic[m.uid];delete peerMuted[m.uid];if(m.owner!==undefined)roomOwner=m.owner;\nclosePeer(m.uid);renderPeers()}\nelse if(m.type===\"offer\"){peerNames[m.from]=m.fromName||peerNames[m.from]||\"Pengguna\";\nvar pc=makePeer(m.from,false);\npc.setRemoteDescription({type:\"offer\",sdp:m.sdp}).then(function(){flushIce(m.from);return pc.createAnswer()})\n.then(function(a){return pc.setLocalDescription(a).then(function(){\nsendRoom({type:\"answer\",to:m.from,sdp:a.sdp})})}).catch(function(){});renderPeers()}\nelse if(m.type===\"answer\"){var p=pcs[m.from];if(p)p.setRemoteDescription({type:\"answer\",sdp:m.sdp})\n.then(function(){flushIce(m.from)}).catch(function(){})}\nelse if(m.type===\"ice\"){var q=pcs[m.from];\nvar cand={candidate:m.candidate,sdpMid:m.sdpMid,sdpMLineIndex:m.sdpMLineIndex};\nif(q&&q.remoteDescription)q.addIceCandidate(cand).catch(function(){});\nelse{(iceQueue[m.from]=iceQueue[m.from]||[]).push(cand)}}\nelse if(m.type===\"peer-update\"){if(peerNames[m.uid]!==undefined){peerNames[m.uid]=m.name;renderPeers()}}\nelse if(m.type===\"speaking\"){speaking[m.uid]=!!m.on;renderPeers()}\nelse if(m.type===\"mic\"){peerMic[m.uid]=!!m.on;renderPeers()}\nelse if(m.type===\"peer-muted\"){peerMuted[m.uid]=!!m.on;if(m.uid===uid)selfMuted=!!m.on;renderPeers()}\nelse if(m.type===\"muted\"){selfMuted=!!m.on;peerMuted[uid]=selfMuted;\nif(selfMuted){pttHeld=false;if(pttGranted){sendRoom({type:\"ptt-release\"});pttGranted=false}\nif(micOn)setMic(false);releaseMic()}\nelse if(radioMode)prepareRadioMic();\nstatus(selfMuted?\"Kamu dibisukan admin.\":\"Bisuan admin dicabut.\");renderPeers()}\nelse if(m.type===\"kicked\"){status(\"Kamu dikeluarkan dari room.\");leaveRoom(true)}\nelse if(m.type===\"ptt\"){var was=txHolder;txHolder=m.on?m.uid:null;\nif(m.on&&m.uid===uid&&pttHeld){pttGranted=true;\nif(localStream)localStream.getAudioTracks().forEach(function(t){t.enabled=true});\nmicOn=true;sendRoom({type:\"mic\",on:true});updateRoomSub();\nlastPttMs=pttPressAt?Math.round(performance.now()-pttPressAt):null;beep(880,90)}\nif(!m.on&&was&&was!==uid)beep(660,90);\nif(!m.on&&was===uid){pttGranted=false;micOn=false;\nif(localStream)localStream.getAudioTracks().forEach(function(t){t.enabled=false})}\nupdateLamps();renderPeers()}\nelse if(m.type===\"ptt-busy\"){beep(220,160);\nstatus(\"Frekuensi sedang dipakai \"+callsign(m.holder||\"\")+\". Tunggu giliran.\");\nif(pttHeld&&!pttGranted)pttHeld=false}\nelse if(m.type===\"error\"){status(m.message||\"Room penuh\");leaveRoom(true)}\n}\nfunction makePeer(id,initiator){\nif(pcs[id])return pcs[id];\nvar pc=new RTCPeerConnection({iceServers:[{urls:\"stun:stun.l.google.com:19302\"}]});\npcs[id]=pc;\nif(localStream)localStream.getAudioTracks().forEach(function(t){senders[id]=pc.addTrack(t,localStream)});\nelse{var tr=pc.addTransceiver(\"audio\",{direction:\"sendrecv\"});senders[id]=tr.sender}\npc.onicecandidate=function(e){if(e.candidate)sendRoom({type:\"ice\",to:id,candidate:e.candidate.candidate,\nsdpMid:e.candidate.sdpMid,sdpMLineIndex:e.candidate.sdpMLineIndex})};\npc.ontrack=function(e){var a=document.getElementById(\"audio-\"+CSS.escape(id));\nif(!a){a=document.createElement(\"audio\");a.id=\"audio-\"+id;a.autoplay=true;a.playsInline=true;document.body.appendChild(a)}\na.srcObject=(e.streams&&e.streams[0])||new MediaStream([e.track]);a.muted=!hearOn;\na.play().catch(function(){});\ntry{var ctx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();audioCtx=ctx;\nvar src=ctx.createMediaStreamSource(a.srcObject);var an=ctx.createAnalyser();an.fftSize=512;\nsrc.connect(an);remoteAnalysers[id]={src:src,an:an}}catch(x){}};\nif(initiator){pc.createOffer().then(function(o){return pc.setLocalDescription(o).then(function(){\nsendRoom({type:\"offer\",to:id,sdp:o.sdp})})}).catch(function(){})}\nreturn pc;\n}\nfunction closePeer(id){if(pcs[id]){try{pcs[id].close()}catch(e){}delete pcs[id]}delete senders[id];\ndelete iceQueue[id];if(remoteAnalysers[id]){try{remoteAnalysers[id].src.disconnect()}catch(e){}delete remoteAnalysers[id]}\nvar a=document.getElementById(\"audio-\"+CSS.escape(id));if(a)a.remove()}\nfunction renderPeers(){\nvar ids=Object.keys(peerNames).filter(function(id){return id!==uid}).sort();\nvar canKick=isAdmin||roomOwner===uid;\nvar html='<div class=\"row\"><span class=\"dot'+(speaking[uid]||txHolder===uid?\" on\":\"\")+'\"></span><div class=\"grow\"><div class=\"name\">'+\nesc(myName)+' (kamu)'+(radioMode?' \u00b7 '+callsign(uid):'')+(roomOwner===uid?' \u00b7 pemilik':'')+'</div></div><div class=\"meta\">'+\n(radioMode?('<span class=\"sig\" data-sig=\"'+esc(uid)+'\"><div></div></span> '+(txHolder===uid?\"TX\":\"QRV\")):\n(selfMuted?\"Dibisukan\":(micOn?\"Mic nyala\":\"Mic mati\")))+'</div></div>';\nids.forEach(function(id){html+='<div class=\"row\"><span class=\"dot'+(speaking[id]?\" on\":\"\")+'\"></span><div class=\"grow\"><div class=\"name\">'+\nesc(peerNames[id])+(radioMode?' \u00b7 '+callsign(id):'')+(roomOwner===id?' \u00b7 pemilik':'')+'</div><div class=\"meta\">'+\n(radioMode?('<span class=\"sig\" data-sig=\"'+esc(id)+'\"><div></div></span> '+(txHolder===id?\"TX\":\"QRV\")):\n(peerMuted[id]?\"Dibisukan\":(peerMic[id]===false?\"Mic mati\":\"Mic nyala\")))+'</div></div>'+\n'<div class=\"acts\"><button type=\"button\" class=\"ghost\" data-report-peer=\"'+esc(id)+'\">Laporkan</button>'+\n(isAdmin?'<button type=\"button\" class=\"ghost\" data-mute-peer=\"'+esc(id)+'\">'+(peerMuted[id]?\"Bunyikan\":\"Bisukan\")+'</button>':'')+\n(canKick?'<button type=\"button\" class=\"danger-ghost\" data-kick-peer=\"'+esc(id)+'\">Keluarkan</button>':'')+'</div></div>'});\nif(!ids.length)html+='<p class=\"empty\">Baru kamu di sini. Pengguna lain bisa gabung dari Room Aktif atau Gabung Random.</p>';\n$(\"peers\").innerHTML=html;\nArray.prototype.forEach.call($(\"peers\").querySelectorAll(\"[data-report-peer]\"),function(b){\nb.onclick=function(){reportUser(b.dataset.reportPeer,peerNames[b.dataset.reportPeer],currentRoomId)}});\nArray.prototype.forEach.call($(\"peers\").querySelectorAll(\"[data-mute-peer]\"),function(b){\nb.onclick=function(){sendRoom({type:\"mute\",to:b.dataset.mutePeer,on:!peerMuted[b.dataset.mutePeer]})}});\nArray.prototype.forEach.call($(\"peers\").querySelectorAll(\"[data-kick-peer]\"),function(b){\nb.onclick=function(){if(confirm(\"Keluarkan \"+peerNames[b.dataset.kickPeer]+\" dari room?\"))\nsendRoom({type:\"kick\",to:b.dataset.kickPeer})}});\n}\nfunction setMic(on){\nmicOn=on;$(\"micBtn\").textContent=\"Open Mic: \"+(on?\"Nyala\":\"Mati\");\n$(\"micBtn\").className=on?\"primary\":\"\";\nsendRoom({type:\"mic\",on:on});if(!on){speaking[uid]=false;sendRoom({type:\"speaking\",on:false})}\nupdateRoomSub();\nrenderPeers();\n}\n/* Matikan mic sungguhan: lepas dari semua peer lalu stop track-nya,\n   supaya indikator mic hijau di HP ikut hilang (enabled=false saja tidak cukup). */\nfunction releaseMic(){\nmicGen++;\nObject.keys(senders).forEach(function(id){\nif(senders[id]&&senders[id].replaceTrack)senders[id].replaceTrack(null).catch(function(){})});\nstopSpeakingWatch();\nif(localStream){localStream.getTracks().forEach(function(t){try{t.stop()}catch(e){}});localStream=null}\n}\nfunction attachMic(s){\nvar track=s.getAudioTracks()[0];\nObject.keys(pcs).forEach(function(id){\nif(senders[id]&&senders[id].replaceTrack){senders[id].replaceTrack(track).catch(function(){})}\nelse{senders[id]=pcs[id].addTrack(track,s);\npcs[id].createOffer().then(function(o){return pcs[id].setLocalDescription(o).then(function(){\nsendRoom({type:\"offer\",to:id,sdp:o.sdp})})}).catch(function(){})}});\n}\n$(\"micBtn\").onclick=function(){\nif(selfMuted){status(\"Kamu dibisukan admin.\");return}\nif(micOn){setMic(false);releaseMic();return}\nvar gen=++micGen;\nnavigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}}).then(function(s){\nif(gen!==micGen){s.getTracks().forEach(function(t){t.stop()});return}\nlocalStream=s;watchSpeaking();attachMic(s);setMic(true);\n}).catch(function(){if(gen===micGen)status(\"Mic tidak diizinkan browser. Izinkan mic lalu coba lagi.\")});\n};\nfunction stopSpeakingWatch(){\nif(speakTimer){clearInterval(speakTimer);speakTimer=null}\nif(analyserSrc){try{analyserSrc.disconnect()}catch(e){}analyserSrc=null}\nanalyser=null;\nif(audioCtx&&!radioMode&&!Object.keys(remoteAnalysers).length){try{audioCtx.close()}catch(e){}audioCtx=null}\n}\nfunction watchSpeaking(){\nstopSpeakingWatch();\ntry{if(!audioCtx)audioCtx=new (window.AudioContext||window.webkitAudioContext)();\nif(audioCtx.state===\"suspended\")audioCtx.resume();\nanalyserSrc=audioCtx.createMediaStreamSource(localStream);analyser=audioCtx.createAnalyser();analyser.fftSize=512;\nanalyserSrc.connect(analyser);var buf=new Uint8Array(analyser.frequencyBinCount);var was=false;\nspeakTimer=setInterval(function(){if(!micOn)return;analyser.getByteTimeDomainData(buf);\nvar sum=0;for(var i=0;i<buf.length;i++){var d=buf[i]-128;sum+=d*d}\nvar on=Math.sqrt(sum/buf.length)>6;\nif(on!==was){was=on;speaking[uid]=on;\nif(!radioMode||pttGranted)sendRoom({type:\"speaking\",on:on});renderPeers()}},100);\n}catch(e){}\n}\n$(\"hearBtn\").onclick=function(){hearOn=!hearOn;$(\"hearBtn\").textContent=\"Dengar: \"+(hearOn?\"Nyala\":\"Mati\");\nArray.prototype.forEach.call(document.querySelectorAll(\"audio\"),function(a){a.muted=!hearOn})};\nfunction leaveRoom(backHome){\nroomGen++;inRoom=false;currentRoomId=null;roomOwner=null;selfMuted=false;\nif(pttGranted)sendRoom({type:\"ptt-release\"});\nradioMode=false;radioInfo=null;txHolder=null;pttHeld=false;pttGranted=false;micPreparing=false;lastPttMs=null;\nif(drawTimer){clearInterval(drawTimer);drawTimer=null}\n$(\"radioPanel\").classList.add(\"hidden\");$(\"micBtn\").classList.remove(\"hidden\");\nreconnecting=false;lastLatency=null;\nif(roomHeartbeat){clearInterval(roomHeartbeat);roomHeartbeat=null}\nif(latencyTimer){clearInterval(latencyTimer);latencyTimer=null}\nif(micOn)setMic(false);\nreleaseMic();\nif(roomWs){try{roomWs.close()}catch(e){}roomWs=null}\nObject.keys(pcs).forEach(closePeer);peerNames={};speaking={};peerMic={};peerMuted={};iceQueue={};\nif(backHome){$(\"roomView\").classList.add(\"hidden\");$(\"home\").classList.remove(\"hidden\");\nstatus(\"Keluar dari room.\");refreshRooms()}\n}\n$(\"leaveBtn\").onclick=function(){leaveRoom(true)};\n\n/* ---------- mode radio PTT ---------- */\nfunction showCallsign(){$(\"callsignLine\").textContent=\"Callsign kamu \"+callsign(uid)+\" \u00b7 \"+myName+\". Tekan dan tahan PTT untuk bicara, satu orang dalam satu waktu. Mic disiapkan saat masuk frekuensi dan hanya terkirim selama TX; keluar frekuensi mematikan mic sungguhan.\"}\n$(\"radioBtn\").onclick=function(){\nvar parts=$(\"freqSel\").value.split(\"|\");\nvar tg=($(\"tgInput\").value||\"1\").replace(/[^0-9]/g,\"\").slice(0,6)||\"1\";\nvar hz=parts[0];\nvar label=(Number(hz)/1000000).toFixed(3).replace(/\\B(?=(\\d{3})+(?!\\d))/g,\".\");\njoinRoom(\"radio-\"+hz+\"-\"+tg,\"Radio \"+label+\" MHz\",\n{label:label,band:parts[1],mode:parts[2],tg:tg});\n};\nfunction updateLamps(){\nif(!radioMode)return;\nvar mine=txHolder===uid,other=txHolder&&!mine;\n$(\"lampTx\").className=\"lamp\"+(mine?\" txon\":\"\");\n$(\"lampRx\").className=\"lamp\"+(other?\" rxon\":\"\");\n$(\"lampQrv\").className=\"lamp\"+(!txHolder?\" rxon\":\"\");\n$(\"txWho\").textContent=mine?(\"Kamu TX\"+(lastPttMs!==null?\" \u00b7 aktif \"+lastPttMs+\" ms\":\"\")):(other?(\"TX \"+callsign(txHolder)+\" \u00b7 \"+(peerNames[txHolder]||\"\")):\"Frekuensi kosong\");\nvar b=$(\"pttBtn\");b.className=mine?\"tx\":\"\";\nb.textContent=mine?\"TX \u00b7 LEPAS UNTUK BERHENTI\":(other?\"FREKUENSI DIPAKAI\":\"TEKAN & TAHAN UNTUK BICARA\");\n}\nfunction beep(freq,ms){\ntry{if(!audioCtx)audioCtx=new (window.AudioContext||window.webkitAudioContext)();\nvar ctx=audioCtx;if(ctx.state===\"suspended\")ctx.resume();\nvar o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=freq;o.type=\"sine\";\ng.gain.setValueAtTime(0.08,ctx.currentTime);\ng.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+ms/1000);\no.connect(g);g.connect(ctx.destination);o.start();o.stop(ctx.currentTime+ms/1000)}catch(e){}\n}\n/* Mic disiapkan SEKALI saat masuk frekuensi, track mati (enabled=false)\n   sampai server memberi TX, jadi tidak ada suara terkirim sebelum giliran.\n   Menekan PTT tinggal minta TX: tanpa getUserMedia dan tanpa renegosiasi\n   tiap tekan, itu sumber delay versi sebelumnya. Keluar frekuensi =\n   releaseMic() menghentikan track sungguhan. */\nfunction prepareRadioMic(){\nif(!radioMode||localStream||micPreparing||selfMuted)return;\nmicPreparing=true;var gen=micGen;\nnavigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}}).then(function(s){\nmicPreparing=false;\nif(!radioMode||gen!==micGen){s.getTracks().forEach(function(t){t.stop()});return}\nlocalStream=s;\ns.getAudioTracks().forEach(function(t){t.enabled=!!(pttGranted&&pttHeld)});\nwatchSpeaking();attachMic(s);\n}).catch(function(){micPreparing=false;\nif(radioMode)status(\"Mic tidak diizinkan browser. Izinkan mic lalu tekan PTT lagi.\")});\n}\nfunction pttPress(e){\nif(e)e.preventDefault();\nif(!radioMode||pttHeld||selfMuted){if(selfMuted)status(\"Kamu dibisukan admin.\");return}\npttHeld=true;pttPressAt=performance.now();\nif(txHolder&&txHolder!==uid){beep(220,160);status(\"Frekuensi sedang dipakai \"+callsign(txHolder)+\". Tunggu giliran.\");return}\nif(!localStream)prepareRadioMic();\nsendRoom({type:\"ptt-request\"});\n}\nfunction pttRelease(){\nif(!pttHeld)return;pttHeld=false;\nif(localStream)localStream.getAudioTracks().forEach(function(t){t.enabled=false});\nif(pttGranted){sendRoom({type:\"ptt-release\"});pttGranted=false}\nif(micOn){micOn=false;speaking[uid]=false;sendRoom({type:\"mic\",on:false});\nsendRoom({type:\"speaking\",on:false});updateRoomSub();renderPeers()}\n}\nvar pttBtn=$(\"pttBtn\");\npttBtn.addEventListener(\"pointerdown\",pttPress);\npttBtn.addEventListener(\"pointerup\",pttRelease);\npttBtn.addEventListener(\"pointercancel\",pttRelease);\npttBtn.addEventListener(\"pointerleave\",function(){if(pttHeld)pttRelease()});\npttBtn.addEventListener(\"contextmenu\",function(e){e.preventDefault()});\ndocument.addEventListener(\"keydown\",function(e){\nif(radioMode&&e.code===\"Space\"&&!e.repeat&&document.activeElement===document.body){e.preventDefault();pttPress(e)}});\ndocument.addEventListener(\"keyup\",function(e){\nif(radioMode&&e.code===\"Space\")pttRelease()});\nfunction analyserLevel(an){\nif(!an)return 0;\nvar buf=new Uint8Array(an.fftSize);an.getByteTimeDomainData(buf);\nvar sum=0;for(var i=0;i<buf.length;i++){var d=buf[i]-128;sum+=d*d}\nreturn Math.min(1,Math.sqrt(sum/buf.length)/42);\n}\nfunction startDraw(){\nif(drawTimer)clearInterval(drawTimer);\ndrawTimer=setInterval(function(){\nif(!radioMode||!inRoom)return;\nvar an=null;\nif(txHolder===uid)an=analyser;\nelse if(txHolder&&remoteAnalysers[txHolder])an=remoteAnalysers[txHolder].an;\nvar level=analyserLevel(an);\n$(\"sFill\").style.width=Math.round(level*100)+\"%\";\nArray.prototype.forEach.call(document.querySelectorAll(\"[data-sig]\"),function(el){\nvar id=el.getAttribute(\"data-sig\");var l=0;\nif(id===uid&&txHolder===uid)l=analyserLevel(analyser);\nelse if(txHolder===id&&remoteAnalysers[id])l=analyserLevel(remoteAnalysers[id].an);\nel.firstChild.style.width=Math.round(l*100)+\"%\"});\nvar cv=$(\"spec\"),ctx=cv.getContext(\"2d\");\nvar dark=document.documentElement.dataset.theme===\"dark\";\nctx.clearRect(0,0,cv.width,cv.height);\nctx.fillStyle=dark?\"#2dd4bf\":\"#0f766e\";\nif(!an){ctx.fillRect(0,cv.height-3,cv.width,2);return}\nvar data=new Uint8Array(an.frequencyBinCount);an.getByteFrequencyData(data);\nvar bars=48,bw=cv.width/bars;\nfor(var i=0;i<bars;i++){\nvar v=data[Math.floor(Math.pow(i/bars,1.6)*data.length*0.7)]/255;\nvar h=Math.max(2,v*cv.height);\nctx.fillRect(i*bw+1,cv.height-h,bw-2,h)}\n},100);\n}\n\ninitIdentity().then(function(){connectLobby();showCallsign()});refreshRooms();showCallsign();\n</script>\n</body>\n</html>\n";

function b64url(bytes) {
  let s = "";
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function b64urlDecode(str) {
  str = str.replace(/-/g, "+").replace(/_/g, "/");
  while (str.length % 4) str += "=";
  const bin = atob(str);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
async function hmac(secret, data) {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
  return { key, sig: await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data)) };
}
async function makeToken(env, uid, name, admin) {
  const exp = Math.floor(Date.now() / 1000) + TOKEN_TTL;
  const payload = b64url(new TextEncoder().encode(JSON.stringify({ uid, name, exp, admin: !!admin })));
  const { sig } = await hmac(env.TOKEN_SECRET, payload);
  return { token: payload + "." + b64url(sig), exp };
}
async function verifyToken(env, token) {
  try {
    const [payload, sig] = token.split(".");
    if (!payload || !sig) return null;
    const { key } = await hmac(env.TOKEN_SECRET, payload);
    const ok = await crypto.subtle.verify(
      "HMAC", key, b64urlDecode(sig), new TextEncoder().encode(payload));
    if (!ok) return null;
    const data = JSON.parse(new TextDecoder().decode(b64urlDecode(payload)));
    if (!data.uid || data.exp < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch { return null; }
}


/* ---------- identitas anonim persisten (D1) ----------
   ID perangkat: UUID acak di cookie HttpOnly umur panjang (web) atau
   tersimpan lokal di APK. Di D1 hanya hash HMAC-nya yang disimpan. */
function parseCookies(request) {
  const out = {};
  for (const part of (request.headers.get("cookie") || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
function validDeviceId(v) {
  return typeof v === "string" && /^[A-Za-z0-9-]{16,64}$/.test(v);
}
function deviceCookie(deviceId) {
  return "vc_device=" + encodeURIComponent(deviceId) +
    "; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=315360000";
}
async function deviceHash(env, deviceId) {
  const { sig } = await hmac(env.TOKEN_SECRET, "device:" + deviceId);
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function cleanUsername(v) {
  return String(v || "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 32);
}
function anonCode(n) {
  const a = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const b = new Uint8Array(n); crypto.getRandomValues(b);
  return [...b].map((x) => a[x % a.length]).join("");
}
async function ensureTable(env) {
  await env.DB.prepare(
    "CREATE TABLE IF NOT EXISTS voicechat_identities (" +
    "id TEXT PRIMARY KEY, device_hash TEXT UNIQUE NOT NULL, username TEXT NOT NULL," +
    "created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, last_seen INTEGER NOT NULL," +
    "is_admin INTEGER NOT NULL DEFAULT 0)"
  ).run();
  try {
    await env.DB.prepare(
      "ALTER TABLE voicechat_identities ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0").run();
  } catch {}
  await env.DB.prepare(
    "CREATE TABLE IF NOT EXISTS voicechat_reports (" +
    "id INTEGER PRIMARY KEY AUTOINCREMENT, reporter_id TEXT NOT NULL, reporter_name TEXT," +
    "target_id TEXT NOT NULL, target_name TEXT, room TEXT, reason TEXT," +
    "created_at INTEGER NOT NULL)"
  ).run();
}
async function findIdentity(env, deviceId) {
  if (!env.DB || !validDeviceId(deviceId)) return null;
  await ensureTable(env);
  const hash = await deviceHash(env, deviceId);
  return env.DB.prepare("SELECT id, username, is_admin FROM voicechat_identities WHERE device_hash = ?")
    .bind(hash).first();
}
async function ensureIdentity(env, deviceId, legacyName) {
  await ensureTable(env);
  const existing = await findIdentity(env, deviceId);
  const now = Math.floor(Date.now() / 1000);
  if (existing) {
    await env.DB.prepare("UPDATE voicechat_identities SET last_seen = ? WHERE id = ?")
      .bind(now, existing.id).run();
    return existing;
  }
  const hash = await deviceHash(env, deviceId);
  const username = cleanUsername(legacyName) || ("Anonim " + anonCode(4));
  for (let i = 0; i < 5; i++) {
    const id = "vc-" + anonCode(6).toLowerCase();
    try {
      await env.DB.prepare(
        "INSERT INTO voicechat_identities (id, device_hash, username, created_at, updated_at, last_seen)" +
        " VALUES (?, ?, ?, ?, ?, ?)")
        .bind(id, hash, username, now, now, now).run();
      return { id, username };
    } catch (e) {
      const again = await findIdentity(env, deviceId);
      if (again) return again;
    }
  }
  throw new Error("identity_create_failed");
}
function resolveDeviceId(request, body) {
  const cookie = parseCookies(request).vc_device;
  if (validDeviceId(cookie)) return cookie;
  if (body && validDeviceId(body.deviceId)) return body.deviceId;
  return null;
}

// Dorong pesan real-time ke satu RoomDO (lobby/room) dari Worker/DO lain.
// adminOnly: hanya peer ber-role admin yang menerima (report baru).
// Lobby memakai nama DO berversi: instance lama yang masih terhubung
// menjalankan kode lama sampai kosong, instance baru langsung kode terbaru.
function doName(room) { return room === "lobby" ? "lobby-rt2" : room; }
async function pushToRoom(env, room, obj, adminOnly = false) {
  try {
    const stub = env.ROOMS.get(env.ROOMS.idFromName(doName(room)));
    await stub.fetch("https://room/push", {
      method: "POST",
      body: JSON.stringify({ obj, adminOnly }),
    });
  } catch {}
}
async function registryRooms(env) {
  try {
    const stub = env.REGISTRY.get(env.REGISTRY.idFromName("registry"));
    const r = await stub.fetch("https://registry/rooms");
    const j = await r.json();
    return j.rooms || [];
  } catch { return []; }
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json", "access-control-allow-origin": "*" },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: {
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "GET,POST,OPTIONS",
        "access-control-allow-headers": "content-type",
      }});
    }
    if ((url.pathname === "/" || url.pathname === "/index.html") && request.method === "GET") {
      return new Response(PAGE, { headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-cache",
        "x-content-type-options": "nosniff",
        "referrer-policy": "no-referrer",
        "permissions-policy": "microphone=(self)",
      }});
    }
    if (url.pathname === "/health") return json({ ok: true });
    if (url.pathname === "/identity" && request.method === "POST") {
      let body = {};
      try { body = await request.json(); } catch {}
      let deviceId = resolveDeviceId(request, body);
      if (!deviceId) deviceId = crypto.randomUUID();
      const ident = await ensureIdentity(env, deviceId, body.legacyName || body.name);
      const out = { id: ident.id, username: ident.username, admin: !!ident.is_admin };
      if (body.client === "apk") out.deviceId = deviceId;
      const res = json(out);
      res.headers.set("set-cookie", deviceCookie(deviceId));
      return res;
    }
    if (url.pathname === "/identity/username" && request.method === "POST") {
      let body = {};
      try { body = await request.json(); } catch {}
      const deviceId = resolveDeviceId(request, body);
      const username = cleanUsername(body.username);
      if (!deviceId) return json({ error: "device_required" }, 400);
      if (!username) return json({ error: "username_required" }, 400);
      const ident = await findIdentity(env, deviceId);
      if (!ident) return json({ error: "identity_not_found" }, 404);
      const now = Math.floor(Date.now() / 1000);
      await env.DB.prepare("UPDATE voicechat_identities SET username = ?, updated_at = ?, last_seen = ? WHERE id = ?")
        .bind(username, now, now, ident.id).run();
      // Real-time: nama baru langsung tampil di online + room, tanpa refresh.
      const upd = { type: "peer-update", uid: ident.id, name: username };
      await pushToRoom(env, "lobby", upd);
      for (const r of await registryRooms(env)) await pushToRoom(env, r.id, upd);
      const res = json({ id: ident.id, username });
      res.headers.set("set-cookie", deviceCookie(deviceId));
      return res;
    }
    if (url.pathname === "/token" && request.method === "POST") {
      let body;
      try { body = await request.json(); } catch { return json({ error: "bad_json" }, 400); }
      let uid = String(body.uid || "").slice(0, 64);
      let name = String(body.name || "Pengguna").slice(0, 32);
      let admin = false;
      const deviceId = resolveDeviceId(request, body);
      if (deviceId && env.DB) {
        const ident = await findIdentity(env, deviceId);
        if (ident) { uid = ident.id; name = ident.username; admin = !!ident.is_admin; }
      }
      if (!uid) return json({ error: "uid_required" }, 400);
      return json(await makeToken(env, uid, name, admin));
    }
    if (url.pathname === "/report" && request.method === "POST") {
      let body = {};
      try { body = await request.json(); } catch {}
      const auth = await verifyToken(env, String(body.token || ""));
      if (!auth) return json({ error: "invalid_token" }, 401);
      const targetId = String(body.targetUid || "").slice(0, 64);
      if (!targetId || targetId === auth.uid) return json({ error: "target_required" }, 400);
      await ensureTable(env);
      const report = {
        reporter_id: auth.uid,
        reporter_name: String(auth.name || "").slice(0, 32),
        target_id: targetId,
        target_name: String(body.targetName || "").slice(0, 32),
        room: String(body.room || "").slice(0, 64),
        reason: String(body.reason || "").slice(0, 200),
        created_at: Math.floor(Date.now() / 1000),
      };
      const ins = await env.DB.prepare(
        "INSERT INTO voicechat_reports (reporter_id, reporter_name, target_id, target_name, room, reason, created_at)" +
        " VALUES (?, ?, ?, ?, ?, ?, ?)")
        .bind(report.reporter_id, report.reporter_name, report.target_id,
          report.target_name, report.room, report.reason, report.created_at).run();
      report.id = ins.meta && ins.meta.last_row_id;
      // Real-time: admin yang sedang online langsung menerima report baru.
      await pushToRoom(env, "lobby", { type: "report-new", report }, true);
      return json({ ok: true });
    }
    if (url.pathname === "/admin/reports" && request.method === "GET") {
      const bearer = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
      const auth = await verifyToken(env, bearer);
      if (!auth || !auth.admin) return json({ error: "forbidden" }, 403);
      await ensureTable(env);
      const me = await env.DB.prepare(
        "SELECT is_admin FROM voicechat_identities WHERE id = ?").bind(auth.uid).first();
      if (!me || !me.is_admin) return json({ error: "forbidden" }, 403);
      const rows = await env.DB.prepare(
        "SELECT id, reporter_id, reporter_name, target_id, target_name, room, reason, created_at" +
        " FROM voicechat_reports ORDER BY id DESC LIMIT 100").all();
      return json({ reports: rows.results || [] });
    }
    if (url.pathname === "/rooms") {
      const stub = env.REGISTRY.get(env.REGISTRY.idFromName("registry"));
      return stub.fetch("https://registry/rooms");
    }
    if (url.pathname === "/ws") {
      if (request.headers.get("Upgrade") !== "websocket") {
        return json({ error: "websocket_required" }, 426);
      }
      const auth = await verifyToken(env, url.searchParams.get("token") || "");
      if (!auth) return json({ error: "invalid_token" }, 401);
      const room = (url.searchParams.get("room") || "").slice(0, 64);
      if (!room) return json({ error: "room_required" }, 400);
      const stub = env.ROOMS.get(env.ROOMS.idFromName(doName(room)));
      const headers = new Headers(request.headers);
      headers.set("x-vc-uid", auth.uid);
      headers.set("x-vc-name", encodeURIComponent(auth.name));
      headers.set("x-vc-room", room);
      headers.set("x-vc-admin", auth.admin ? "1" : "0");
      headers.set("x-vc-rname", encodeURIComponent(url.searchParams.get("rname") || room));
      return stub.fetch(new Request(request.url, { headers }));
    }
    return json({ ok: false, error: "not_found" }, 404);
  },
};

export class RegistryDO {
  constructor(state, env) { this.state = state; this.rooms = new Map(); }
  list() {
    const now = Date.now();
    for (const [id, r] of this.rooms) if (now - r.at > 120000) this.rooms.delete(id);
    return [...this.rooms.values()]
      .map(({ id, name, count }) => ({ id, name, count }))
      .sort((a, b) => b.count - a.count);
  }
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/report" && request.method === "POST") {
      const { id, name, count } = await request.json();
      if (count > 0 && id !== "lobby" && !id.startsWith("call-") && !id.startsWith("radio-")) {
        this.rooms.set(id, { id, name, count, at: Date.now() });
      } else {
        this.rooms.delete(id);
      }
      return json({ ok: true, rooms: this.list() });
    }
    if (url.pathname === "/rooms") return json({ rooms: this.list() });
    return json({ error: "not_found" }, 404);
  }
}

export class RoomDO {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.peers = new Map(); // ws -> {uid, name, admin}
    this.room = null;
    this.roomName = null;
    this.owner = null;
    this.kicked = new Map(); // uid -> waktu kick (berlaku 30 menit)
    this.muted = new Set();
    this.tx = null; // mode radio: uid pemegang TX, satu per frekuensi
  }

  async report() {
    if (!this.room || this.room === "lobby" || this.room.startsWith("call-") ||
        this.room.startsWith("radio-")) return;
    try {
      const stub = this.env.REGISTRY.get(this.env.REGISTRY.idFromName("registry"));
      const r = await stub.fetch("https://registry/report", {
        method: "POST",
        body: JSON.stringify({ id: this.room, name: this.roomName || this.room, count: this.peers.size }),
      });
      const j = await r.json().catch(() => ({}));
      // Real-time: Room Aktif di semua klien lobby berubah langsung.
      await pushToRoom(this.env, "lobby", { type: "rooms", rooms: j.rooms || [] });
    } catch {}
  }

  broadcast(obj, except) {
    const s = JSON.stringify(obj);
    for (const ws of this.peers.keys()) {
      if (ws !== except) { try { ws.send(s); } catch {} }
    }
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/push" && request.method === "POST") {
      // Hanya terjangkau lewat stub DO internal, bukan dari internet:
      // route publik /ws selalu masuk dengan pathname /ws.
      const { obj, adminOnly } = await request.json().catch(() => ({}));
      if (obj && obj.type === "peer-update") {
        for (const p of this.peers.values())
          if (p.uid === obj.uid) p.name = obj.name;
      }
      if (obj) {
        const s = JSON.stringify(obj);
        for (const [ws, p] of this.peers) {
          if (adminOnly && !p.admin) continue;
          try { ws.send(s); } catch {}
        }
      }
      return json({ ok: true });
    }
    const uid = request.headers.get("x-vc-uid");
    const admin = request.headers.get("x-vc-admin") === "1";
    const name = decodeURIComponent(request.headers.get("x-vc-name") || "Pengguna");
    this.room = request.headers.get("x-vc-room");
    const rname = decodeURIComponent(request.headers.get("x-vc-rname") || this.room);
    if (!this.roomName) this.roomName = rname;

    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    server.accept();

    if (this.peers.size >= MAX_PEERS) {
      server.send(JSON.stringify({ type: "error", message: "Room penuh (maksimal 12 orang)" }));
      server.close(1013, "room full");
      return new Response(null, { status: 101, webSocket: client });
    }

    const kickedAt = this.kicked.get(uid);
    if (kickedAt && Date.now() - kickedAt > 30 * 60 * 1000) this.kicked.delete(uid);
    if (this.kicked.has(uid) && !admin) {
      server.send(JSON.stringify({ type: "error", message: "Kamu dikeluarkan dari room ini." }));
      server.close(4001, "kicked");
      return new Response(null, { status: 101, webSocket: client });
    }
    // Koneksi lama uid sama diganti.
    for (const [ws, p] of this.peers) {
      if (p.uid === uid) { try { ws.close(1000, "replaced"); } catch {} this.peers.delete(ws); }
    }
    if (this.tx === uid) { this.tx = null; this.broadcast({ type: "ptt", uid, on: false }); }

    const others = [...this.peers.values()].map((p) => ({ uid: p.uid, name: p.name }));
    if (!this.owner && this.room !== "lobby") this.owner = uid;
    this.peers.set(server, { uid, name, admin });
    const welcome = { type: "welcome", self: uid, peers: others,
      owner: this.owner, muted: [...this.muted], tx: this.tx };
    if (this.room === "lobby") welcome.rooms = await registryRooms(this.env);
    server.send(JSON.stringify(welcome));
    this.broadcast({ type: "peer-join", uid, name, owner: this.owner }, server);
    this.report();

    server.addEventListener("message", (event) => {
      const raw = typeof event.data === "string" ? event.data : "";
      if (!raw || raw.length > MAX_MSG) return;
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }
      const me = this.peers.get(server);
      if (!me) return;
      if (msg.type === "kick" && msg.to && msg.to !== me.uid) {
        const canKick = me.admin || (this.room !== "lobby" && me.uid === this.owner);
        if (!canKick) return;
        for (const [ws, p] of this.peers) {
          if (p.uid === msg.to) {
            this.kicked.set(p.uid, Date.now());
            this.muted.delete(p.uid);
            if (this.tx === p.uid) { this.tx = null;
              this.broadcast({ type: "ptt", uid: p.uid, on: false }); }
            try { ws.send(JSON.stringify({ type: "kicked", room: this.room })); } catch {}
            this.peers.delete(ws);
            try { ws.close(4001, "kicked"); } catch {}
            if (this.owner === p.uid) {
              const next = [...this.peers.values()][0];
              this.owner = next ? next.uid : null;
            }
            this.broadcast({ type: "peer-leave", uid: p.uid, owner: this.owner });
            this.report();
          }
        }
        return;
      }
      if (msg.type === "mute" && msg.to && msg.to !== me.uid) {
        if (!me.admin) return;
        if (msg.on) this.muted.add(msg.to); else this.muted.delete(msg.to);
        for (const [ws, p] of this.peers) {
          if (p.uid === msg.to) {
            try { ws.send(JSON.stringify({ type: "muted", on: !!msg.on })); } catch {}
          }
        }
        this.broadcast({ type: "peer-muted", uid: msg.to, on: !!msg.on });
        return;
      }
      if (msg.type === "ptt-request" || msg.type === "ptt-release") {
        if (!this.room || !this.room.startsWith("radio-")) return;
        if (msg.type === "ptt-request") {
          if (this.muted.has(me.uid)) return;
          if (!this.tx || this.tx === me.uid) {
            this.tx = me.uid;
            this.broadcast({ type: "ptt", uid: me.uid, on: true });
          } else {
            try { server.send(JSON.stringify(
              { type: "ptt-busy", holder: this.tx })); } catch {}
          }
        } else if (this.tx === me.uid) {
          this.tx = null;
          this.broadcast({ type: "ptt", uid: me.uid, on: false });
        }
        return;
      }
      if (msg.type === "speaking" || msg.type === "mic") {
        this.broadcast({ type: msg.type, uid: me.uid, on: !!msg.on }, server);
        return;
      }
      if (msg.to) {
        msg.from = me.uid;
        msg.fromName = me.name;
        const s = JSON.stringify(msg);
        for (const [ws, p] of this.peers) {
          if (p.uid === msg.to) { try { ws.send(s); } catch {} }
        }
      }
    });

    const leave = () => {
      const me = this.peers.get(server);
      if (!me) return;
      this.peers.delete(server);
      if (this.tx === me.uid) { this.tx = null;
        this.broadcast({ type: "ptt", uid: me.uid, on: false }, server); }
      if (this.owner === me.uid) {
        const next = [...this.peers.values()][0];
        this.owner = next ? next.uid : null;
      }
      this.broadcast({ type: "peer-leave", uid: me.uid, owner: this.owner }, server);
      if (this.peers.size === 0) { this.roomName = null; this.owner = null; this.tx = null; }
      this.report();
    };
    server.addEventListener("close", leave);
    server.addEventListener("error", leave);

    return new Response(null, { status: 101, webSocket: client });
  }
}
