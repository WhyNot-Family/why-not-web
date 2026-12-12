/* Why Not — Здоровье. Профили семьи, глаза, тренировки, вес, режим «Вместе».
   Данные: общий файл why-not-health.json в папке «Why Not — семья» на Google Drive (у каждого профиля свой раздел)
   + копия на устройстве, чтобы работало и без сети. Вход — тот же, что на сайте Why Not. */
"use strict";
const C = window.WHYNOT;
/* Внутри Android-приложения Why Not страница открыта в WebView: файл на Google Drive читает и пишет приложение
   (вход — аккаунт приложения), а слияние — этот же код (__whynotMerge). На сайте NATIVE = null, всё как раньше. */
const NATIVE = window.WhyNotHealthApp || null;
const FILE = C.healthFile, FAMILY = "Why Not — семья", CACHE = "whynot.health";
const LS = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
             set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* приватный режим */ } } };
const nowIso = () => new Date().toISOString();
/** «Удалено · Отменить»: подсказка внизу на 6 секунд, «Отменить» возвращает удалённое. */
let undoT = 0;
function undoToast(msg, fn) {
  let t = document.getElementById("undo");
  if (!t) { t = document.createElement("div"); t.id = "undo"; t.className = "undo-bar"; document.body.append(t); }
  t.innerHTML = ""; const sp = document.createElement("span"); sp.textContent = msg; const b = document.createElement("button"); b.className = "btn"; b.textContent = "Отменить";
  b.onclick = () => { t.hidden = true; fn(); }; t.append(sp, b); t.hidden = false; b.focus();
  clearTimeout(undoT); undoT = setTimeout(() => { t.hidden = true; }, 6000);
}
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
  // таблетки: список — по id, более свежая правка; отметки «выпил» — объединяются (день → ["<id>@HH:MM"])
  if (a.pills || b.pills) {
    const pm = new Map(); for (const x of [...(a.pills || []), ...(b.pills || [])]) { if (!x || !x.id) continue; const c = pm.get(x.id); if (!c || String(x.updatedAt || "") > String(c.updatedAt || "")) pm.set(x.id, x); }
    out.pills = [...pm.values()];
  }
  if (a.pillDone || b.pillDone) { // { день: { "<id>@HH:MM": { at, off? } } } — по каждому приёму побеждает более свежая отметка (и отмена)
    out.pillDone = {};
    for (const src of [a.pillDone || {}, b.pillDone || {}]) for (const [d, m] of Object.entries(src)) {
      if (!m || typeof m !== "object" || Array.isArray(m)) continue;
      const o = out.pillDone[d] || (out.pillDone[d] = {});
      for (const [k, v] of Object.entries(m)) if (!o[k] || String((v || {}).at || "") > String(o[k].at || "")) o[k] = v;
    }
  }
  // новые поля (старые версии сайта их просто переносят): цель недели — более свежая правка, наклейки — объединяются по id
  if (a.weekGoal || b.weekGoal) { const wa = a.weekGoalAt || "", wb = b.weekGoalAt || ""; out.weekGoal = wa >= wb ? a.weekGoal : b.weekGoal; out.weekGoalAt = wa >= wb ? a.weekGoalAt : b.weekGoalAt; }
  if (a.stickers || b.stickers) {
    const sm = new Map(); for (const x of [...(a.stickers || []), ...(b.stickers || [])]) if (x && x.id && !sm.has(x.id)) sm.set(x.id, x);
    out.stickers = [...sm.values()].sort((p, q) => String(p.at || "").localeCompare(String(q.at || "")) || p.id.localeCompare(q.id));
  }
  if (a.sessions || b.sessions) { // записи занятий (для статистики): объединяем по id
    const sm = new Map(); for (const x of [...(a.sessions || []), ...(b.sessions || [])]) if (x && x.id && !sm.has(x.id)) sm.set(x.id, x);
    out.sessions = [...sm.values()].sort((p, q) => String(p.at || "").localeCompare(String(q.at || "")) || p.id.localeCompare(q.id));
  }
  if (a.badges || b.badges) { // полученные награды не отзываются: объединяем, дата — более ранняя
    out.badges = Object.assign({}, a.badges || {});
    for (const [k, v] of Object.entries(b.badges || {})) if (!out.badges[k] || v < out.badges[k]) out.badges[k] = v;
  }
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
/* ================= мотивация: серия, цель недели, награды, наклейки ================= */
const addDays = (s, n) => { const [y, m, d] = s.split("-").map(Number); return iso(new Date(y, m - 1, d + n)); };
const weekStart = (s) => { const [y, m, d] = s.split("-").map(Number); return addDays(s, -((new Date(y, m - 1, d).getDay() + 6) % 7)); };
const activeDays = (p) => Object.keys(p.done || {}).filter((d) => (p.done[d] || []).length).sort();
const weekGoalOf = (p) => p.weekGoal || (p.kind === "kid" ? 4 : 3);
function streakOf(p) { // дни подряд; если сегодня ещё нет — серия жива до конца дня
  const set = new Set(activeDays(p)), t = today();
  let d = set.has(t) ? t : addDays(t, -1), n = 0;
  while (set.has(d)) { n++; d = addDays(d, -1); }
  return { n, todayDone: set.has(t) };
}
function motivation(p) {
  const days = activeDays(p);
  let best = 0, run = 0, prev = null;
  for (const d of days) { run = prev && addDays(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  const goal = weekGoalOf(p), perWeek = {};
  for (const d of days) { const w = weekStart(d); perWeek[w] = (perWeek[w] || 0) + 1; }
  const ws = weekStart(today());
  return {
    days: days.length, best, goal, streak: streakOf(p),
    weekDays: Array.from({ length: 7 }, (_, i) => addDays(ws, i)), week: perWeek[ws] || 0,
    weeksMet: Object.values(perWeek).filter((n) => n >= goal).length,
    eyes: days.filter((d) => p.done[d].includes("eyes")).length,
    fit: days.filter((d) => p.done[d].includes("fit")).length,
    p30: Object.values(p.fit || {}).some((s) => (s.fin || []).includes(30)),
    // звёздочка — за каждую зарядку; дни до появления наклеек (старые отметки) тоже считаются
    stars: (p.stickers || []).length + days.filter((d) => !(p.stickers || []).length || d < p.stickers.reduce((a, x) => (x.d < a ? x.d : a), "9999")).length,
  };
}
const BADGES = [
  { id: "first", ico: "🌱", title: "Первый шаг", about: "Первая отметка", ok: (m) => m.days >= 1 },
  { id: "s3", ico: "🔥", title: "3 дня подряд", about: "Серия из 3 дней", ok: (m) => m.best >= 3 },
  { id: "s7", ico: "⚡", title: "Неделя подряд", about: "Серия из 7 дней", ok: (m) => m.best >= 7 },
  { id: "s14", ico: "🚀", title: "2 недели подряд", about: "Серия из 14 дней", ok: (m) => m.best >= 14, adult: true },
  { id: "s30", ico: "👑", title: "Месяц подряд", about: "Серия из 30 дней", ok: (m) => m.best >= 30, adult: true },
  { id: "w1", ico: "🎯", title: "Цель недели", about: "Выполнить цель недели", ok: (m) => m.weeksMet >= 1 },
  { id: "w4", ico: "🏅", title: "4 недели с целью", about: "Цель недели — 4 раза", ok: (m) => m.weeksMet >= 4, adult: true },
  { id: "d10", ico: "🥉", title: "10 дней", about: "10 активных дней", ok: (m) => m.days >= 10 },
  { id: "d30", ico: "🥈", title: "30 дней", about: "30 активных дней", ok: (m) => m.days >= 30, adult: true },
  { id: "d100", ico: "🥇", title: "100 дней", about: "100 активных дней", ok: (m) => m.days >= 100, adult: true },
  { id: "eyes10", ico: "👁️", title: "Зоркий глаз", about: "Глаза — 10 дней", ok: (m) => m.eyes >= 10, adult: true },
  { id: "p30", ico: "🏆", title: "30 дней пройдено", about: "Закончить 30-дневную программу", ok: (m) => m.p30, adult: true },
  { id: "star10", ico: "🌟", title: "10 звёздочек", about: "10 зарядок", ok: (m) => m.stars >= 10, kid: true },
  { id: "star50", ico: "💫", title: "50 звёздочек", about: "50 зарядок", ok: (m) => m.stars >= 50, kid: true },
];
const badgesFor = (p) => BADGES.filter((b) => p.kind === "kid" ? !b.adult : !b.kid);
const earned = (p) => { const m = motivation(p), kept = p.badges || {}; return badgesFor(p).filter((b) => kept[b.id] || b.ok(m)).map((b) => b.id); };
const keepBadges = (p) => { const e = earned(p); if (!e.some((id) => !(p.badges || {})[id])) return; p.badges = p.badges || {}; e.forEach((id) => { if (!p.badges[id]) p.badges[id] = today(); }); };
/* Наклейки для ребёнка: за каждую зарядку — звёздочка и новая наклейка в альбом. */
const STICKERS = [["🦁", "Львёнок"], ["🐼", "Панда"], ["🦊", "Лисичка"], ["🐯", "Тигрёнок"], ["🐨", "Коала"], ["🦄", "Единорог"],
  ["🐬", "Дельфин"], ["🦖", "Динозаврик"], ["🐙", "Осьминожка"], ["🦋", "Бабочка"], ["🐢", "Черепашка"], ["🦉", "Совушка"],
  ["🐧", "Пингвин"], ["🦒", "Жирафик"], ["🐘", "Слонёнок"], ["🐳", "Кит"], ["🌈", "Радуга"], ["🚀", "Ракета"],
  ["🍓", "Клубничка"], ["🌻", "Подсолнух"], ["⚽", "Мячик"], ["🎈", "Шарик"], ["🏰", "Замок"], ["🌙", "Луна"]];
const stickerName = (s) => (STICKERS.find((x) => x[0] === s) || [s, "Наклейка"])[1];
function giveSticker(d, pid, what) {
  const p = d.people[pid], have = new Set((p.stickers || []).map((x) => x.s));
  const fresh = STICKERS.filter((x) => !have.has(x[0])), pool = fresh.length ? fresh : STICKERS;
  const s = pool[Math.floor(Math.random() * pool.length)][0];
  (p.stickers = p.stickers || []).push({ id: "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), d: today(), s, what, at: nowIso() });
  return { s, isNew: !!fresh.length };
}
window.setWeekGoal = (pid, n) => change((d) => { const p = d.people[pid]; keepBadges(p); p.weekGoal = n; p.weekGoalAt = nowIso(); touchP(p); });
/** Занятие закончено: отметка в календаре + награды. Возвращает HTML для экрана «Готово». */
function complete(pid, kind, short, info = {}) {
  const before = new Set(earned(P(pid)));
  let st = null;
  change((d) => {
    const p = d.people[pid]; p.done = p.done || {};
    const a = p.done[today()] || (p.done[today()] = []); if (!a.includes(kind)) a.push(kind);
    if (p.kind === "kid") st = giveSticker(d, pid, kind);
    (p.sessions = p.sessions || []).push(Object.assign({ id: "z" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), d: today(), k: kind,
      m: Math.max(1, Math.round(info.min || 1)) }, info.prog ? { p: info.prog } : {}, info.kcal ? { kcal: info.kcal } : {}, { at: nowIso() }));
    keepBadges(p); touchP(p);
  }, false);
  const p = P(pid), m = motivation(p), got = new Set(earned(p)), fresh = badgesFor(p).filter((b) => got.has(b.id) && !before.has(b.id));
  const line = `🔥 ${m.streak.n} ${plural(m.streak.n, "день", "дня", "дней")} подряд · неделя ${Math.min(m.week, 7)} из ${m.goal}${m.week >= m.goal ? " ✓" : ""}`;
  if (short) return `<div class="rw-short">${KIND_ICON[p.kind]} ${esc(p.name)}: ${st ? `${st.s} ⭐ ${m.stars} · ` : ""}${line}${fresh.map((b) => " · " + b.ico).join("")}</div>`;
  const news = st ? `Новая наклейка: ${stickerName(st.s)}!` : fresh.length ? `Новая награда: ${fresh[0].title}` : "";
  if (news) setTimeout(() => { if (!player) say(news); }, 1800);
  return `<div class="reward">
    ${st ? `<div class="sticker-new"><span class="stk pop">${st.s}</span><div><b>${st.isNew ? "Новая наклейка!" : "Ещё наклейка!"}</b><div>${esc(stickerName(st.s))}</div><div class="stars">⭐ ${m.stars} ${plural(m.stars, "звёздочка", "звёздочки", "звёздочек")}</div></div></div>` : ""}
    <div class="rw-line">${line}</div>
    ${fresh.map((b) => `<div class="badge-new"><span class="bico pop">${b.ico}</span><div><b>Новая награда!</b><div>${esc(b.title)}</div></div></div>`).join("")}
  </div>`;
}
function weekStrip(p, m) {
  const names = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"], t = today();
  return `<div class="wstrip">${m.weekDays.map((d, i) => { const on = ((p.done || {})[d] || []).length;
    return `<div class="wd-dot ${on ? "on" : ""} ${d === t ? "today" : ""} ${d > t ? "future" : ""}" title="${ruDate(d)}"><span>${names[i]}</span><i>${on ? "✓" : ""}</i></div>`; }).join("")}</div>`;
}
function motivationPanel(pid) {
  const p = P(pid), m = motivation(p), kid = p.kind === "kid", got = new Set(earned(p));
  const s = m.streak, left = Math.max(0, m.goal - m.week);
  const msg = s.todayDone ? (left ? `Сегодня есть ✓ До цели недели — ${left} ${plural(left, "день", "дня", "дней")}.` : "Цель недели выполнена! 🎉")
    : s.n ? `Позанимайся сегодня, чтобы не прервать серию.` : kid ? "Сделай зарядку — получишь звёздочку и наклейку!" : "Начни серию сегодня — хватит и 5 минут.";
  const owned = {}; (p.stickers || []).forEach((x) => owned[x.s] = (owned[x.s] || 0) + 1);
  return `<h2>${kid ? "Мои награды" : "Мотивация"}</h2>
    <div class="motiv">
      <div class="panel mstat">
        <div class="streak"><span class="fire ${s.n ? "" : "off"}">🔥</span><div><b>${s.n}</b> <span>${plural(s.n, "день", "дня", "дней")} подряд</span><div class="muted small">рекорд: ${m.best} · всего активных дней: ${m.days}</div></div></div>
        ${kid ? `<div class="stars big">⭐ ${m.stars} <span>${plural(m.stars, "звёздочка", "звёздочки", "звёздочек")}</span></div>` : ""}
        <div class="muted">${msg}</div>
        <div class="wgoal"><div class="row between"><b>Неделя: ${m.week} из ${m.goal}</b>${m.week >= m.goal ? '<span class="ok">🎯 выполнено</span>' : ""}</div>
          <div class="bar"><i style="width:${Math.min(100, (m.week / m.goal) * 100)}%"></i></div>
          ${weekStrip(p, m)}
          <div class="muted small">Цель — дней в неделю:</div><div class="goal-pick">${[1, 2, 3, 4, 5, 6, 7].map((n) => `<button class="chip ${n === m.goal ? "on" : ""}" data-k="g${n}" onclick="setWeekGoal('${pid}',${n})" aria-label="Цель ${n} ${plural(n, "день", "дня", "дней")} в неделю">${n}</button>`).join("")}</div>
        </div>
      </div>
      ${kid ? `<div class="panel"><b>Альбом наклеек · ${Object.keys(owned).length} из ${STICKERS.length}</b>
        <div class="album">${STICKERS.map(([e, n]) => owned[e] ? `<div class="slot got" title="${esc(n)}"><span>${e}</span>${owned[e] > 1 ? `<i>×${owned[e]}</i>` : ""}</div>` : `<div class="slot" title="Ещё не получена">?</div>`).join("")}</div></div>` : ""}
      <div class="panel"><b>Награды · ${got.size} из ${badgesFor(p).length}</b>
        <div class="badges">${badgesFor(p).map((b) => `<div class="badge ${got.has(b.id) ? "got" : ""}" title="${esc(b.about)}"><span class="bico">${b.ico}</span><b>${esc(b.title)}</b><span class="muted small">${esc(b.about)}</span></div>`).join("")}</div></div>
    </div>`;
}

const lastKg = (p) => { const w = (p.weights || []).filter((x) => !x.deleted); return w.length ? w[w.length - 1].kg : p.kind === "woman" ? 62 : 75; };

/* ================= вход Google и Drive ================= */
let token = null, tokenUntil = 0, tokenClient = null, pending = null, fileId = null, offline = false;
const remembered = () => { const r = LS.get("whynot.remember"); return r && r.until > Date.now() ? r : null; };
(function takeHandoff() { // вход, переданный со страницы Why Not (та же вкладка)
  try { const h = JSON.parse(sessionStorage.getItem("whynot.token")); if (h && h.until > Date.now()) { token = h.token; tokenUntil = h.until; } } catch (e) { /* нет */ }
  // «Запомнить меня» на сайте: токен в этом браузере до конца его жизни (около часа) — вход без нажатий.
  const s = LS.get("whynot.token"), r = remembered(); if (!token && s && r && s.email === r.email && s.until > Date.now()) { token = s.token; tokenUntil = s.until; }
})();
function initAuth() {
  if (!window.google || !google.accounts || !google.accounts.oauth2) { setTimeout(initAuth, 200); return; }
  tokenClient = google.accounts.oauth2.initTokenClient({
    client_id: C.clientId, scope: C.scope,
    callback: (r) => { const p = pending; pending = null; if (r.error) return p && p.reject(new Error(r.error));
      token = r.access_token; tokenUntil = Date.now() + (Number(r.expires_in || 3600) - 60) * 1000;
      try { sessionStorage.setItem("whynot.token", JSON.stringify({ token, until: tokenUntil })); } catch (e) { /* нет */ }
      { const rr = remembered(); if (rr) LS.set("whynot.token", { token, until: tokenUntil, email: rr.email }); else try { localStorage.removeItem("whynot.token"); } catch (e) { /* нет */ } }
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
  if (res.status === 401) { token = null; try { localStorage.removeItem("whynot.token"); } catch (e) { /* нет */ } throw new Error("auth"); }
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
window.__whynotMerge = (txt) => { // приложение: скачанный файл → слить с устройством → что записать на Drive
  const merged = mergeAll(D, txt ? JSON.parse(txt) : null), changed = JSON.stringify(merged) !== JSON.stringify(D);
  D = merged; LS.set(CACHE, D);
  if (changed && !player) setTimeout(() => route(true), 0);
  return JSON.stringify(merged);
};
/** Приложение: системное «Назад». На главной «Кто занимается?» — выход в Why Not, иначе — на шаг назад по разделу. */
window.__whynotBack = () => {
  if (player) { player.stop(); player = null; }
  const h = location.hash.replace(/^#/, "");
  if (!h) { try { NATIVE.close(); } catch (e) { /* нет */ } return "close"; }
  const parts = h.split("/"); // p/<id>/<раздел>/<…> → на уровень выше; p/<id> → главная
  go(parts[0] === "p" && parts.length > 2 ? parts.slice(0, parts.length - 1).join("/") : "");
  return "up";
};
window.__whynotSynced = (err) => setSync(err ? "warn" : "ok", err || "сохранено в Google Drive");
async function doSync() {
  if (NATIVE) { setSync("busy", "сохраняю…"); try { NATIVE.sync(); } catch (e) { setSync("warn", "сохранено на телефоне"); } return; }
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
$sync.onclick = () => { if (NATIVE) return sync(); if (!hasToken()) login().then(() => { offline = false; sync(); }).catch(() => {}); else sync(); };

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
  if (!NATIVE && !hasToken() && !offline && !LS.get("whynot.health.skipLogin")) return loginView();
  if (!people().length && parts[0] !== "edit") return editView();
  const [pg, a, b, c] = parts;
  if (pg === "edit") editView(a);
  else if (pg === "together") togetherView(a);
  else if (pg === "family") familyView();
  else if (pg === "p" && P(a) && !P(a).deleted) personRoute(a, b, c, parts[4]);
  else homeView();
  const f = (focusedId && $view.querySelector(`[data-k="${focusedId}"]`)) || $view.querySelector("[data-first]") || $view.querySelector("button, a[href], input");
  if (f) f.focus({ preventScroll: true });
  if (!keepFocus) window.scrollTo(0, 0);
}
window.addEventListener("hashchange", () => route());
let statPid = null;
function personRoute(pid, sec, a, b) {
  if (statPid !== pid) { statPid = pid; statShift = 0; calShift = 0; }
  if (sec === "eyes") return eyesView(pid, a);
  if (sec === "fit") return fitView(pid, a, b);
  if (sec === "weight" && P(pid).kind !== "kid") return weightView(pid);
  if (sec === "pills") return pillsView(pid, a);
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

/* Приложение: старые записи с телефона (вес, тренировки, глаза) — перенести в профиль хозяина телефона. */
function legacyData() { try { const t = NATIVE && NATIVE.legacy(); return t ? JSON.parse(t) : null; } catch (e) { return null; } }
function legacyBanner(ps) {
  const L = legacyData(); if (!L || !ps.length) return "";
  const nw = (L.weights || []).length, nf = (L.sessions || []).length, ne = Object.values(L.done || {}).filter((k) => k.includes("eyes")).length;
  if (!nw && !nf && !ne) return "";
  return `<div class="panel legacy"><b>На телефоне есть прежние записи</b><div class="muted small">Вес: ${nw} · тренировок: ${nf} · глаза: ${ne} ${plural(ne, "день", "дня", "дней")}. Чей это телефон? Записи добавятся в профиль, ничего не удалится.</div>
    <div class="row">${ps.filter((p) => p.kind !== "kid").map((p) => `<button class="btn" data-k="lg-${p.id}" onclick="importLegacy('${p.id}')">${KIND_ICON[p.kind]} ${esc(p.name)}</button>`).join("")}<button class="btn" onclick="skipLegacy()">Не переносить</button></div></div>`;
}
window.importLegacy = (pid) => {
  const L = legacyData(); if (!L || !P(pid)) return;
  if (!confirm(`Перенести прежние записи телефона в профиль «${P(pid).name}»?`)) return;
  change((d) => {
    const p = d.people[pid]; p.done = p.done || {};
    for (const [day, kinds] of Object.entries(L.done || {})) { const a = p.done[day] || (p.done[day] = []); (kinds || []).forEach((k) => { if (!a.includes(k)) a.push(k); }); }
    p.weights = p.weights || [];
    for (const w of L.weights || []) if (w && w.d && w.kg >= 20 && w.kg <= 300 && !p.weights.some((x) => x.d === w.d)) p.weights.push({ d: w.d, kg: Math.round(w.kg * 10) / 10, at: nowIso() });
    p.weights.sort((a, b) => a.d.localeCompare(b.d));
    if (L.goal && !p.goal) { p.goal = Math.round(L.goal * 10) / 10; p.goalAt = nowIso(); }
    p.fit = p.fit || {};
    for (const [id, day] of Object.entries(L.fit || {})) if (FIT_PROGRAMS.some((x) => x.id === id)) { const s = progState(p, id); s.day = Math.max(s.day, Math.min(30, day)); s.at = nowIso(); p.fit[id] = s; }
    p.sessions = p.sessions || []; const have = new Set(p.sessions.map((x) => x.id));
    for (const x of L.sessions || []) if (x && x.id && !have.has(x.id)) p.sessions.push(x);
    keepBadges(p); touchP(p);
  });
  try { NATIVE.legacyDone(); } catch (e) { /* нет */ }
  route(true);
};
window.skipLegacy = () => { if (!confirm("Не переносить прежние записи? Они останутся в старых разделах приложения.")) return; try { NATIVE.legacyDone(); } catch (e) { /* нет */ } route(true); };

function homeView() {
  const t = today();
  const ps = people();
  $view.innerHTML = `
    ${legacyBanner(ps)}
    <div class="hero"><h1>Кто занимается?</h1><div class="muted">${new Date().toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" })}</div></div>
    <div class="tiles people">
      ${ps.map((p, i) => {
        const d = (p.done || {})[t] || [], m = motivation(p);
        return `<button class="tile" data-k="p-${p.id}" ${i === 0 ? "data-first" : ""} onclick="go('p/${p.id}')"><span class="ico">${KIND_ICON[p.kind]}</span><b>${esc(p.name)}</b>
          <span class="mini"><span class="${m.streak.n ? "" : "dim"}">🔥 ${m.streak.n}</span><span class="${m.week >= m.goal ? "okc" : ""}">🎯 ${m.week}/${m.goal}</span>${p.kind === "kid" ? `<span>⭐ ${m.stars}</span>` : ""}</span>
          <span class="st ${d.length ? "ok" : ""}">${d.length ? "✓ Сегодня: " + d.map((x) => x === "eyes" ? "глаза" : "тренировка").join(", ") : "Сегодня ещё нет"}</span></button>`;
      }).join("")}
      ${ps.length > 1 ? `<button class="tile together" data-k="tog" onclick="go('together')"><span class="ico">👨‍👩‍👧</span><b>Вместе</b><span class="muted">Экран делится на части — у каждого своё упражнение</span></button>` : ""}
    </div>
    <div class="row" style="margin-top:1.2em"><button class="btn" data-k="fam" onclick="go('family')">📅 Семейный календарь</button><button class="btn" onclick="go('edit')">＋ Добавить человека</button></div>`;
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
      ${people().length ? `<button class="btn" onclick="history.back()">Отменить</button>` : ""}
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
    undoToast(`Профиль «${p.name}» удалён`, () => change((d) => { d.people[pid].deleted = false; touchP(d.people[pid]); }));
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
    <div class="tiles four">
      <button class="tile" data-first data-k="eyes" onclick="go('p/${pid}/eyes')"><span class="ico">👁️</span><b>Глаза</b><span class="muted">${p.kind === "kid" ? "Глазки отдыхают" : "6 программ, 3–10 минут"}</span><span class="st ${d.includes("eyes") ? "ok" : ""}">${d.includes("eyes") ? "✓ Сегодня сделано" : "Сегодня ещё нет"}</span></button>
      <button class="tile" data-k="fit" onclick="go('p/${pid}/fit')"><span class="ico">${p.kind === "kid" ? "🐰" : "💪"}</span><b>${p.kind === "kid" ? "Игры-зарядки" : "Тренировки"}</b><span class="muted">${PROGRAMS_FOR[p.kind].map((id) => FIT_PROGRAMS.find((x) => x.id === id).title.split(" · ")[0]).join(", ")}</span><span class="st ${d.includes("fit") ? "ok" : ""}">${d.includes("fit") ? "✓ Сегодня сделано" : "Сегодня ещё нет"}</span></button>
      ${p.kind === "kid" ? "" : `<button class="tile" data-k="weight" onclick="go('p/${pid}/weight')"><span class="ico">⚖️</span><b>Вес</b><span class="muted">Дневник, цель и график</span><span class="st">${ws.length ? `${ws[ws.length - 1].kg} кг · ${ruDate(ws[ws.length - 1].d)}` : "Запиши первый вес"}</span></button>`}
      ${pillTile(pid)}
    </div>
    ${motivationPanel(pid)}
    ${statsPanel(pid)}
    <h2>Календарь</h2>${calendar(pid)}`;
}
/* ================= статистика: неделя, месяц, семейный календарь ================= */
let statRange = "week", statShift = 0, famShift = 0;
const MONTHS = ["январь", "февраль", "март", "апрель", "май", "июнь", "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"];
function periodOf(range, shift) {
  const t = today();
  if (range === "week") { const s = addDays(weekStart(t), shift * 7), days = Array.from({ length: 7 }, (_, i) => addDays(s, i));
    return { days, label: shift === 0 ? "Эта неделя" : shift === -1 ? "Прошлая неделя" : `${ruDate(days[0]).slice(0, 5)} – ${ruDate(days[6]).slice(0, 5)}` }; }
  const now = new Date(), b = new Date(now.getFullYear(), now.getMonth() + shift, 1), n = new Date(b.getFullYear(), b.getMonth() + 1, 0).getDate();
  const m = MONTHS[b.getMonth()];
  return { days: Array.from({ length: n }, (_, i) => iso(new Date(b.getFullYear(), b.getMonth(), i + 1))), label: `${m[0].toUpperCase() + m.slice(1)} ${b.getFullYear()}` };
}
function statOf(p, days) {
  const set = new Set(days), ses = (p.sessions || []).filter((x) => set.has(x.d)), t = today();
  const per = days.map((d) => { const k = (p.done || {})[d] || [], my = ses.filter((x) => x.d === d);
    return { d, k, min: my.reduce((a, x) => a + (x.m || 0), 0), n: Math.max(my.length, k.length), future: d > t }; });
  const ws = (p.weights || []).filter((w) => !w.deleted && set.has(w.d));
  return { per, active: per.filter((x) => x.k.length).length, count: per.reduce((a, x) => a + x.n, 0), min: per.reduce((a, x) => a + x.min, 0),
    kcal: ses.reduce((a, x) => a + (x.kcal || 0), 0), fit: per.filter((x) => x.k.includes("fit")).length, eyes: per.filter((x) => x.k.includes("eyes")).length,
    wdiff: ws.length > 1 ? Math.round((ws[ws.length - 1].kg - ws[0].kg) * 10) / 10 : null, past: per.filter((x) => !x.future).length };
}
function bars(per, range) {
  const W = 700, H = 170, n = per.length, gap = range === "week" ? 14 : 4, bw = (W - gap * (n - 1)) / n, mx = Math.max(10, ...per.map((x) => x.min));
  const wd = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
  const T = 30; // место сверху под подписи минут
  return `<svg class="bars" viewBox="0 ${-T} ${W} ${H + 30 + T}" role="img" aria-label="Минуты по дням">${per.map((x, i) => {
    const h = x.min ? Math.max(8, (x.min / mx) * H) : x.k.length ? 8 : 3, X = i * (bw + gap);
    const lab = range === "week" ? wd[i] : (i === 0 || (i + 1) % 5 === 0) ? String(i + 1) : "";
    return `<rect x="${X.toFixed(1)}" y="${H - h}" width="${bw.toFixed(1)}" height="${h}" rx="${Math.min(8, bw / 3)}" fill="${x.k.length ? "var(--accent)" : "var(--card2)"}"${x.future ? ' opacity=".35"' : ""}><title>${ruDate(x.d)}${x.min ? ` · ${x.min} мин` : ""}</title></rect>`
      + (x.min && range === "week" ? `<text x="${(X + bw / 2).toFixed(1)}" y="${H - h - 8}" text-anchor="middle" fill="var(--fg)" font-size="20" font-weight="700">${x.min}</text>` : "")
      + (lab ? `<text x="${(X + bw / 2).toFixed(1)}" y="${H + 24}" text-anchor="middle" fill="var(--muted)" font-size="18">${lab}</text>` : "");
  }).join("")}</svg>`;
}
window.statSet = (pid, r) => { statRange = r; statShift = 0; personView(pid); document.querySelector(`[data-k="st-${r}"]`)?.focus(); };
window.statMove = (pid, n) => { statShift += n; personView(pid); document.getElementById(n < 0 ? "stp" : "stn")?.focus(); };
function statsPanel(pid) {
  const p = P(pid), kid = p.kind === "kid", per = periodOf(statRange, statShift), st = statOf(p, per.days), pr = statOf(p, periodOf(statRange, statShift - 1).days);
  const diff = st.active - pr.active, word = statRange === "week" ? "неделе" : "месяце";
  const tile = (v, l) => `<div class="stile"><b>${v}</b><span>${l}</span></div>`;
  return `<h2>Статистика</h2>
    <div class="panel stats">
      <div class="row between"><div class="row">${[["week", "Неделя"], ["month", "Месяц"]].map(([k, l]) => `<button class="chip ${k === statRange ? "on" : ""}" data-k="st-${k}" onclick="statSet('${pid}','${k}')">${l}</button>`).join("")}</div>
        <div class="row"><button class="btn" id="stp" onclick="statMove('${pid}',-1)" aria-label="Раньше">‹</button><b class="plabel">${esc(per.label)}</b><button class="btn" id="stn" onclick="statMove('${pid}',1)" aria-label="Позже" ${statShift >= 0 ? "disabled" : ""}>›</button></div></div>
      <div class="stiles">
        ${tile(`${st.active}<small> из ${per.days.length}</small>`, "активных дней")}
        ${tile(st.count, plural(st.count, "занятие", "занятия", "занятий"))}
        ${tile(st.min || "—", "минут")}
        ${tile(`${st.fit} / ${st.eyes}`, kid ? "зарядка / глазки, дней" : "тренировки / глаза, дней")}
        ${kid ? tile(`⭐ ${(p.stickers || []).filter((x) => per.days.includes(x.d)).length}`, "звёздочек") : tile(st.kcal ? "≈ " + st.kcal : "—", "ккал")}
        ${kid ? "" : tile(st.wdiff == null ? "—" : `${st.wdiff > 0 ? "+" : ""}${st.wdiff} кг`, "вес за период")}
      </div>
      ${bars(st.per, statRange)}
      <div class="muted small">${pr.active || st.active ? `На прошлой ${word}: ${pr.active} ${plural(pr.active, "день", "дня", "дней")}${diff > 0 ? ` · сейчас на ${diff} больше 💪` : diff < 0 && statShift < 0 ? ` · было на ${-diff} больше` : ""}.` : "Пока нет занятий за этот период."} Минуты считаются с этой версии сайта.</div>
    </div>`;
}
const FAM_COLORS = ["#3fbf8f", "#f2b54a", "#5aa9e6", "#e57fb0", "#b48cf2", "#f08a5d"];
window.famMove = (n) => { famShift += n; familyView(); document.getElementById(n < 0 ? "fmp" : "fmn")?.focus(); };
function familyView() {
  const ps = people(), per = periodOf("month", famShift), t = today();
  const [fy, fm] = per.days[0].split("-").map(Number), lead = (new Date(fy, fm - 1, 1).getDay() + 6) % 7;
  const first = (p) => String(p.name).trim().charAt(0).toUpperCase() || "?";
  const color = (i) => FAM_COLORS[i % FAM_COLORS.length];
  const ini = (p) => esc(ps.filter((q) => first(q) === first(p)).length > 1 ? String(p.name).trim().slice(0, 2) : first(p)); // одинаковые буквы — две буквы
  const act = (p, d) => ((p.done || {})[d] || []).length > 0;
  let cells = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((x) => `<div class="wd">${x}</div>`).join("") + '<div class="fday empty"></div>'.repeat(lead), all = 0;
  for (const d of per.days) {
    const who = ps.map((p, i) => act(p, d) ? `<i style="background:${color(i)}" title="${esc(p.name)}">${ini(p)}</i>` : "").join("");
    const everyone = ps.length > 1 && ps.every((p) => act(p, d)); if (everyone) all++;
    cells += `<div class="fday ${d === t ? "today" : ""} ${everyone ? "all" : ""} ${d > t ? "future" : ""}" title="${ruDate(d)}"><span>${Number(d.slice(8))}</span><div class="who">${who}</div></div>`;
  }
  const wk = periodOf("week", 0).days;
  $view.innerHTML = `
    <div class="hero"><h1>📅 Семейный календарь</h1><button class="btn" data-first onclick="go('')">← Назад</button></div>
    <div class="fam">
      <div class="panel">
        <div class="cal-head"><button class="btn" id="fmp" onclick="famMove(-1)" aria-label="Прошлый месяц">‹</button><b style="text-transform:capitalize">${esc(per.label)}</b>
          <button class="btn" id="fmn" onclick="famMove(1)" aria-label="Следующий месяц" ${famShift >= 0 ? "disabled" : ""}>›</button></div>
        <div class="fgrid">${cells}</div>
        <div class="legend">${ps.map((p, i) => `<span><i style="background:${color(i)}">${ini(p)}</i> ${esc(p.name)} — ${statOf(p, per.days).active}</span>`).join("")}${ps.length > 1 ? `<span>⭐ все вместе — ${all}</span>` : ""}</div>
      </div>
      <div class="panel">
        <b>Эта неделя</b>
        <table class="ftable"><thead><tr><th></th>${["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((x) => `<th>${x}</th>`).join("")}<th>Σ</th></tr></thead><tbody>
          ${ps.map((p, i) => { const s = statOf(p, wk); return `<tr><th><i style="background:${color(i)}">${ini(p)}</i> ${esc(p.name)}</th>${wk.map((d) => { const k = (p.done || {})[d] || [];
            return `<td class="${k.length ? "on" : ""} ${d > t ? "future" : ""}">${(k.includes("fit") ? "💪" : "") + (k.includes("eyes") ? "👁️" : "")}</td>`; }).join("")}<td><b>${s.active}</b>/${weekGoalOf(p)}${s.min ? `<div class="muted small">${s.min} мин</div>` : ""}</td></tr>`; }).join("")}
        </tbody></table>
      </div>
    </div>`;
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
    onDone: (min) => complete(pid, "eyes", false, { min, prog: "eyes-" + r.id }), back: `p/${pid}/eyes` });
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
        const meta = pr.kid || pr.fixed ? `≈ ${workoutMinutes(buildWorkout(x, 1, 0))} мин` : pr.days30 ? (st ? `День ${st.day} из 30` : "30 дней") : (st ? `Уровень: ${LEVELS[st.level]}` : "3 уровня");
        return `<button class="card" ${i === 0 ? "data-first" : ""} onclick="go('p/${pid}/fit/${x}')"><b>${esc(pr.title)}</b><span class="muted">${esc(pr.about)}</span><span class="meta">${meta}</span></button>`; }).join("")}</div>`;
    return;
  }
  const st = progState(p, prog.id);
  const w = buildWorkout(prog.id, st.day, st.level);
  if (sub === "go") return startFit(pid, prog, st, w);
  let top = "";
  if (prog.days30) top = `<h2>День ${st.day} из 30</h2><div class="days">${Array.from({ length: 30 }, (_, i) => { const d = i + 1, rest = isRestDay(d);
      return `<button class="day ${st.fin.includes(d) ? "fin" : ""} ${rest ? "rest" : ""} ${d === st.day ? "cur" : ""}" data-k="d${d}" onclick="pickDay('${pid}','${prog.id}',${d})" title="День ${d}${rest ? ", отдых" : ""}">${rest ? "💤" : d}</button>`; }).join("")}</div>`;
  else if (!prog.kid && !prog.fixed) top = `<h2>Уровень</h2><div class="row">${LEVELS.map((l, i) => `<button class="chip ${i === st.level ? "on" : ""}" data-k="l${i}" onclick="pickLevel('${pid}','${prog.id}',${i})">${l}</button>`).join("")}</div>`;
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
    <ol class="steps">${w.steps.map((s) => `<li>${thumb(s.ex.id)}<span class="sn">${esc(s.ex.title)}${s.ex.gear ? ` <span class="muted small">· ${esc(s.ex.gear)}</span>` : ""}</span><span>${s.ex.timed ? s.amount + " сек" : "× " + s.amount}</span></li>`).join("")}</ol>
    ${prog.note ? `<div class="note">${esc(prog.note)}</div>` : ""}`;
  paintThumbs();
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
  runPlayer({ title: `${p.name} · ${prog.title}${prog.days30 ? " · день " + st.day : prog.kid || prog.fixed ? "" : " · " + LEVELS[st.level]}`, steps: stepsOf(w), prep: prog.kid ? 5 : 10,
    back: `p/${pid}/fit/${prog.id}`, kcal: p.kind === "kid" ? 0 : workoutKcal(w, lastKg(p)), kid: prog.kid,
    onDone: (min) => {
      if (prog.days30) change((d) => { const x = d.people[pid]; x.fit = x.fit || {}; const s = progState(x, prog.id); if (!s.fin.includes(s.day)) s.fin.push(s.day); s.day = Math.min(30, s.day + 1); s.at = nowIso(); x.fit[prog.id] = s; }, false);
      return complete(pid, "fit", false, { min, prog: prog.id, kcal: p.kind === "kid" ? 0 : workoutKcal(w, lastKg(p)) });
    } });
}

/* ---------- вместе ---------- */
let togetherSel = null, togetherRounds = 2, togetherPlan = "medium";
function togetherView(sub) {
  const ps = people();
  if (!togetherSel) togetherSel = new Set(ps.filter((p) => p.kind !== "kid").map((p) => p.id).slice(0, 2));
  const sel = ps.filter((p) => togetherSel.has(p.id));
  const plan = TOGETHER_PLANS[togetherPlan], SL = plan.slots, WK = plan.work, RS = plan.rest;
  if (sub === "go" && sel.length >= 2) {
    const steps = [];
    for (let r = 1; r <= togetherRounds; r++) SL.forEach((slot, i) => {
      steps.push({ kind: "work", secs: WK, round: r, rounds: togetherRounds, ex: FX[slot[sel[0].kind]],
        lanes: sel.map((p) => ({ name: p.name, icon: KIND_ICON[p.kind], ex: FX[slot[p.kind]] })) });
      if (!(r === togetherRounds && i === SL.length - 1)) steps.push({ kind: "rest", secs: i === SL.length - 1 ? 60 : RS, label: i === SL.length - 1 ? `Круг ${r} готов!` : "",
        lanes: sel.map((p) => ({ name: p.name, icon: KIND_ICON[p.kind], ex: FX[SL[(i + 1) % SL.length][p.kind]] })) });
    });
    return runPlayer({ title: `Вместе · ${plan.title.toLowerCase()}: ` + sel.map((p) => p.name).join(", "), steps, prep: 10, back: "together", together: true,
      onDone: (min) => sel.map((p) => complete(p.id, "fit", true, { min, prog: "together-" + togetherPlan })).join("") });
  }
  const min = Math.round(((WK + RS) * SL.length * togetherRounds + 60 * (togetherRounds - 1)) / 60);
  $view.innerHTML = `
    <div class="hero"><h1>👨‍👩‍👧 Вместе</h1><button class="btn" onclick="go('')">← Назад</button></div>
    <p class="muted">Выбери, кто занимается. Экран делится на части: общий таймер, у каждого своё упражнение под его силы. Упражнения на время — делай, сколько успеешь.</p>
    <h2>Кто</h2><div class="row">${ps.map((p) => `<button class="chip ${togetherSel.has(p.id) ? "on" : ""}" data-k="s-${p.id}" onclick="togglePerson('${p.id}')">${KIND_ICON[p.kind]} ${esc(p.name)}</button>`).join("")}</div>
    <h2>План</h2><div class="row">${Object.entries(TOGETHER_PLANS).map(([k, v]) => `<button class="chip ${k === togetherPlan ? "on" : ""}" data-k="pl-${k}" onclick="setPlan('${k}')">${v.title}</button>`).join("")}<span class="muted small">${esc(plan.about)}</span></div>
    <h2>Кругов</h2><div class="row">${[1, 2, 3].map((n) => `<button class="chip ${n === togetherRounds ? "on" : ""}" data-k="r${n}" onclick="setRounds(${n})">${n}</button>`).join("")}</div>
    <div class="row" style="margin:1.2em 0"><button class="btn primary big" data-first ${sel.length < 2 ? "disabled" : ""} onclick="go('together/go')">▶ Начать вместе</button>
      <span class="muted">${sel.length < 2 ? "Выбери хотя бы двоих" : `≈ ${min} мин · ${sel.length} ${plural(sel.length, "человек", "человека", "человек")}`}</span></div>
    <h2>Упражнения</h2>
    <div class="tplan" style="--n:${Math.max(1, sel.length)}">
      ${sel.map((p) => `<div class="tcol"><b>${KIND_ICON[p.kind]} ${esc(p.name)}</b><ol>${SL.map((s) => `<li>${esc(FX[s[p.kind]].title)}</li>`).join("")}</ol></div>`).join("")}
    </div>`;
}
window.togglePerson = (id) => { togetherSel.has(id) ? togetherSel.delete(id) : togetherSel.add(id); route(true); };
window.setRounds = (n) => { togetherRounds = n; route(true); };
window.setPlan = (k) => { togetherPlan = k; route(true); };

/* ================= плеер ================= */
function runPlayer({ title, steps, prep, onDone, back, kcal, kid, together }) {
  const first = steps.find((s) => s.kind === "work");
  const all = [{ kind: "prep", secs: prep, lanes: first.lanes }, ...steps];
  const works = all.filter((s) => s.kind === "work");
  let idx = 0, left = prep, paused = false, last = performance.now(), raf = 0;
  // засчитываем, только если позанимались хотя бы половину времени (а не пролистали «Дальше»)
  const need = (s) => s.secs || (s.reps || 0) * 3, spent = new Map(), planned = works.reduce((a, s) => a + need(s), 0);
  const workedEnough = () => works.reduce((a, s) => a + Math.min(spent.get(s) || 0, need(s)), 0) >= planned * 0.5;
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
      el("lanes").innerHTML = s.lanes.map((l) => `<div class="lane ${s.kind}"><div class="who">${l.icon} ${esc(l.name)}</div><div class="lt">${esc(l.ex.title)}</div>${hasFigure(l.ex.id) ? `<canvas class="lfig" data-fig="${l.ex.id}" ${s.kind === "work" ? "" : 'data-rest="1"'} width="400" height="300" aria-hidden="true"></canvas>` : ""}<div class="lh">${esc(l.ex.how)}</div></div>`).join("");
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
    if (el("stage")) el("stage").classList.toggle("guide", !!figOf(s, n) || (s.kind === "work" && !!s.ex.guide && s.ex.guide !== "none"));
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
  let ended = false;
  function finish() {
    if (ended) return; // завершить один раз: иначе таймер звал бы finish каждый кадр
    ended = true; stop(); player = null;
    const min = Math.max(1, Math.round((performance.now() - t0) / 60000));
    const counted = workedEnough(), extra = counted ? (onDone && onDone(min)) || "" : "";
    const head = !counted ? "Занятие закончено" : kid ? "Ура! Ты молодец!" : together ? "Готово! Вы молодцы!" : "Готово! Молодец!";
    if (counted) say(head);
    $view.innerHTML = `<div class="finish"><div class="big-ico">${!counted ? "⏭" : kid ? "🌟" : "🎉"}</div><h1>${head}</h1>
      <p class="muted">${esc(title)} · ${min} мин${kcal ? ` · ≈ ${kcal} ккал` : ""}${counted ? ". Отмечено в календаре." : ""}</p>
      ${counted ? "" : `<div class="note">Пролистано слишком быстро — не засчитано. Чтобы получить отметку${kid ? ", звёздочку и наклейку" : " и награды"}, позанимайся хотя бы половину времени.</div>`}
      ${extra}
      <div class="row"><button class="btn primary big" data-first onclick="go('${back}')">Хорошо</button><button class="btn" onclick="go('')">На главную</button></div></div>`;
    $view.querySelector("[data-first]").focus();
  }
  function main() { const s = cur(); if (s.kind === "work" && s.reps) return goTo(idx + 1); paused = !paused; paint(); }
  el("bmain").onclick = main;
  el("bnext").onclick = () => goTo(idx + 1);
  el("bprev").onclick = () => goTo(idx - 1);
  el("bexit").onclick = () => go(back);
  function tick(now) {
    if (ended) return;
    const dt = Math.min(1, (now - last) / 1000); last = now;
    const s = cur();
    if (!paused && s.kind === "work") spent.set(s, (spent.get(s) || 0) + dt);
    if (!paused && Number.isFinite(left)) {
      const before = Math.ceil(left); left -= dt; const after = Math.ceil(left);
      if (after !== before) {
        if (after <= 3 && after > 0) beep(660, 90);
        if (!together && s.kind === "work" && s.secs >= 30 && after === Math.floor(s.secs / 2) && /каждую|Меняй ногу|другой|другую ногу/.test(s.ex.title + s.ex.how)) { beep(990, 200); say("Смена стороны"); }
        paint();
      }
      if (left <= 0) { beep(1040, 250); goTo(idx + 1); if (ended) return; }
    }
    if (ctx) draw(ctx, cv, cur(), now / 1000, left, paused, figOf(cur(), nextWork()));
    if (together) paintLaneFigures(now / 1000, paused);
    raf = requestAnimationFrame(tick);
  }
  function stop() { ended = true; cancelAnimationFrame(raf); try { speechSynthesis.cancel(); } catch (e) { /* нет */ } }
  player = { stop, key(e) {
    if (e.key === " " || e.key === "MediaPlayPause") { e.preventDefault(); main(); return true; }
    if (e.key === "MediaTrackNext") { goTo(idx + 1); return true; }
    if (e.key === "MediaTrackPrevious") { goTo(idx - 1); return true; }
    return false; } };
  show();
  raf = requestAnimationFrame(tick);
}

/** Фигурка для шага: само упражнение, а на подготовке и отдыхе — следующее. У упражнений для глаз своя анимация. */
const figOf = (s, n) => { const e = s.kind === "work" ? s.ex : n && n.ex; return e && !e.guide && hasFigure(e.id) ? e.id : null; };
let figT = 0, figLast = 0;
function paintLaneFigures(t, paused) { // «Вместе»: у каждого своя фигурка
  if (!paused) figT += Math.min(.1, t - figLast || 0); figLast = t;
  const css = getComputedStyle(document.documentElement);
  document.querySelectorAll("canvas.lfig").forEach((cv) => {
    const c = cv.getContext("2d"), col = css.getPropertyValue(cv.dataset.rest ? "--rest" : "--accent").trim();
    c.clearRect(0, 0, cv.width, cv.height); drawFigure(c, cv.dataset.fig, figT, 0, 0, cv.width, cv.height, col, col + "77");
  });
}
/** Неподвижные картинки в списках упражнений. */
function paintThumbs() {
  const col = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
  document.querySelectorAll("canvas.thumb").forEach((cv) => { const c = cv.getContext("2d"), f = FIG[cv.dataset.fig];
    c.clearRect(0, 0, cv.width, cv.height); drawFigure(c, cv.dataset.fig, f.period * (f.frames.length > 1 ? 1 / f.frames.length : 0), 0, 0, cv.width, cv.height, col, col + "77"); });
}
const thumb = (id, cls = "thumb") => hasFigure(id) ? `<canvas class="${cls}" data-fig="${id}" width="160" height="160" aria-hidden="true"></canvas>` : `<span class="${cls} none"></span>`;

/* Анимация: фигурка упражнения, точка для глаз, дыхательный круг или кольцо таймера */
function draw(ctx, cv, s, t, left, paused, fig) {
  const W = cv.width, c = W / 2;
  ctx.clearRect(0, 0, W, W);
  const css = getComputedStyle(document.documentElement), v = (n) => css.getPropertyValue(n).trim();
  const color = s.kind === "rest" ? v("--rest") : s.kind === "prep" ? v("--warn") : v("--accent"), line = v("--card2");
  if (fig) {
    if (!paused) figT += Math.min(.1, t - figLast || 0); figLast = t;
    ctx.fillStyle = line; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(20, 20, W - 40, W - 40, 50); else ctx.rect(20, 20, W - 40, W - 40); ctx.fill();
    if (s.secs) { const p = Math.max(0, Math.min(1, left / s.secs)); ctx.fillStyle = color + "44"; ctx.fillRect(70, 56, W - 140, 14); ctx.fillStyle = color; ctx.fillRect(70, 56, (W - 140) * p, 14); }
    const work = s.kind === "work";
    if (!work) { ctx.fillStyle = "#cfe0d7"; ctx.font = "600 38px system-ui"; ctx.textAlign = "left"; ctx.fillText("дальше:", 70, 118); }
    drawFigure(ctx, fig, figT, 70, work ? 90 : 150, W - 140, W - (work ? 260 : 320), color, color + "77");
    return;
  }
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
/* ---------- таблетки: people[id].pills = [{ id, name, times: ["08:00"], from?, to?, note?, updatedAt, deleted }],
   people[id].pillDone = { "YYYY-MM-DD": ["<id>@08:00", …] } ---------- */
const livePills = (p) => (p.pills || []).filter((x) => !x.deleted);
const pillActive = (x, d) => (!x.from || d >= x.from) && (!x.to || d <= x.to);
const dosesOn = (p, d) => livePills(p).filter((x) => pillActive(x, d)).flatMap((x) => (x.times || []).map((t) => ({ pill: x, t, key: x.id + "@" + t }))).sort((a, b) => a.t.localeCompare(b.t));
const takenOn = (p, d) => new Set(Object.entries((p.pillDone || {})[d] || {}).filter(([, v]) => v && !v.off).map(([k]) => k));
function pillTile(pid) {
  const p = P(pid), ds = dosesOn(p, today()), tk = takenOn(p, today()), left = ds.filter((x) => !tk.has(x.key));
  return `<button class="tile" data-k="pills" onclick="go('p/${pid}/pills')"><span class="ico">💊</span><b>Таблетки</b><span class="muted">${livePills(p).length ? livePills(p).map((x) => esc(x.name)).join(", ") : "Добавь таблетку и время"}</span>
    <span class="st ${ds.length && !left.length ? "ok" : ""}">${!ds.length ? "Сегодня ничего" : left.length ? `Сегодня: ${ds.length - left.length} из ${ds.length} · следующая ${left[0].t}` : "✓ Сегодня всё выпито"}</span></button>`;
}
window.pillTake = (pid, d, key, on) => { change((dd) => { const p = dd.people[pid]; p.pillDone = p.pillDone || {}; const m = p.pillDone[d] || (p.pillDone[d] = {});
  m[key] = on ? { at: nowIso() } : { at: nowIso(), off: true }; touchP(p); }); pillNative(pid); };
let pillShift = 0;
window.pillMove = (pid, n) => { pillShift += n; pillsView(pid); document.getElementById(n < 0 ? "plp" : "pln")?.focus(); };
function pillCalendar(p) {
  const now = new Date(), b = new Date(now.getFullYear(), now.getMonth() + pillShift, 1), days = new Date(b.getFullYear(), b.getMonth() + 1, 0).getDate(), lead = (b.getDay() + 6) % 7, t = today();
  let cells = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((x) => `<div class="wd">${x}</div>`).join("") + '<div class="day empty"></div>'.repeat(lead), full = 0, miss = 0;
  for (let i = 1; i <= days; i++) {
    const d = iso(new Date(b.getFullYear(), b.getMonth(), i)), ds = dosesOn(p, d), tk = takenOn(p, d), n = ds.filter((x) => tk.has(x.key)).length;
    let mark = "";
    if (ds.length && d <= t) { if (n === ds.length) { mark = "✓"; full++; } else if (d < t) { mark = n ? "◐" : "✗"; miss++; } else if (n) mark = "◐"; }
    const cls = `day ${d === t ? "today" : ""} ${mark === "✓" ? "pok" : mark === "✗" ? "pmiss" : ""} ${d === pillDay ? "sel" : ""}`, tip = `${ruDate(d)}${ds.length ? ` · ${n} из ${ds.length}` : ""}`;
    // прошедший или сегодняшний день с приёмами — можно открыть и отметить «Выпил»; будущие — нельзя
    cells += ds.length && d <= t ? `<button class="${cls}" data-k="pd-${d}" title="${tip}" onclick="pillPick('${p.id}','${d}')"><span>${i}</span><span class="dots">${mark}</span></button>`
      : `<div class="${cls}" title="${tip}"><span>${i}</span><span class="dots">${mark}</span></div>`;
  }
  return `<div class="cal"><div class="cal-head"><button class="btn" id="plp" onclick="pillMove('${p.id || ""}',-1)" aria-label="Прошлый месяц">‹</button>
    <b>${b.toLocaleDateString("ru-RU", { month: "long", year: "numeric" })}</b>
    <button class="btn" id="pln" onclick="pillMove('${p.id || ""}',1)" aria-label="Следующий месяц" ${pillShift >= 0 ? "disabled" : ""}>›</button></div>
    <div class="cal-grid">${cells}</div><div class="legend">✓ всё выпито · ◐ не всё · ✗ пропуск · полных дней: ${full}, с пропусками: ${miss}</div></div>`;
}
/** Выбранный в календаре день (null — сегодня): его приёмы можно отметить задним числом. */
let pillDay = null;
window.pillPick = (pid, d) => { pillDay = d === today() ? null : d; pillsView(pid); document.querySelector(pillDay ? '[data-k="pday"]' : "[data-first]")?.focus(); window.scrollTo({ top: 0, behavior: "smooth" }); };
function pillsView(pid, edit) {
  const p = Object.assign({ id: pid }, P(pid)), t = today();
  if (pillDay && pillDay > t) pillDay = null;
  const day = pillDay || t, ds = dosesOn(p, day), tk = takenOn(p, day);
  if (edit) return pillEdit(pid, edit);
  $view.innerHTML = `
    <div class="hero"><h1>💊 Таблетки · ${esc(p.name)}</h1><button class="btn" onclick="go('p/${pid}')">← Назад</button></div>
    <h2>${day === t ? "Сегодня" : `${ruDate(day)} <button class="chip" data-k="pday" onclick="pillPick('${pid}','${t}')">← к сегодня</button>`}</h2>
    ${day !== t ? '<p class="muted small">Отметка задним числом: если забыл нажать «Выпил» в тот день.</p>' : ""}
    ${ds.length ? `<div class="doses">${ds.map((x, i) => `<div class="dose ${tk.has(x.key) ? "on" : ""}"><b>${x.t}</b><span>${esc(x.pill.name)}${x.pill.note ? `<small class="muted"> · ${esc(x.pill.note)}</small>` : ""}</span>
      <button class="btn ${tk.has(x.key) ? "" : "primary"}" ${i === 0 ? "data-first" : ""} data-k="d-${x.key}" onclick="pillTake('${pid}','${day}','${x.key}',${!tk.has(x.key)})">${tk.has(x.key) ? "✓ Выпил — отменить" : "Выпил"}</button></div>`).join("")}</div>`
      : `<p class="muted">${day === t ? "На сегодня" : "На этот день"} ничего не назначено.</p>`}
    <h2>Мои таблетки</h2>
    <div class="cards">${livePills(p).map((x) => `<button class="card" onclick="go('p/${pid}/pills/${x.id}')"><b>${esc(x.name)}</b><span class="muted">${(x.times || []).join(", ")}</span>
      <span class="meta">${x.from || x.to ? `${x.from ? "с " + ruDate(x.from) : ""} ${x.to ? "по " + ruDate(x.to) : ""}` : "постоянно"}</span></button>`).join("")}
      <button class="card" data-k="pnew" onclick="go('p/${pid}/pills/new')"><b>＋ Добавить таблетку</b><span class="muted">Название, время, с какого по какое</span></button></div>
    ${NATIVE && NATIVE.pillSchedule ? `<div class="row"><button class="chip ${pillPids().includes(pid) ? "on" : ""}" data-k="premind" onclick="pillRemind('${pid}')">${pillPids().includes(pid) ? "🔔 Напоминать на этом телефоне — вкл." : "🔕 Напоминать на этом телефоне — выкл."}</button></div>
      <p class="muted small">Уведомление «Пора выпить …» с кнопкой «Выпил». Можно включить для нескольких людей.</p>` : `<p class="muted small">Напоминания «Пора выпить …» — в приложении Why Not на телефоне (включаются там).</p>`}
    <h2>Календарь</h2>${pillCalendar(p)}
    <div class="note">Это не медицинский совет: дозу и время назначает врач. Приложение только напоминает.</div>`;
}
function pillEdit(pid, id) {
  const p = P(pid), x = (p.pills || []).find((y) => y.id === id) || { id: "pl" + Date.now().toString(36), name: "", times: ["08:00"], from: today(), to: "" };
  let times = [...(x.times || [])];
  $view.innerHTML = `
    <div class="hero"><h1>💊 ${id === "new" ? "Новая таблетка" : "Таблетка"}</h1><button class="btn" onclick="history.back()">← Назад</button></div>
    <div class="panel" style="max-width:720px">
      <div class="field"><label for="pn">Название</label><input id="pn" maxlength="60" value="${esc(x.name || "")}" data-first></div>
      <div class="field"><label>Время приёма</label><div class="row" id="ptimes"></div><div class="row"><input id="pt" type="time" value="20:00" style="max-width:10em"><button class="btn" id="pta">＋ Время</button></div></div>
      <div class="field"><label for="pf">С какого дня</label><input id="pf" type="date" value="${x.from || ""}"></div>
      <div class="field"><label for="pto">По какой день (пусто — постоянно)</label><input id="pto" type="date" value="${x.to || ""}"></div>
      <div class="field"><label for="pno">Заметка (например, «после еды»)</label><input id="pno" maxlength="80" value="${esc(x.note || "")}"></div>
      <div class="row"><button class="btn primary" id="psv">Сохранить</button><button class="btn" onclick="history.back()">Отменить</button>${id !== "new" ? '<button class="btn danger" id="pdel">Удалить</button>' : ""}</div>
    </div>`;
  const drawT = () => { document.getElementById("ptimes").innerHTML = times.sort().map((t, i) => `<button class="chip on" onclick="this.dispatchEvent(new CustomEvent('rm',{bubbles:true,detail:${i}}))">${t} ✕</button>`).join("") || '<span class="muted small">Добавь хотя бы одно время</span>'; };
  document.getElementById("ptimes").addEventListener("rm", (e) => { times.splice(e.detail, 1); drawT(); });
  document.getElementById("pta").onclick = () => { const v = document.getElementById("pt").value; if (v && !times.includes(v)) times.push(v); drawT(); };
  drawT();
  const save = (del) => {
    const name = document.getElementById("pn").value.trim();
    if (!del && (!name || !times.length)) return document.getElementById(name ? "pt" : "pn").focus();
    change((d) => { const pp = d.people[pid]; pp.pills = pp.pills || []; let y = pp.pills.find((z) => z.id === x.id); if (!y) { y = { id: x.id }; pp.pills.push(y); }
      if (del) y.deleted = true; else Object.assign(y, { name, times: [...times].sort(), from: document.getElementById("pf").value || null, to: document.getElementById("pto").value || null, note: document.getElementById("pno").value.trim() || null, deleted: false });
      y.updatedAt = nowIso(); touchP(pp); }, false);
    pillNative(pid);
    go(`p/${pid}/pills`);
    if (del) undoToast(`«${x.name}» удалена`, () => { change((d) => { const y = (d.people[pid].pills || []).find((z) => z.id === x.id); if (y) { y.deleted = false; y.updatedAt = nowIso(); touchP(d.people[pid]); } }); pillNative(pid); });
  };
  document.getElementById("psv").onclick = () => save(false);
  if (id !== "new") document.getElementById("pdel").onclick = () => { if (confirm(`Удалить «${x.name}»? Отметки останутся.`)) save(true); };
}
/** Приложение: напоминания на этом телефоне (для выбранных профилей) и отметки «Выпил», нажатые в уведомлении. */
function pillPids() { try { return JSON.parse((NATIVE && NATIVE.pillPids && NATIVE.pillPids()) || "[]"); } catch (e) { return []; } }
function pillNative(pid, on) {
  if (!NATIVE || !NATIVE.pillSchedule || !P(pid)) return;
  const enabled = on == null ? pillPids().includes(pid) : on;
  if (!enabled && on == null) return;
  try { NATIVE.pillSchedule(pid, P(pid).name, JSON.stringify(livePills(P(pid)).map((x) => ({ id: x.id, name: x.name, times: x.times, from: x.from || null, to: x.to || null }))), JSON.stringify(P(pid).pillDone || {}), enabled); } catch (e) { /* нет */ }
}
window.pillRemind = (pid) => { pillNative(pid, !pillPids().includes(pid)); pillsView(pid); document.querySelector('[data-k="premind"]')?.focus(); };
function pillFromNative() { // «Выпил» из уведомления → в файл
  if (!NATIVE || !NATIVE.pillTaken) return;
  let list = []; try { list = JSON.parse(NATIVE.pillTaken() || "[]"); } catch (e) { return; }
  if (!list.length) return;
  change((d) => { for (const x of list) { const p = d.people[x.pid]; if (!p) continue; p.pillDone = p.pillDone || {}; const m = p.pillDone[x.d] || (p.pillDone[x.d] = {});
    if (!m[x.key] || String(x.at || "") > String(m[x.key].at || "")) m[x.key] = { at: x.at || nowIso() }; touchP(p); } }, false);
}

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
  undoToast(`Запись ${ruDate(d)} удалена`, () => change((dd) => { const w = (dd.people[pid].weights || []).find((x) => x.d === d); if (w) { w.deleted = false; w.at = nowIso(); } }));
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
if (NATIVE) { // в приложении: кнопка «← Why Not» всегда видна и ведёт на главный экран приложения; вход Google — в настройках приложения
  document.body.classList.add("native");
  const home = document.querySelector(".home-link"); if (home) { home.textContent = "← Why Not"; home.onclick = (e) => { e.preventDefault(); try { NATIVE.close(); } catch (x) { /* нет */ } }; }
} else initAuth();
pillFromNative();
pillPids().forEach((pp) => pillNative(pp)); // обновить расписание напоминаний по свежим данным
route();
sync();
