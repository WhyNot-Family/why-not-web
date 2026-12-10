/* Why Not — Здоровье. Профили семьи, глаза, тренировки, вес, режим «Вместе».
   Данные: общий файл why-not-health.json в папке «Why Not — семья» на Google Drive (у каждого профиля свой раздел)
   + копия на устройстве, чтобы работало и без сети. Вход — тот же, что на сайте Why Not. */
"use strict";
const C = window.WHYNOT;
const FILE = C.healthFile, FAMILY = "Why Not — семья", CACHE = "whynot.health";
const LS = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
             set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* приватный режим */ } } };
const nowIso = () => new Date().toISOString();
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => iso(new Date());
const ruDate = (s) => { const [y, m, d] = s.split("-"); return `${d}.${m}.${y}`; };
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtMin = (sec) => { sec = Math.max(0, Math.ceil(sec)); return sec >= 60 ? `${Math.floor(sec / 60)}:${pad(sec % 60)}` : String(sec); };
const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c; };
const $view = document.getElementById("view"), $sync = document.getElementById("sync");

/* ================= данные и слияние ================= */
let D = LS.get(CACHE) || { version: 1, people: {} };
const people = () => Object.entries(D.people).filter(([, p]) => !p.deleted).map(([id, p]) => Object.assign({ id }, p))
  .sort((a, b) => ({ man: 0, woman: 1, kid: 2 }[a.kind] - { man: 0, woman: 1, kid: 2 }[b.kind]) || String(a.createdAt).localeCompare(String(b.createdAt)));
const P = (id) => D.people[id];

function mergePerson(a, b) {
  if (!a) return b; if (!b) return a;
  const [older, newer] = String(a.updatedAt || "") >= String(b.updatedAt || "") ? [b, a] : [a, b];
  const out = Object.assign({}, older, newer);
  out.done = {};
  for (const src of [a.done || {}, b.done || {}]) for (const [d, arr] of Object.entries(src)) out.done[d] = [...new Set([...(out.done[d] || []), ...arr])];
  out.fit = {};
  for (const k of new Set([...Object.keys(a.fit || {}), ...Object.keys(b.fit || {})])) {
    const x = (a.fit || {})[k], y = (b.fit || {})[k];
    if (!x || !y) { out.fit[k] = x || y; continue; }
    const nw = String(x.at || "") >= String(y.at || "") ? x : y;
    out.fit[k] = { day: Math.max(x.day || 1, y.day || 1), level: nw.level || 0, fin: [...new Set([...(x.fin || []), ...(y.fin || [])])].sort((p, q) => p - q), at: nw.at };
  }
  const wm = new Map();
  for (const w of [...(a.weights || []), ...(b.weights || [])]) { const c = wm.get(w.d); if (!c || String(w.at || "") > String(c.at || "")) wm.set(w.d, w); }
  out.weights = [...wm.values()].sort((p, q) => p.d.localeCompare(q.d));
  const ga = a.goalAt || "", gb = b.goalAt || "";
  out.goal = ga >= gb ? a.goal : b.goal; out.goalAt = ga >= gb ? a.goalAt : b.goalAt;
  return out;
}
function mergeAll(a, b) {
  const out = { version: 1, people: {} };
  for (const id of new Set([...Object.keys((a || {}).people || {}), ...Object.keys((b || {}).people || {})]))
    out.people[id] = mergePerson(((a || {}).people || {})[id], ((b || {}).people || {})[id]);
  return out;
}
/** Изменить данные: сразу на экране и на устройстве, потом — в Google Drive. */
function change(fn, rerender = true) {
  fn(D); LS.set(CACHE, D);
  if (rerender) route(true);
  sync();
}
const touchP = (p) => { p.updatedAt = nowIso(); };
function mark(pid, kind) {
  change((d) => { const p = d.people[pid]; p.done = p.done || {}; const a = p.done[today()] || (p.done[today()] = []); if (!a.includes(kind)) a.push(kind); }, false);
}
const lastKg = (p) => { const w = (p.weights || []).filter((x) => !x.deleted); return w.length ? w[w.length - 1].kg : p.kind === "woman" ? 62 : 75; };

/* ================= вход Google и Drive ================= */
let token = null, tokenUntil = 0, tokenClient = null, pending = null, fileId = null, offline = false;
const remembered = () => { const r = LS.get("whynot.remember"); return r && r.until > Date.now() ? r : null; };
(function takeHandoff() { // вход, переданный со страницы Why Not (та же вкладка)
  try { const h = JSON.parse(sessionStorage.getItem("whynot.token")); if (h && h.until > Date.now()) { token = h.token; tokenUntil = h.until; } } catch (e) { /* нет */ }
})();
function initAuth() {
  if (!window.google || !google.accounts || !google.accounts.oauth2) { setTimeout(initAuth, 200); return; }
  tokenClient = google.accounts.oauth2.initTokenClient({
    client_id: C.clientId, scope: C.scope,
    callback: (r) => { const p = pending; pending = null; if (r.error) return p && p.reject(new Error(r.error));
      token = r.access_token; tokenUntil = Date.now() + (Number(r.expires_in || 3600) - 60) * 1000;
      try { sessionStorage.setItem("whynot.token", JSON.stringify({ token, until: tokenUntil })); } catch (e) { /* нет */ }
      p && p.resolve(token); },
    error_callback: (e) => { const p = pending; pending = null; p && p.reject(new Error((e && e.type) || "auth")); },
  });
}
function login() {
  if (!tokenClient) { setSync("warn", "Google ещё загружается…"); return Promise.reject(new Error("gsi")); }
  return new Promise((resolve, reject) => {
    pending = { resolve, reject }; const r = remembered();
    tokenClient.requestAccessToken({ prompt: r ? "" : "consent", login_hint: r ? r.email : undefined });
  });
}
const hasToken = () => token && Date.now() < tokenUntil;
async function api(method, url, body) {
  if (!hasToken()) throw new Error("auth");
  const res = await fetch(url, { method, headers: Object.assign({ Authorization: "Bearer " + token }, body != null ? { "Content-Type": "application/json; charset=UTF-8" } : {}), body });
  if (res.status === 401) { token = null; throw new Error("auth"); }
  if (!res.ok) throw new Error("Google Drive " + res.status);
  const t = await res.text(); return t ? JSON.parse(t) : null;
}
const q = encodeURIComponent;
async function findFiles() { // общий файл: свой или тот, которым поделился партнёр
  const r = await api("GET", "https://www.googleapis.com/drive/v3/files?q=" + q(`name = '${FILE}' and trashed = false`) + "&orderBy=" + q("modifiedTime desc") + "&fields=" + q("files(id,ownedByMe)"));
  return r.files || [];
}
async function createFile() {
  const f = await api("GET", "https://www.googleapis.com/drive/v3/files?q=" + q(`name = '${FAMILY}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`) + "&pageSize=1&fields=" + q("files(id)"));
  const meta = { name: FILE, mimeType: "application/json" }, folder = ((f.files || [])[0] || {}).id;
  if (folder) meta.parents = [folder];
  return (await api("POST", "https://www.googleapis.com/drive/v3/files?fields=id", JSON.stringify(meta))).id;
}
let syncing = Promise.resolve();
function sync() { syncing = syncing.then(doSync, doSync); return syncing; }
async function doSync() {
  if (!hasToken()) { setSync("warn", offline ? "только на этом устройстве" : "не вошёл — сохраняю на устройстве"); return; }
  setSync("busy", "сохраняю…");
  try {
    const files = await findFiles();
    files.slice(1).filter((f) => f.ownedByMe).forEach((f) => api("PATCH", "https://www.googleapis.com/drive/v3/files/" + f.id, JSON.stringify({ trashed: true })).catch(() => {}));
    let remote = null;
    if (files.length) { fileId = files[0].id; remote = await api("GET", "https://www.googleapis.com/drive/v3/files/" + fileId + "?alt=media"); }
    const merged = mergeAll(D, remote);
    if (JSON.stringify(merged) !== JSON.stringify(remote)) {
      if (!fileId) fileId = await createFile();
      await api("PATCH", "https://www.googleapis.com/upload/drive/v3/files/" + fileId + "?uploadType=media", JSON.stringify(merged, null, 1));
    }
    const changed = JSON.stringify(merged) !== JSON.stringify(D);
    D = merged; LS.set(CACHE, D);
    setSync("ok", "сохранено в Google Drive");
    if (changed && !player) route(true);
  } catch (e) {
    setSync("warn", e.message === "auth" ? "вход истёк — нажми, чтобы войти" : "нет связи — сохранено на устройстве");
  }
}
function setSync(kind, text) {
  $sync.innerHTML = (kind === "ok" ? "☁️" : kind === "busy" ? "⏳" : "⚠️") + ` <span>${esc(text)}</span>`; $sync.title = text;
  $sync.className = "chip sync " + kind;
}
$sync.onclick = () => { if (!hasToken()) login().then(() => { offline = false; sync(); }).catch(() => {}); else sync(); };

/* ================= голос, звук, пульт ================= */
let actx = null;
function beep(freq = 880, ms = 120) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain();
    o.frequency.value = freq; o.connect(g); g.connect(actx.destination);
    g.gain.setValueAtTime(0.15, actx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + ms / 1000);
    o.start(); o.stop(actx.currentTime + ms / 1000);
  } catch (e) { /* без звука */ }
}
let voice = !!LS.get("whynot.health.voice");
function say(text) {
  if (!voice || !("speechSynthesis" in window)) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = "ru-RU"; speechSynthesis.speak(u); } catch (e) { /* без голоса */ }
}
const voiceBtn = document.getElementById("voice");
const paintVoice = () => { voiceBtn.textContent = voice ? "🔊 Голос" : "🔈 Голос"; voiceBtn.classList.toggle("on", voice); };
voiceBtn.onclick = () => { voice = !voice; LS.set("whynot.health.voice", voice); paintVoice(); if (voice) say("Голос включён"); };
paintVoice();
document.getElementById("fs").onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); };

const focusables = () => [...document.querySelectorAll("button:not([disabled]), a[href], input, select")].filter((e) => e.offsetParent !== null);
document.addEventListener("keydown", (e) => {
  if (player && player.key(e)) return;
  const a = document.activeElement;
  if (e.key === "Escape" || e.key === "BrowserBack" || (e.key === "Backspace" && !(a && a.tagName === "INPUT"))) {
    if (location.hash && location.hash !== "#") { e.preventDefault(); history.back(); } return;
  }
  const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!dir) return;
  if (a && a.tagName === "INPUT" && dir[0] !== 0) return;
  const list = focusables();
  if (!a || !list.includes(a)) { e.preventDefault(); (list.find((x) => x.closest("main")) || list[0])?.focus(); return; }
  const r = a.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let best = null, bs = Infinity;
  for (const x of list) {
    if (x === a) continue;
    const b = x.getBoundingClientRect(), dx = b.left + b.width / 2 - cx, dy = b.top + b.height / 2 - cy;
    const along = dx * dir[0] + dy * dir[1]; if (along <= 4) continue;
    const sc = along + (Math.abs(dx * dir[1]) + Math.abs(dy * dir[0])) * 2.5;
    if (sc < bs) { bs = sc; best = x; }
  }
  if (best) { e.preventDefault(); best.focus(); best.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
});

/* ================= роутер ================= */
let player = null;
const go = (h) => { location.hash = h; };
window.go = go;
function route(keepFocus) {
  if (player) { player.stop(); player = null; }
  const parts = (location.hash.slice(1) || "").split("/");
  const focusedId = keepFocus && document.activeElement && document.activeElement.dataset.k;
  if (!hasToken() && !offline && !LS.get("whynot.health.skipLogin")) return loginView();
  if (!people().length && parts[0] !== "edit") return editView();
  const [pg, a, b, c] = parts;
  if (pg === "edit") editView(a);
  else if (pg === "together") togetherView(a);
  else if (pg === "p" && P(a) && !P(a).deleted) personRoute(a, b, c, parts[4]);
  else homeView();
  const f = (focusedId && $view.querySelector(`[data-k="${focusedId}"]`)) || $view.querySelector("[data-first]") || $view.querySelector("button, a[href], input");
  if (f) f.focus({ preventScroll: true });
  if (!keepFocus) window.scrollTo(0, 0);
}
window.addEventListener("hashchange", () => route());
function personRoute(pid, sec, a, b) {
  if (sec === "eyes") return eyesView(pid, a);
  if (sec === "fit") return fitView(pid, a, b);
  if (sec === "weight" && P(pid).kind !== "kid") return weightView(pid);
  personView(pid);
}

/* ================= экраны ================= */
function loginView() {
  const r = remembered();
  $view.innerHTML = `<div class="finish"><div class="big-ico">❤️</div><h1>Здоровье</h1>
    <p class="muted">Войди тем же Google-аккаунтом, что и в Why Not. Отметки всей семьи сохраняются в общий файл на Google Drive — видно и на телевизоре, и на телефоне.</p>
    <div class="row"><button class="btn primary big" id="lg" data-first>${r ? "Продолжить как " + esc(r.email) : "Войти через Google"}</button>
    <button class="btn" id="skip">Без входа — только на этом устройстве</button></div></div>`;
  document.getElementById("lg").onclick = () => login().then(() => { route(); sync(); }).catch((e) => setSync("warn", "вход не выполнен: " + e.message));
  document.getElementById("skip").onclick = () => { offline = true; route(); sync(); };
}

function homeView() {
  const t = today();
  const ps = people();
  $view.innerHTML = `
    <div class="hero"><h1>Кто занимается?</h1><div class="muted">${new Date().toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" })}</div></div>
    <div class="tiles people">
      ${ps.map((p, i) => {
        const d = (p.done || {})[t] || [];
        return `<button class="tile" data-k="p-${p.id}" ${i === 0 ? "data-first" : ""} onclick="go('p/${p.id}')"><span class="ico">${KIND_ICON[p.kind]}</span><b>${esc(p.name)}</b>
          <span class="st ${d.length ? "ok" : ""}">${d.length ? "✓ Сегодня: " + d.map((x) => x === "eyes" ? "глаза" : "тренировка").join(", ") : "Сегодня ещё нет"}</span></button>`;
      }).join("")}
      ${ps.length > 1 ? `<button class="tile together" data-k="tog" onclick="go('together')"><span class="ico">👨‍👩‍👧</span><b>Вместе</b><span class="muted">Экран делится на части — у каждого своё упражнение</span></button>` : ""}
    </div>
    <div class="row" style="margin-top:1.2em"><button class="btn" onclick="go('edit')">＋ Добавить человека</button></div>`;
}

function editView(pid) {
  const p = pid && P(pid);
  let kind = p ? p.kind : "man";
  $view.innerHTML = `
    <h1>${p ? "Изменить профиль" : people().length ? "Новый профиль" : "Кто будет заниматься?"}</h1>
    ${people().length ? "" : '<p class="muted">Добавь каждого члена семьи по очереди: имя и кто это. Имена хранятся только в вашем файле на Google Drive.</p>'}
    <div class="panel" style="max-width:720px">
      <div class="field"><label for="nm">Имя</label><input id="nm" maxlength="30" value="${p ? esc(p.name) : ""}" data-first autocomplete="off"></div>
      <div class="field"><label>Кто это</label><div class="row" id="kinds">${Object.entries(KINDS).map(([k, l]) =>
        `<button class="chip ${k === kind ? "on" : ""}" data-kind="${k}">${KIND_ICON[k]} ${l}</button>`).join("")}</div></div>
      <p class="muted small" id="kh"></p>
      <div class="row"><button class="btn primary" id="sv">Сохранить</button>
      ${people().length ? `<button class="btn" onclick="history.back()">Отмена</button>` : ""}
      ${p ? `<button class="btn danger" id="del">Удалить профиль</button>` : ""}</div>
    </div>`;
  const hint = () => { document.getElementById("kh").textContent = { man: "Программы: похудение, пресс, дома, гантели, руки, осанка.", woman: "Программы: стройность, ягодицы и ноги, бережный кор, дома, гантели, осанка.", kid: "Игровые программы для детей 4–7 лет: зверобика, зарядка, равновесие. Без счёта и веса." }[kind]; };
  hint();
  document.querySelectorAll("#kinds .chip").forEach((b) => b.onclick = () => { kind = b.dataset.kind; document.querySelectorAll("#kinds .chip").forEach((x) => x.classList.toggle("on", x === b)); hint(); });
  const saveIt = () => {
    const name = document.getElementById("nm").value.trim();
    if (!name) return document.getElementById("nm").focus();
    const id = pid || "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    change((d) => { const x = d.people[id] || (d.people[id] = { createdAt: nowIso(), done: {}, fit: {}, weights: [] }); x.name = name; x.kind = kind; touchP(x); }, false);
    go(people().length > 1 || pid ? "" : "edit");
    if (location.hash === "#edit") route();
  };
  document.getElementById("sv").onclick = saveIt;
  document.getElementById("nm").onkeydown = (e) => { if (e.key === "Enter") saveIt(); };
  if (p) document.getElementById("del").onclick = () => {
    if (!confirm(`Удалить профиль «${p.name}» со всеми отметками?`)) return;
    change((d) => { d.people[pid].deleted = true; touchP(d.people[pid]); }, false); go("");
  };
  if (!people().length) {
    const done = document.createElement("p"); done.className = "muted small"; done.textContent = "Потом можно добавить ещё людей с главной.";
    $view.querySelector(".panel").append(done);
  }
}

function personView(pid) {
  const p = P(pid), d = (p.done || {})[today()] || [];
  const ws = (p.weights || []).filter((w) => !w.deleted);
  $view.innerHTML = `
    <div class="hero"><h1>${KIND_ICON[p.kind]} ${esc(p.name)}</h1>
      <div class="row"><button class="btn" onclick="go('')">← Все</button><button class="btn" onclick="go('edit/${pid}')">✎ Профиль</button></div></div>
    <div class="tiles">
      <button class="tile" data-first data-k="eyes" onclick="go('p/${pid}/eyes')"><span class="ico">👁️</span><b>Глаза</b><span class="muted">${p.kind === "kid" ? "Глазки отдыхают" : "6 программ, 3–10 минут"}</span><span class="st ${d.includes("eyes") ? "ok" : ""}">${d.includes("eyes") ? "✓ Сегодня сделано" : "Сегодня ещё нет"}</span></button>
      <button class="tile" data-k="fit" onclick="go('p/${pid}/fit')"><span class="ico">${p.kind === "kid" ? "🐰" : "💪"}</span><b>${p.kind === "kid" ? "Игры-зарядки" : "Тренировки"}</b><span class="muted">${PROGRAMS_FOR[p.kind].map((id) => FIT_PROGRAMS.find((x) => x.id === id).title.split(" · ")[0]).join(", ")}</span><span class="st ${d.includes("fit") ? "ok" : ""}">${d.includes("fit") ? "✓ Сегодня сделано" : "Сегодня ещё нет"}</span></button>
      ${p.kind === "kid" ? "" : `<button class="tile" data-k="weight" onclick="go('p/${pid}/weight')"><span class="ico">⚖️</span><b>Вес</b><span class="muted">Дневник, цель и график</span><span class="st">${ws.length ? `${ws[ws.length - 1].kg} кг · ${ruDate(ws[ws.length - 1].d)}` : "Запиши первый вес"}</span></button>`}
    </div>
    <h2>Календарь</h2>${calendar(pid)}`;
}
let calShift = 0;
window.calMove = (pid, n) => { calShift += n; personView(pid); document.getElementById(n < 0 ? "calp" : "caln")?.focus(); };
function calendar(pid) {
  const p = P(pid), now = new Date(), base = new Date(now.getFullYear(), now.getMonth() + calShift, 1);
  const days = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate(), lead = (base.getDay() + 6) % 7;
  let cells = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((x) => `<div class="wd">${x}</div>`).join("") + '<div class="day empty"></div>'.repeat(lead), count = 0;
  for (let d = 1; d <= days; d++) {
    const key = iso(new Date(base.getFullYear(), base.getMonth(), d)), a = (p.done || {})[key] || [];
    if (a.length) count++;
    cells += `<div class="day ${key === today() ? "today" : ""}" title="${ruDate(key)}"><span>${d}</span><span class="dots">${(a.includes("eyes") ? "👁️" : "") + (a.includes("fit") ? "💪" : "")}</span></div>`;
  }
  return `<div class="cal"><div class="cal-head"><button class="btn" id="calp" onclick="calMove('${pid}',-1)" aria-label="Прошлый месяц">‹</button>
    <b style="text-transform:capitalize">${base.toLocaleDateString("ru-RU", { month: "long", year: "numeric" })}</b>
    <button class="btn" id="caln" onclick="calMove('${pid}',1)" aria-label="Следующий месяц" ${calShift >= 0 ? "disabled" : ""}>›</button></div>
    <div class="cal-grid">${cells}</div><div class="legend">👁️ глаза · 💪 тренировка · активных дней: ${count}</div></div>`;
}

/* ---------- глаза ---------- */
function eyesView(pid, rid) {
  const p = P(pid), list = EYE_ROUTINES.filter((r) => p.kind !== "kid" || r.kid);
  const r = list.find((x) => x.id === rid);
  if (r) return runPlayer({ title: `${p.name} · ${r.title}`, steps: r.ids.map((x) => ({ kind: "work", ex: EYE[x], secs: EYE[x].seconds })), prep: 5,
    onDone: () => mark(pid, "eyes"), back: `p/${pid}/eyes` });
  $view.innerHTML = `
    <div class="hero"><h1>👁️ Глаза · ${esc(p.name)}</h1><button class="btn" onclick="go('p/${pid}')">← Назад</button></div>
    <p class="muted">Следи за точкой только глазами, голова неподвижна.</p>
    <div class="cards">${list.map((x, i) => { const sec = x.ids.reduce((a, y) => a + EYE[y].seconds, 0);
      return `<button class="card" ${i === 0 ? "data-first" : ""} onclick="go('p/${pid}/eyes/${x.id}')"><b>${esc(x.title)}</b><span class="muted">${esc(x.about)}</span><span class="meta">${Math.round(sec / 60)} мин · ${x.ids.length} ${plural(x.ids.length, "упражнение", "упражнения", "упражнений")}</span></button>`; }).join("")}</div>
    <div class="note">Честно: упражнения снимают усталость и сухость. Близорукость и другие нарушения зрения они не исправляют — для этого нужен окулист. Правило 20-20-20: каждые 20 минут смотри 20 секунд на 6 метров вдаль.</div>`;
}

/* ---------- тренировки ---------- */
const progState = (p, id) => Object.assign({ day: 1, level: 0, fin: [] }, (p.fit || {})[id] || {});
function setProg(pid, id, fn) { change((d) => { const p = d.people[pid]; p.fit = p.fit || {}; const s = progState(p, id); fn(s); s.at = nowIso(); p.fit[id] = s; }); }
window.pickDay = (pid, id, day) => setProg(pid, id, (s) => { s.day = day; });
window.pickLevel = (pid, id, l) => setProg(pid, id, (s) => { s.level = l; });
window.restDone = (pid, id) => setProg(pid, id, (s) => { if (!s.fin.includes(s.day)) s.fin.push(s.day); s.day = Math.min(30, s.day + 1); });
function fitView(pid, id, sub) {
  const p = P(pid), ids = PROGRAMS_FOR[p.kind], prog = ids.includes(id) && FIT_PROGRAMS.find((x) => x.id === id);
  const kid = p.kind === "kid";
  if (!prog) {
    $view.innerHTML = `
      <div class="hero"><h1>${kid ? "🐰 Игры-зарядки" : "💪 Тренировки"} · ${esc(p.name)}</h1><button class="btn" onclick="go('p/${pid}')">← Назад</button></div>
      <p class="muted">${kid ? "Включай и двигайся вместе с картинкой. Можно со взрослым!" : "Повторы — нажми «Готово», когда сделал. Упражнения на время идут сами."}</p>
      <div class="cards">${ids.map((x, i) => { const pr = FIT_PROGRAMS.find((y) => y.id === x), st = (p.fit || {})[x];
        const meta = pr.kid ? `≈ ${workoutMinutes(buildWorkout(x, 1, 0))} мин` : pr.days30 ? (st ? `День ${st.day} из 30` : "30 дней") : (st ? `Уровень: ${LEVELS[st.level]}` : "3 уровня");
        return `<button class="card" ${i === 0 ? "data-first" : ""} onclick="go('p/${pid}/fit/${x}')"><b>${esc(pr.title)}</b><span class="muted">${esc(pr.about)}</span><span class="meta">${meta}</span></button>`; }).join("")}</div>`;
    return;
  }
  const st = progState(p, prog.id);
  const w = buildWorkout(prog.id, st.day, st.level);
  if (sub === "go") return startFit(pid, prog, st, w);
  let top = "";
  if (prog.days30) top = `<h2>День ${st.day} из 30</h2><div class="days">${Array.from({ length: 30 }, (_, i) => { const d = i + 1, rest = isRestDay(d);
      return `<button class="day ${st.fin.includes(d) ? "fin" : ""} ${rest ? "rest" : ""} ${d === st.day ? "cur" : ""}" data-k="d${d}" onclick="pickDay('${pid}','${prog.id}',${d})" title="День ${d}${rest ? ", отдых" : ""}">${rest ? "💤" : d}</button>`; }).join("")}</div>`;
  else if (!prog.kid) top = `<h2>Уровень</h2><div class="row">${LEVELS.map((l, i) => `<button class="chip ${i === st.level ? "on" : ""}" data-k="l${i}" onclick="pickLevel('${pid}','${prog.id}',${i})">${l}</button>`).join("")}</div>`;
  const restDay = prog.days30 && isRestDay(st.day);
  $view.innerHTML = `
    <div class="hero"><h1>${esc(prog.title)}</h1><button class="btn" onclick="go('p/${pid}/fit')">← Назад</button></div>
    <p class="muted">${esc(p.name)} · ${esc(prog.about)}</p>
    ${top}
    <div class="row" style="margin:1.2em 0">
      ${restDay ? `<button class="btn primary big" data-first onclick="restDone('${pid}','${prog.id}')">💤 День отдыха — отметить</button>`
        : `<button class="btn primary big" data-first onclick="go('p/${pid}/fit/${prog.id}/go')">▶ Начать</button>`}
      <span class="muted">≈ ${workoutMinutes(w)} мин${w.rounds > 1 ? ` · ${w.rounds} ${plural(w.rounds, "круг", "круга", "кругов")}` : ""}${kid ? "" : ` · ≈ ${workoutKcal(w, lastKg(p))} ккал`}</span>
    </div>
    ${restDay ? '<p class="muted">Сегодня отдых: прогулка, растяжка, сон. Мышцы растут, когда отдыхают.</p>' : ""}
    <h2>${kid ? "Что будем делать" : "Упражнения в круге"}</h2>
    <ol class="steps">${w.steps.map((s) => `<li><span>${esc(s.ex.title)}${s.ex.gear ? ` <span class="muted small">· ${esc(s.ex.gear)}</span>` : ""}</span><span>${s.ex.timed ? s.amount + " сек" : "× " + s.amount}</span></li>`).join("")}</ol>
    ${prog.note ? `<div class="note">${esc(prog.note)}</div>` : ""}`;
}
function stepsOf(w) {
  const steps = [];
  for (let r = 1; r <= w.rounds; r++) w.steps.forEach((s, i) => {
    steps.push({ kind: "work", ex: s.ex, secs: s.ex.timed ? s.amount : null, reps: s.ex.timed ? null : s.amount, round: r, rounds: w.rounds });
    const last = i === w.steps.length - 1;
    if (!last && w.rest) steps.push({ kind: "rest", secs: w.rest });
    if (last && r < w.rounds && w.roundRest) steps.push({ kind: "rest", secs: w.roundRest, label: `Круг ${r} готов!` });
  });
  return steps;
}
function startFit(pid, prog, st, w) {
  const p = P(pid);
  runPlayer({ title: `${p.name} · ${prog.title}${prog.days30 ? " · день " + st.day : prog.kid ? "" : " · " + LEVELS[st.level]}`, steps: stepsOf(w), prep: prog.kid ? 5 : 10,
    back: `p/${pid}/fit/${prog.id}`, kcal: p.kind === "kid" ? 0 : workoutKcal(w, lastKg(p)), kid: prog.kid,
    onDone: () => { mark(pid, "fit"); if (prog.days30) setProg(pid, prog.id, (s) => { if (!s.fin.includes(s.day)) s.fin.push(s.day); s.day = Math.min(30, s.day + 1); }); } });
}

/* ---------- вместе ---------- */
let togetherSel = null, togetherRounds = 2;
function togetherView(sub) {
  const ps = people();
  if (!togetherSel) togetherSel = new Set(ps.filter((p) => p.kind !== "kid").map((p) => p.id).slice(0, 2));
  const sel = ps.filter((p) => togetherSel.has(p.id));
  if (sub === "go" && sel.length >= 2) {
    const steps = [];
    for (let r = 1; r <= togetherRounds; r++) TOGETHER.forEach((slot, i) => {
      steps.push({ kind: "work", secs: TOGETHER_WORK, round: r, rounds: togetherRounds, ex: FX[slot[sel[0].kind]],
        lanes: sel.map((p) => ({ name: p.name, icon: KIND_ICON[p.kind], ex: FX[slot[p.kind]] })) });
      if (!(r === togetherRounds && i === TOGETHER.length - 1)) steps.push({ kind: "rest", secs: i === TOGETHER.length - 1 ? 60 : TOGETHER_REST, label: i === TOGETHER.length - 1 ? `Круг ${r} готов!` : "",
        lanes: sel.map((p) => ({ name: p.name, icon: KIND_ICON[p.kind], ex: FX[TOGETHER[(i + 1) % TOGETHER.length][p.kind]] })) });
    });
    return runPlayer({ title: "Вместе: " + sel.map((p) => p.name).join(", "), steps, prep: 10, back: "together", together: true,
      onDone: () => sel.forEach((p) => mark(p.id, "fit")) });
  }
  const min = Math.round(((TOGETHER_WORK + TOGETHER_REST) * TOGETHER.length * togetherRounds + 60 * (togetherRounds - 1)) / 60);
  $view.innerHTML = `
    <div class="hero"><h1>👨‍👩‍👧 Вместе</h1><button class="btn" onclick="go('')">← Назад</button></div>
    <p class="muted">Выбери, кто занимается. Экран делится на части: общий таймер, у каждого своё упражнение под его силы. Упражнения на время — делай, сколько успеешь.</p>
    <h2>Кто</h2><div class="row">${ps.map((p) => `<button class="chip ${togetherSel.has(p.id) ? "on" : ""}" data-k="s-${p.id}" onclick="togglePerson('${p.id}')">${KIND_ICON[p.kind]} ${esc(p.name)}</button>`).join("")}</div>
    <h2>Кругов</h2><div class="row">${[1, 2, 3].map((n) => `<button class="chip ${n === togetherRounds ? "on" : ""}" data-k="r${n}" onclick="setRounds(${n})">${n}</button>`).join("")}</div>
    <div class="row" style="margin:1.2em 0"><button class="btn primary big" data-first ${sel.length < 2 ? "disabled" : ""} onclick="go('together/go')">▶ Начать вместе</button>
      <span class="muted">${sel.length < 2 ? "Выбери хотя бы двоих" : `≈ ${min} мин · ${sel.length} ${plural(sel.length, "человек", "человека", "человек")}`}</span></div>
    <h2>План</h2>
    <div class="tplan" style="--n:${Math.max(1, sel.length)}">
      ${sel.map((p) => `<div class="tcol"><b>${KIND_ICON[p.kind]} ${esc(p.name)}</b><ol>${TOGETHER.map((s) => `<li>${esc(FX[s[p.kind]].title)}</li>`).join("")}</ol></div>`).join("")}
    </div>`;
}
window.togglePerson = (id) => { togetherSel.has(id) ? togetherSel.delete(id) : togetherSel.add(id); route(true); };
window.setRounds = (n) => { togetherRounds = n; route(true); };

/* ================= плеер ================= */
function runPlayer({ title, steps, prep, onDone, back, kcal, kid, together }) {
  const first = steps.find((s) => s.kind === "work");
  const all = [{ kind: "prep", secs: prep, lanes: first.lanes }, ...steps];
  const works = all.filter((s) => s.kind === "work");
  let idx = 0, left = prep, paused = false, last = performance.now(), raf = 0;
  const t0 = performance.now();
  $view.innerHTML = together ? `
    <div class="tplayer">
      <div class="ttop"><div><div class="muted small">${esc(title)}</div><div id="phase" class="ph-phase"></div></div>
        <div class="tnum"><b id="pnum"></b></div>
        <div class="ctrls"><button class="btn" id="bprev">⏮</button><button class="btn primary big" id="bmain" data-first></button><button class="btn" id="bnext">⏭</button><button class="btn" id="bexit">✕</button></div></div>
      <div class="bar"><i id="pbar"></i></div>
      <div class="lanes" id="lanes" style="--n:${first.lanes.length}"></div>
    </div>` : `
    <div class="player">
      <div class="left">
        <div class="muted small">${esc(title)}</div>
        <div class="bar"><i id="pbar"></i></div>
        <div id="phase" class="ph-phase"></div>
        <h1 id="ptitle" class="ph-title ${kid ? "kid" : ""}"></h1>
        <div id="phow" class="ph-how"></div>
        <div id="pcau" class="ph-caution"></div>
        <div id="pnext" class="ph-next"></div>
        <div class="ctrls">
          <button class="btn" id="bprev">⏮ Назад</button>
          <button class="btn primary big" id="bmain" data-first></button>
          <button class="btn" id="bnext">Дальше ⏭</button>
          <button class="btn" id="bexit">✕ Выйти</button>
        </div>
      </div>
      <div class="right"><div class="stage" id="stage"><canvas id="cv" width="800" height="800"></canvas><div class="num"><b id="pnum"></b><small id="punit"></small></div></div></div>
    </div>`;
  const el = (id) => document.getElementById(id);
  const cv = el("cv"), ctx = cv && cv.getContext("2d");
  const cur = () => all[idx];
  const nextWork = () => all.slice(idx + 1).find((s) => s.kind === "work");

  function show() {
    const s = cur(), n = nextWork();
    const phase = el("phase");
    phase.className = "ph-phase " + (s.kind === "work" ? "" : s.kind);
    const wi = s.kind === "work" ? works.indexOf(s) + 1 : works.indexOf(n || works[works.length - 1]) + 1;
    el("pbar").style.width = `${((wi - 1) / works.length) * 100}%`;
    left = s.secs ?? Infinity;
    if (together) {
      phase.textContent = s.kind === "prep" ? "Приготовьтесь" : s.kind === "rest" ? `${s.label || ""} Отдых · дальше:`.trim() : `Упражнение ${wi} из ${works.length}${s.rounds > 1 ? ` · круг ${s.round} из ${s.rounds}` : ""}`;
      el("lanes").innerHTML = s.lanes.map((l) => `<div class="lane ${s.kind}"><div class="who">${l.icon} ${esc(l.name)}</div><div class="lt">${esc(l.ex.title)}</div><div class="lh">${esc(l.ex.how)}</div></div>`).join("");
      say(s.kind === "prep" ? "Приготовьтесь" : s.kind === "rest" ? "Отдых" : "Начали!");
    } else if (s.kind === "prep") {
      phase.textContent = "Приготовься"; el("ptitle").textContent = n.ex.title; el("phow").textContent = n.ex.how; el("pcau").textContent = "";
      el("pnext").textContent = `Всего упражнений: ${works.length}`; say(`Приготовься. ${n.ex.title}`);
    } else if (s.kind === "rest") {
      phase.textContent = s.label ? `${s.label} Отдых` : "Отдых"; el("ptitle").textContent = kid ? "Отдыхаем! 😊" : "Отдохни, подыши";
      el("phow").textContent = n ? `Дальше: ${n.ex.title}${n.reps ? ` × ${n.reps}` : ` — ${n.secs} сек`}` : ""; el("pcau").textContent = ""; el("pnext").textContent = "";
      say(s.label ? `${s.label} Отдых` : "Отдых");
    } else {
      phase.textContent = `Упражнение ${wi} из ${works.length}${s.rounds > 1 ? ` · круг ${s.round} из ${s.rounds}` : ""}`;
      el("ptitle").textContent = s.ex.title; el("phow").textContent = s.ex.how; el("pcau").textContent = s.ex.caution ? "⚠️ " + s.ex.caution : "";
      el("pnext").textContent = n ? `Потом: ${n.ex.title}` : "Последнее!";
      say(s.reps ? `${s.ex.title}. ${s.reps} раз` : s.ex.title.replace(/^\S+\s/, (m) => /\p{Extended_Pictographic}/u.test(m) ? "" : m));
    }
    if (el("stage")) el("stage").classList.toggle("guide", s.kind === "work" && !!s.ex.guide && s.ex.guide !== "none");
    paint();
  }
  function paint() {
    const s = cur();
    el("bmain").textContent = s.kind === "work" && s.reps ? "✓ Готово" : paused ? "▶ Продолжить" : "⏸ Пауза";
    el("bprev").disabled = idx <= 1;
    if (s.kind === "work" && s.reps) { el("pnum").textContent = `× ${s.reps}`; el("punit").textContent = "повторов"; }
    else { el("pnum").textContent = fmtMin(left); if (el("punit")) el("punit").textContent = paused ? "пауза" : left >= 60 ? "мин" : "сек"; }
  }
  function goTo(i) { if (i >= all.length) return finish(); idx = Math.max(1, Math.min(all.length - 1, i)); paused = false; show(); }
  function finish() {
    stop(); player = null;
    const min = Math.max(1, Math.round((performance.now() - t0) / 60000));
    onDone && onDone();
    say(kid ? "Ура! Ты молодец!" : "Готово! Молодец!");
    $view.innerHTML = `<div class="finish"><div class="big-ico">${kid ? "🌟" : "🎉"}</div><h1>${kid ? "Ура! Ты молодец!" : together ? "Готово! Вы молодцы!" : "Готово! Молодец!"}</h1>
      <p class="muted">${esc(title)} · ${min} мин${kcal ? ` · ≈ ${kcal} ккал` : ""}. Отмечено в календаре.</p>
      <div class="row"><button class="btn primary big" data-first onclick="go('${back}')">Хорошо</button><button class="btn" onclick="go('')">На главную</button></div></div>`;
    $view.querySelector("[data-first]").focus();
  }
  function main() { const s = cur(); if (s.kind === "work" && s.reps) return goTo(idx + 1); paused = !paused; paint(); }
  el("bmain").onclick = main;
  el("bnext").onclick = () => goTo(idx + 1);
  el("bprev").onclick = () => goTo(idx - 1);
  el("bexit").onclick = () => go(back);
  function tick(now) {
    const dt = Math.min(1, (now - last) / 1000); last = now;
    const s = cur();
    if (!paused && Number.isFinite(left)) {
      const before = Math.ceil(left); left -= dt; const after = Math.ceil(left);
      if (after !== before) {
        if (after <= 3 && after > 0) beep(660, 90);
        if (!together && s.kind === "work" && s.secs >= 30 && after === Math.floor(s.secs / 2) && /каждую|Меняй ногу|другой|другую ногу/.test(s.ex.title + s.ex.how)) { beep(990, 200); say("Смена стороны"); }
        paint();
      }
      if (left <= 0) { beep(1040, 250); goTo(idx + 1); }
    }
    if (ctx) draw(ctx, cv, cur(), now / 1000, left, paused);
    raf = requestAnimationFrame(tick);
  }
  function stop() { cancelAnimationFrame(raf); try { speechSynthesis.cancel(); } catch (e) { /* нет */ } }
  player = { stop, key(e) {
    if (e.key === " " || e.key === "MediaPlayPause") { e.preventDefault(); main(); return true; }
    if (e.key === "MediaTrackNext") { goTo(idx + 1); return true; }
    if (e.key === "MediaTrackPrevious") { goTo(idx - 1); return true; }
    return false; } };
  show();
  raf = requestAnimationFrame(tick);
}

/* Анимация: точка для глаз, дыхательный круг или кольцо таймера */
function draw(ctx, cv, s, t, left, paused) {
  const W = cv.width, c = W / 2;
  ctx.clearRect(0, 0, W, W);
  const css = getComputedStyle(document.documentElement), v = (n) => css.getPropertyValue(n).trim();
  const color = s.kind === "rest" ? v("--rest") : s.kind === "prep" ? v("--warn") : v("--accent"), line = v("--card2");
  const g = s.kind === "work" ? s.ex.guide : null;
  if (!g || g === "none" || s.reps) {
    ctx.lineWidth = 34; ctx.lineCap = "round";
    ctx.strokeStyle = line; ctx.beginPath(); ctx.arc(c, c, c - 40, 0, Math.PI * 2); ctx.stroke();
    if (s.secs) { const p = Math.max(0, left) / s.secs; ctx.strokeStyle = color; ctx.beginPath(); ctx.arc(c, c, c - 40, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p); ctx.stroke(); }
    else if (s.reps) { const a = (t * 1.2) % (Math.PI * 2); ctx.strokeStyle = color; ctx.beginPath(); ctx.arc(c, c, c - 40, a, a + 0.9); ctx.stroke(); }
    return;
  }
  const tt = paused ? 0 : t;
  ctx.fillStyle = line; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(20, 20, W - 40, W - 40, 50); else ctx.rect(20, 20, W - 40, W - 40); ctx.fill();
  const R = c - 120, cy = c - 40;
  const dot = (x, y, r = 34) => { ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 40; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0; };
  const ease = (x) => (1 - Math.cos(x)) / 2, sp = 0.9;
  const label = (text, y) => { ctx.fillStyle = "#cfe0d7"; ctx.font = "600 46px system-ui"; ctx.textAlign = "center"; ctx.fillText(text, c, y); };
  switch (g) {
    case "lr": dot(c - R + 2 * R * ease(tt * sp), cy); break;
    case "ud": dot(c, cy - R * 0.8 + 1.6 * R * ease(tt * sp)); break;
    case "diag": { const k = Math.floor(tt * sp / Math.PI) % 2, e = ease(tt * sp); dot(c - R + 2 * R * e, k ? cy - R * 0.8 + 1.6 * R * e : cy + R * 0.8 - 1.6 * R * e); break; }
    case "circle": { const a = (Math.floor(tt / 12) % 2 ? -1 : 1) * tt * 1.1; dot(c + R * Math.cos(a), cy + R * 0.85 * Math.sin(a)); break; }
    case "eight": { const a = tt * 0.9; dot(c + R * Math.sin(a), cy + R * 0.55 * Math.sin(2 * a)); break; }
    case "nearfar": { const near = Math.floor(tt / 5) % 2 === 0; label(near ? "смотри на палец" : "смотри вдаль", 110); dot(c, c - 30, near ? 26 : 150); break; }
    case "breath": {
      const cyc = tt % 12, p = cyc < 4 ? cyc / 4 : cyc < 6 ? 1 : 1 - (cyc - 6) / 6;
      ctx.globalAlpha = .25; dot(c, c - 30, 80 + 230 * p); ctx.globalAlpha = 1; dot(c, c - 30, 60 + 180 * p);
      ctx.fillStyle = "#06261a"; ctx.font = "700 52px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(cyc < 4 ? "вдох" : cyc < 6 ? "пауза" : "выдох", c, c - 30); ctx.textBaseline = "alphabetic"; break;
    }
    case "blink": {
      const cyc = tt % 4, open = cyc < 2.4 ? 1 : cyc < 2.8 ? 1 - (cyc - 2.4) / .4 : cyc < 3.6 ? 0 : (cyc - 3.6) / .4;
      ctx.strokeStyle = color; ctx.lineWidth = 16; const w = R * 0.9, h = 150 * open + 4;
      ctx.beginPath(); ctx.moveTo(c - w, cy); ctx.quadraticCurveTo(c, cy - h * 1.6, c + w, cy); ctx.quadraticCurveTo(c, cy + h * 1.6, c - w, cy); ctx.stroke();
      if (open > .3) dot(c, cy, 60 * open); break;
    }
    case "palms": { const p = (Math.sin(tt * 0.8) + 1) / 2; ctx.globalAlpha = .18 + .2 * p; dot(c, c - 30, 160 + 40 * p); ctx.globalAlpha = 1; label("глаза закрыты, дыши", c - 20); break; }
  }
}

/* ---------- вес ---------- */
function weightView(pid) {
  const p = P(pid), ws = (p.weights || []).filter((w) => !w.deleted);
  const cur = ws.length ? ws[ws.length - 1].kg : null, first = ws.length ? ws[0].kg : null;
  const diff = cur != null ? Math.round((cur - first) * 10) / 10 : null;
  const toGoal = cur != null && p.goal ? Math.round((cur - p.goal) * 10) / 10 : null;
  $view.innerHTML = `
    <div class="hero"><h1>⚖️ Вес · ${esc(p.name)}</h1><button class="btn" onclick="go('p/${pid}')">← Назад</button></div>
    <div class="wgrid">
      <div class="panel">
        <div class="field"><label for="wkg">Вес, кг</label><input id="wkg" type="number" inputmode="decimal" step="0.1" min="20" max="300" value="${cur ?? ""}" data-first></div>
        <div class="field"><label for="wd">Дата</label><input id="wd" type="date" value="${today()}" max="${today()}"></div>
        <button class="btn primary" id="wadd">Записать</button>
        <h2>Цель</h2>
        <div class="field"><label for="wgoal">Хочу весить, кг</label><input id="wgoal" type="number" inputmode="decimal" step="0.1" value="${p.goal ?? ""}"></div>
        <button class="btn" id="wsg">Сохранить цель</button>
      </div>
      <div class="panel">
        <div class="stat">
          <div><b>${cur != null ? cur + " кг" : "—"}</b><span>сейчас</span></div>
          <div><b>${diff != null ? (diff > 0 ? "+" : "") + diff + " кг" : "—"}</b><span>с начала</span></div>
          <div><b>${toGoal != null ? (toGoal > 0 ? toGoal + " кг" : "✓") : "—"}</b><span>${toGoal != null && toGoal <= 0 ? "цель достигнута" : "до цели"}</span></div>
        </div>
        ${chart(ws, p.goal)}
        <ul class="wlist">${ws.slice().reverse().map((w) => `<li><span>${ruDate(w.d)}</span><b>${w.kg} кг</b><button class="x" title="Удалить" onclick="delW('${pid}','${w.d}')">✕</button></li>`).join("") || '<li class="muted">Пока пусто. Взвешивайся утром, натощак, 1–2 раза в неделю.</li>'}</ul>
      </div>
    </div>`;
  const num = (id) => parseFloat(String(document.getElementById(id).value).replace(",", "."));
  const add = () => {
    const kg = num("wkg"), d = document.getElementById("wd").value || today();
    if (!(kg >= 20 && kg <= 300)) return document.getElementById("wkg").focus();
    change((dd) => { const x = dd.people[pid]; x.weights = (x.weights || []).filter((w) => w.d !== d); x.weights.push({ d, kg: Math.round(kg * 10) / 10, at: nowIso() }); x.weights.sort((a, b) => a.d.localeCompare(b.d)); });
  };
  document.getElementById("wadd").onclick = add;
  document.getElementById("wkg").onkeydown = (e) => { if (e.key === "Enter") add(); };
  document.getElementById("wsg").onclick = () => { const g = num("wgoal"); change((dd) => { const x = dd.people[pid]; x.goal = g >= 20 && g <= 300 ? Math.round(g * 10) / 10 : null; x.goalAt = nowIso(); }); };
}
window.delW = (pid, d) => {
  if (!confirm(`Удалить запись ${ruDate(d)}?`)) return;
  change((dd) => { const w = (dd.people[pid].weights || []).find((x) => x.d === d); if (w) { w.deleted = true; w.at = nowIso(); } });
};
function chart(ws, goal) {
  if (ws.length < 2) return '<p class="muted small">График появится после двух записей.</p>';
  const W = 800, H = 300, PD = 44, pts = ws.slice(-60), kgs = pts.map((w) => w.kg).concat(goal ? [goal] : []);
  let lo = Math.min(...kgs), hi = Math.max(...kgs); if (hi - lo < 2) { lo -= 1; hi += 1; }
  const t0 = new Date(pts[0].d).getTime(), t1 = new Date(pts[pts.length - 1].d).getTime();
  const x = (d) => PD + (W - 2 * PD) * ((new Date(d).getTime() - t0) / Math.max(1, t1 - t0));
  const y = (kg) => H - PD - (H - 2 * PD) * ((kg - lo) / (hi - lo));
  const path = pts.map((w, i) => `${i ? "L" : "M"}${x(w.d).toFixed(1)},${y(w.kg).toFixed(1)}`).join("");
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="График веса">
    <text x="${PD - 8}" y="${y(hi) + 6}" text-anchor="end" fill="var(--muted)" font-size="18">${Math.round(hi)}</text>
    <text x="${PD - 8}" y="${y(lo) + 6}" text-anchor="end" fill="var(--muted)" font-size="18">${Math.round(lo)}</text>
    <line x1="${PD}" x2="${W - PD}" y1="${H - PD}" y2="${H - PD}" stroke="var(--line)" stroke-width="2"/>
    ${goal ? `<line x1="${PD}" x2="${W - PD}" y1="${y(goal)}" y2="${y(goal)}" stroke="var(--warn)" stroke-dasharray="8 8" stroke-width="2"/><text x="${W - PD}" y="${y(goal) - 8}" text-anchor="end" fill="var(--warn)" font-size="20">цель ${goal}</text>` : ""}
    <path d="${path}" fill="none" stroke="var(--accent)" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
    ${pts.map((w) => `<circle cx="${x(w.d)}" cy="${y(w.kg)}" r="5" fill="var(--accent)"/>`).join("")}
    <text x="${PD}" y="${H - 12}" fill="var(--muted)" font-size="18">${ruDate(pts[0].d)}</text>
    <text x="${W - PD}" y="${H - 12}" text-anchor="end" fill="var(--muted)" font-size="18">${ruDate(pts[pts.length - 1].d)}</text></svg>`;
}

/* ================= старт ================= */
initAuth();
route();
sync();
