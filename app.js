/* Why Not — web version. Same data as the phone app: JSON files on the user's Google Drive.
   No server: sign in with Google in the browser, read/merge/write the newest file of each module. */
"use strict";
const C = window.WHYNOT;
const $ = (id) => document.getElementById(id);
const LS = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
             set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
             del(k) { try { localStorage.removeItem(k); } catch {} } };
const now = () => new Date().toISOString();
const pad = (n) => String(n).padStart(2, "0");
const isoDate = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const TODAY = isoDate(new Date());
const addDays = (s, n) => { const d = new Date(s + "T12:00:00"); d.setDate(d.getDate() + n); return isoDate(d); };
const DOW = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"], MON = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
const fmt = (s) => { const d = new Date(s + "T12:00:00"); return DOW[d.getDay()] + ", " + d.getDate() + " " + MON[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? " " + d.getFullYear() : ""); };
const eur = (v) => v == null ? "— €" : v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
const SECTIONS = ["Дом", "Транспорт", "Сим-карты и контракты", "Личное", "Хобби", "Работа", "Развитие", "Покупки"];
const COLL = { tasks: ["tasks", "notes", "sections"], family: ["tasks", "notes", "sections"], payments: ["contracts", "payments", "readings"], cards: ["cards"], mycards: ["cards"] };

function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
/** «Удалено · Отменить»: подсказка на 6 секунд, «Отменить» возвращает удалённое. */
let undoT; function undoToast(m, fn) {
  const t = $("toast"); t.replaceChildren(el("span", null, m + " · "));
  const b = el("button", "undo", "Отменить"); b.onclick = () => { t.hidden = true; fn(); }; t.append(b);
  t.hidden = false; clearTimeout(toastT); clearTimeout(undoT); undoT = setTimeout(() => t.hidden = true, 6000);
}
let toastT; function toast(m) { const t = $("toast"); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 2400); }

/* ---------------- auth ---------------- */
let token = null, tokenUntil = 0, tokenClient = null, pendingAuth = null;
function remembered() { const r = LS.get("whynot.remember"); return r && r.until > Date.now() ? r : null; }

function initAuth() {
  if (!window.google || !google.accounts || !google.accounts.oauth2) { setTimeout(initAuth, 200); return; }
  tokenClient = google.accounts.oauth2.initTokenClient({
    client_id: C.clientId, scope: C.scope,
    callback: (r) => {
      const p = pendingAuth; pendingAuth = null;
      if (r.error) { p && p.reject(new Error(r.error)); return; }
      token = r.access_token; tokenUntil = Date.now() + (Number(r.expires_in || 3600) - 60) * 1000;
      saveToken();
      p && p.resolve(token);
    },
    error_callback: (e) => { const p = pendingAuth; pendingAuth = null; p && p.reject(new Error(e && e.type || "auth")); },
  });
  // Токен ещё живой (Google даёт его примерно на час) — входим сразу, без нажатий.
  const saved = LS.get("whynot.token"), r = remembered();
  if (r && saved && saved.until > Date.now() && saved.email === r.email) {
    token = saved.token; tokenUntil = saved.until;
    $("who").textContent = r.email; $("login").hidden = true; $("app").hidden = false;
    loadAll().catch(() => { token = null; LS.del("whynot.token"); showLogin(); });
    return;
  }
  showLogin();
}
/** «Запомнить меня»: токен лежит в этом браузере до конца его жизни (около часа) — новая вкладка и «Здоровье» входят без нажатий. */
function saveToken() {
  const r = remembered();
  if (r && token) LS.set("whynot.token", { token, until: tokenUntil, email: r.email }); else LS.del("whynot.token");
}

function requestToken(interactive) {
  return new Promise((resolve, reject) => {
    pendingAuth = { resolve, reject };
    const r = remembered();
    tokenClient.requestAccessToken({ prompt: interactive && !r ? "consent" : "", login_hint: r ? r.email : undefined });
  });
}

async function getToken() {
  if (token && Date.now() < tokenUntil) return token;
  throw new Error("auth");
}

function showLogin() {
  const r = remembered();
  $("app").hidden = true; $("login").hidden = false;
  $("loginText").textContent = r ? "Ты входил как " + r.email + ". Нажми, чтобы продолжить — без пароля." : "Войди тем же Google-аккаунтом, что и в приложении на телефоне.";
  $("loginBtn").textContent = r ? "Продолжить как " + r.email : "Войти через Google";
}

$("loginBtn").onclick = async () => {
  try {
    await requestToken(true);
    const about = await api("GET", "https://www.googleapis.com/drive/v3/about?fields=user(emailAddress,displayName)");
    const email = about.user.emailAddress;
    if ($("remember").checked) {
      const old = remembered();
      LS.set("whynot.remember", { email, until: old ? old.until : Date.now() + C.rememberDays * 86400000 });
    } else LS.del("whynot.remember");
    saveToken();
    $("who").textContent = email;
    $("login").hidden = true; $("app").hidden = false;
    await loadAll();
  } catch (e) { toast("Вход не выполнен: " + e.message); }
};
$("logout").onclick = () => {
  if (token && google.accounts.oauth2.revoke) google.accounts.oauth2.revoke(token, () => {});
  token = null; LS.del("whynot.remember"); LS.del("whynot.token"); try { sessionStorage.removeItem("whynot.token"); } catch {} state = {}; showLogin();
};

/* ---------------- Drive ---------------- */
async function api(method, url, body, type) {
  let t;
  try { t = await getToken(); } catch { await requestToken(false); t = token; }
  const res = await fetch(url, { method, headers: Object.assign({ Authorization: "Bearer " + t }, body != null ? { "Content-Type": (type || "application/json") + "; charset=UTF-8" } : {}), body });
  if (res.status === 401) { token = null; LS.del("whynot.token"); showLogin(); throw new Error("Сессия Google истекла — нажми ⟳"); }
  if (!res.ok) throw new Error("Google Drive " + res.status);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}
const q = encodeURIComponent;
/* Personal vs family: each person signs in with their own Google account.
   Personal (my tasks and notes): only my own files ('me' in owners), new file in my own «Мои задачи» folder or my Drive root.
   Family (shared tasks and notes, payments, cards): files shared with me count too, new file in «Why Not — семья» (may be the partner's shared folder).
   Duplicates are trashed only if ownedByMe; someone else's file is never touched. */
const SHARED = { tasks: false, family: true, payments: true, cards: true, mycards: false };
const FOLDER = { personal: "Мои задачи", family: "Why Not — семья" };
async function findAll(mod) {
  const mine = SHARED[mod] ? "" : " and 'me' in owners";
  const r = await api("GET", "https://www.googleapis.com/drive/v3/files?q=" + q(`name = '${C.files[mod]}' and trashed = false${mine}`) + "&orderBy=" + q("modifiedTime desc") + "&fields=" + q("files(id,modifiedTime,ownedByMe)"));
  return r.files || [];
}
async function folderId(mod) {
  const name = SHARED[mod] ? FOLDER.family : FOLDER.personal, mine = SHARED[mod] ? "" : " and 'me' in owners";
  const r = await api("GET", "https://www.googleapis.com/drive/v3/files?q=" + q(`name = '${name}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false${mine}`) + "&pageSize=1&fields=" + q("files(id)"));
  return ((r.files || [])[0] || {}).id || null;
}
async function create(mod) {
  const meta = { name: C.files[mod], mimeType: "application/json" }, folder = await folderId(mod);
  if (folder) meta.parents = [folder];
  return (await api("POST", "https://www.googleapis.com/drive/v3/files?fields=id", JSON.stringify(meta))).id;
}
const trashOld = (files) => files.slice(1).filter(f => f.ownedByMe).forEach(f => trash(f.id));
async function download(id) { return api("GET", "https://www.googleapis.com/drive/v3/files/" + id + "?alt=media"); }
async function upload(id, obj) { return api("PATCH", "https://www.googleapis.com/upload/drive/v3/files/" + id + "?uploadType=media", JSON.stringify(obj, null, 1)); }
async function trash(id) { try { await api("PATCH", "https://www.googleapis.com/drive/v3/files/" + id, JSON.stringify({ trashed: true })); } catch {} }

/* ---------------- data ---------------- */
let state = {};       // module -> { id, data }
let lastLoad = 0;

function mergeData(mod, a, b) {
  const out = Object.assign({}, b || {}, a || {});
  for (const c of COLL[mod]) {
    const m = new Map();
    for (const x of [...((a || {})[c] || []), ...((b || {})[c] || [])]) {
      const cur = m.get(x.id);
      if (!cur || String(x.updatedAt || "") > String(cur.updatedAt || "")) m.set(x.id, x);
    }
    out[c] = [...m.values()];
  }
  if (mod === "payments") { const ia = (a || {}).insights, ib = (b || {}).insights; out.insights = !ia ? ib : !ib ? ia : String(ia.at || "") >= String(ib.at || "") ? ia : ib; if (!out.insights) delete out.insights; }
  out.savedAt = now();
  return out;
}

async function loadModule(mod) {
  const files = await findAll(mod);
  // No file yet: start empty; the file is created on the first change (mutate).
  if (!files.length) { state[mod] = { id: null, data: Object.fromEntries(COLL[mod].map(c => [c, []])) }; return; }
  trashOld(files);
  state[mod] = { id: files[0].id, data: await download(files[0].id) };
}

async function loadAll(force) {
  if (!force && Date.now() - lastLoad < 20000) return;
  lastLoad = Date.now();
  $("status").textContent = "загружаю…";
  try {
    await Promise.all(Object.keys(C.files).map(loadModule));
    $("status").textContent = "обновлено " + new Date().toLocaleTimeString("ru", { hour: "2-digit", minute: "2-digit" });
  } catch (e) { $("status").textContent = ""; toast(e.message); }
  render();
}

/** Change items locally, then: newest file → merge → write back in place. */
async function mutate(mod, fn) {
  const s = state[mod]; if (!s) { toast("Данные ещё не загружены — нажми ⟳"); return; }
  const local = JSON.parse(JSON.stringify(s.data));
  fn(local);
  state[mod] = { id: s.id, data: local }; render();
  try {
    const files = await findAll(mod);
    let id = files.length ? files[0].id : s.id, remote = null;
    if (files.length) remote = await download(files[0].id);
    trashOld(files);
    if (!id) id = await create(mod);
    const merged = mergeData(mod, local, remote);
    await upload(id, merged);
    state[mod] = { id, data: merged }; render();
    toast("Сохранено ✓");
  } catch (e) { toast("Не сохранилось: " + e.message); }
}
const touch = (x) => { x.updatedAt = now(); return x; };
const live = (arr) => (arr || []).filter(x => !x.deleted);

/* ---------------- navigation ---------------- */
let sec = LS.get("whynot.sec") || "tasks", taskView = "route", taskSec = null, routeIdx = {}, routeWho = null, noteId = null;
/* Tasks and notes: «Мои» = module "tasks" (personal file), «Общие» = module "family" (shared file). */
let tm = LS.get("whynot.scope") === "family" ? "family" : "tasks";
function scopeChips(out) {
  const box = el("div", "tabs");
  [["tasks", "Мои"], ["family", "Общие"]].forEach(([k, l]) => {
    const b = el("button", "chip" + (tm === k ? " on" : ""), l); b.onclick = () => { tm = k; LS.set("whynot.scope", k); noteId = null; render(); }; box.append(b);
  });
  out.append(box, el("div", "muted small", tm === "family" ? "Общие — видим оба (папка «Why Not — семья»)." : "Мои — видишь только ты."));
}
const TITLES = { tasks: "Задачи", notes: "Заметки", payments: "Финансы и платежи", cards: "Карты магазинов" };
/* «Здоровье» — отдельная страница health/: передаём ей вход в этой же вкладке, чтобы не входить второй раз. */
$("toHealth").onclick = () => { try { if (token && Date.now() < tokenUntil) sessionStorage.setItem("whynot.token", JSON.stringify({ token, until: tokenUntil })); } catch {} };
document.querySelectorAll(".navi[data-sec]").forEach(b => b.onclick = () => { sec = b.dataset.sec; LS.set("whynot.sec", sec); closeNav(); render(); });
$("menu").onclick = () => { $("nav").classList.add("open"); $("scrim").hidden = false; };
$("scrim").onclick = closeNav;
function closeNav() { $("nav").classList.remove("open"); $("scrim").hidden = true; }
$("refresh").onclick = () => loadAll(true);
window.addEventListener("focus", () => { if (!$("app").hidden) loadAll(false); });

function render() {
  document.querySelectorAll(".navi[data-sec]").forEach(b => b.classList.toggle("on", b.dataset.sec === sec));
  $("title").textContent = TITLES[sec];
  const out = $("out"); out.replaceChildren();
  document.querySelectorAll(".fab").forEach(f => f.remove());
  ({ tasks: renderTasks, notes: renderNotes, payments: renderPayments, cards: renderCards })[sec](out);
}
function missing(out, what) { out.append(el("div", "empty", "Файл «" + what + "» ещё не найден на Google Диске. Открой Why Not на телефоне с интернетом — он создаст его.")); }
function fab(label, onclick) { const b = el("button", "fab", label); b.onclick = onclick; document.body.append(b); }

/* ---------------- tasks ---------------- */
function bucket(t) {
  if (!t.due) return "Без срока";
  if (t.due < TODAY) return "Просрочено"; if (t.due === TODAY) return "Сегодня"; if (t.due === addDays(TODAY, 1)) return "Завтра";
  if (t.due <= addDays(TODAY, 7)) return "На этой неделе"; if (t.due <= addDays(TODAY, 31)) return "В этом месяце"; return "Позже";
}
const BUCKETS = ["Просрочено", "Сегодня", "Завтра", "На этой неделе", "В этом месяце", "Позже", "Без срока"];
function dueBadge(t) {
  if (!t.due || t.done) return null;
  const b = bucket(t); const cls = (b === "Просрочено" || b === "Сегодня") ? "late" : (b === "Завтра" || b === "На этой неделе") ? "soon" : "";
  return el("span", "due " + cls, b === "Просрочено" ? "Просрочено · " + fmt(t.due) : b === "Сегодня" || b === "Завтра" ? b : fmt(t.due));
}

/* ---------- модули-цели: станции с полем module (личный или общий файл задач) — плитка и свой маршрут ---------- */
let goalSel = null; // { mod, file: "tasks" | "family" }
const GOAL_ICONS = ["🎯", "💼", "🛂", "📚", "🏃", "💰", "🏠", "✈️", "🎓", "❤️"];
function goalModules(file) {
  const d = state[file] && state[file].data; if (!d) return [];
  const m = new Map();
  live(d.sections || []).filter(x => x.module).sort((a, b) => (a.order || 0) - (b.order || 0)).forEach(x => {
    const g = m.get(x.module) || { mod: x.module, file, title: x.moduleTitle || x.module, icon: x.moduleIcon || "🎯", keys: new Set() };
    if (x.moduleTitle) g.title = g.title === x.module ? x.moduleTitle : g.title; if (x.moduleIcon && g.icon === "🎯") g.icon = x.moduleIcon;
    g.keys.add(x.id); g.keys.add(x.title); m.set(x.module, g);
  });
  return [...m.values()].map(g => { const t = live(d.tasks).filter(x => g.keys.has(x.section)); return Object.assign(g, { done: t.filter(x => x.done).length, total: t.length }); });
}
function goalTiles(out) {
  const gs = [...goalModules("tasks"), ...goalModules("family")];
  const box = el("div", "goal-tiles");
  gs.forEach(g => {
    const b = el("button", "goal-tile");
    b.append(el("span", "gi", g.icon), el("b", null, g.title), el("span", "muted small", (g.total ? "Сделано " + g.done + " из " + g.total : "Станции и шаги") + (g.file === "family" ? " · общий" : " · личный")));
    b.onclick = () => { goalSel = { mod: g.mod, file: g.file }; tm = g.file; render(); }; box.append(b);
  });
  const add = el("button", "goal-tile add"); add.append(el("span", "gi", "＋"), el("b", null, "Модуль-цель")); add.onclick = newGoal; box.append(add);
  out.append(box);
}
function renderGoal(out) {
  const g = goalModules(goalSel.file).find(x => x.mod === goalSel.mod);
  const back = el("button", "btn", "← Все задачи"); back.onclick = () => { goalSel = null; render(); };
  if (!g) { out.append(back, el("div", "empty", "Модуль не найден — возможно, его перенесли. Нажми ⟳.")); return; }
  tm = g.file;
  const head = el("div", "goal-head"); head.append(el("h2", null, g.icon + " " + g.title), back); out.append(head);
  const sc = el("div", "tabs");
  [["tasks", "Личный"], ["family", "Общий"]].forEach(([k, l]) => {
    const b = el("button", "chip" + (g.file === k ? " on" : ""), l);
    b.onclick = () => { if (g.file !== k && confirm(k === "family" ? "Сделать общим? Станции и задачи модуля перейдут в общий файл — их увидит и партнёр." : "Сделать личным? Станции и задачи модуля перейдут в твой личный файл — партнёр их больше не увидит.")) moveGoal(g, k); };
    sc.append(b);
  });
  out.append(sc, el("div", "muted small", g.file === "family" ? "Общий — видим оба." : "Личный — видишь только ты."));
  renderRoute(out, state[g.file].data, g.mod);
  const addSt = el("button", "btn", "+ Станция");
  addSt.onclick = () => { const t = prompt("Название станции"); if (!t || !t.trim()) return;
    mutate(g.file, d => { d.sections = d.sections || []; const max = d.sections.filter(x => x.module === g.mod).reduce((m, x) => Math.max(m, x.order || 0), 0);
      d.sections.push(touch({ id: "s" + Date.now().toString(36), title: t.trim(), short: t.trim().slice(0, 18), about: [], order: max + 1, deleted: false, module: g.mod, moduleTitle: g.title, moduleIcon: g.icon })); }); };
  out.append(addSt);
  fab("+ Задача", () => editTask(null));
}
/** «Личный / Общий»: сначала копия в новый файл (те же id), потом пустые отметки deleted в старом — без потерь. */
async function moveGoal(g, to) {
  const from = g.file, d0 = state[from].data;
  const secs = live(d0.sections || []).filter(x => x.module === g.mod), keys = new Set(secs.flatMap(x => [x.id, x.title]));
  const tasks = live(d0.tasks).filter(t => keys.has(t.section));
  const ids = new Set([...secs, ...tasks].map(x => x.id));
  await mutate(to, d => { d.sections = (d.sections || []).filter(x => !ids.has(x.id)); d.tasks = d.tasks.filter(x => !ids.has(x.id));
    secs.forEach(x => d.sections.push(touch(JSON.parse(JSON.stringify(x))))); tasks.forEach(x => d.tasks.push(touch(JSON.parse(JSON.stringify(x))))); });
  await mutate(from, d => { d.sections = (d.sections || []).map(x => ids.has(x.id) ? touch({ id: x.id, deleted: true }) : x);
    d.tasks = d.tasks.map(x => ids.has(x.id) ? touch({ id: x.id, text: "", section: "", group: "", due: null, done: false, doneAt: null, subtasks: [], order: 0, deleted: true }) : x); });
  goalSel = { mod: g.mod, file: to }; tm = to; render();
}
function newGoal() {
  dialog((body, close) => {
    body.append(el("h3", null, "Новый модуль-цель"));
    const title = el("input"); title.type = "text"; title.maxLength = 40;
    const icon = el("select"); GOAL_ICONS.forEach(e => { const o = el("option", null, e); o.value = e; icon.append(o); });
    const scope = el("select"); [["tasks", "Личный — видишь только ты"], ["family", "Общий — видим оба"]].forEach(([k, l]) => { const o = el("option", null, l); o.value = k; scope.append(o); });
    const first = el("input"); first.type = "text"; first.value = "Начало";
    body.append(field("Название цели", title), field("Значок", icon), field("Чей", scope), field("Первая станция", first));
    const act = el("div", "actions"); const cancel = el("button", "btn", "Отменить"); cancel.onclick = close;
    const ok = el("button", "btn primary", "Создать");
    ok.onclick = () => { if (!title.value.trim() || !first.value.trim()) return title.focus(); close();
      const mod = "m" + Date.now().toString(36), file = scope.value;
      mutate(file, d => { d.sections = d.sections || []; d.sections.push(touch({ id: "s" + Date.now().toString(36), title: first.value.trim(), short: first.value.trim().slice(0, 18), about: [], order: 1, deleted: false, module: mod, moduleTitle: title.value.trim(), moduleIcon: icon.value })); });
      goalSel = { mod, file }; tm = file; render(); };
    act.append(cancel, ok); body.append(act); setTimeout(() => title.focus(), 30);
  });
}

function renderTasks(out) {
  if (goalSel) return renderGoal(out);
  goalTiles(out);
  scopeChips(out);
  const s = state[tm]; if (!s) return missing(out, C.files[tm]);
  const tasks = live(s.data.tasks);
  const tabs = el("div", "tabs");
  [["route", "Маршрут"], ["soon", "По срокам"], ["sections", "Разделы"], ["done", "Сделано"]].forEach(([k, l]) => {
    const b = el("button", "chip" + (taskView === k ? " on" : ""), l); b.onclick = () => { taskView = k; render(); }; tabs.append(b);
  });
  out.append(tabs);
  if (taskView === "route") renderRoute(out, s.data);
  else if (taskView === "soon") {
    const open = tasks.filter(t => !t.done).sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999") || a.order - b.order);
    const by = {}; open.forEach(t => (by[bucket(t)] ??= []).push(t));
    BUCKETS.forEach(k => by[k] && out.append(group(k, by[k], true, k === "Просрочено" || k === "Сегодня")));
    if (!open.length) out.append(el("div", "empty", "Открытых задач нет."));
  } else if (taskView === "sections") {
    const chips = el("div", "tabs");
    [null, ...SECTIONS].forEach(x => {
      const n = tasks.filter(t => !t.done && (x == null || t.section === x)).length;
      const b = el("button", "chip" + (taskSec === x ? " on" : ""), (x || "Все") + " " + n); b.onclick = () => { taskSec = x; render(); }; chips.append(b);
    });
    out.append(chips);
    (taskSec ? [taskSec] : SECTIONS).forEach(x => {
      const list = tasks.filter(t => !t.done && t.section === x).sort((a, b) => a.order - b.order);
      if (list.length) out.append(group(x, list, false, false));
    });
  } else {
    const done = tasks.filter(t => t.done).sort((a, b) => String(b.doneAt || "").localeCompare(String(a.doneAt || "")));
    out.append(done.length ? group("Сделано", done, true, false) : el("div", "empty", "Пока ничего не отмечено."));
  }
  fab("+ Задача", () => editTask(null));
}

/* ---------- маршрут: станции = разделы (sections из файла, иначе прежние разделы), карточка станции, «Назад / Далее» ---------- */
const WHO = { a: ["Аль-Фараби", "#4a9fd8"], z: ["Зарина", "#d8679f"], c: ["Claude", "#d89a4a"], b: ["Вместе", "#3fbf8f"] };
/* module = null — обычные «Задачи» (без станций модулей-целей и их задач); иначе — только станции модуля. */
function stations(data, module = null) {
  const all = live(data.sections || []).sort((a, b) => (a.order || 0) - (b.order || 0));
  const secs = all.filter(x => (x.module || null) === module);
  const tasks = live(data.tasks), used = new Set(), out = [];
  if (!module) all.filter(x => x.module).forEach(x => tasks.filter(t => t.section === x.id || t.section === x.title).forEach(t => used.add(t.id)));
  secs.forEach(x => { const list = tasks.filter(t => t.section === x.id || t.section === x.title); list.forEach(t => used.add(t.id));
    out.push({ key: x.id, title: x.title || "Раздел", short: x.short || x.title || "", about: x.about || [], tasks: list }); });
  if (module) { out.forEach(st => st.tasks.sort((a, b) => (a.order || 0) - (b.order || 0))); return out; }
  const rest = {}; tasks.filter(t => !used.has(t.id)).forEach(t => (rest[t.section || "Без раздела"] ??= []).push(t));
  Object.keys(rest).sort((a, b) => ((SECTIONS.indexOf(a) + 1) || 99) - ((SECTIONS.indexOf(b) + 1) || 99) || a.localeCompare(b))
    .forEach(k => out.push({ key: k, title: k, short: k, about: [], tasks: rest[k] }));
  out.forEach(st => st.tasks.sort((a, b) => (a.order || 0) - (b.order || 0)));
  return out;
}
const whoVisible = (t) => !routeWho || !t.who || t.who === "b" || t.who === routeWho;
function renderRoute(out, data, module = null) {
  const sts = stations(data, module), rk = tm + "/" + (module || "");
  if (!sts.length) { out.append(el("div", "empty", module ? "Станций пока нет. Нажми «+ Станция»." : "Задач пока нет. Нажми «+ Задача».")); return; }
  const doneOf = (st) => st.tasks.filter(t => t.done).length;
  if (routeIdx[rk] == null) { const i = sts.findIndex(st => doneOf(st) < st.tasks.length); routeIdx[rk] = i < 0 ? 0 : i; }
  const cur = Math.max(0, Math.min(sts.length - 1, routeIdx[rk]));
  const go = (i) => { routeIdx[rk] = Math.max(0, Math.min(sts.length - 1, i)); render(); };
  const line = el("div", "route-line");
  sts.forEach((st, i) => {
    const d = doneOf(st), all = st.tasks.length, fin = all > 0 && d === all;
    const b = el("button", "station" + (fin ? " fin" : "") + (i === cur ? " cur" : ""));
    b.append(el("span", "dot", fin ? "✓" : String(i + 1)), el("span", "sn", st.short), el("span", "sc", d + "/" + all));
    b.onclick = () => go(i); line.append(b);
  });
  out.append(line);
  setTimeout(() => line.querySelector(".cur")?.scrollIntoView({ inline: "center", block: "nearest" }), 0);
  const who = el("div", "tabs");
  [[null, "Все"], ["a", WHO.a[0]], ["z", WHO.z[0]], ["c", WHO.c[0]]].forEach(([k, l]) => {
    const b = el("button", "chip" + (routeWho === k ? " on" : ""), l); b.onclick = () => { routeWho = k; render(); }; who.append(b);
  });
  out.append(who);
  const st = sts[cur], d = doneOf(st);
  const card = el("section", "route-card");
  card.append(el("div", "muted small", "Станция " + (cur + 1) + " из " + sts.length), el("h2", null, st.title));
  st.about.forEach(p => card.append(el("p", "muted", p)));
  const bar = el("div", "rbar"); const fill = el("i"); fill.style.width = (st.tasks.length ? d / st.tasks.length * 100 : 0) + "%"; bar.append(fill);
  card.append(bar, el("div", "muted small", d + " из " + st.tasks.length + " готово"));
  const box = el("div", "list");
  st.tasks.filter(whoVisible).forEach(t => {
    const r = el("div", "row rtask" + (t.done ? " done" : ""));
    const cb = el("input"); cb.type = "checkbox"; cb.checked = !!t.done;
    cb.onchange = () => mutate(tm, dd => { const x = dd.tasks.find(y => y.id === t.id); x.done = cb.checked; x.doneAt = cb.checked ? now() : null; touch(x); });
    const g = el("div", "grow"); g.append(el("div", "txt", t.text)); g.onclick = () => editTask(t);
    if (t.note) g.append(el("div", "muted small", t.note));
    const meta = el("div", "meta");
    if (t.who && WHO[t.who]) { const w = el("span", "tag who", WHO[t.who][0]); w.style.background = WHO[t.who][1]; meta.append(w); }
    if (t.when) meta.append(el("span", "tag", t.when));
    const db = dueBadge(t); if (db) meta.append(db);
    if (meta.childNodes.length) g.append(meta);
    r.append(cb, g); box.append(r);
  });
  if (!box.childNodes.length) box.append(el("div", "empty", routeWho ? "Здесь нет задач для этого фильтра." : "На этой станции задач нет."));
  card.append(box);
  const nav = el("div", "actions route-nav");
  const prev = el("button", "btn", "← Назад"); prev.disabled = cur === 0; prev.onclick = () => go(cur - 1);
  const next = el("button", "btn primary", "Далее →"); next.disabled = cur === sts.length - 1; next.onclick = () => go(cur + 1);
  nav.append(prev, next); card.append(nav);
  let x0 = null; // свайп влево/вправо — как «Далее» / «Назад»
  card.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  card.addEventListener("touchend", (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 70) go(cur + (dx < 0 ? 1 : -1)); });
  taskSec = st.key;
  out.append(card);
}

function group(title, list, showSec, late) {
  const wrap = el("section");
  const h = el("div", "group"); h.append(el("h3", late ? "late" : "", title), el("span", "muted small", String(list.length))); wrap.append(h);
  const box = el("div", "list");
  list.forEach(t => {
    const r = el("div", "row" + (t.done ? " done" : ""));
    const cb = el("input"); cb.type = "checkbox"; cb.checked = !!t.done;
    cb.onchange = () => mutate(tm, d => { const x = d.tasks.find(y => y.id === t.id); x.done = cb.checked; x.doneAt = cb.checked ? now() : null; touch(x); });
    const g = el("div", "grow"); g.append(el("div", "txt", t.text)); g.onclick = () => editTask(t);
    const subs = t.subtasks || [];
    if (subs.length) {
      const ul = el("ul", "subs");
      subs.forEach((st, k) => {
        const li = el("li", st.done ? "on" : ""); const c = el("input"); c.type = "checkbox"; c.checked = !!st.done;
        c.onclick = (e) => e.stopPropagation();
        c.onchange = () => mutate(tm, d => { const x = d.tasks.find(y => y.id === t.id); x.subtasks[k].done = c.checked; touch(x); });
        li.append(c, el("span", null, st.text)); ul.append(li);
      });
      g.append(ul);
    }
    const meta = el("div", "meta"); const db = dueBadge(t); if (db) meta.append(db);
    if (subs.length) meta.append(el("span", "tag", "Шаги " + subs.filter(x => x.done).length + " из " + subs.length));
    if (showSec) meta.append(el("span", "tag", t.section));
    if (meta.childNodes.length) g.append(meta);
    r.append(cb, g); box.append(r);
  });
  wrap.append(box); return wrap;
}

function dialog(build) {
  const body = $("dlgBody"); body.replaceChildren(); $("dlg").hidden = false;
  const close = () => { $("dlg").hidden = true; };
  build(body, close);
  $("dlg").onclick = (e) => { if (e.target === $("dlg")) close(); };
}
function field(label, input) { const l = el("label", null, label); l.append(input); return l; }

function editTask(t) {
  dialog((body, close) => {
    body.append(el("h3", null, t ? "Задача" : "Новая задача"));
    const text = el("input"); text.type = "text"; text.value = t ? t.text : ""; text.maxLength = 300;
    const secSel = el("select"), secOpts = [];
    live((state[tm] && state[tm].data.sections) || []).sort((a, b) => (a.order || 0) - (b.order || 0)).forEach(x => secOpts.push([x.id, x.title]));
    SECTIONS.forEach(x => { if (!secOpts.some(o => o[1] === x)) secOpts.push([x, x]); });
    if (t && t.section && !secOpts.some(o => o[0] === t.section)) secOpts.push([t.section, t.section]);
    secOpts.forEach(([v, l]) => { const o = el("option", null, l); o.value = v; secSel.append(o); }); secSel.value = t ? t.section : (taskSec || secOpts[0][0]);
    const whoSel = el("select"); [["", "—"], ["a", WHO.a[0]], ["z", WHO.z[0]], ["c", WHO.c[0]], ["b", WHO.b[0]]].forEach(([k, l]) => { const o = el("option", null, l); o.value = k; whoSel.append(o); }); whoSel.value = (t && t.who) || "";
    const note = el("textarea"); note.rows = 2; note.value = (t && t.note) || "";
    const when = el("input"); when.type = "text"; when.placeholder = "например: на этой неделе, до лета"; when.value = (t && t.when) || "";
    const due = el("input"); due.type = "date"; due.value = t && t.due ? t.due : "";
    const scope = el("select"); [["tasks", "Моя — видишь только ты"], ["family", "Общая — видим оба"]].forEach(([k, l]) => { const o = el("option", null, l); o.value = k; scope.append(o); }); scope.value = tm;
    body.append(field("Что сделать", text), field("Чья", scope), field("Раздел (станция)", secSel), field("Кто", whoSel), field("Когда", when), field("Срок", due), field("Заметка", note));
    const extra = () => ({ who: whoSel.value || null, note: note.value.trim() || null, when: when.value.trim() || null });
    let subs = t ? JSON.parse(JSON.stringify(t.subtasks || [])) : [];
    const sl = el("div"); const drawSubs = () => {
      sl.replaceChildren();
      subs.forEach((s, k) => {
        const r = el("div", "row"); const c = el("input"); c.type = "checkbox"; c.checked = !!s.done; c.onchange = () => s.done = c.checked;
        const i = el("input"); i.type = "text"; i.value = s.text; i.oninput = () => s.text = i.value;
        const x = el("button", "iconbtn", "×"); x.onclick = () => { subs.splice(k, 1); drawSubs(); };
        r.append(c, i, x); sl.append(r);
      });
    }; drawSubs();
    const ns = el("input"); ns.type = "text"; ns.placeholder = "Новый шаг";
    const add = el("button", "btn", "+ Шаг"); add.onclick = () => { if (ns.value.trim()) { subs.push({ text: ns.value.trim(), done: false }); ns.value = ""; drawSubs(); } };
    const addRow = el("div", "row"); addRow.append(ns, add);
    body.append(el("div", "muted small", "Шаги"), sl, addRow);
    const act = el("div", "actions");
    if (t) { const del = el("button", "btn danger", "Удалить"); let armed = false;
      del.onclick = () => { if (!armed) { armed = true; del.textContent = "Точно удалить?"; return; } close(); const mod = tm; mutate(mod, d => { const x = d.tasks.find(y => y.id === t.id); x.deleted = true; touch(x); })
        .then(() => undoToast("Задача удалена", () => mutate(mod, d => { const x = d.tasks.find(y => y.id === t.id); if (x) { x.deleted = false; touch(x); } }))); };
      act.append(del); }
    const cancel = el("button", "btn", "Отменить"); cancel.onclick = close;
    const save = el("button", "btn primary", t ? "Сохранить" : "Добавить");
    save.onclick = () => {
      const v = text.value.trim(); if (!v) { text.focus(); return; }
      if (ns.value.trim()) subs.push({ text: ns.value.trim(), done: false });
      close();
      const from = tm, to = scope.value;
      if (t && to !== from) {
        // Move: empty tombstone in one file (no text left there), new id in the other.
        const moved = Object.assign(JSON.parse(JSON.stringify(t)), Object.assign({ id: "w" + Date.now().toString(36), text: v, section: secSel.value, due: due.value || null, subtasks: subs.filter(s => s.text.trim()), deleted: false }, extra()));
        mutate(from, d => { const i = d.tasks.findIndex(y => y.id === t.id); d.tasks[i] = touch({ id: t.id, text: "", section: t.section, group: "", due: null, done: false, doneAt: null, subtasks: [], order: 0, deleted: true }); });
        mutate(to, d => { moved.order = d.tasks.reduce((m, x) => Math.max(m, x.order || 0), 0) + 1; d.tasks.push(touch(moved)); });
        return;
      }
      mutate(to, d => {
        if (t) { const x = d.tasks.find(y => y.id === t.id); Object.assign(x, { text: v, section: secSel.value, due: due.value || null, subtasks: subs.filter(s => s.text.trim()) }, extra()); touch(x); }
        else {
          const max = d.tasks.reduce((m, x) => Math.max(m, x.order || 0), 0);
          d.tasks.push(touch(Object.assign({ id: "w" + Date.now().toString(36), text: v, section: secSel.value, group: "", due: due.value || null, done: false, doneAt: null,
            subtasks: subs.filter(s => s.text.trim()), order: max + 1, deleted: false }, extra())));
        }
      });
    };
    act.append(cancel, save); body.append(act); setTimeout(() => text.focus(), 30);
  });
}

/* ---------------- notes ---------------- */
function renderNotes(out) {
  scopeChips(out);
  const s = state[tm]; if (!s) return missing(out, C.files[tm]);
  const notes = live(s.data.notes).sort((a, b) => a.order - b.order);
  if (!notes.length) { out.append(el("div", "empty", "Заметок нет.")); return; }
  const n = notes.find(x => x.id === noteId) || notes[0];
  const tabs = el("div", "tabs");
  notes.forEach(x => { const b = el("button", "chip" + (x.id === n.id ? " on" : ""), x.title); b.onclick = () => { noteId = x.id; render(); }; tabs.append(b); });
  out.append(tabs);
  const box = el("div", "note"); box.append(el("h2", null, n.title));
  const lines = (n.md || "").split("\n"); let i = 0, list = null;
  const inline = (parent, text) => {
    const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g; let last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) parent.append(text.slice(last, m.index));
      if (m[1] != null) parent.append(el("strong", null, m[1])); else { const a = el("a", null, m[2]); a.href = m[3]; a.target = "_blank"; a.rel = "noopener"; parent.append(a); }
      last = re.lastIndex;
    }
    if (last < text.length) parent.append(text.slice(last));
  };
  while (i < lines.length) {
    const ln = lines[i];
    const h = ln.match(/^(#{2,5}) (.*)/);
    if (h) { list = null; const e = el("h" + Math.min(h[1].length + 1, 6)); inline(e, h[2]); box.append(e); i++; continue; }
    if (/^\s*\|/.test(ln)) {
      list = null; const t = el("table"); let k = 0;
      while (i < lines.length && /^\s*\|/.test(lines[i])) {
        const r = lines[i]; i++;
        if (/^\s*\|[\s:|-]+\|\s*$/.test(r)) continue;
        const tr = el("tr"); r.trim().replace(/^\||\|$/g, "").split("|").forEach(c => { const td = el(k === 0 ? "th" : "td"); inline(td, c.trim()); tr.append(td); });
        t.append(tr); k++;
      }
      box.append(t); continue;
    }
    const li = ln.match(/^(\s*)[-*] (.*)/);
    if (li) {
      if (!list) { list = el("ul"); box.append(list); }
      const c = li[2].match(/^\[([ xX])\] (.*)/); const item = el("li");
      if (li[1].length >= 2) item.style.marginLeft = "18px";
      if (c) {
        item.className = "ck" + (c[1] !== " " ? " on" : "");
        const cb = el("input"); cb.type = "checkbox"; cb.checked = c[1] !== " "; const lnNo = i;
        cb.onchange = () => mutate(tm, d => {
          const x = d.notes.find(y => y.id === n.id); const L = x.md.split("\n");
          L[lnNo] = L[lnNo].replace(/\[[ xX]\]/, cb.checked ? "[x]" : "[ ]"); x.md = L.join("\n"); touch(x);
        });
        const sp = el("span"); inline(sp, c[2]); item.append(cb, sp);
      } else inline(item, li[2]);
      list.append(item); i++; continue;
    }
    list = null;
    if (ln.trim()) { const p = el("p"); inline(p, ln); box.append(p); }
    i++;
  }
  out.append(box);
  fab("✎ Изменить", () => dialog((body, close) => {
    body.append(el("h3", null, n.title));
    const ta = el("textarea"); ta.value = n.md || ""; body.append(ta);
    const act = el("div", "actions"); const c = el("button", "btn", "Отменить"); c.onclick = close;
    const sv = el("button", "btn primary", "Сохранить"); sv.onclick = () => { close(); mutate(tm, d => { const x = d.notes.find(y => y.id === n.id); x.md = ta.value; touch(x); }); };
    act.append(c, sv); body.append(act);
  }));
}

/* ---------------- payments ---------------- */
function occurrences(c, from, to) {
  if (c.deleted || c.active === false) return [];
  const iv = c.interval || 1, anchor = c.anchorMonth || 1, res = [];
  let y = +from.slice(0, 4), m = +from.slice(5, 7) - 1; if (m === 0) { m = 12; y--; }
  const end = c.end, start = c.start;
  for (let k = 0; k < 400; k++) {
    const ym = y + "-" + pad(m);
    if (ym > to.slice(0, 7)) break;
    const due = (((m - anchor) % iv) + iv) % iv === 0, inRange = (!start || ym >= start) && (!end || ym <= end);
    if (due && inRange) {
      const last = new Date(y, m, 0).getDate(); const d = ym + "-" + pad(Math.min(c.debitDay || 1, last));
      if (d >= from && d <= to) res.push(d);
    }
    m++; if (m > 12) { m = 1; y++; }
  }
  return res;
}
function parseEur(v) { v = String(v || "").trim().replace(/\s|€/g, ""); if (!v) return NaN; if (v.includes(",")) v = v.replace(/\./g, "").replace(",", "."); return parseFloat(v); }
const INTERVALS = [[0, "Разово / нерегулярно"], [1, "Ежемесячно"], [3, "Ежеквартально"], [6, "Раз в полгода"], [12, "Ежегодно"]];
const DEFAULT_GROUPS = ["Электричество", "Газ", "Интернет", "Телефон", "Вода", "Мусор", "Налоги", "Страховка", "Подписка", "Прочее"];
function groupsOf(d) { return [...new Set([...DEFAULT_GROUPS, ...live(d.contracts).map(c => c.category).filter(Boolean)])]; }
let payView = LS.get("whynot.payView2") || "areas", paySearch = "";
const perMonth = (c) => c.active !== false && (c.interval || 0) > 0 && c.amount != null ? c.amount / c.interval : 0;
const IVL = { 0: "разово", 1: "ежемесячно", 3: "раз в квартал", 6: "раз в полгода", 12: "раз в год" };
const AREAS = ["Дом", "Семья", "Машина", "Страховки", "Кредиты", "Переводы"];
const COUNTED = ["Дом", "Семья", "Машина", "Страховки", "Кредиты"];
const AREA_HINT = { "Переводы": "переводы между своими счетами — это не расход" };
const KINDS = ["Ежемесячно", "Квартально", "Покупки", "Кафе и фастфуд", "Топливо", "Наличные и карты", "Годовые", "Разово"];
const AVG_KINDS = ["Покупки", "Кафе и фастфуд", "Топливо", "Наличные и карты"];
const CAT_KIND = { "Продукты": "Покупки", "Аптека и косметика": "Покупки", "Одежда": "Покупки", "Кафе и еда": "Кафе и фастфуд", "Топливо": "Топливо",
  "Наличные": "Наличные и карты", "Онлайн-покупки": "Наличные и карты" };
const kindOf = (c) => c.kind || ({ 1: "Ежемесячно", 3: "Квартально", 6: "Годовые", 12: "Годовые" })[c.interval] || CAT_KIND[c.category] || "Разово";
const CAT_AREA = { "Электричество": "Дом", "Газ": "Дом", "Вода": "Дом", "Мусор": "Дом", "Интернет": "Дом", "Дом и ремонт": "Дом", "Камин": "Дом",
  "Топливо": "Машина", "Авто": "Машина", "Кредит": "Кредиты", "Переводы": "Переводы", "Страховка": "Страховки" };
const areaOf = (c) => (c.area && c.area !== "Разовое" ? c.area : null) || CAT_AREA[c.category] || "Семья";
const AVG_MONTHS = 3;
/** The last AVG_MONTHS full months, as yyyy-mm-dd bounds. */
function lastN() { const t = new Date(); const to = new Date(t.getFullYear(), t.getMonth(), 0), from = new Date(t.getFullYear(), t.getMonth() - AVG_MONTHS, 1);
  const f = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); return [f(from), f(to)]; }
function payStats(cs, ps) {
  const [F, T] = lastN(); const avg = {}, inWin = {}, last = {};
  ps.forEach(p => { if (p.date >= F && p.date <= T) { avg[p.contractId] = (avg[p.contractId] || 0) + p.amount / AVG_MONTHS; inWin[p.contractId] = (inWin[p.contractId] || 0) + p.amount; }
    if (!last[p.contractId] || p.date > last[p.contractId].date) last[p.contractId] = p; });
  const sum = (list) => { const r = { m: 0, q: 0, y: 0, v: 0, o: 0 };
    list.filter(c => c.active !== false).forEach(c => { const k = kindOf(c), a = c.amount || 0;
      if (k === "Ежемесячно") r.m += a; else if (k === "Квартально") r.q += a; else if (k === "Годовые") r.y += c.interval === 6 ? a * 2 : a;
      else if (AVG_KINDS.includes(k)) r.v += avg[c.id] || 0; else r.o += inWin[c.id] || 0; });
    r.total = r.m + r.q / 3 + r.v; return r; };
  return { avg, inWin, last, sum, F, T };
}
function renderPayments(out) {
  const s = state.payments; if (!s) return missing(out, C.files.payments);
  const cs = live(s.data.contracts), ps = live(s.data.payments);
  const st = payStats(cs, ps);
  const counted = cs.filter(c => COUNTED.includes(areaOf(c)));
  const T = st.sum(counted);
  const top = el("div", "card");
  top.append(el("div", "muted small", "Семья тратит в месяц ≈"), el("div", "big", eur(T.total)));
  const tiles = el("div", "tiles");
  const tile = (label, val, sub) => { const t = el("div", "tile"); t.append(el("div", "muted small", label), el("div", "tv", val)); if (sub) t.append(el("div", "muted small", sub)); tiles.append(t); };
  tile("Ежемесячные платежи", eur(T.m), "договоры и кредиты");
  tile("Ежеквартальные", eur(T.q), "≈ " + eur(T.q / 3) + " в месяц");
  tile("Покупки и жизнь", eur(T.v), "магазины, кафе, топливо, карта — в среднем за " + AVG_MONTHS + " мес");
  top.append(tiles);
  top.append(el("div", "muted small", "Не входит в месяц: годовые платежи — " + eur(T.y) + " в год · разовые траты за " + AVG_MONTHS + " мес — " + eur(T.o) + "."));
  const bars = el("div", "bars"); const al = COUNTED.map(a => [a, st.sum(cs.filter(c => areaOf(c) === a)).total]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
  al.forEach(([g, v]) => {
    const r = el("div", "bar"); r.append(el("span", "bl", g), el("span", "bt"), el("span", "amt small", eur(v) + "/мес"));
    r.children[1].append(el("i")); r.children[1].firstChild.style.width = Math.max(2, v / al[0][1] * 100) + "%";
    r.onclick = () => { payView = "areas"; LS.set("whynot.payView2", "areas"); render(); setTimeout(() => document.getElementById("area-" + g)?.scrollIntoView({ behavior: "smooth" }), 50); }; bars.append(r);
  });
  top.append(bars);
  const miss = cs.filter(c => c.active !== false && (c.interval || 0) > 0 && c.amount == null).length;
  if (miss) top.append(el("div", "small amt missing", "У " + miss + " записей не указана сумма."));
  out.append(top);

  // analysis written by Claude (stored in the same file)
  const ins = s.data.insights;
  if (ins && (ins.items || []).length) {
    const det = el("details", "card insights"); det.open = LS.get("whynot.insOpen") !== "0";
    det.ontoggle = () => LS.set("whynot.insOpen", det.open ? "1" : "0");
    const sm = el("summary"); sm.append(el("strong", null, "Анализ: где можно сэкономить"), el("span", "muted small", " · от " + String(ins.at || "").slice(0, 10).split("-").reverse().join(".")));
    det.append(sm);
    if (ins.summary) det.append(el("p", null, ins.summary));
    ins.items.forEach(it => {
      const b = el("div", "ins"); const h = el("div", "insh"); h.append(el("strong", null, it.title)); if (it.save) h.append(el("span", "save", it.save)); b.append(h);
      b.append(el("div", "small", it.text)); det.append(b);
    });
    out.append(det);
  }

  // dup warning
  const seen = {}, dups = [];
  ps.forEach(p => { if (/^b/.test(p.id)) return; /* bank import: every row is a real booking */ const k = p.contractId + "|" + p.date + "|" + p.amount; if (seen[k]) dups.push(p); else seen[k] = p; });
  if (dups.length) {
    const w = el("div", "card warn"); const byId0 = Object.fromEntries(cs.map(c => [c.id, c]));
    w.append(el("strong", null, "Похоже на двойные записи (" + dups.length + ")"));
    dups.forEach(p => {
      const r = el("div", "row"); r.append(el("div", "grow", ((byId0[p.contractId] || {}).name || "?") + " · " + fmt(p.date) + " · " + eur(p.amount)));
      const b = el("button", "btn", "Убрать лишнюю"); b.onclick = () => mutate("payments", dd => { const q = dd.payments.find(y => y.id === p.id); q.deleted = true; touch(q); })
        .then(() => undoToast("Запись убрана", () => mutate("payments", dd => { const q = dd.payments.find(y => y.id === p.id); if (q) { q.deleted = false; touch(q); } })));
      r.append(b); w.append(r);
    });
    out.append(w);
  }

  // toolbar: views + search
  const tabs = el("div", "tabs");
  [["areas", "По разделам"], ["groups", "По группам"], ["interval", "По периодичности"], ["years", "По годам"]].forEach(([k, l]) => {
    const b = el("button", "chip" + (payView === k ? " on" : ""), l); b.onclick = () => { payView = k; LS.set("whynot.payView2", k); render(); }; tabs.append(b);
  });
  out.append(tabs);
  if (payView !== "years") {
    const q = el("input"); q.type = "text"; q.placeholder = "Поиск: название, группа, номер договора…"; q.value = paySearch; q.className = "search";
    q.oninput = () => { paySearch = q.value; const pos = q.selectionStart; render(); const n = document.querySelector("input.search"); if (n) { n.focus(); n.setSelectionRange(pos, pos); } };
    out.append(q);
  }

  const byId = Object.fromEntries(cs.map(c => [c.id, c]));
  const nameCount = {}; cs.forEach(c => nameCount[c.name] = (nameCount[c.name] || 0) + 1);
  const qq = paySearch.trim().toLowerCase();
  const shown = cs.filter(c => !qq || [c.name, c.category, areaOf(c), kindOf(c), c.account, c.notes].join(" ").toLowerCase().includes(qq));

  const rowOf = (c, showGroup) => {
    const r = el("div", "row"); const g = el("div", "grow");
    g.append(el("div", null, c.name + (c.active === false ? " (неактивен)" : "")));
    const n = ps.filter(p => p.contractId === c.id);
    const last = n.sort((a, b) => b.date.localeCompare(a.date))[0];
    const meta = [];
    if (showGroup) meta.push(payView === "areas" ? (c.category || "—") : areaOf(c) + " · " + (c.category || "—"));
    if (payView !== "areas") meta.push(IVL[c.interval || 0] || ""); else if (AVG_KINDS.includes(kindOf(c)) || kindOf(c) === "Разово") {} else meta.push(IVL[c.interval || 0] || "");
    if ((c.interval || 0) > 0) meta.push((c.debitDay || 1) + "-го");
    if (c.end) meta.push("до " + c.end);
    if (last) meta.push("последняя: " + fmt(last.date) + " " + eur(last.amount));
    g.append(el("div", "muted small", meta.filter(Boolean).join(" · ")));
    // same name → show what tells them apart
    const extra = [c.account, c.notes].filter(Boolean).join(" · ");
    if (extra && extra !== "из выписки банка") g.append(el("div", "small" + (nameCount[c.name] > 1 ? "" : " muted"), extra));
    else if (nameCount[c.name] > 1) g.append(el("div", "small amt missing", "Одинаковое название — добавь номер или заметку"));
    g.onclick = () => editContract(c);
    const plus = el("button", "iconbtn add", "+"); plus.title = "Внести сумму из банка"; plus.onclick = () => quickAdd(c);
    const k = kindOf(c), av = st.avg[c.id] || 0, lp = st.last[c.id];
    const amt = AVG_KINDS.includes(k) ? el("span", "amt", av ? "≈ " + eur(av) + "/мес" : "")
      : k === "Разово" ? el("span", "amt", lp ? eur(lp.amount) : (c.amount != null ? eur(c.amount) : ""))
      : el("span", "amt" + (c.amount == null ? " missing" : ""), eur(c.amount) + (k === "Квартально" ? "/кв" : k === "Годовые" ? (c.interval === 6 ? "/полгода" : "/год") : ""));
    r.append(g, amt, plus);
    return r;
  };
  const section = (title, list, sub) => {
    if (!list.length) return;
    const h = el("div", "group"); h.append(el("h3", null, title), el("span", "muted small", sub || "")); out.append(h);
    const b = el("div", "list"); list.forEach(c => b.append(rowOf(c, payView !== "groups"))); out.append(b);
  };
  const ivRank = (c) => ({ 1: 0, 3: 1, 6: 2, 12: 3 })[c.interval] ?? 4;
  const byWeight = (a, b) => ivRank(a) - ivRank(b) || ((b.amount || 0) + (st.avg[b.id] || 0)) - ((a.amount || 0) + (st.avg[a.id] || 0)) || a.name.localeCompare(b.name);
  const byName = (a, b) => a.name.localeCompare(b.name) || String(a.account || "").localeCompare(String(b.account || ""));

  if (payView === "areas") {
    const KHEAD = (k, S, list) => k === "Ежемесячно" ? eur(list.reduce((x, c) => x + (c.amount || 0), 0)) + " в месяц"
      : k === "Квартально" ? eur(list.reduce((x, c) => x + (c.amount || 0), 0)) + " за квартал"
      : k === "Годовые" ? eur(list.reduce((x, c) => x + (c.interval === 6 ? 2 : 1) * (c.amount || 0), 0)) + " в год · не входит в месяц"
      : k === "Разово" ? "за " + AVG_MONTHS + " мес: " + eur(list.reduce((x, c) => x + (st.inWin[c.id] || 0), 0)) + " · не входит в месяц"
      : "≈ " + eur(list.reduce((x, c) => x + (st.avg[c.id] || 0), 0)) + " в месяц";
    AREAS.forEach(ar => {
      const all = shown.filter(c => areaOf(c) === ar); if (!all.length) return;
      const S = st.sum(all);
      const h = el("div", "group"); h.id = "area-" + ar;
      h.append(el("h3", null, ar), el("span", "amt", COUNTED.includes(ar) ? "≈ " + eur(S.total) + "/мес" : ""));
      out.append(h);
      if (AREA_HINT[ar]) out.append(el("div", "muted small areasub", AREA_HINT[ar]));
      const box = el("div", "list"); const old = [];
      KINDS.forEach(k => {
        const list = all.filter(c => kindOf(c) === k); if (!list.length) return;
        const act = list.filter(c => qq || !(AVG_KINDS.includes(k) || k === "Разово") || st.inWin[c.id]);
        old.push(...list.filter(c => !act.includes(c)));
        if (!act.length) return;
        const sh = el("div", "row kindh"); sh.append(el("strong", "grow", k), el("span", "muted small", KHEAD(k, S, act))); box.append(sh);
        act.sort((a, b) => k === "Разово" ? String((st.last[b.id] || {}).date || "").localeCompare(String((st.last[a.id] || {}).date || ""))
          : ((b.amount || 0) + (st.avg[b.id] || 0)) - ((a.amount || 0) + (st.avg[a.id] || 0)) || a.name.localeCompare(b.name)).forEach(c => box.append(rowOf(c, false)));
      });
      out.append(box);
      if (old.length) { const d = el("details", "older"); d.append(el("summary", "muted small", "ещё " + old.length + " без трат за последние " + AVG_MONTHS + " мес"));
        const l2 = el("div", "list"); old.sort((a, b) => a.name.localeCompare(b.name)).forEach(c => l2.append(rowOf(c, false))); d.append(l2); out.append(d); }
    });
  } else if (payView === "groups") {
    const gs = {}; shown.forEach(c => (gs[c.category || "Прочее"] ??= []).push(c));
    Object.entries(gs).sort((a, b) => b[1].reduce((x, c) => x + perMonth(c), 0) - a[1].reduce((x, c) => x + perMonth(c), 0) || a[0].localeCompare(b[0]))
      .forEach(([g, list]) => { const m = list.reduce((x, c) => x + perMonth(c), 0); section(g, list.sort(byName), (m ? eur(m) + " в месяц · " : "") + list.length + " шт."); });
  } else if (payView === "interval") {
    INTERVALS.slice(1).concat([INTERVALS[0]]).forEach(([iv, title]) => {
      const list = shown.filter(c => iv === 0 ? ![1, 3, 6, 12].includes(c.interval) : c.interval === iv).sort(byName);
      section(title, list, list.length ? eur(list.reduce((x, c) => x + (c.amount || 0), 0)) : "");
    });
  } else {
    const years = {};
    ps.forEach(p => { const y = p.date.slice(0, 4), g = (byId[p.contractId] || {}).category || "?"; ((years[y] ??= {})[g] = (years[y][g] || 0) + p.amount); });
    const ys = Object.keys(years).sort().reverse();
    if (!ys.length) out.append(el("div", "empty", "Сумм по датам пока нет. Нажми «+» у записи, чтобы внести списание из банка."));
    ys.forEach(y => {
      const gs = Object.entries(years[y]).sort((a, b) => b[1] - a[1]);
      const h = el("div", "group"); h.append(el("h3", null, y), el("span", "amt", eur(gs.reduce((a, x) => a + x[1], 0)))); out.append(h);
      const box = el("div", "list");
      gs.forEach(([k, v]) => { const r = el("div", "row"); r.append(el("div", "grow", k), el("span", "amt", eur(v))); box.append(r); });
      out.append(box);
    });
  }
  if (payView !== "years" && !shown.length) out.append(el("div", "empty", qq ? "Ничего не найдено." : "Записей пока нет — нажми «+ Запись»."));
  fab("+ Запись", () => editContract(null));
}

/** Is there already the same amount on the same day for this contract? */
function isDup(cid, date, a) { return live(state.payments.data.payments).some(p => p.contractId === cid && p.date === date && Math.abs(p.amount - a) < 0.005); }

function quickAdd(c) {
  dialog((body, close) => {
    body.append(el("h3", null, "Сумма: " + c.name));
    if (c.account || c.notes) body.append(el("div", "muted small", [c.account, c.notes].filter(Boolean).join(" · ")));
    const date = el("input"); date.type = "date"; date.value = TODAY;
    const pa = el("input"); pa.type = "text"; pa.inputMode = "decimal"; pa.value = c.amount != null ? String(c.amount).replace(".", ",") : ""; pa.placeholder = "Сумма, €";
    const pn = el("input"); pn.type = "text"; pn.placeholder = "Пометка (необязательно)";
    const warn = el("div", "small amt missing"); warn.hidden = true;
    body.append(field("Дата списания", date), field("Сумма, €", pa), field("Пометка", pn), warn);
    const act = el("div", "actions"); const cn = el("button", "btn", "Отменить"); cn.onclick = close;
    const more = el("button", "btn", "Сохранить и ещё"); const sv = el("button", "btn primary", "Сохранить");
    let confirmDup = false;
    const save = async (again) => {
      const a = parseEur(pa.value);
      if (!date.value || isNaN(a)) { toast("Укажи дату и сумму"); return; }
      if (isDup(c.id, date.value, a) && !confirmDup) { warn.textContent = "Такая сумма на эту дату уже внесена. Нажми ещё раз, если это правда второе списание."; warn.hidden = false; confirmDup = true; return; }
      const rec = touch({ id: "p" + Date.now().toString(36), contractId: c.id, date: date.value, amount: a, pdf: null, note: pn.value.trim(), deleted: false });
      if (!again) close();
      await mutate("payments", dd => { dd.payments.push(rec); });
      if (again) { confirmDup = false; warn.hidden = true; pn.value = ""; let [yy, mm, dd0] = date.value.split("-").map(Number); mm -= (c.interval || 1); while (mm < 1) { mm += 12; yy--; } date.value = yy + "-" + pad(mm) + "-" + pad(Math.min(dd0, new Date(yy, mm, 0).getDate())); pa.focus(); pa.select(); }
    };
    more.onclick = () => save(true); sv.onclick = () => save(false);
    [date, pa, pn].forEach(i => i.addEventListener("input", () => { confirmDup = false; warn.hidden = true; }));
    pa.addEventListener("keydown", e => { if (e.key === "Enter") save(false); });
    act.append(cn, more, sv); body.append(act);
    body.append(el("div", "muted small", "«Сохранить и ещё» — сразу открывает предыдущее списание (на месяц/период раньше), удобно переписывать историю из банка."));
    setTimeout(() => { pa.focus(); pa.select(); }, 30);
  });
}

function editContract(c0) {
  const isNew = !c0 || !!c0.copyOf;
  if (c0 && c0.copyOf) { c0 = Object.assign({}, c0); delete c0.copyOf; }
  dialog((body, close) => {
    const d = state.payments.data;
    const c = c0 ? JSON.parse(JSON.stringify(c0)) : { id: "c" + Date.now().toString(36), name: "", category: "", interval: 1, amount: null, debitDay: 1, anchorMonth: 1,
      start: null, end: null, cancelBy: null, account: "", notes: "", active: true, deleted: false };
    body.append(el("h3", null, isNew ? (c.name ? "Копия: " + c.name : "Новая запись") : c.name));
    const inp = (v) => { const i = el("input"); i.type = "text"; i.value = v ?? ""; return i; };
    const name = inp(c.name), grp = inp(c.category), amt = inp(c.amount != null ? String(c.amount).replace(".", ",") : ""), day = inp(c.debitDay || 1);
    const dl = el("datalist"); dl.id = "groups"; groupsOf(d).forEach(g => { const o = el("option"); o.value = g; dl.append(o); }); grp.setAttribute("list", "groups");
    const iv = el("select"); INTERVALS.forEach(([v, l]) => { const o = el("option", null, l); o.value = v; iv.append(o); }); iv.value = String(c.interval ?? 1);
    const acc = inp(c.account), notes = inp(c.notes);
    const ar = el("select"); AREAS.forEach(v => { const o = el("option", null, v + (AREA_HINT[v] ? " — не считать в расходах" : "")); o.value = v; ar.append(o); }); ar.value = areaOf(c);
    const kd = el("select"); KINDS.forEach(v => { const o = el("option", null, v + (v === "Годовые" || v === "Разово" ? " — не входит в месяц" : AVG_KINDS.includes(v) ? " — в среднем за " + AVG_MONTHS + " мес" : "")); o.value = v; kd.append(o); }); kd.value = kindOf(c);
    body.append(field("Название", name), field("Раздел", ar), field("Подгруппа", kd), field("Группа (своя — просто впиши)", grp), dl, field("Как часто", iv), field("Обычная сумма, €", amt),
      field("День списания", day), field("Номер договора / клиента", acc), field("Заметки", notes));
    const act = el("div", "actions");
    if (!isNew) { const del = el("button", "btn danger", "Удалить"); let armed = false;
      del.onclick = () => { if (!armed) { armed = true; del.textContent = "Точно удалить?"; return; } close(); mutate("payments", dd => { const x = dd.contracts.find(y => y.id === c.id); x.deleted = true; touch(x); })
        .then(() => undoToast("Договор удалён", () => mutate("payments", dd => { const x = dd.contracts.find(y => y.id === c.id); if (x) { x.deleted = false; touch(x); } }))); };
      act.append(del);
      const cp = el("button", "btn", "Копия"); cp.title = "Новая запись с теми же данными (например, второй кредит)";
      cp.onclick = () => { close(); editContract(Object.assign({}, c, { id: "c" + Date.now().toString(36), account: "", copyOf: true })); };
      act.append(cp); }
    const cn = el("button", "btn", "Отменить"); cn.onclick = close;
    const sv = el("button", "btn primary", "Сохранить");
    sv.onclick = () => {
      if (!name.value.trim()) { name.focus(); return; }
      const a = amt.value.trim() ? parseEur(amt.value) : null;
      const upd = { name: name.value.trim(), category: grp.value.trim() || "Прочее", interval: parseInt(iv.value), amount: a == null || isNaN(a) ? null : a,
        debitDay: Math.min(31, Math.max(1, parseInt(day.value) || 1)), account: acc.value, notes: notes.value, area: ar.value, kind: kd.value };
      close();
      mutate("payments", dd => { let x = dd.contracts.find(y => y.id === c.id); if (!x) { x = Object.assign({}, c); dd.contracts.push(x); } Object.assign(x, upd); touch(x); });
    };
    act.append(cn, sv); body.append(act);

    if (!isNew) {
      body.append(el("h3", null, "Суммы по датам (из банка)"));
      const date = el("input"); date.type = "date"; date.value = TODAY;
      const pa = inp(""); pa.placeholder = "Сумма, €"; const pn = inp(""); pn.placeholder = "Пометка (необязательно)";
      const add = el("button", "btn primary", "+ Добавить");
      const row = el("div", "row"); row.append(date, pa); const row2 = el("div", "row"); row2.append(pn, add);
      body.append(row, row2);
      const list = el("div", "list"); body.append(list);
      const draw = () => {
        list.replaceChildren();
        const ps = live(state.payments.data.payments).filter(p => p.contractId === c.id).sort((a, b) => b.date.localeCompare(a.date));
        const byY = {}; ps.forEach(p => (byY[p.date.slice(0, 4)] ??= []).push(p));
        Object.keys(byY).sort().reverse().forEach(y => {
          const h = el("div", "row"); h.append(el("strong", "grow", y), el("span", "amt", eur(byY[y].reduce((a, p) => a + p.amount, 0)))); list.append(h);
          byY[y].forEach(p => {
            const r = el("div", "row"); const g = el("div", "grow"); g.append(el("div", null, p.date.split("-").reverse().join(".")));
            if (p.note) g.append(el("div", "muted small", p.note));
            const x = el("button", "iconbtn", "×"); x.title = "Удалить запись";
            x.onclick = async () => { await mutate("payments", dd => { const q = dd.payments.find(y => y.id === p.id); q.deleted = true; touch(q); }); draw();
              undoToast("Запись удалена", async () => { await mutate("payments", dd => { const q = dd.payments.find(y => y.id === p.id); if (q) { q.deleted = false; touch(q); } }); draw(); }); };
            r.append(g, el("span", "amt", eur(p.amount)), x); list.append(r);
          });
        });
        if (!ps.length) list.append(el("div", "row muted small", "Записей пока нет."));
      };
      draw();
      add.onclick = async () => {
        const a = parseEur(pa.value || amt.value);
        if (!date.value || isNaN(a)) { toast("Укажи дату и сумму"); return; }
        if (isDup(c.id, date.value, a) && !add.dataset.ok) { add.dataset.ok = 1; add.textContent = "Уже есть — точно ещё раз?"; return; }
        delete add.dataset.ok; add.textContent = "+ Добавить";
        const rec = touch({ id: "p" + Date.now().toString(36), contractId: c.id, date: date.value, amount: a, pdf: null, note: pn.value.trim(), deleted: false });
        pa.value = ""; pn.value = "";
        await mutate("payments", dd => { dd.payments.push(rec); });
        draw(); pa.focus();
      };
      pa.addEventListener("keydown", e => { if (e.key === "Enter") add.click(); });
    }
  });
}

/* ---------------- cards ---------------- */
/* Карты: «Мои» = mycards (личный файл why-not-my-cards.json, только свой), «Общие» = cards (папка «Why Not — семья»). */
let cm = LS.get("whynot.cardScope") === "cards" ? "cards" : "mycards";
function renderCards(out) {
  const box0 = el("div", "tabs");
  [["mycards", "Мои"], ["cards", "Общие"]].forEach(([k, l]) => {
    const b = el("button", "chip" + (cm === k ? " on" : ""), l); b.onclick = () => { cm = k; LS.set("whynot.cardScope", k); render(); }; box0.append(b);
  });
  out.append(box0, el("div", "muted small", cm === "cards" ? "Общие — видим оба (папка «Why Not — семья»)." : "Мои — видишь только ты."));
  const s = state[cm]; if (!s) return missing(out, C.files[cm]);
  const cards = live(s.data.cards);
  if (!cards.length) { out.append(el("div", "empty", cm === "mycards" ? "Своих карт пока нет — добавь их в приложении во вкладке «Мои»." : "Общих карт пока нет — добавь их в приложении.")); return; }
  const box = el("div", "list");
  cards.forEach(c => {
    const r = el("div", "row"); const g = el("div", "grow"); g.append(el("div", null, c.name), el("div", "muted small", c.code ? "Показать код" : "Только приложение " + (c.appLabel || "")));
    g.onclick = () => c.code && dialog((body, close) => {
      body.append(el("h3", null, c.name));
      const cb = el("div", "codebox");
      if (c.format === "QR") { const d = el("div"); cb.append(d); new QRCode(d, { text: c.code, width: 260, height: 260, correctLevel: QRCode.CorrectLevel.M }); }
      else { const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); cb.append(svg);
        try { JsBarcode(svg, c.code, { format: c.format === "EAN_13" ? "EAN13" : "CODE128", displayValue: false, height: 90 }); } catch { cb.append(el("div", null, "Код не подходит к формату")); } }
      cb.append(el("div", null, c.code)); body.append(cb);
      const act = el("div", "actions"); const x = el("button", "btn", "Закрыть"); x.onclick = close; act.append(x); body.append(act);
    });
    r.append(g); box.append(r);
  });
  out.append(box);
}

initAuth();
