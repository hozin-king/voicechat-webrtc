package id.hozinking.voicechat;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.media.AudioManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;
import org.webrtc.AudioSource;
import org.webrtc.AudioTrack;
import org.webrtc.DataChannel;
import org.webrtc.IceCandidate;
import org.webrtc.MediaConstraints;
import org.webrtc.MediaStream;
import org.webrtc.MediaStreamTrack;
import org.webrtc.PeerConnection;
import org.webrtc.PeerConnectionFactory;
import org.webrtc.RtpReceiver;
import org.webrtc.RtpSender;
import org.webrtc.RtpTransceiver;
import org.webrtc.SdpObserver;
import org.webrtc.SessionDescription;

import java.io.IOException;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

import okhttp3.Call;
import okhttp3.Callback;
import okhttp3.MediaType;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.RequestBody;
import okhttp3.Response;
import okhttp3.WebSocket;
import okhttp3.WebSocketListener;

/**
 * Voice Chat milik sendiri: WebRTC mesh + signaling Cloudflare Worker.
 * Secret penandatangan token hanya ada di server; APK meminta token singkat.
 */
public class MainActivity extends Activity {
    private static final String BASE = "https://voicechat-signaling.muchammadhozin.workers.dev";
    private int BG = 0xFFFAF7F2, INK = 0xFF1C1917, MUTED = 0xFF6B6560;
    private int ACCENT = 0xFF0F766E, CARD = 0xFFFFFFFF, LINE = 0xFFE7E0D6;
    private boolean dark;
    private static final int DANGER = 0xFFB42318;

    private final Handler ui = new Handler(Looper.getMainLooper());
    private final OkHttpClient http = new OkHttpClient.Builder()
            .connectTimeout(10, TimeUnit.SECONDS).readTimeout(15, TimeUnit.SECONDS)
            .pingInterval(25, TimeUnit.SECONDS).build();
    private final SecureRandom rnd = new SecureRandom();

    private String uid, myName, token, deviceId;
    private long tokenExp;
    private WebSocket lobbyWs, roomWs;
    private String currentRoom, currentRoomName;
    private boolean micOn = true, hearOn = true, inCallUi = false;
    private boolean wantRoom = false;
    private int roomGen = 0, reconnectAttempt = 0;
    private Runnable heartbeat;

    private PeerConnectionFactory factory;
    private AudioSource audioSource;
    private AudioTrack localTrack;
    private final Map<String, PeerConnection> pcs = new ConcurrentHashMap<>();
    private final Map<String, RtpSender> senders = new ConcurrentHashMap<>();
    private final Map<String, AudioTrack> remoteTracks = new ConcurrentHashMap<>();
    private final Map<String, String> peerNames = new ConcurrentHashMap<>();
    private final Map<String, Boolean> speaking = new ConcurrentHashMap<>();
    private final Map<String, Boolean> peerMic = new ConcurrentHashMap<>();
    private final Map<String, Boolean> peerMuted = new ConcurrentHashMap<>();
    private final Map<String, List<IceCandidate>> iceQueue = new ConcurrentHashMap<>();
    private final java.util.Set<String> remoteReady =
            Collections.newSetFromMap(new ConcurrentHashMap<>());
    private boolean isAdmin = false, selfMuted = false, onlineReady = false, lobbyKicked = false;
    private String roomOwner;
    private volatile long latencyMs = -1;
    private final List<String[]> onlineUsers = Collections.synchronizedList(new ArrayList<>());
    private final List<String[]> activeRooms = Collections.synchronizedList(new ArrayList<>());

    private LinearLayout root, homeView, roomView, roomList, userList, participantList;
    private TextView statusText, roomTitle, roomSub, nameText;
    private Button micBtn, hearBtn, adminBtn;
    private TextView reportsView; // dialog report admin, diperbarui real-time
    private static final int ONLINE_MAX = 30;
    private final StringBuilder logBuf = new StringBuilder();

    // ---------- UI helpers (anti-slop: satu aksen, tanpa gradasi/emoji/glow) ----------
    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    private GradientDrawable bg(int color, int radiusDp, int strokeColor) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(color); d.setCornerRadius(dp(radiusDp));
        if (strokeColor != 0) d.setStroke(dp(1), strokeColor);
        return d;
    }

    private TextView text(String s, int sp, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s); t.setTextSize(sp); t.setTextColor(color);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    private Button button(String label, int bgColor, int fgColor) {
        Button b = new Button(this);
        b.setText(label); b.setTextSize(16); b.setTextColor(fgColor);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setBackground(bg(bgColor, 12, bgColor == CARD ? LINE : 0));
        b.setAllCaps(false); b.setMinHeight(dp(52));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(52));
        b.setLayoutParams(lp);
        return b;
    }

    private TextView actionText(String label, int color) {
        TextView t = text(label, 14, color, true);
        t.setGravity(Gravity.CENTER);
        t.setMinHeight(dp(44));
        t.setPadding(dp(12), dp(10), dp(12), dp(10));
        return t;
    }

    private LinearLayout card() {
        LinearLayout c = new LinearLayout(this);
        c.setOrientation(LinearLayout.VERTICAL);
        c.setBackground(bg(CARD, 14, LINE));
        c.setPadding(dp(16), dp(14), dp(16), dp(14));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(16); c.setLayoutParams(lp);
        return c;
    }

    private void skeleton(LinearLayout parent, int rows) {
        parent.removeAllViews();
        for (int i = 0; i < rows; i++) {
            View bar = new View(this);
            bar.setBackground(bg(LINE, 8, 0));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    i % 2 == 0 ? dp(220) : dp(160), dp(16));
            lp.topMargin = dp(14); bar.setLayoutParams(lp);
            parent.addView(bar);
        }
    }

    private void sectionTitle(LinearLayout parent, String s) {
        TextView t = text(s, 13, MUTED, true);
        t.setLetterSpacing(0.04f);
        parent.addView(t);
    }

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        Thread.setDefaultUncaughtExceptionHandler((t, e) -> {
            log("crash: " + e);
            ui.post(() -> toast("Terjadi kesalahan, aplikasi tetap dibuka"));
        });
        SharedPreferences p = getSharedPreferences("vc", MODE_PRIVATE);
        uid = p.getString("uid", null);
        if (uid == null) {
            uid = "u" + Long.toString(Math.abs(rnd.nextLong()), 36);
            p.edit().putString("uid", uid).apply();
        }
        myName = p.getString("name", "Pengguna " + uid.substring(1, Math.min(5, uid.length())).toUpperCase());
        deviceId = p.getString("deviceId", null);
        if (deviceId == null) {
            deviceId = java.util.UUID.randomUUID().toString();
            p.edit().putString("deviceId", deviceId).apply();
        }
        String anonId = p.getString("anonId", null);
        if (anonId != null) uid = anonId;
        dark = (getResources().getConfiguration().uiMode
                & android.content.res.Configuration.UI_MODE_NIGHT_MASK)
                == android.content.res.Configuration.UI_MODE_NIGHT_YES;
        if (dark) { BG = 0xFF141210; INK = 0xFFF5F0E8; MUTED = 0xFFA89F94;
            ACCENT = 0xFF2DD4BF; CARD = 0xFF211D1A; LINE = 0xFF38312B; }
        buildUi();
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, 7);
        }
        initWebRtc();
        fetchIdentity();
        refreshRooms();
    }

    private void buildUi() {
        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(BG);
        root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(20), dp(24), dp(20), dp(24));
        scroll.addView(root);

        homeView = new LinearLayout(this);
        homeView.setOrientation(LinearLayout.VERTICAL);
        root.addView(homeView);

        LinearLayout head = new LinearLayout(this);
        head.setGravity(Gravity.CENTER_VERTICAL);
        TextView title = text("Voice Chat", 26, INK, true);
        title.setLayoutParams(new LinearLayout.LayoutParams(0,
                LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        head.addView(title);
        adminBtn = button("Report", CARD, INK);
        adminBtn.setTextSize(14);
        adminBtn.setLayoutParams(new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, dp(44)));
        adminBtn.setVisibility(View.GONE);
        adminBtn.setOnClickListener(v -> showReports());
        head.addView(adminBtn);
        homeView.addView(head);
        nameText = text(myName + "  ·  ID " + uid + "  ·  ketuk untuk ganti nama", 14, MUTED, false);
        nameText.setPadding(0, dp(4), 0, dp(20));
        nameText.setOnClickListener(v -> editName());
        homeView.addView(nameText);

        Button random = button("Gabung Random", ACCENT, Color.WHITE);
        random.setOnClickListener(v -> joinRandom());
        homeView.addView(random);

        LinearLayout secondRow = new LinearLayout(this);
        LinearLayout.LayoutParams srLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        srLp.topMargin = dp(10); secondRow.setLayoutParams(srLp);
        Button busiest = button("Room Paling Ramai", CARD, INK);
        busiest.setTextSize(14);
        busiest.setOnClickListener(v -> joinBusiest());
        Button create = button("Buat Room", CARD, INK);
        create.setTextSize(14);
        create.setOnClickListener(v -> {
            String id = "room-" + randCode(8);
            joinRoom(id, "Room " + id.substring(5).toUpperCase());
        });
        for (Button b : new Button[]{busiest, create}) {
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, dp(52), 1f);
            lp.leftMargin = dp(4); lp.rightMargin = dp(4);
            b.setLayoutParams(lp); secondRow.addView(b);
        }
        homeView.addView(secondRow);

        LinearLayout roomsCard = card();
        LinearLayout roomsHead = new LinearLayout(this);
        roomsHead.setGravity(Gravity.CENTER_VERTICAL);
        TextView rt = text("Room Aktif", 13, MUTED, true);
        rt.setLayoutParams(new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        roomsHead.addView(rt);
        TextView refresh = text("Segarkan", 14, ACCENT, true);
        refresh.setPadding(dp(12), dp(8), dp(4), dp(8));
        refresh.setOnClickListener(v -> refreshRooms());
        roomsHead.addView(refresh);
        roomsCard.addView(roomsHead);
        roomList = new LinearLayout(this);
        roomList.setOrientation(LinearLayout.VERTICAL);
        roomsCard.addView(roomList);
        homeView.addView(roomsCard);

        LinearLayout usersCard = card();
        sectionTitle(usersCard, "PENGGUNA ONLINE");
        userList = new LinearLayout(this);
        userList.setOrientation(LinearLayout.VERTICAL);
        usersCard.addView(userList);
        homeView.addView(usersCard);

        // --- layar room/panggilan ---
        roomView = new LinearLayout(this);
        roomView.setOrientation(LinearLayout.VERTICAL);
        roomView.setVisibility(View.GONE);
        root.addView(roomView);
        roomTitle = text("", 24, INK, true);
        roomView.addView(roomTitle);
        roomSub = text("", 14, MUTED, false);
        roomSub.setPadding(0, dp(4), 0, dp(8));
        roomView.addView(roomSub);
        LinearLayout partCard = card();
        sectionTitle(partCard, "TERHUBUNG");
        participantList = new LinearLayout(this);
        participantList.setOrientation(LinearLayout.VERTICAL);
        partCard.addView(participantList);
        roomView.addView(partCard);

        LinearLayout controls = new LinearLayout(this);
        controls.setOrientation(LinearLayout.HORIZONTAL);
        LinearLayout.LayoutParams ctrlLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        ctrlLp.topMargin = dp(20); controls.setLayoutParams(ctrlLp);
        micBtn = button("Open Mic: Nyala", ACCENT, Color.WHITE);
        hearBtn = button("Dengar: Nyala", CARD, INK);
        Button leaveBtn = button("Keluar", DANGER, Color.WHITE);
        for (Button b : new Button[]{micBtn, hearBtn, leaveBtn}) {
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, dp(56), 1f);
            lp.leftMargin = dp(4); lp.rightMargin = dp(4);
            b.setLayoutParams(lp); b.setTextSize(14);
            controls.addView(b);
        }
        micBtn.setOnClickListener(v -> setMic(!micOn));
        hearBtn.setOnClickListener(v -> setHear(!hearOn));
        leaveBtn.setOnClickListener(v -> leaveRoom(true));
        roomView.addView(controls);

        statusText = text("Menghubungkan…", 13, MUTED, false);
        statusText.setPadding(0, dp(20), 0, 0);
        root.addView(statusText);
        setContentView(scroll);
        skeleton(roomList, 3); skeleton(userList, 3);
    }

    private String randCode(int n) {
        String chars = "abcdefghjkmnpqrstuvwxyz23456789";
        StringBuilder s = new StringBuilder();
        for (int i = 0; i < n; i++) s.append(chars.charAt(rnd.nextInt(chars.length())));
        return s.toString();
    }

    private void editName() {
        EditText input = new EditText(this);
        input.setText(myName); input.setSelection(myName.length());
        new AlertDialog.Builder(this).setTitle("Nama tampilan").setView(input)
                .setPositiveButton("Simpan", (d, w) -> {
                    String n = input.getText().toString().trim();
                    if (!n.isEmpty()) {
                        myName = n.substring(0, Math.min(32, n.length()));
                        getSharedPreferences("vc", MODE_PRIVATE).edit().putString("name", myName).apply();
                        nameText.setText(myName + "  ·  ID " + uid + "  ·  ketuk untuk ganti nama");
                        saveUsernameToServer(myName);
                        renderUsers();
                        token = null; connectLobby();
                    }
                }).setNegativeButton("Batal", null).show();
    }

    private void toast(String s) { Toast.makeText(this, s, Toast.LENGTH_SHORT).show(); }
    private void status(String s) { ui.post(() -> statusText.setText(s)); log(s); }
    private void log(String s) {
        synchronized (logBuf) {
            logBuf.append(s).append('\n');
            if (logBuf.length() > 8000) logBuf.delete(0, logBuf.length() - 8000);
        }
    }

    // ---------- token singkat dari server (secret tidak ada di APK) ----------
    private interface TokenCb { void ok(String token); void fail(String why); }

    // Identitas anonim persisten: ID perangkat UUID tersimpan lokal,
    // ID anonim + username disimpan server di database Cloudflare (D1).
    private void fetchIdentity() {
        try {
            JSONObject body = new J().put("deviceId", deviceId)
                    .put("legacyUid", uid).put("legacyName", myName).put("client", "apk");
            Request req = new Request.Builder().url(BASE + "/identity")
                    .post(RequestBody.create(body.toString(), MediaType.get("application/json"))).build();
            http.newCall(req).enqueue(new Callback() {
                public void onFailure(Call c, IOException e) { ui.post(MainActivity.this::connectLobby); }
                public void onResponse(Call c, Response r) throws IOException {
                    String s = r.body() != null ? r.body().string() : "";
                    try {
                        JSONObject j = new JSONObject(s);
                        uid = j.getString("id"); myName = j.getString("username");
                        isAdmin = j.optBoolean("admin", false);
                        getSharedPreferences("vc", MODE_PRIVATE).edit()
                                .putString("anonId", uid).putString("name", myName).apply();
                        ui.post(() -> {
                            nameText.setText(myName + "  ·  ID " + uid + "  ·  ketuk untuk ganti nama");
                            if (adminBtn != null)
                                adminBtn.setVisibility(isAdmin ? View.VISIBLE : View.GONE);
                            renderUsers();
                        });
                    } catch (Exception ignored) {}
                    ui.post(MainActivity.this::connectLobby);
                }
            });
        } catch (Exception e) { connectLobby(); }
    }

    private void saveUsernameToServer(String name) {
        try {
            JSONObject body = new J().put("deviceId", deviceId).put("username", name);
            Request req = new Request.Builder().url(BASE + "/identity/username")
                    .post(RequestBody.create(body.toString(), MediaType.get("application/json"))).build();
            http.newCall(req).enqueue(new Callback() {
                public void onFailure(Call c, IOException e) { status("Nama tersimpan lokal, server belum terjangkau."); }
                public void onResponse(Call c, Response r) {
                    if (r.isSuccessful()) status("Nama tersimpan di server: " + name);
                }
            });
        } catch (Exception ignored) {}
    }

    private void fetchToken(TokenCb cb) {
        if (token != null && System.currentTimeMillis() / 1000 < tokenExp - 30) {
            cb.ok(token); return;
        }
        try {
            JSONObject body = new J().put("uid", uid).put("name", myName).put("deviceId", deviceId);
            Request req = new Request.Builder().url(BASE + "/token")
                    .post(RequestBody.create(body.toString(), MediaType.get("application/json"))).build();
            http.newCall(req).enqueue(new Callback() {
                public void onFailure(Call c, IOException e) { cb.fail("jaringan: " + e.getMessage()); }
                public void onResponse(Call c, Response r) throws IOException {
                    String s = r.body() != null ? r.body().string() : "";
                    if (!r.isSuccessful()) { cb.fail("server " + r.code()); return; }
                    try {
                        JSONObject j = new JSONObject(s);
                        token = j.getString("token"); tokenExp = j.optLong("exp", 0);
                        cb.ok(token);
                    } catch (Exception e) { cb.fail("token tidak terbaca"); }
                }
            });
        } catch (Exception e) { cb.fail(e.getMessage()); }
    }

    private String wsUrl(String room, String roomName, String tok) {
        String u = BASE.replace("https://", "wss://") + "/ws?room=" + room + "&token=" + tok;
        if (roomName != null) {
            try { u += "&rname=" + java.net.URLEncoder.encode(roomName, "UTF-8"); }
            catch (Exception ignored) {}
        }
        return u;
    }

    // ---------- lobby: presence + panggilan 1-1 ----------
    private void connectLobby() {
        if (lobbyKicked) return;
        fetchToken(new TokenCb() {
            public void ok(String tok) {
                if (lobbyWs != null) lobbyWs.close(1000, "reconnect");
                Request req = new Request.Builder().url(wsUrl("lobby", null, tok)).build();
                final WebSocket[] holder = new WebSocket[1];
                holder[0] = http.newWebSocket(req, new WebSocketListener() {
                    public void onOpen(WebSocket ws, Response r) {
                        if (ws == lobbyWs) status("Terhubung. Siap gabung room atau telepon.");
                    }
                    public void onMessage(WebSocket ws, String msg) {
                        if (ws == lobbyWs) onLobbyMessage(msg);
                    }
                    public void onClosed(WebSocket ws, int code, String reason) {
                        if (ws != lobbyWs || lobbyKicked) return;
                        if ("replaced".equals(reason)) return;
                        ui.postDelayed(MainActivity.this::connectLobby, 3000);
                    }
                    public void onFailure(WebSocket ws, Throwable t, Response r) {
                        if (ws != lobbyWs || lobbyKicked) return;
                        status("Koneksi lobby putus, mencoba lagi…");
                        token = null;
                        ui.postDelayed(MainActivity.this::connectLobby, 4000);
                    }
                });
                lobbyWs = holder[0];
            }
            public void fail(String why) {
                status("Gagal mengambil token: " + why);
                ui.postDelayed(MainActivity.this::connectLobby, 5000);
            }
        });
    }

    private void onLobbyMessage(String msg) {
        try {
            JSONObject j = new JSONObject(msg);
            String type = j.optString("type");
            if (type.equals("welcome")) {
                onlineReady = true;
                onlineUsers.clear();
                JSONArray peers = j.optJSONArray("peers");
                // Server mengirim lama->baru; tampilkan terbaru di atas,
                // satu baris per ID anonim (dedupe).
                if (peers != null) for (int i = peers.length() - 1; i >= 0; i--) {
                    JSONObject p = peers.getJSONObject(i);
                    String pid = p.getString("uid");
                    boolean dup = false;
                    synchronized (onlineUsers) {
                        for (String[] u : onlineUsers) if (u[0].equals(pid)) dup = true;
                    }
                    if (!pid.equals(uid) && !dup)
                        onlineUsers.add(new String[]{pid, p.optString("name", "Pengguna")});
                }
                applyRooms(j.optJSONArray("rooms"));
                ui.post(this::renderUsers);
            } else if (type.equals("rooms")) {
                // Push real-time Room Aktif, tanpa refresh/polling.
                applyRooms(j.optJSONArray("rooms"));
            } else if (type.equals("peer-update")) {
                String id = j.getString("uid");
                String nm = j.optString("name", "Pengguna");
                if (!id.equals(uid)) {
                    onlineUsers.removeIf(u -> u[0].equals(id));
                    onlineUsers.add(0, new String[]{id, nm});
                    ui.post(this::renderUsers);
                }
                if (peerNames.containsKey(id)) {
                    peerNames.put(id, nm);
                    ui.post(this::renderParticipants);
                }
            } else if (type.equals("report-new")) {
                if (isAdmin) {
                    JSONObject r = j.optJSONObject("report");
                    status("Report baru masuk.");
                    if (r != null) ui.post(() -> prependReport(r));
                }
            } else if (type.equals("peer-join")) {
                String id = j.getString("uid");
                if (!id.equals(uid)) {
                    onlineUsers.removeIf(u -> u[0].equals(id));
                    onlineUsers.add(0, new String[]{id, j.optString("name", "Pengguna")});
                    ui.post(this::renderUsers);
                }
            } else if (type.equals("peer-leave")) {
                String id = j.getString("uid");
                onlineUsers.removeIf(u -> u[0].equals(id));
                ui.post(this::renderUsers);
            } else if (type.equals("kicked")) {
                lobbyKicked = true; onlineReady = false;
                status("Kamu dikeluarkan oleh admin.");
                ui.post(this::renderUsers);
            } else if (type.equals("call-invite")) {
                String from = j.getString("from"), fromName = j.optString("fromName", "Pengguna");
                String room = j.getString("room");
                ui.post(() -> incomingCall(from, fromName, room));
            } else if (type.equals("call-accept")) {
                String room = j.getString("room");
                ui.post(() -> joinRoom(room, "Telepon dengan " + j.optString("fromName", "Pengguna")));
            } else if (type.equals("call-reject")) {
                ui.post(() -> toast("Panggilan ditolak"));
                status("Panggilan ditolak.");
            }
        } catch (Exception e) { log("lobby msg: " + e); }
    }

    private void incomingCall(String from, String fromName, String room) {
        if (inCallUi) {
            sendLobby(new J().put("type", "call-reject").put("to", from).put("room", room));
            return;
        }
        new AlertDialog.Builder(this)
                .setTitle("Panggilan masuk")
                .setMessage(fromName + " menelepon kamu.")
                .setPositiveButton("Terima", (d, w) -> {
                    sendLobby(new J().put("type", "call-accept").put("to", from).put("room", room));
                    joinRoom(room, "Telepon dengan " + fromName);
                })
                .setNegativeButton("Tolak", (d, w) ->
                        sendLobby(new J().put("type", "call-reject").put("to", from).put("room", room)))
                .setCancelable(false).show();
    }

    private void sendLobby(JSONObject j) {
        try { if (lobbyWs != null) lobbyWs.send(j.toString()); }
        catch (Exception e) { log("sendLobby " + e); }
    }

    private void callUser(String targetUid, String targetName) {
        if (inCallUi) { toast("Kamu sedang di room"); return; }
        String room = "call-" + randCode(12);
        sendLobby(new J().put("type", "call-invite").put("to", targetUid).put("room", room));
        status("Menelepon " + targetName + "… menunggu diterima.");
    }

    // ---------- daftar room aktif + join random ----------
    private void applyRooms(JSONArray arr) {
        if (arr == null) return;
        try {
            List<String[]> fresh = new ArrayList<>();
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.getJSONObject(i);
                fresh.add(new String[]{o.getString("id"),
                        o.optString("name", o.getString("id")),
                        String.valueOf(o.optInt("count", 0))});
            }
            synchronized (activeRooms) {
                activeRooms.clear();
                activeRooms.addAll(fresh);
            }
            ui.post(this::renderRooms);
        } catch (Exception e) { log("rooms apply " + e); }
    }

    private void refreshRooms() {
        if (activeRooms.isEmpty()) ui.post(() -> skeleton(roomList, 3));
        Request req = new Request.Builder().url(BASE + "/rooms").build();
        http.newCall(req).enqueue(new Callback() {
            public void onFailure(Call c, IOException e) { status("Gagal memuat room aktif: " + e.getMessage()); }
            public void onResponse(Call c, Response r) throws IOException {
                String s = r.body() != null ? r.body().string() : "";
                try {
                    applyRooms(new JSONObject(s).optJSONArray("rooms"));
                } catch (Exception e) { log("rooms parse " + e); }
            }
        });
    }

    private void joinRandom() {
        List<String[]> open = new ArrayList<>();
        synchronized (activeRooms) {
            for (String[] r : activeRooms) {
                int count = Integer.parseInt(r[2]);
                if (count >= 1 && count < 12) open.add(r);
            }
        }
        if (!open.isEmpty()) {
            String[] pick = open.get(rnd.nextInt(open.size()));
            joinRoom(pick[0], pick[1]);
        } else {
            String id = "room-" + randCode(8);
            status("Belum ada room aktif, membuat room baru untukmu.");
            joinRoom(id, "Room " + id.substring(5).toUpperCase());
        }
    }

    private void joinBusiest() {
        String[] best = null;
        synchronized (activeRooms) {
            for (String[] r : activeRooms) {
                int count = Integer.parseInt(r[2]);
                if (count >= 1 && count < 12
                        && (best == null || count > Integer.parseInt(best[2]))) best = r;
            }
        }
        if (best != null) joinRoom(best[0], best[1]);
        else { toast("Belum ada room aktif"); refreshRooms(); }
    }

    private void renderRooms() {
        roomList.removeAllViews();
        List<String[]> copy;
        synchronized (activeRooms) { copy = new ArrayList<>(activeRooms); }
        if (copy.isEmpty()) {
            TextView t = text("Belum ada room yang terisi. Gabung Random akan membuat room baru.", 14, MUTED, false);
            t.setPadding(0, dp(10), 0, dp(2));
            roomList.addView(t);
            return;
        }
        for (String[] r : copy) {
            LinearLayout row = new LinearLayout(this);
            row.setGravity(Gravity.CENTER_VERTICAL);
            row.setPadding(0, dp(10), 0, dp(10));
            row.setMinimumHeight(dp(48));
            TextView name = text(r[1], 16, INK, false);
            name.setLayoutParams(new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
            row.addView(name);
            row.addView(text(r[2] + " orang", 14, MUTED, false));
            TextView join = text("Gabung", 14, ACCENT, true);
            join.setPadding(dp(16), dp(8), dp(4), dp(8));
            row.addView(join);
            row.setOnClickListener(v -> joinRoom(r[0], r[1]));
            roomList.addView(row);
        }
    }

    private void renderUsers() {
        if (userList == null) return;
        userList.removeAllViews();
        if (!onlineReady) { skeleton(userList, 3); return; }
        List<String[]> copy;
        synchronized (onlineUsers) { copy = new ArrayList<>(onlineUsers); }
        copy.removeIf(u -> u[0].equals(uid));
        userList.addView(userRow(uid, myName + " (kamu)", true));
        int shown = Math.min(copy.size(), ONLINE_MAX);
        for (int i = 0; i < shown; i++)
            userList.addView(userRow(copy.get(i)[0], copy.get(i)[1], false));
        if (copy.size() > shown) {
            TextView more = text("+" + (copy.size() - shown) + " pengguna lain online",
                    14, MUTED, false);
            more.setPadding(0, dp(10), 0, dp(2));
            userList.addView(more);
        }
    }

    private LinearLayout userRow(String id, String name, boolean self) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.VERTICAL);
        row.setPadding(0, dp(10), 0, dp(10));
        row.setMinimumHeight(dp(48));
        LinearLayout top = new LinearLayout(this);
        top.setGravity(Gravity.CENTER_VERTICAL);
        TextView nameView = text(name, 16, INK, false);
        nameView.setLayoutParams(new LinearLayout.LayoutParams(
                0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        top.addView(nameView);
        top.addView(text("Online", 13, MUTED, false));
        row.addView(top);
        if (!self) {
            LinearLayout acts = new LinearLayout(this);
            acts.setGravity(Gravity.END);
            TextView report = actionText("Laporkan", MUTED);
            report.setOnClickListener(v -> reportUser(id, name, "lobby"));
            acts.addView(report);
            if (isAdmin) {
                TextView kick = actionText("Keluarkan", DANGER);
                kick.setOnClickListener(v -> confirmKick(name,
                        () -> sendLobby(new J().put("type", "kick").put("to", id))));
                acts.addView(kick);
            }
            TextView call = actionText("Telepon", ACCENT);
            call.setOnClickListener(v -> callUser(id, name));
            acts.addView(call);
            row.addView(acts);
        }
        return row;
    }

    private void confirmKick(String name, Runnable action) {
        new AlertDialog.Builder(this).setTitle("Keluarkan pengguna")
                .setMessage("Keluarkan " + name + "?")
                .setPositiveButton("Keluarkan", (d, w) -> action.run())
                .setNegativeButton("Batal", null).show();
    }

    private void reportUser(String targetId, String targetName, String room) {
        EditText input = new EditText(this);
        input.setHint("Alasan (boleh kosong)");
        new AlertDialog.Builder(this).setTitle("Laporkan " + targetName).setView(input)
                .setPositiveButton("Kirim", (d, w) -> {
                    String reason = input.getText().toString().trim();
                    fetchToken(new TokenCb() {
                        public void ok(String tok) {
                            try {
                                JSONObject body = new J().put("token", tok)
                                        .put("targetUid", targetId).put("targetName", targetName)
                                        .put("room", room).put("reason", reason);
                                Request req = new Request.Builder().url(BASE + "/report")
                                        .post(RequestBody.create(body.toString(),
                                                MediaType.get("application/json"))).build();
                                http.newCall(req).enqueue(new Callback() {
                                    public void onFailure(Call c, IOException e) {
                                        status("Report gagal terkirim.");
                                    }
                                    public void onResponse(Call c, Response r) {
                                        status(r.isSuccessful()
                                                ? "Report terkirim. Terima kasih."
                                                : "Report gagal terkirim.");
                                    }
                                });
                            } catch (Exception e) { status("Report gagal terkirim."); }
                        }
                        public void fail(String why) { status("Report gagal terkirim."); }
                    });
                }).setNegativeButton("Batal", null).show();
    }

    private void showReports() {
        if (!isAdmin) return;
        fetchToken(new TokenCb() {
            public void ok(String tok) {
                Request req = new Request.Builder().url(BASE + "/admin/reports")
                        .header("Authorization", "Bearer " + tok).build();
                http.newCall(req).enqueue(new Callback() {
                    public void onFailure(Call c, IOException e) {
                        status("Report gagal dimuat.");
                    }
                    public void onResponse(Call c, Response r) throws IOException {
                        String body = r.body() != null ? r.body().string() : "";
                        StringBuilder out = new StringBuilder();
                        try {
                            JSONArray arr = new JSONObject(body).optJSONArray("reports");
                            if (arr == null || arr.length() == 0) out.append("Belum ada report.");
                            else for (int i = 0; i < arr.length(); i++) {
                                JSONObject o = arr.getJSONObject(i);
                                out.append(o.optString("target_name", o.optString("target_id")))
                                        .append("\ndari ").append(o.optString("reporter_name",
                                                o.optString("reporter_id")))
                                        .append(" · ").append(o.optString("room", "-"));
                                String reason = o.optString("reason", "");
                                if (!reason.isEmpty()) out.append(" · ").append(reason);
                                out.append("\n\n");
                            }
                        } catch (Exception e) { out.append("Report gagal dibaca."); }
                        ui.post(() -> {
                            reportsView = text(out.toString().trim(), 15, INK, false);
                            reportsView.setPadding(dp(20), dp(12), dp(20), dp(4));
                            android.widget.ScrollView sv = new android.widget.ScrollView(MainActivity.this);
                            sv.addView(reportsView);
                            new AlertDialog.Builder(MainActivity.this)
                                    .setTitle("Report Pengguna").setView(sv)
                                    .setPositiveButton("Tutup", (d, w) -> reportsView = null)
                                    .setOnDismissListener(d -> reportsView = null)
                                    .show();
                        });
                    }
                });
            }
            public void fail(String why) { status("Report gagal dimuat."); }
        });
    }

    private void prependReport(JSONObject o) {
        if (reportsView == null) return;
        String line = o.optString("target_name", o.optString("target_id"))
                + "\ndari " + o.optString("reporter_name", o.optString("reporter_id"))
                + " · " + o.optString("room", "-");
        String reason = o.optString("reason", "");
        if (!reason.isEmpty()) line += " · " + reason;
        String old = reportsView.getText().toString();
        reportsView.setText("Belum ada report.".equals(old) ? line : line + "\n\n" + old);
    }

    // ---------- room ----------
    private void joinRoom(String roomId, String roomName) {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, 7);
            toast("Izinkan mic dulu, lalu gabung lagi");
            return;
        }
        if (inCallUi && roomId.equals(currentRoom)) return;
        currentRoom = roomId; currentRoomName = roomName;
        roomOwner = null; selfMuted = false; peerMuted.clear();
        wantRoom = true; reconnectAttempt = 0;
        inCallUi = true;
        ui.post(() -> {
            homeView.setVisibility(View.GONE);
            roomView.setVisibility(View.VISIBLE);
            roomTitle.setText(roomName);
            roomSub.setText("Menghubungkan…");
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
            am.setMode(AudioManager.MODE_IN_COMMUNICATION);
            am.setSpeakerphoneOn(true);
            peerNames.clear(); speaking.clear(); peerMic.clear(); peerMuted.clear();
            skeleton(participantList, 3);
            updateControlLabels();
        });
        connectRoom();
        startStatsPoll();
    }

    private void connectRoom() {
        if (!wantRoom || currentRoom == null) return;
        final int gen = ++roomGen;
        final String roomId = currentRoom, roomName = currentRoomName;
        if (reconnectAttempt > 0) token = null; // token segar tiap sambung ulang
        fetchToken(new TokenCb() {
            public void ok(String tok) {
                if (!wantRoom || gen != roomGen) return;
                Request req = new Request.Builder().url(wsUrl(roomId, roomName, tok)).build();
                roomWs = http.newWebSocket(req, new WebSocketListener() {
                    public void onOpen(WebSocket ws, Response r) {
                        if (gen != roomGen) { ws.close(1000, "stale"); return; }
                        reconnectAttempt = 0;
                        status("Masuk " + roomName + ".");
                        ui.post(MainActivity.this::updateRoomSub);
                        sendRoom(new J().put("type", "mic").put("on", micOn));
                        startHeartbeat(gen);
                    }
                    public void onMessage(WebSocket ws, String msg) { if (gen == roomGen) onRoomMessage(msg); }
                    public void onClosed(WebSocket ws, int code, String reason) {
                        if (gen != roomGen) return;
                        if ("replaced".equals(reason) || "kicked".equals(reason)) {
                            status("Koneksi room berakhir (" + reason + ").");
                            return;
                        }
                        scheduleReconnect("closed");
                    }
                    public void onFailure(WebSocket ws, Throwable t, Response r) {
                        if (gen == roomGen) { token = null; scheduleReconnect(t.getMessage()); }
                    }
                });
            }
            public void fail(String why) {
                if (gen == roomGen) scheduleReconnect("token: " + why);
            }
        });
    }

    private void startHeartbeat(int gen) {
        if (heartbeat != null) ui.removeCallbacks(heartbeat);
        heartbeat = new Runnable() {
            public void run() {
                if (!wantRoom || gen != roomGen) return;
                sendRoom(new J().put("type", "mic").put("on", micOn));
                ui.postDelayed(this, 20000);
            }
        };
        ui.postDelayed(heartbeat, 20000);
    }

    private void scheduleReconnect(String why) {
        if (!wantRoom) return;
        if (heartbeat != null) ui.removeCallbacks(heartbeat);
        for (String id : new ArrayList<>(pcs.keySet())) closePeer(id);
        peerNames.clear(); speaking.clear(); peerMic.clear(); peerMuted.clear();
        latencyMs = -1;
        reconnectAttempt++;
        long delay = Math.min(15000, 1000L << Math.min(reconnectAttempt - 1, 4));
        status("Koneksi room putus (" + why + "), menyambung lagi…");
        ui.post(() -> { roomSub.setText("Koneksi putus. Menyambung lagi otomatis…");
            skeleton(participantList, 3); });
        ui.postDelayed(this::connectRoom, delay);
    }

    private void sendRoom(JSONObject j) {
        try { if (roomWs != null) roomWs.send(j.toString()); }
        catch (Exception e) { log("sendRoom " + e); }
    }

    private void onRoomMessage(String msg) {
        try {
            JSONObject j = new JSONObject(msg);
            String type = j.optString("type");
            switch (type) {
                case "welcome": {
                    peerNames.clear(); peerMuted.clear();
                    roomOwner = j.isNull("owner") ? null : j.optString("owner", null);
                    JSONArray mutedArr = j.optJSONArray("muted");
                    if (mutedArr != null) for (int i = 0; i < mutedArr.length(); i++)
                        peerMuted.put(mutedArr.getString(i), true);
                    selfMuted = Boolean.TRUE.equals(peerMuted.get(uid));
                    JSONArray peers = j.optJSONArray("peers");
                    if (peers != null) for (int i = 0; i < peers.length(); i++) {
                        JSONObject p = peers.getJSONObject(i);
                        String pid = p.getString("uid");
                        if (pid.equals(uid)) continue;
                        peerNames.put(pid, p.optString("name", "Pengguna"));
                        // Inisiator deterministik: uid lebih kecil membuat offer,
                        // dari welcome maupun peer-join.
                        if (uid.compareTo(pid) < 0) createPeer(pid, true);
                    }
                    ui.post(this::renderParticipants);
                    break;
                }
                case "peer-join": {
                    String id = j.getString("uid");
                    if (id.equals(uid)) break;
                    peerNames.put(id, j.optString("name", "Pengguna"));
                    if (!j.isNull("owner")) roomOwner = j.optString("owner", roomOwner);
                    ui.post(this::renderParticipants);
                    if (uid.compareTo(id) < 0) createPeer(id, true);
                    break;
                }
                case "peer-leave": {
                    String id = j.getString("uid");
                    peerNames.remove(id); speaking.remove(id); peerMic.remove(id);
                    peerMuted.remove(id);
                    roomOwner = j.isNull("owner") ? null : j.optString("owner", roomOwner);
                    closePeer(id);
                    ui.post(this::renderParticipants);
                    break;
                }
                case "offer": {
                    String from = j.getString("from");
                    peerNames.putIfAbsent(from, j.optString("fromName", "Pengguna"));
                    PeerConnection pc = createPeer(from, false);
                    pc.setRemoteDescription(new SdpObserver() {
                        public void onCreateSuccess(SessionDescription sdp) {}
                        public void onSetSuccess() { flushIce(from); }
                        public void onCreateFailure(String x) {}
                        public void onSetFailure(String x) { log("offer set gagal " + x); }
                    }, new SessionDescription(SessionDescription.Type.OFFER, j.getString("sdp")));
                    pc.createAnswer(new SdpObserver() {
                        public void onCreateSuccess(SessionDescription sdp) {
                            pc.setLocalDescription(new SimpleSdp(), sdp);
                            sendRoom(new J().put("type", "answer").put("to", from).put("sdp", sdp.description));
                        }
                        public void onSetSuccess() {}
                        public void onCreateFailure(String s) { log("answer gagal " + s); }
                        public void onSetFailure(String s) { log("answer set gagal " + s); }
                    }, new MediaConstraints());
                    ui.post(this::renderParticipants);
                    break;
                }
                case "answer": {
                    String from = j.getString("from");
                    PeerConnection pc = pcs.get(from);
                    if (pc != null) pc.setRemoteDescription(new SdpObserver() {
                        public void onCreateSuccess(SessionDescription sdp) {}
                        public void onSetSuccess() { flushIce(from); }
                        public void onCreateFailure(String x) {}
                        public void onSetFailure(String x) { log("answer set gagal " + x); }
                    }, new SessionDescription(SessionDescription.Type.ANSWER, j.getString("sdp")));
                    break;
                }
                case "ice": {
                    String from = j.getString("from");
                    IceCandidate cand = new IceCandidate(j.optString("sdpMid"),
                            j.optInt("sdpMLineIndex"), j.getString("candidate"));
                    PeerConnection pc = pcs.get(from);
                    if (pc != null && remoteReady.contains(from)) pc.addIceCandidate(cand);
                    else iceQueue.computeIfAbsent(from,
                            k -> Collections.synchronizedList(new ArrayList<>())).add(cand);
                    break;
                }
                case "speaking": {
                    speaking.put(j.getString("uid"), j.optBoolean("on"));
                    ui.post(this::renderParticipants);
                    break;
                }
                case "mic": {
                    peerMic.put(j.getString("uid"), j.optBoolean("on"));
                    ui.post(this::renderParticipants);
                    break;
                }
                case "peer-muted": {
                    peerMuted.put(j.getString("uid"), j.optBoolean("on"));
                    if (j.getString("uid").equals(uid)) selfMuted = j.optBoolean("on");
                    ui.post(this::renderParticipants);
                    break;
                }
                case "muted": {
                    selfMuted = j.optBoolean("on");
                    peerMuted.put(uid, selfMuted);
                    if (selfMuted && micOn) ui.post(() -> setMic(false));
                    status(selfMuted ? "Kamu dibisukan admin." : "Bisuan admin dicabut.");
                    ui.post(this::renderParticipants);
                    break;
                }
                case "kicked":
                    status("Kamu dikeluarkan dari room.");
                    ui.post(() -> { toast("Kamu dikeluarkan dari room"); leaveRoom(true); });
                    break;
                case "error":
                    status(j.optString("message", "Room penuh"));
                    ui.post(() -> { toast(j.optString("message", "Room penuh")); leaveRoom(true); });
                    break;
            }
        } catch (Exception e) { log("room msg: " + e); }
    }

    private void flushIce(String peerId) {
        remoteReady.add(peerId);
        PeerConnection pc = pcs.get(peerId);
        List<IceCandidate> q = iceQueue.remove(peerId);
        if (pc == null || q == null) return;
        synchronized (q) { for (IceCandidate c : q) pc.addIceCandidate(c); }
    }

    private void leaveRoom(boolean backHome) {
        wantRoom = false; roomGen++;
        if (heartbeat != null) ui.removeCallbacks(heartbeat);
        if (roomWs != null) { roomWs.close(1000, "leave"); roomWs = null; }
        for (String id : new ArrayList<>(pcs.keySet())) closePeer(id);
        releaseMicTrack(); // keluar room: mic dilepas, indikator hijau hilang
        peerNames.clear(); speaking.clear(); peerMic.clear(); peerMuted.clear();
        currentRoom = null; inCallUi = false; roomOwner = null; selfMuted = false;
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
        am.setMode(AudioManager.MODE_NORMAL);
        if (backHome) {
            roomView.setVisibility(View.GONE);
            homeView.setVisibility(View.VISIBLE);
            status("Keluar dari room.");
            refreshRooms();
            connectLobby();
        }
    }

    private void setMic(boolean on) {
        if (on && selfMuted) { toast("Kamu dibisukan admin"); updateControlLabels(); return; }
        micOn = on;
        if (on) {
            ensureMicTrack();
            if (localTrack != null)
                for (RtpSender s : senders.values()) s.setTrack(localTrack, false);
        } else {
            // Matikan sungguhan: lepas dari peer + dispose sumber mic,
            // supaya indikator mic hijau di HP ikut hilang.
            releaseMicTrack();
        }
        sendRoom(new J().put("type", "mic").put("on", on));
        if (!on) sendRoom(new J().put("type", "speaking").put("on", false));
        updateControlLabels();
        updateRoomSub();
    }

    private void updateRoomSub() {
        if (!inCallUi || roomSub == null) return;
        String t = "Terhubung · mic " + (micOn ? "nyala" : "mati");
        if (latencyMs >= 0) {
            String q = latencyMs < 100 ? "Bagus" : (latencyMs < 250 ? "Sedang" : "Jelek");
            t += " · " + latencyMs + " ms · " + q;
        }
        roomSub.setText(t);
    }

    private void setHear(boolean on) {
        hearOn = on;
        for (AudioTrack t : remoteTracks.values()) t.setEnabled(on);
        updateControlLabels();
    }

    private void updateControlLabels() {
        micBtn.setText(micOn ? "Open Mic: Nyala" : "Open Mic: Mati");
        micBtn.setBackground(bg(micOn ? ACCENT : CARD, 12, micOn ? 0 : LINE));
        micBtn.setTextColor(micOn ? Color.WHITE : INK);
        hearBtn.setText(hearOn ? "Dengar: Nyala" : "Dengar: Mati");
    }

    private void renderParticipants() {
        if (participantList == null) return;
        participantList.removeAllViews();
        addParticipantRow(uid, myName + " (kamu)"
                        + (uid.equals(roomOwner) ? " · pemilik" : ""),
                Boolean.TRUE.equals(speaking.get(uid)),
                selfMuted ? "Dibisukan" : (micOn ? "Mic nyala" : "Mic mati"), true);
        List<String> ids = new ArrayList<>(peerNames.keySet());
        ids.remove(uid);
        Collections.sort(ids);
        for (String id : ids) {
            boolean muted = Boolean.TRUE.equals(peerMuted.get(id));
            addParticipantRow(id, peerNames.get(id)
                            + (id.equals(roomOwner) ? " · pemilik" : ""),
                    Boolean.TRUE.equals(speaking.get(id)),
                    muted ? "Dibisukan"
                            : (Boolean.FALSE.equals(peerMic.get(id)) ? "Mic mati" : "Mic nyala"),
                    false);
        }
        if (ids.isEmpty()) {
            TextView t = text("Baru kamu di sini. Pengguna lain bisa gabung dari Room Aktif atau Gabung Random.", 14, MUTED, false);
            t.setPadding(0, dp(10), 0, dp(2));
            participantList.addView(t);
        }
    }

    private void addParticipantRow(String id, String name, boolean isSpeaking,
                                   String meta, boolean self) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.VERTICAL);
        row.setPadding(0, dp(10), 0, dp(10));
        row.setMinimumHeight(dp(48));
        LinearLayout top = new LinearLayout(this);
        top.setGravity(Gravity.CENTER_VERTICAL);
        TextView dot = text("●", 14, isSpeaking ? ACCENT : LINE, false);
        dot.setPadding(0, 0, dp(12), 0);
        top.addView(dot);
        TextView n = text(name, 16, INK, isSpeaking);
        n.setLayoutParams(new LinearLayout.LayoutParams(
                0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        top.addView(n);
        top.addView(text(isSpeaking ? "Bicara" : meta, 13,
                isSpeaking ? ACCENT : MUTED, isSpeaking));
        row.addView(top);
        if (!self) {
            LinearLayout acts = new LinearLayout(this);
            acts.setGravity(Gravity.END);
            TextView report = actionText("Laporkan", MUTED);
            report.setOnClickListener(v -> reportUser(id, peerNames.get(id), currentRoom));
            acts.addView(report);
            if (isAdmin) {
                boolean muted = Boolean.TRUE.equals(peerMuted.get(id));
                TextView mute = actionText(muted ? "Bunyikan" : "Bisukan", MUTED);
                mute.setOnClickListener(v -> sendRoom(new J().put("type", "mute")
                        .put("to", id).put("on", !muted)));
                acts.addView(mute);
            }
            if (isAdmin || uid.equals(roomOwner)) {
                TextView kick = actionText("Keluarkan", DANGER);
                kick.setOnClickListener(v -> confirmKick(peerNames.get(id),
                        () -> sendRoom(new J().put("type", "kick").put("to", id))));
                acts.addView(kick);
            }
            row.addView(acts);
        }
        participantList.addView(row);
    }

    // ---------- WebRTC ----------
    private void initWebRtc() {
        try {
            PeerConnectionFactory.initialize(PeerConnectionFactory.InitializationOptions
                    .builder(this).createInitializationOptions());
            factory = PeerConnectionFactory.builder().createPeerConnectionFactory();
            // Sumber mic dibuat belakangan saat Open Mic nyala saja,
            // supaya indikator mic tidak menyala sebelum waktunya.
        } catch (Throwable t) {
            log("webrtc init: " + t);
            status("Mesin suara gagal dimulai: " + t.getMessage());
        }
    }

    private synchronized void ensureMicTrack() {
        if (factory == null || localTrack != null) return;
        try {
            MediaConstraints audio = new MediaConstraints();
            audio.mandatory.add(new MediaConstraints.KeyValuePair("googEchoCancellation", "true"));
            audio.mandatory.add(new MediaConstraints.KeyValuePair("googNoiseSuppression", "true"));
            audio.mandatory.add(new MediaConstraints.KeyValuePair("googAutoGainControl", "true"));
            audioSource = factory.createAudioSource(audio);
            localTrack = factory.createAudioTrack("mic", audioSource);
            localTrack.setEnabled(true);
        } catch (Throwable t) {
            log("mic track: " + t);
        }
    }

    private synchronized void releaseMicTrack() {
        for (RtpSender s : senders.values()) {
            try { s.setTrack(null, false); } catch (Throwable ignored) {}
        }
        if (localTrack != null) { try { localTrack.dispose(); } catch (Throwable ignored) {} localTrack = null; }
        if (audioSource != null) { try { audioSource.dispose(); } catch (Throwable ignored) {} audioSource = null; }
    }

    private PeerConnection createPeer(String peerId, boolean offerer) {
        PeerConnection existing = pcs.get(peerId);
        if (existing != null) return existing;
        List<PeerConnection.IceServer> ice = new ArrayList<>();
        ice.add(PeerConnection.IceServer.builder("stun:stun.l.google.com:19302").createIceServer());
        ice.add(PeerConnection.IceServer.builder("stun:stun1.l.google.com:19302").createIceServer());
        PeerConnection.RTCConfiguration cfg = new PeerConnection.RTCConfiguration(ice);
        cfg.sdpSemantics = PeerConnection.SdpSemantics.UNIFIED_PLAN;
        PeerConnection pc = factory.createPeerConnection(cfg, new PeerConnection.Observer() {
            public void onIceCandidate(IceCandidate c) {
                sendRoom(new J().put("type", "ice").put("to", peerId)
                        .put("sdpMid", c.sdpMid).put("sdpMLineIndex", c.sdpMLineIndex)
                        .put("candidate", c.sdp));
            }
            public void onTrack(RtpTransceiver tr) {
                if (tr.getReceiver().track() instanceof AudioTrack) {
                    AudioTrack t = (AudioTrack) tr.getReceiver().track();
                    t.setEnabled(hearOn);
                    remoteTracks.put(peerId, t);
                    log("audio dari " + peerId + " tersambung");
                }
            }
            public void onIceConnectionChange(PeerConnection.IceConnectionState s) {
                log("ice " + peerId + " " + s);
                if (s == PeerConnection.IceConnectionState.CONNECTED
                        || s == PeerConnection.IceConnectionState.COMPLETED) {
                    status("Suara tersambung dengan " + peerNames.getOrDefault(peerId, "pengguna") + ".");
                } else if (s == PeerConnection.IceConnectionState.FAILED) {
                    status("Suara ke " + peerNames.getOrDefault(peerId, "pengguna")
                            + " gagal tersambung (jaringan/NAT). Coba jaringan lain.");
                }
            }
            public void onSignalingChange(PeerConnection.SignalingState s) {}
            public void onIceConnectionReceivingChange(boolean b) {}
            public void onIceGatheringChange(PeerConnection.IceGatheringState s) {}
            public void onIceCandidatesRemoved(IceCandidate[] c) {}
            public void onAddStream(MediaStream s) {}
            public void onRemoveStream(MediaStream s) {}
            public void onDataChannel(DataChannel d) {}
            public void onRenegotiationNeeded() {}
            public void onAddTrack(RtpReceiver r, MediaStream[] s) {}
        });
        if (micOn) ensureMicTrack();
        if (localTrack != null) {
            senders.put(peerId, pc.addTrack(localTrack, Collections.singletonList("vc")));
        } else {
            // Mic mati: siapkan jalur audio kosong, nanti diisi saat Open Mic nyala
            // tanpa negosiasi ulang.
            RtpTransceiver tr = pc.addTransceiver(MediaStreamTrack.MediaType.MEDIA_TYPE_AUDIO,
                    new RtpTransceiver.RtpTransceiverInit(
                            RtpTransceiver.RtpTransceiverDirection.SEND_RECV,
                            Collections.singletonList("vc")));
            senders.put(peerId, tr.getSender());
        }
        pcs.put(peerId, pc);
        if (offerer) {
            pc.createOffer(new SdpObserver() {
                public void onCreateSuccess(SessionDescription sdp) {
                    pc.setLocalDescription(new SimpleSdp(), sdp);
                    sendRoom(new J().put("type", "offer").put("to", peerId).put("sdp", sdp.description));
                }
                public void onSetSuccess() {}
                public void onCreateFailure(String s) { log("offer gagal " + s); }
                public void onSetFailure(String s) { log("offer set gagal " + s); }
            }, new MediaConstraints());
        }
        return pc;
    }

    private void closePeer(String peerId) {
        PeerConnection pc = pcs.remove(peerId);
        senders.remove(peerId);
        remoteTracks.remove(peerId);
        iceQueue.remove(peerId);
        remoteReady.remove(peerId);
        if (pc != null) { try { pc.close(); pc.dispose(); } catch (Throwable ignored) {} }
    }

    private boolean statsRunning = false;
    private void startStatsPoll() {
        if (statsRunning) return;
        statsRunning = true;
        ui.postDelayed(new Runnable() {
            public void run() {
                if (!inCallUi) { statsRunning = false; return; }
                pollSpeaking();
                ui.postDelayed(this, 600);
            }
        }, 600);
    }

    private boolean lastLocalSpeaking = false;
    private void pollSpeaking() {
        // Level mic sendiri dari statistik outbound; kirim hanya saat berubah.
        for (Map.Entry<String, PeerConnection> e : pcs.entrySet()) {
            String peerId = e.getKey();
            e.getValue().getStats(report -> {
                double out = 0, in = 0;
                for (org.webrtc.RTCStats s : report.getStatsMap().values()) {
                    Object kind = s.getMembers().get("kind");
                    Object level = s.getMembers().get("audioLevel");
                    if (!"audio".equals(kind) || !(level instanceof Number)) continue;
                    if (s.getType().equals("outbound-rtp")) out = Math.max(out, ((Number) level).doubleValue());
                    if (s.getType().equals("inbound-rtp")) in = Math.max(in, ((Number) level).doubleValue());
                }
                boolean me = micOn && out > 0.02;
                if (me != lastLocalSpeaking) {
                    lastLocalSpeaking = me;
                    speaking.put(uid, me);
                    sendRoom(new J().put("type", "speaking").put("on", me));
                    ui.post(this::renderParticipants);
                }
                boolean them = in > 0.02;
                if (them != Boolean.TRUE.equals(speaking.get(peerId))) {
                    speaking.put(peerId, them);
                    ui.post(this::renderParticipants);
                }
                for (org.webrtc.RTCStats st : report.getStatsMap().values()) {
                    Object rtt = st.getMembers().get("currentRoundTripTime");
                    if (st.getType().equals("candidate-pair") && rtt instanceof Number) {
                        latencyMs = Math.round(((Number) rtt).doubleValue() * 1000);
                        ui.post(MainActivity.this::updateRoomSub);
                    }
                }
            });
            break; // satu koneksi cukup untuk level mic sendiri; inbound per peer di bawah
        }
        for (Map.Entry<String, PeerConnection> e : pcs.entrySet()) {
            String peerId = e.getKey();
            e.getValue().getStats(report -> {
                double in = 0;
                for (org.webrtc.RTCStats s : report.getStatsMap().values()) {
                    Object kind = s.getMembers().get("kind");
                    Object level = s.getMembers().get("audioLevel");
                    if ("audio".equals(kind) && level instanceof Number
                            && s.getType().equals("inbound-rtp")) {
                        in = Math.max(in, ((Number) level).doubleValue());
                    }
                }
                boolean them = in > 0.02;
                if (them != Boolean.TRUE.equals(speaking.get(peerId))) {
                    speaking.put(peerId, them);
                    ui.post(this::renderParticipants);
                }
            });
        }
    }

    /** JSONObject dengan put() tanpa checked exception, biar kode signaling ringkas. */
    private static class J extends JSONObject {
        @Override public J put(String k, Object v) { try { super.put(k, v); } catch (Exception ignored) {} return this; }
        @Override public J put(String k, boolean v) { try { super.put(k, v); } catch (Exception ignored) {} return this; }
        @Override public J put(String k, int v) { try { super.put(k, v); } catch (Exception ignored) {} return this; }
    }

    private static class SimpleSdp implements SdpObserver {
        public void onCreateSuccess(SessionDescription s) {}
        public void onSetSuccess() {}
        public void onCreateFailure(String s) {}
        public void onSetFailure(String s) {}
    }

    @Override protected void onDestroy() {
        leaveRoom(false);
        if (lobbyWs != null) lobbyWs.close(1000, "bye");
        super.onDestroy();
    }

    @Override public void onBackPressed() {
        if (inCallUi) leaveRoom(true); else super.onBackPressed();
    }
}
