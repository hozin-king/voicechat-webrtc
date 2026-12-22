// Voice Chat signaling + registry. Secret penandatangan token hanya di
// env.TOKEN_SECRET (secret Worker), tidak pernah ada di APK.
const TOKEN_TTL = 600; // detik
const MAX_PEERS = 12;
const MAX_MSG = 64 * 1024;
const PAGE = "<!doctype html>\n<html lang=\"id\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\">\n<meta name=\"color-scheme\" content=\"light dark\">\n<title>Voice Chat</title>\n<meta name=\"description\" content=\"Voice chat anonim: gabung random, room paling ramai, atau buat room sendiri.\">\n<style>\n:root{--bg:#f7f3ec;--card:#fffdf8;--ink:#1d2422;--muted:#68736e;--line:#e3dccd;--accent:#0f766e;--accent-ink:#fff;--danger:#b3261e;--skel:#e9e2d2;--skel2:#f2ecdd}\nhtml[data-theme=dark]{--bg:#14161a;--card:#1e2126;--ink:#ece7dd;--muted:#9aa3ab;--line:#2e333b;--accent:#2dd4bf;--accent-ink:#06231f;--danger:#f28b82;--skel:#262b32;--skel2:#30363f}\n*{box-sizing:border-box}\nbody{margin:0;background:var(--bg);color:var(--ink);font:16px/1.45 system-ui,-apple-system,\"Segoe UI\",Roboto,sans-serif;-webkit-tap-highlight-color:transparent}\n.wrap{max-width:960px;margin:0 auto;padding:20px 16px 96px}\nheader{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:8px 0 4px}\nh1{font-size:28px;margin:0;letter-spacing:-.02em}\n.sub{color:var(--muted);margin:2px 0 18px;font-size:14px}\nbutton{font:inherit;cursor:pointer;border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:12px;padding:12px 16px;min-height:48px}\nbutton:active{transform:translateY(1px)}\nbutton.primary{background:var(--accent);border-color:var(--accent);color:var(--accent-ink);font-weight:650}\nbutton.danger{background:var(--danger);border-color:var(--danger);color:#fff}\nhtml[data-theme=dark] button.danger{color:#2b0d0b}\nbutton:disabled{opacity:.55;cursor:default}\n.theme{padding:8px 14px;min-height:40px;border-radius:999px;font-size:14px}\n.actions{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px}\n.actions .primary{grid-column:1/-1;font-size:17px;padding:16px}\n.grid{display:grid;grid-template-columns:1fr;gap:14px}\n@media(min-width:760px){.grid{grid-template-columns:1fr 1fr}.wrap{padding-top:32px}h1{font-size:34px}}\n.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px}\n.card h2{font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin:0 0 10px}\n.row{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--line)}\n.row:first-of-type{border-top:0}\n.row .grow{flex:1;min-width:0}\n.row .name{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.row .meta{color:var(--muted);font-size:13px}\n.row button{padding:8px 14px;min-height:40px}\n.dot{width:10px;height:10px;border-radius:50%;background:var(--line);flex:none}\n.dot.on{background:var(--accent)}\n.empty{color:var(--muted);font-size:14px;padding:6px 0}\n.skel{border-radius:10px;background:linear-gradient(90deg,var(--skel),var(--skel2),var(--skel));background-size:200% 100%;animation:sh 1.2s infinite;height:44px;margin:8px 0}\n@keyframes sh{to{background-position:-200% 0}}\n@media(prefers-reduced-motion:reduce){.skel{animation:none}}\n#status{color:var(--muted);font-size:14px;margin-top:14px;min-height:20px}\n.hidden{display:none!important}\n.roomhead h2{font-size:24px;text-transform:none;letter-spacing:0;color:var(--ink);margin:0}\n.controls{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-top:14px}\n@media(max-width:759px){.controls{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));margin:0}\n.controls button{box-shadow:0 4px 18px rgba(0,0,0,.18)}}\n.callbar{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));background:var(--card);border:1px solid var(--line);border-radius:16px;padding:14px;display:flex;gap:10px;align-items:center;box-shadow:0 8px 28px rgba(0,0,0,.22);max-width:560px;margin:0 auto}\n.callbar .grow{flex:1}\nfooter{color:var(--muted);font-size:13px;margin-top:22px}\n</style>\n<script>\n(function(){var t=null;try{t=localStorage.getItem(\"vc-theme\")}catch(e){}\nif(!t)t=matchMedia(\"(prefers-color-scheme: dark)\").matches?\"dark\":\"light\";\ndocument.documentElement.dataset.theme=t})();\n</script>\n</head>\n<body>\n<div class=\"wrap\">\n<header>\n<div><h1>Voice Chat</h1><p class=\"sub\" id=\"me\">Menyiapkan nama anonim\u2026</p></div>\n<div style=\"display:flex;gap:8px;flex:none\"><button class=\"theme\" id=\"nameBtn\" type=\"button\">Ganti nama</button><button class=\"theme\" id=\"themeBtn\" type=\"button\">Mode gelap</button></div>\n</header>\n\n<main id=\"home\">\n<div class=\"actions\">\n<button class=\"primary\" id=\"randomBtn\" type=\"button\">Gabung Random</button>\n<button id=\"busiestBtn\" type=\"button\">Room Paling Ramai</button>\n<button id=\"createBtn\" type=\"button\">Buat Room</button>\n</div>\n<div class=\"grid\">\n<section class=\"card\"><h2>Room Aktif</h2><div id=\"rooms\"><div class=\"skel\"></div><div class=\"skel\"></div><div class=\"skel\"></div></div></section>\n<section class=\"card\"><h2>Pengguna Online</h2><div id=\"online\"><div class=\"skel\"></div><div class=\"skel\"></div><div class=\"skel\"></div></div></section>\n</div>\n</main>\n\n<main id=\"roomView\" class=\"hidden\">\n<section class=\"card roomhead\">\n<h2 id=\"roomTitle\">Room</h2>\n<p class=\"sub\" id=\"roomSub\">Menghubungkan\u2026</p>\n<h2 style=\"margin-top:14px\">Terhubung</h2>\n<div id=\"peers\"><div class=\"skel\"></div><div class=\"skel\"></div></div>\n</section>\n<div class=\"controls\">\n<button id=\"micBtn\" type=\"button\">Open Mic: Mati</button>\n<button id=\"hearBtn\" type=\"button\">Dengar: Nyala</button>\n<button class=\"danger\" id=\"leaveBtn\" type=\"button\">Keluar</button>\n</div>\n</main>\n\n<p id=\"status\" role=\"status\"></p>\n<footer>Anonim, tanpa akun. Suara langsung antarperangkat dan tidak direkam. Mic hanya menyala saat Open Mic kamu nyalakan.</footer>\n</div>\n\n<div id=\"callBar\" class=\"callbar hidden\">\n<div class=\"grow\"><strong id=\"callWho\">Panggilan masuk</strong><div class=\"meta\" id=\"callMeta\" style=\"color:var(--muted);font-size:13px\">Telepon 1 lawan 1</div></div>\n<button class=\"primary\" id=\"acceptBtn\" type=\"button\">Terima</button>\n<button id=\"rejectBtn\" type=\"button\">Tolak</button>\n</div>\n\n<script>\n\"use strict\";\nvar $=function(id){return document.getElementById(id)};\nfunction esc(s){return String(s).replace(/[&<>\"']/g,function(c){return{\"&\":\"&amp;\",\"<\":\"&lt;\",\">\":\"&gt;\",'\"':\"&quot;\",\"'\":\"&#39;\"}[c]})}\nfunction rand(n){var a=\"ABCDEFGHJKMNPQRSTUVWXYZ23456789\",s=\"\";var b=new Uint8Array(n);crypto.getRandomValues(b);for(var i=0;i<n;i++)s+=a[b[i]%a.length];return s}\nvar legacyUid=localStorage.getItem(\"vc-uid\");\nvar uid=localStorage.getItem(\"vc-anon-id\")||legacyUid||(\"web-\"+rand(10).toLowerCase());\nvar myName=localStorage.getItem(\"vc-name\");if(!myName){myName=\"Anonim \"+rand(4);localStorage.setItem(\"vc-name\",myName)}\nfunction showMe(){$(\"me\").textContent=\"Kamu: \"+myName+\" \u00b7 ID \"+uid+\" \u00b7 anonim, tanpa akun\"}\nshowMe();\n/* Identitas anonim persisten: ID perangkat ada di cookie HttpOnly server,\n   username + ID anonim disimpan di database Cloudflare (D1). */\nfunction initIdentity(){\nreturn fetch(\"/identity\",{method:\"POST\",credentials:\"same-origin\",headers:{\"content-type\":\"application/json\"},\nbody:JSON.stringify({legacyUid:legacyUid,legacyName:myName,client:\"web\"})})\n.then(function(r){return r.json()}).then(function(j){\nif(j.id){uid=j.id;myName=j.username;\ntry{localStorage.setItem(\"vc-anon-id\",uid);localStorage.setItem(\"vc-name\",myName)}catch(e){}\nshowMe()}\n}).catch(function(){});\n}\n$(\"nameBtn\").onclick=function(){\nvar n=prompt(\"Nama tampilan\",myName);if(n===null)return;n=n.trim().slice(0,32);if(!n)return;\nfetch(\"/identity/username\",{method:\"POST\",credentials:\"same-origin\",headers:{\"content-type\":\"application/json\"},\nbody:JSON.stringify({username:n})}).then(function(r){return r.json()}).then(function(j){\nif(j.username){myName=j.username;try{localStorage.setItem(\"vc-name\",myName)}catch(e){}\nshowMe();token=null;if(lobby){try{lobby.close()}catch(e){}}status(\"Nama tersimpan: \"+myName)}\nelse status(\"Nama gagal disimpan.\");\n}).catch(function(){status(\"Nama gagal disimpan.\")});\n};\nfunction status(t){$(\"status\").textContent=t||\"\"}\n\n/* tema */\nfunction themeLabel(){$(\"themeBtn\").textContent=document.documentElement.dataset.theme===\"dark\"?\"Mode terang\":\"Mode gelap\"}\nthemeLabel();\n$(\"themeBtn\").onclick=function(){var t=document.documentElement.dataset.theme===\"dark\"?\"light\":\"dark\";\ndocument.documentElement.dataset.theme=t;try{localStorage.setItem(\"vc-theme\",t)}catch(e){}themeLabel()};\n\n/* token singkat dari server */\nvar token=null,tokenExp=0;\nfunction getToken(){\nif(token&&Date.now()/1000<tokenExp-30)return Promise.resolve(token);\nreturn fetch(\"/token\",{method:\"POST\",headers:{\"content-type\":\"application/json\"},\nbody:JSON.stringify({uid:uid,name:myName})}).then(function(r){return r.json()}).then(function(j){\nif(!j.token)throw new Error(\"token gagal\");token=j.token;tokenExp=j.exp;return token});\n}\nfunction wsUrl(room,rname,tok){return (location.protocol===\"https:\"?\"wss://\":\"ws://\")+location.host+\n\"/ws?room=\"+encodeURIComponent(room)+\"&token=\"+encodeURIComponent(tok)+\n(rname?\"&rname=\"+encodeURIComponent(rname):\"\")}\n\n/* ---------- lobby: presence + telepon 1-1 ---------- */\nvar lobby=null,online={},pendingCall=null;\nfunction connectLobby(){\ngetToken().then(function(tok){\nlobby=new WebSocket(wsUrl(\"lobby\",null,tok));\nlobby.onmessage=function(e){var m;try{m=JSON.parse(e.data)}catch(x){return}\nif(m.type===\"welcome\"){online={};(m.peers||[]).forEach(function(p){online[p.uid]=p.name});renderOnline()}\nelse if(m.type===\"peer-join\"){online[m.uid]=m.name;renderOnline()}\nelse if(m.type===\"peer-leave\"){delete online[m.uid];renderOnline()}\nelse if(m.type===\"call-invite\"){pendingCall={from:m.from,room:m.room};\n$(\"callWho\").textContent=\"Panggilan dari \"+(m.fromName||\"Pengguna\");$(\"callBar\").classList.remove(\"hidden\")}\nelse if(m.type===\"call-accept\"){status(\"Panggilan diterima.\");joinRoom(m.room,\"Telepon dengan \"+(m.fromName||\"Pengguna\"))}\nelse if(m.type===\"call-reject\"){status(\"Panggilan ditolak.\")}};\nlobby.onclose=function(){setTimeout(connectLobby,3000)};\n}).catch(function(){setTimeout(connectLobby,3000)});\n}\nfunction sendLobby(o){try{if(lobby&&lobby.readyState===1)lobby.send(JSON.stringify(o))}catch(e){}}\nfunction renderOnline(){\nvar ids=Object.keys(online).filter(function(id){return id!==uid}).sort();\nif(!ids.length){$(\"online\").innerHTML='<p class=\"empty\">Belum ada pengguna lain yang online.</p>';return}\n$(\"online\").innerHTML=ids.map(function(id){\nreturn '<div class=\"row\"><span class=\"dot on\"></span><div class=\"grow\"><div class=\"name\">'+esc(online[id])+\n'</div><div class=\"meta\">Online</div></div><button type=\"button\" data-call=\"'+esc(id)+'\">Telepon</button></div>'}).join(\"\");\nArray.prototype.forEach.call($(\"online\").querySelectorAll(\"[data-call]\"),function(b){\nb.onclick=function(){var room=\"call-\"+rand(12).toLowerCase();\nsendLobby({type:\"call-invite\",to:b.dataset.call,room:room});status(\"Memanggil \"+online[b.dataset.call]+\"\u2026\")}});\n}\n$(\"acceptBtn\").onclick=function(){if(!pendingCall)return;$(\"callBar\").classList.add(\"hidden\");\nsendLobby({type:\"call-accept\",to:pendingCall.from,room:pendingCall.room});\njoinRoom(pendingCall.room,\"Telepon\");pendingCall=null};\n$(\"rejectBtn\").onclick=function(){if(!pendingCall)return;$(\"callBar\").classList.add(\"hidden\");\nsendLobby({type:\"call-reject\",to:pendingCall.from,room:pendingCall.room});pendingCall=null};\n\n/* ---------- room aktif ---------- */\nvar roomsCache=[];\nfunction refreshRooms(){\nreturn fetch(\"/rooms\").then(function(r){return r.json()}).then(function(j){\nroomsCache=(j.rooms||[]).slice().sort(function(a,b){return b.count-a.count});\nif(!roomsCache.length){$(\"rooms\").innerHTML='<p class=\"empty\">Belum ada room yang terisi. Gabung Random akan membuat room baru.</p>';return}\n$(\"rooms\").innerHTML=roomsCache.map(function(r,i){\nreturn '<div class=\"row\"><span class=\"dot on\"></span><div class=\"grow\"><div class=\"name\">'+esc(r.name)+\n(i===0?' \u00b7 paling ramai':'')+'</div><div class=\"meta\">'+r.count+' orang</div></div>'+\n'<button type=\"button\" data-join=\"'+esc(r.id)+'\" data-name=\"'+esc(r.name)+'\">Gabung</button></div>'}).join(\"\");\nArray.prototype.forEach.call($(\"rooms\").querySelectorAll(\"[data-join]\"),function(b){\nb.onclick=function(){joinRoom(b.dataset.join,b.dataset.name)}});\n}).catch(function(){$(\"rooms\").innerHTML='<p class=\"empty\">Daftar room gagal dimuat. Mencoba lagi\u2026</p>'});\n}\nfunction busiest(){return roomsCache.filter(function(r){return r.count<12})[0]||null}\n$(\"randomBtn\").onclick=function(){refreshRooms().then(function(){var r=busiest();\nif(r)joinRoom(r.id,r.name);else createRoom()})};\n$(\"busiestBtn\").onclick=function(){refreshRooms().then(function(){var r=busiest();\nif(r)joinRoom(r.id,r.name);else status(\"Belum ada room aktif. Buat room dulu, atau Gabung Random.\")})};\nfunction createRoom(){var code=rand(8);joinRoom(\"room-\"+code.toLowerCase(),\"Room \"+code)}\n$(\"createBtn\").onclick=createRoom;\n\n/* ---------- room + WebRTC mesh ---------- */\nvar roomWs=null,pcs={},senders={},peerNames={},speaking={},peerMic={},localStream=null,micOn=false,hearOn=true,inRoom=false,analyser=null,analyserSrc=null,audioCtx=null,speakTimer=null,micGen=0;\nfunction joinRoom(roomId,roomName){\nif(inRoom)leaveRoom(false);\ninRoom=true;\n$(\"home\").classList.add(\"hidden\");$(\"roomView\").classList.remove(\"hidden\");\n$(\"roomTitle\").textContent=roomName;$(\"roomSub\").textContent=\"Menghubungkan\u2026\";\n$(\"peers\").innerHTML='<div class=\"skel\"></div><div class=\"skel\"></div>';\nstatus(\"\");\ngetToken().then(function(tok){\nroomWs=new WebSocket(wsUrl(roomId,roomName,tok));\nroomWs.onopen=function(){$(\"roomSub\").textContent=\"Terhubung \u00b7 mic \"+(micOn?\"nyala\":\"mati\");\nsendRoom({type:\"mic\",on:micOn});renderPeers()};\nroomWs.onmessage=function(e){var m;try{m=JSON.parse(e.data)}catch(x){return}onRoom(m)};\nroomWs.onclose=function(){if(inRoom){$(\"roomSub\").textContent=\"Koneksi putus. Keluar lalu gabung lagi.\"}};\n}).catch(function(){$(\"roomSub\").textContent=\"Gagal mengambil token. Coba lagi.\"});\n}\nfunction sendRoom(o){try{if(roomWs&&roomWs.readyState===1)roomWs.send(JSON.stringify(o))}catch(e){}}\nfunction onRoom(m){\nif(m.type===\"welcome\"){peerNames={};(m.peers||[]).forEach(function(p){peerNames[p.uid]=p.name});renderPeers()}\nelse if(m.type===\"peer-join\"){peerNames[m.uid]=m.name;renderPeers();makePeer(m.uid,true)}\nelse if(m.type===\"peer-leave\"){delete peerNames[m.uid];delete speaking[m.uid];closePeer(m.uid);renderPeers()}\nelse if(m.type===\"offer\"){peerNames[m.from]=m.fromName||peerNames[m.from]||\"Pengguna\";\nvar pc=makePeer(m.from,false);\npc.setRemoteDescription({type:\"offer\",sdp:m.sdp}).then(function(){return pc.createAnswer()})\n.then(function(a){return pc.setLocalDescription(a).then(function(){\nsendRoom({type:\"answer\",to:m.from,sdp:a.sdp})})}).catch(function(){});renderPeers()}\nelse if(m.type===\"answer\"){var p=pcs[m.from];if(p)p.setRemoteDescription({type:\"answer\",sdp:m.sdp}).catch(function(){})}\nelse if(m.type===\"ice\"){var q=pcs[m.from];if(q&&m.candidate)q.addIceCandidate({candidate:m.candidate,sdpMid:m.sdpMid,sdpMLineIndex:m.sdpMLineIndex}).catch(function(){})}\nelse if(m.type===\"speaking\"){speaking[m.uid]=!!m.on;renderPeers()}\nelse if(m.type===\"mic\"){peerMic[m.uid]=!!m.on;renderPeers()}\nelse if(m.type===\"error\"){status(m.message||\"Room penuh\");leaveRoom(true)}\n}\nfunction makePeer(id,initiator){\nif(pcs[id])return pcs[id];\nvar pc=new RTCPeerConnection({iceServers:[{urls:\"stun:stun.l.google.com:19302\"}]});\npcs[id]=pc;\nif(localStream)localStream.getAudioTracks().forEach(function(t){senders[id]=pc.addTrack(t,localStream)});\npc.onicecandidate=function(e){if(e.candidate)sendRoom({type:\"ice\",to:id,candidate:e.candidate.candidate,\nsdpMid:e.candidate.sdpMid,sdpMLineIndex:e.candidate.sdpMLineIndex})};\npc.ontrack=function(e){var a=document.getElementById(\"audio-\"+CSS.escape(id));\nif(!a){a=document.createElement(\"audio\");a.id=\"audio-\"+id;a.autoplay=true;a.playsInline=true;document.body.appendChild(a)}\na.srcObject=e.streams[0];a.muted=!hearOn;a.play().catch(function(){})};\nif(initiator){pc.createOffer().then(function(o){return pc.setLocalDescription(o).then(function(){\nsendRoom({type:\"offer\",to:id,sdp:o.sdp})})}).catch(function(){})}\nreturn pc;\n}\nfunction closePeer(id){if(pcs[id]){try{pcs[id].close()}catch(e){}delete pcs[id]}delete senders[id];\nvar a=document.getElementById(\"audio-\"+CSS.escape(id));if(a)a.remove()}\nfunction renderPeers(){\nvar ids=Object.keys(peerNames).sort();\nvar html='<div class=\"row\"><span class=\"dot'+(speaking[uid]?\" on\":\"\")+'\"></span><div class=\"grow\"><div class=\"name\">'+\nesc(myName)+' (kamu)</div></div><div class=\"meta\">'+(micOn?\"Mic nyala\":\"Mic mati\")+'</div></div>';\nids.forEach(function(id){html+='<div class=\"row\"><span class=\"dot'+(speaking[id]?\" on\":\"\")+'\"></span><div class=\"grow\"><div class=\"name\">'+\nesc(peerNames[id])+'</div></div><div class=\"meta\">'+(peerMic[id]===false?\"Mic mati\":\"Mic nyala\")+'</div></div>'});\nif(!ids.length)html+='<p class=\"empty\">Baru kamu di sini. Pengguna lain bisa gabung dari Room Aktif atau Gabung Random.</p>';\n$(\"peers\").innerHTML=html;\n}\nfunction setMic(on){\nmicOn=on;$(\"micBtn\").textContent=\"Open Mic: \"+(on?\"Nyala\":\"Mati\");\n$(\"micBtn\").className=on?\"primary\":\"\";\nsendRoom({type:\"mic\",on:on});if(!on){speaking[uid]=false;sendRoom({type:\"speaking\",on:false})}\nif(inRoom)$(\"roomSub\").textContent=\"Terhubung \u00b7 mic \"+(on?\"nyala\":\"mati\");\nrenderPeers();\n}\n/* Matikan mic sungguhan: lepas dari semua peer lalu stop track-nya,\n   supaya indikator mic hijau di HP ikut hilang (enabled=false saja tidak cukup). */\nfunction releaseMic(){\nmicGen++;\nObject.keys(senders).forEach(function(id){\nif(senders[id]&&senders[id].replaceTrack)senders[id].replaceTrack(null).catch(function(){})});\nstopSpeakingWatch();\nif(localStream){localStream.getTracks().forEach(function(t){try{t.stop()}catch(e){}});localStream=null}\n}\nfunction attachMic(s){\nvar track=s.getAudioTracks()[0];\nObject.keys(pcs).forEach(function(id){\nif(senders[id]&&senders[id].replaceTrack){senders[id].replaceTrack(track).catch(function(){})}\nelse{senders[id]=pcs[id].addTrack(track,s);\npcs[id].createOffer().then(function(o){return pcs[id].setLocalDescription(o).then(function(){\nsendRoom({type:\"offer\",to:id,sdp:o.sdp})})}).catch(function(){})}});\n}\n$(\"micBtn\").onclick=function(){\nif(micOn){setMic(false);releaseMic();return}\nvar gen=++micGen;\nnavigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}}).then(function(s){\nif(gen!==micGen){s.getTracks().forEach(function(t){t.stop()});return}\nlocalStream=s;watchSpeaking();attachMic(s);setMic(true);\n}).catch(function(){if(gen===micGen)status(\"Mic tidak diizinkan browser. Izinkan mic lalu coba lagi.\")});\n};\nfunction stopSpeakingWatch(){\nif(speakTimer){clearInterval(speakTimer);speakTimer=null}\nif(analyserSrc){try{analyserSrc.disconnect()}catch(e){}analyserSrc=null}\nanalyser=null;\nif(audioCtx){try{audioCtx.close()}catch(e){}audioCtx=null}\n}\nfunction watchSpeaking(){\nstopSpeakingWatch();\ntry{audioCtx=new (window.AudioContext||window.webkitAudioContext)();\nanalyserSrc=audioCtx.createMediaStreamSource(localStream);analyser=audioCtx.createAnalyser();analyser.fftSize=512;\nanalyserSrc.connect(analyser);var buf=new Uint8Array(analyser.frequencyBinCount);var was=false;\nspeakTimer=setInterval(function(){if(!micOn)return;analyser.getByteTimeDomainData(buf);\nvar sum=0;for(var i=0;i<buf.length;i++){var d=buf[i]-128;sum+=d*d}\nvar on=Math.sqrt(sum/buf.length)>6;\nif(on!==was){was=on;speaking[uid]=on;sendRoom({type:\"speaking\",on:on});renderPeers()}},200);\n}catch(e){}\n}\n$(\"hearBtn\").onclick=function(){hearOn=!hearOn;$(\"hearBtn\").textContent=\"Dengar: \"+(hearOn?\"Nyala\":\"Mati\");\nArray.prototype.forEach.call(document.querySelectorAll(\"audio\"),function(a){a.muted=!hearOn})};\nfunction leaveRoom(backHome){\ninRoom=false;\nif(micOn)setMic(false);\nreleaseMic();\nif(roomWs){try{roomWs.close()}catch(e){}roomWs=null}\nObject.keys(pcs).forEach(closePeer);peerNames={};speaking={};peerMic={};\nif(backHome){$(\"roomView\").classList.add(\"hidden\");$(\"home\").classList.remove(\"hidden\");\nstatus(\"Keluar dari room.\");refreshRooms()}\n}\n$(\"leaveBtn\").onclick=function(){leaveRoom(true)};\n\ninitIdentity().then(function(){connectLobby()});refreshRooms();setInterval(refreshRooms,8000);\n</script>\n</body>\n</html>\n";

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
async function makeToken(env, uid, name) {
  const exp = Math.floor(Date.now() / 1000) + TOKEN_TTL;
  const payload = b64url(new TextEncoder().encode(JSON.stringify({ uid, name, exp })));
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
    "created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, last_seen INTEGER NOT NULL)"
  ).run();
}
async function findIdentity(env, deviceId) {
  if (!env.DB || !validDeviceId(deviceId)) return null;
  await ensureTable(env);
  const hash = await deviceHash(env, deviceId);
  return env.DB.prepare("SELECT id, username FROM voicechat_identities WHERE device_hash = ?")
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
        "cache-control": "public, max-age=300",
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
      const out = { id: ident.id, username: ident.username };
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
      const res = json({ id: ident.id, username });
      res.headers.set("set-cookie", deviceCookie(deviceId));
      return res;
    }
    if (url.pathname === "/token" && request.method === "POST") {
      let body;
      try { body = await request.json(); } catch { return json({ error: "bad_json" }, 400); }
      let uid = String(body.uid || "").slice(0, 64);
      let name = String(body.name || "Pengguna").slice(0, 32);
      const deviceId = resolveDeviceId(request, body);
      if (deviceId && env.DB) {
        const ident = await findIdentity(env, deviceId);
        if (ident) { uid = ident.id; name = ident.username; }
      }
      if (!uid) return json({ error: "uid_required" }, 400);
      return json(await makeToken(env, uid, name));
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
      const stub = env.ROOMS.get(env.ROOMS.idFromName(room));
      const headers = new Headers(request.headers);
      headers.set("x-vc-uid", auth.uid);
      headers.set("x-vc-name", encodeURIComponent(auth.name));
      headers.set("x-vc-room", room);
      headers.set("x-vc-rname", encodeURIComponent(url.searchParams.get("rname") || room));
      return stub.fetch(new Request(request.url, { headers }));
    }
    return json({ ok: false, error: "not_found" }, 404);
  },
};

export class RegistryDO {
  constructor(state, env) { this.state = state; this.rooms = new Map(); }
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/report" && request.method === "POST") {
      const { id, name, count } = await request.json();
      if (count > 0 && id !== "lobby" && !id.startsWith("call-")) {
        this.rooms.set(id, { id, name, count, at: Date.now() });
      } else {
        this.rooms.delete(id);
      }
      return json({ ok: true });
    }
    if (url.pathname === "/rooms") {
      const now = Date.now();
      for (const [id, r] of this.rooms) if (now - r.at > 120000) this.rooms.delete(id);
      const rooms = [...this.rooms.values()]
        .map(({ id, name, count }) => ({ id, name, count }))
        .sort((a, b) => b.count - a.count);
      return json({ rooms });
    }
    return json({ error: "not_found" }, 404);
  }
}

export class RoomDO {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.peers = new Map(); // ws -> {uid, name}
    this.room = null;
    this.roomName = null;
  }

  async report() {
    if (!this.room || this.room === "lobby" || this.room.startsWith("call-")) return;
    try {
      const stub = this.env.REGISTRY.get(this.env.REGISTRY.idFromName("registry"));
      await stub.fetch("https://registry/report", {
        method: "POST",
        body: JSON.stringify({ id: this.room, name: this.roomName || this.room, count: this.peers.size }),
      });
    } catch {}
  }

  broadcast(obj, except) {
    const s = JSON.stringify(obj);
    for (const ws of this.peers.keys()) {
      if (ws !== except) { try { ws.send(s); } catch {} }
    }
  }

  async fetch(request) {
    const uid = request.headers.get("x-vc-uid");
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

    // Koneksi lama uid sama diganti.
    for (const [ws, p] of this.peers) {
      if (p.uid === uid) { try { ws.close(1000, "replaced"); } catch {} this.peers.delete(ws); }
    }

    const others = [...this.peers.values()];
    this.peers.set(server, { uid, name });
    server.send(JSON.stringify({ type: "welcome", self: uid, peers: others }));
    this.broadcast({ type: "peer-join", uid, name }, server);
    this.report();

    server.addEventListener("message", (event) => {
      const raw = typeof event.data === "string" ? event.data : "";
      if (!raw || raw.length > MAX_MSG) return;
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }
      const me = this.peers.get(server);
      if (!me) return;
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
      this.broadcast({ type: "peer-leave", uid: me.uid }, server);
      if (this.peers.size === 0) this.roomName = null;
      this.report();
    };
    server.addEventListener("close", leave);
    server.addEventListener("error", leave);

    return new Response(null, { status: 101, webSocket: client });
  }
}
