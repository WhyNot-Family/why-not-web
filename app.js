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
const COLL = { tasks: ["tasks", "notes"], payments: ["contracts", "payments", "readings"], cards: ["cards"] };

function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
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
      p && p.resolve(token);
    },
    error_callback: (e) => { const p = pendingAuth; pendingAuth = null; p && p.reject(new Error(e && e.type || "auth")); },
  });
  showLogin();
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
    $("who").textContent = email;
    $("login").hidden = true; $("app").hidden = false;
    await loadAll();
  } catch (e) { toast("Вход не выполнен: " + e.message); }
};
$("logout").onclick = () => {
  if (token && google.accounts.oauth2.revoke) google.accounts.oauth2.revoke(token, () => {});
  token = null; LS.del("whynot.remember"); state = {}; showLogin();
};

/* ---------------- Drive ---------------- */
async function api(method, url, body, type) {
  let t;
  try { t = await getToken(); } catch { await requestToken(false); t = token; }
  const res = await fetch(url, { method, headers: Object.assign({ Authorization: "Bearer " + t }, body != null ? { "Content-Type": (type || "application/json") + "; charset=UTF-8" } : {}), body });
  if (res.status === 401) { token = null; throw new Error("Сессия Google истекла — нажми ⟳"); }
  if (!res.ok) throw new Error("Google Drive " + res.status);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}
const q = encodeURIComponent;
async function findAll(name) {
  const r = await api("GET", "https://www.googleapis.com/drive/v3/files?q=" + q(`name = '${name}' and trashed = false`) + "&orderBy=" + q("modifiedTime desc") + "&fields=" + q("files(id,modifiedTime)"));
  return (r.files || []).map(f => f.id);
}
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
  out.savedAt = now();
  return out;
}

async function loadModule(mod) {
  const ids = await findAll(C.files[mod]);
  if (!ids.length) { state[mod] = null; return; }
  ids.slice(1).forEach(trash);
  state[mod] = { id: ids[0], data: await download(ids[0]) };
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
  const s = state[mod]; if (!s) { toast("Файл ещё не создан — открой модуль в приложении на телефоне"); return; }
  const local = JSON.parse(JSON.stringify(s.data));
  fn(local);
  state[mod] = { id: s.id, data: local }; render();
  try {
    const ids = await findAll(C.files[mod]);
    let id = ids[0] || s.id, remote = null;
    if (ids[0]) remote = await download(ids[0]);
    ids.slice(1).forEach(trash);
    const merged = mergeData(mod, local, remote);
    await upload(id, merged);
    state[mod] = { id, data: merged }; render();
    toast("Сохранено ✓");
  } catch (e) { toast("Не сохранилось: " + e.message); }
}
const touch = (x) => { x.updatedAt = now(); return x; };
const live = (arr) => (arr || []).filter(x => !x.deleted);

/* ---------------- navigation ---------------- */
let sec = LS.get("whynot.sec") || "tasks", taskView = "soon", taskSec = null, noteId = null;
const TITLES = { tasks: "Мои задачи", notes: "Заметки", payments: "Финансы и платежи", cards: "Карты магазинов" };
document.querySelectorAll(".navi").forEach(b => b.onclick = () => { sec = b.dataset.sec; LS.set("whynot.sec", sec); closeNav(); render(); });
$("menu").onclick = () => { $("nav").classList.add("open"); $("scrim").hidden = false; };
$("scrim").onclick = closeNav;
function closeNav() { $("nav").classList.remove("open"); $("scrim").hidden = true; }
$("refresh").onclick = () => loadAll(true);
window.addEventListener("focus", () => { if (!$("app").hidden) loadAll(false); });

function render() {
  document.querySelectorAll(".navi").forEach(b => b.classList.toggle("on", b.dataset.sec === sec));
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

function renderTasks(out) {
  const s = state.tasks; if (!s) return missing(out, C.files.tasks);
  const tasks = live(s.data.tasks);
  const tabs = el("div", "tabs");
  [["soon", "По срокам"], ["sections", "Разделы"], ["done", "Сделано"]].forEach(([k, l]) => {
    const b = el("button", "chip" + (taskView === k ? " on" : ""), l); b.onclick = () => { taskView = k; render(); }; tabs.append(b);
  });
  out.append(tabs);
  if (taskView === "soon") {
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

function group(title, list, showSec, late) {
  const wrap = el("section");
  const h = el("div", "group"); h.append(el("h3", late ? "late" : "", title), el("span", "muted small", String(list.length))); wrap.append(h);
  const box = el("div", "list");
  list.forEach(t => {
    const r = el("div", "row" + (t.done ? " done" : ""));
    const cb = el("input"); cb.type = "checkbox"; cb.checked = !!t.done;
    cb.onchange = () => mutate("tasks", d => { const x = d.tasks.find(y => y.id === t.id); x.done = cb.checked; x.doneAt = cb.checked ? now() : null; touch(x); });
    const g = el("div", "grow"); g.append(el("div", "txt", t.text)); g.onclick = () => editTask(t);
    const subs = t.subtasks || [];
    if (subs.length) {
      const ul = el("ul", "subs");
      subs.forEach((st, k) => {
        const li = el("li", st.done ? "on" : ""); const c = el("input"); c.type = "checkbox"; c.checked = !!st.done;
        c.onclick = (e) => e.stopPropagation();
        c.onchange = () => mutate("tasks", d => { const x = d.tasks.find(y => y.id === t.id); x.subtasks[k].done = c.checked; touch(x); });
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
    const secSel = el("select"); SECTIONS.forEach(s => { const o = el("option", null, s); o.value = s; secSel.append(o); }); secSel.value = t ? t.section : (taskSec || SECTIONS[0]);
    const due = el("input"); due.type = "date"; due.value = t && t.due ? t.due : "";
    body.append(field("Что сделать", text), field("Раздел", secSel), field("Срок", due));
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
      del.onclick = () => { if (!armed) { armed = true; del.textContent = "Точно удалить?"; return; } close(); mutate("tasks", d => { const x = d.tasks.find(y => y.id === t.id); x.deleted = true; touch(x); }); };
      act.append(del); }
    const cancel = el("button", "btn", "Отмена"); cancel.onclick = close;
    const save = el("button", "btn primary", t ? "Сохранить" : "Добавить");
    save.onclick = () => {
      const v = text.value.trim(); if (!v) { text.focus(); return; }
      if (ns.value.trim()) subs.push({ text: ns.value.trim(), done: false });
      close();
      mutate("tasks", d => {
        if (t) { const x = d.tasks.find(y => y.id === t.id); Object.assign(x, { text: v, section: secSel.value, due: due.value || null, subtasks: subs.filter(s => s.text.trim()) }); touch(x); }
        else {
          const max = d.tasks.reduce((m, x) => Math.max(m, x.order || 0), 0);
          d.tasks.push(touch({ id: "w" + Date.now().toString(36), text: v, section: secSel.value, group: "", due: due.value || null, done: false, doneAt: null,
            subtasks: subs.filter(s => s.text.trim()), order: max + 1, deleted: false }));
        }
      });
    };
    act.append(cancel, save); body.append(act); setTimeout(() => text.focus(), 30);
  });
}

/* ---------------- notes ---------------- */
function renderNotes(out) {
  const s = state.tasks; if (!s) return missing(out, C.files.tasks);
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
        cb.onchange = () => mutate("tasks", d => {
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
    const act = el("div", "actions"); const c = el("button", "btn", "Отмена"); c.onclick = close;
    const sv = el("button", "btn primary", "Сохранить"); sv.onclick = () => { close(); mutate("tasks", d => { const x = d.notes.find(y => y.id === n.id); x.md = ta.value; touch(x); }); };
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
function renderPayments(out) {
  const s = state.payments; if (!s) return missing(out, C.files.payments);
  const cs = live(s.data.contracts), ps = live(s.data.payments);
  const month = cs.filter(c => c.active !== false && (c.interval || 0) > 0).reduce((a, c) => a + (c.amount || 0) / c.interval, 0);
  const top = el("div", "card"); top.append(el("div", "big", "В месяц ≈ " + eur(month)), el("div", null, "В квартал ≈ " + eur(month * 3) + " · в год ≈ " + eur(month * 12)));
  const miss = cs.filter(c => c.active !== false && (c.interval || 0) > 0 && c.amount == null).length;
  if (miss) top.append(el("div", "small amt missing", "У " + miss + " договоров не указана сумма."));
  top.append(el("div", "muted small", "Нажми на договор, чтобы вписать сумму и внести прошлые списания из банка. «+ Запись» — новый договор или разовая трата."));
  out.append(top);

  // yearly totals by group
  const byId = Object.fromEntries(cs.map(c => [c.id, c]));
  const years = {};
  ps.forEach(p => { const y = p.date.slice(0, 4), g = (byId[p.contractId] || {}).category || "?"; ((years[y] ??= {})[g] = (years[y][g] || 0) + p.amount); });
  const ys = Object.keys(years).sort().reverse();
  if (ys.length) {
    const h = el("div", "group"); h.append(el("h3", null, "Внесённые суммы по годам")); out.append(h);
    const box = el("div", "list");
    ys.forEach(y => {
      const gs = Object.entries(years[y]).sort((a, b) => b[1] - a[1]);
      const r = el("div", "row"); const g = el("div", "grow"); g.append(el("strong", null, y));
      const ul = el("div", "muted small"); ul.textContent = gs.map(([k, v]) => k + ": " + eur(v)).join(" · "); g.append(ul);
      r.append(g, el("span", "amt", eur(gs.reduce((a, x) => a + x[1], 0)))); box.append(r);
    });
    out.append(box);
  }

  const up = cs.flatMap(c => occurrences(c, TODAY, addDays(TODAY, 60)).map(d => ({ c, d }))).sort((a, b) => a.d.localeCompare(b.d));
  const g0 = el("div", "group"); g0.append(el("h3", null, "Списания в ближайшие 60 дней")); out.append(g0);
  const box = el("div", "list");
  up.forEach(({ c, d }) => { const r = el("div", "row"); const gg = el("div", "grow"); gg.append(el("div", null, fmt(d)), el("div", "muted small", c.name)); gg.onclick = () => editContract(c); r.append(gg, el("span", "amt" + (c.amount == null ? " missing" : ""), eur(c.amount))); box.append(r); });
  if (!up.length) box.append(el("div", "row muted", "Списаний не ожидается."));
  out.append(box);

  INTERVALS.slice(1).concat([INTERVALS[0]]).forEach(([iv, title]) => {
    const list = cs.filter(c => iv === 0 ? ![1, 3, 6, 12].includes(c.interval) : c.interval === iv).sort((a, b) => a.name.localeCompare(b.name));
    if (!list.length) return;
    const h = el("div", "group"); h.append(el("h3", null, title)); out.append(h);
    const b = el("div", "list");
    list.forEach(c => {
      const r = el("div", "row"); const gg = el("div", "grow"); gg.append(el("div", null, c.name + (c.active === false ? " (неактивен)" : "")));
      const n = ps.filter(p => p.contractId === c.id).length;
      const meta = [c.category || "—"]; if ((c.interval || 0) > 0) meta.push((c.debitDay || 1) + "-го числа"); if (c.end) meta.push("до " + c.end); if (n) meta.push("записей: " + n);
      gg.append(el("div", "muted small", meta.join(" · "))); if (c.account) gg.append(el("div", "muted small", c.account));
      gg.onclick = () => editContract(c);
      r.append(gg, el("span", "amt" + (c.amount == null && (c.interval || 0) > 0 ? " missing" : ""), eur(c.amount))); b.append(r);
    });
    out.append(b);
  });
  fab("+ Запись", () => editContract(null));
}

function editContract(c0) {
  const isNew = !c0;
  dialog((body, close) => {
    const d = state.payments.data;
    const c = c0 ? JSON.parse(JSON.stringify(c0)) : { id: "c" + Date.now().toString(36), name: "", category: "", interval: 1, amount: null, debitDay: 1, anchorMonth: 1,
      start: null, end: null, cancelBy: null, account: "", notes: "", active: true, deleted: false };
    body.append(el("h3", null, isNew ? "Новая запись" : c.name));
    const inp = (v) => { const i = el("input"); i.type = "text"; i.value = v ?? ""; return i; };
    const name = inp(c.name), grp = inp(c.category), amt = inp(c.amount != null ? String(c.amount).replace(".", ",") : ""), day = inp(c.debitDay || 1);
    const dl = el("datalist"); dl.id = "groups"; groupsOf(d).forEach(g => { const o = el("option"); o.value = g; dl.append(o); }); grp.setAttribute("list", "groups");
    const iv = el("select"); INTERVALS.forEach(([v, l]) => { const o = el("option", null, l); o.value = v; iv.append(o); }); iv.value = String(c.interval ?? 1);
    const acc = inp(c.account), notes = inp(c.notes);
    body.append(field("Название", name), field("Группа (своя — просто впиши)", grp), dl, field("Как часто", iv), field("Обычная сумма, €", amt),
      field("День списания", day), field("Номер договора / клиента", acc), field("Заметки", notes));
    const act = el("div", "actions");
    if (!isNew) { const del = el("button", "btn danger", "Удалить"); let armed = false;
      del.onclick = () => { if (!armed) { armed = true; del.textContent = "Точно удалить?"; return; } close(); mutate("payments", dd => { const x = dd.contracts.find(y => y.id === c.id); x.deleted = true; touch(x); }); };
      act.append(del); }
    const cn = el("button", "btn", "Отмена"); cn.onclick = close;
    const sv = el("button", "btn primary", "Сохранить");
    sv.onclick = () => {
      if (!name.value.trim()) { name.focus(); return; }
      const a = amt.value.trim() ? parseEur(amt.value) : null;
      const upd = { name: name.value.trim(), category: grp.value.trim() || "Прочее", interval: parseInt(iv.value), amount: a == null || isNaN(a) ? null : a,
        debitDay: Math.min(31, Math.max(1, parseInt(day.value) || 1)), account: acc.value, notes: notes.value };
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
            x.onclick = async () => { await mutate("payments", dd => { const q = dd.payments.find(y => y.id === p.id); q.deleted = true; touch(q); }); draw(); };
            r.append(g, el("span", "amt", eur(p.amount)), x); list.append(r);
          });
        });
        if (!ps.length) list.append(el("div", "row muted small", "Записей пока нет."));
      };
      draw();
      add.onclick = async () => {
        const a = parseEur(pa.value || amt.value);
        if (!date.value || isNaN(a)) { toast("Укажи дату и сумму"); return; }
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
function renderCards(out) {
  const s = state.cards; if (!s) return missing(out, C.files.cards);
  const cards = live(s.data.cards);
  if (!cards.length) { out.append(el("div", "empty", "Карт пока нет — добавь их в приложении.")); return; }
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
