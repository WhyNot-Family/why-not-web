/* BauWunder — ядро: сохранение, язык, звук, голос, навигация, звёзды, задания. */
(function () {
  const BW = window.BW = {};
  const $ = BW.$ = (s, r) => (r || document).querySelector(s);
  const el = BW.el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
  const rnd = BW.rnd = (n) => Math.floor(Math.random() * n);
  BW.pick = (a) => a[rnd(a.length)];
  BW.shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  BW.wait = (ms) => new Promise(r => setTimeout(r, ms));

  // ================= Сохранение (TASK-003) =================
  // Один JSON в localStorage этого устройства (в приложении — в личной папке WebView). Никуда не отправляется.
  const KEY = "bauwunder.save.v1";
  const fresh = () => ({ v: 1, lang: null, name: "", sayName: "", avatar: { skin: 1, hair: 0, style: 0, outfit: 0 }, avatarDone: false,
    stars: {}, seen: {}, plane: { built: false, color: 0 }, repaired: {}, quests: {}, stickers: [], stories: {}, zonesSeen: { shop: true },
    settings: { sfx: 0.7, voice: true }, consent: false });
  function load() {
    try {
      const raw = localStorage.getItem(KEY); if (!raw) return fresh();
      const s = JSON.parse(raw), f = fresh();
      return Object.assign(f, s, { avatar: Object.assign(f.avatar, s.avatar), plane: Object.assign(f.plane, s.plane), settings: Object.assign(f.settings, s.settings) });
    } catch (e) { return fresh(); }
  }
  BW.S = load();
  BW.save = () => { try { localStorage.setItem(KEY, JSON.stringify(BW.S)); } catch (e) {} };
  BW.resetAll = () => { try { localStorage.removeItem(KEY); } catch (e) {} BW.S = fresh(); };

  // ================= Язык (TASK-004) =================
  // MVP: немецкий. Русский и казахский подготовлены (видны в выборе, но ещё не включены); недостающие строки берутся из немецкого.
  BW.LANGS = [{ id: "de", name: "Deutsch", flag: "🇩🇪", on: true }, { id: "ru", name: "Русский", flag: "🇷🇺", on: false }, { id: "kk", name: "Қазақша", flag: "🇰🇿", on: false }];
  const T = {
    de: {
      chooseLang: "Wähle deine Sprache", soon: "bald", next: "Weiter", nameQ: "Wie heißt du?", namePh: "Dein Name", nameEmpty: "Bitte schreib deinen Namen.",
      sayAs: "So spricht man den Namen (optional)", sayAsPh: "z. B. Le-o", listen: "Anhören", soundsRight: "Klingt das richtig?", yes: "Ja", change: "Ändern",
      hello: "Hallo, {name}!", avatarT: "Wie siehst du aus?", skin: "Haut", hair: "Haarfarbe", style: "Frisur", outfit: "Kleidung", ready: "Fertig!",
      styles: ["Kurz", "Lang", "Locken", "Zöpfe"], outfits: ["Rot", "Blau", "Grün", "Latzhose", "Bauhelm"],
      play: "Spielen", parents: "Elternbereich", map: "Karte", shop: "Baumarkt", site: "Baustelle", museum: "Museum", stories: "Geschichten",
      locked: "Noch geschlossen.", needStars: "Sammle {n} Sterne im Baumarkt!", needPlane: "Baue zuerst das Flugzeug auf der Baustelle!",
      mapHi: "Wohin gehen wir, {name}?", shopHi: "Willkommen im Baumarkt! Tippe auf die Sachen.", siteHi: "Hier auf der Baustelle bauen wir ein Flugzeug!", museumHi: "Willkommen im Museum der Technik!",
      find: "Finde es", findS: "Werkzeug suchen", memory: "Memory", memoryS: "Paare finden", more: "Mehr oder weniger", moreS: "Zählen", shadow: "Schatten", shadowS: "Wer ist das?", shadowQ: "Wessen Schatten ist das?", pattern: "Muster", patternS: "Was kommt dann?", patternQ: "Was kommt als Nächstes?", build: "Flugzeug bauen", buildS: "Teile zusammenstecken",
      parts: "Teilekiste", partsS: "Alle Teile ansehen", repair: "Reparieren", repairS: "Ausstellungsstücke reparieren", hall: "Technik-Halle", hallS: "Ausstellung ansehen",
      level: "Level", moves: "Züge: {n}", whereMore: "Wo ist mehr?", whereLess: "Wo ist weniger?", findIt: "Finde {akk}!", findPairs: "Finde die Paare!",
      dragPart: "Zieh die Teile an die richtige Stelle!", paintQ: "Welche Farbe soll dein Flugzeug haben?", planeDone: "Dein Flugzeug ist fertig!", toMuseum: "Ins Museum bringen",
      see3d: "In 3D ansehen", again: "Nochmal", back: "Zurück", menu: "Menü", done: "Geschafft!", newPlace: "Ein neuer Ort ist offen: {place}!",
      repairQ: "Was fehlt hier? Zieh das richtige Teil hinein!", fixed: "Repariert! Es funktioniert wieder!",
      gateT: "Nur für Erwachsene", gateQ: "Tippe die Zahlen in dieser Reihenfolge:", gateWrong: "Das war nicht richtig. Nochmal.",
      task: "Deine Aufgabe", allQuests: "Alle Aufgaben geschafft! Du bist ein echter Baumeister!",
      storyPlay: "Abspielen", storyPause: "Pause", storyGo: "Weiter hören", storyRestart: "Von vorne",
    },
    ru: { chooseLang: "Выбери язык", soon: "скоро", next: "Дальше", play: "Играть", parents: "Для родителей" },
    kk: { chooseLang: "Тілді таңда", soon: "жақында", next: "Әрі қарай", play: "Ойнау", parents: "Ата-аналарға" },
  };
  BW.lang = () => (BW.S.lang && BW.LANGS.find(l => l.id === BW.S.lang && l.on)) ? BW.S.lang : "de";
  BW.t = (k, vars) => {
    let s = (T[BW.lang()] || {})[k]; if (s == null) s = T.de[k]; if (s == null) return k;
    if (vars && typeof s === "string") s = s.replace(/\{(\w+)\}/g, (_, v) => vars[v] != null ? vars[v] : "");
    return s;
  };
  BW.T = T;

  // ================= Предметы и немецкие артикли =================
  // g: m/f/n/pl → der/die/das/die; в задании «Finde …» — винительный падеж (der → den).
  BW.ITEMS = [
    { id: "hammer", n: "Hammer", g: "m" }, { id: "screwdriver", n: "Schraubenzieher", g: "m" }, { id: "nails", n: "Nägel", g: "pl" }, { id: "paint", n: "Farbe", g: "f" },
    { id: "brush", n: "Pinsel", g: "m" }, { id: "board", n: "Brett", g: "n" }, { id: "screws", n: "Schrauben", g: "pl" }, { id: "wrench", n: "Schraubenschlüssel", g: "m" },
    { id: "ruler", n: "Lineal", g: "n" }, { id: "wheel", n: "Rad", g: "n" }, { id: "propeller", n: "Propeller", g: "m" }, { id: "wing", n: "Flügel", g: "m" },
  ];
  BW.PARTS = [ // TASK-019: 10 деталей самолёта
    { id: "fuselage", n: "Rumpf", g: "m" }, { id: "wing", n: "Flügel", g: "pl" }, { id: "tail", n: "Leitwerk", g: "n" }, { id: "propeller", n: "Propeller", g: "m" },
    { id: "gear", n: "Fahrwerk", g: "n" }, { id: "wheels", n: "Räder", g: "pl" }, { id: "cockpit", n: "Cockpit", g: "n" }, { id: "windows", n: "Fenster", g: "pl" },
    { id: "screws", n: "Schrauben", g: "pl" }, { id: "paint", n: "Farbe", g: "f" },
  ];
  const ART_NOM = { m: "der", f: "die", n: "das", pl: "die" }, ART_AKK = { m: "den", f: "die", n: "das", pl: "die" };
  BW.nom = (it) => `${ART_NOM[it.g]} ${it.n}`;
  BW.akk = (it) => `${ART_AKK[it.g]} ${it.n}`;
  BW.Nom = (it) => { const s = BW.nom(it); return s[0].toUpperCase() + s.slice(1); };

  // ================= Звуковые эффекты (WebAudio, без файлов) =================
  let ac = null;
  function actx() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; } }
    if (ac && ac.state === "suspended") ac.resume().catch(() => {});
    return ac;
  }
  function tone(f, dur, type, when, vol, slide) {
    const a = actx(); if (!a) return; const v = (BW.S.settings.sfx ?? .7) * (vol || .3); if (v <= 0) return;
    const t0 = a.currentTime + (when || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type || "sine"; o.frequency.setValueAtTime(f, t0); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(dur, when, vol, hp) {
    const a = actx(); if (!a) return; const v = (BW.S.settings.sfx ?? .7) * (vol || .3); if (v <= 0) return;
    const n = Math.floor(a.sampleRate * dur), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
    const s = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter(); f.type = "highpass"; f.frequency.value = hp || 800;
    s.buffer = b; g.gain.value = v; s.connect(f).connect(g).connect(a.destination); s.start(a.currentTime + (when || 0));
  }
  const ITEMSND = {
    hammer: () => { noise(.08, 0, .5, 300); noise(.08, .18, .5, 300); }, screwdriver: () => { for (let i = 0; i < 4; i++) tone(900 + i * 60, .05, "square", i * .06, .08); },
    nails: () => { tone(2400, .08, "triangle", 0, .15); tone(2600, .08, "triangle", .1, .15); }, paint: () => tone(300, .35, "sine", 0, .3, 150),
    brush: () => noise(.3, 0, .25, 2500), board: () => { tone(180, .15, "triangle", 0, .4); noise(.05, 0, .3, 500); },
    screws: () => { for (let i = 0; i < 3; i++) tone(1800 - i * 200, .06, "square", i * .07, .07); }, wrench: () => { tone(1250, .25, "triangle", 0, .2); tone(1870, .2, "sine", 0, .1); },
    ruler: () => tone(500, .25, "sawtooth", 0, .08, 900), wheel: () => tone(200, .4, "sine", 0, .3, 400), propeller: () => { for (let i = 0; i < 6; i++) noise(.04, i * .06, .3, 1200); },
    wing: () => noise(.5, 0, .25, 1500),
  };
  BW.sfx = {
    tap: () => tone(660, .07, "sine", 0, .18), ok: () => { tone(660, .12, "sine", 0, .25); tone(880, .12, "sine", .1, .25); tone(1320, .2, "sine", .2, .2); },
    no: () => { tone(330, .14, "triangle", 0, .2); tone(262, .2, "triangle", .12, .2); }, star: () => { [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, .18, "sine", i * .08, .18)); },
    fanfare: () => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, .22, "triangle", i * .13, .22)); }, snap: () => { noise(.05, 0, .4, 1500); tone(520, .08, "square", 0, .1); },
    flip: () => tone(880, .06, "triangle", 0, .12, 1200), item: (id) => (ITEMSND[id] || BW.sfx.tap)(),
  };
  addEventListener("pointerdown", () => actx(), { once: true });

  // ================= Голос (TASK-015/017/025/026) =================
  // Через общий kids/voice.js: если родитель записал фразу своим голосом — звучит запись, иначе офлайн-синтез речи (немецкий).
  // Имя ребёнка — отдельной фразой «Name!», её родитель тоже может записать (тогда похвала целиком звучит голосом мамы или папы).
  BW.voiceName = () => (BW.S.sayName || BW.S.name || "").trim();
  BW.say = (text, pitch) => {
    if (!text || !BW.S.settings.voice || !window.Voice) return Promise.resolve();
    try { return Voice.say(text, "de", pitch || 1.05) || Promise.resolve(); } catch (e) { return Promise.resolve(); }
  };
  BW.hush = () => { try { window.Voice && Voice.stop(); } catch (e) {} };
  const withName = (s) => { const n = BW.voiceName(); return n ? `${n}! ${s}` : s; };
  // Категории фраз (TASK-015): похвала, инструкция, вопрос, поздравление, сказка. Случайный выбор — BW.phrase().
  BW.PHRASES = {
    praise: ["Super gemacht!", "Toll!", "Klasse, das ist richtig!", "Prima!", "Wunderbar!", "Du bist ein echter Baumeister!"],
    hint: ["Fast! Versuch es nochmal.", "Kein Problem. Schau genau hin.", "Gut probiert! Noch einmal.", "Das macht nichts. Du schaffst das!"],
    tryPraise: ["Schön, dass du es probierst!", "Mutig probiert!"],
    congrats: ["Herzlichen Glückwunsch!", "Hurra, geschafft!", "Juhu, das hast du toll gemacht!"],
  };
  BW.phrase = (cat) => BW.pick(BW.PHRASES[cat]);
  BW.praise = () => BW.say(withName(BW.phrase("praise")), 1.15);
  BW.congrats = (extra) => BW.say(withName(BW.phrase("congrats") + (extra ? " " + extra : "")), 1.15);
  BW.withName = withName;

  // ================= Навигация =================
  // Стек экранов. Кнопка «назад» Android (KidsScreen вызывает window.goBack) — шаг назад; на главном меню — обратно в «Лео учит».
  const stack = []; let cleanups = [];
  BW.onLeave = (fn) => cleanups.push(fn);
  /** setTimeout, который отменяется, если ребёнок ушёл с экрана (чтобы награда не всплыла на другом экране). */
  BW.later = (fn, ms) => { const id = setTimeout(fn, ms); BW.onLeave(() => clearTimeout(id)); return id; };
  function runCleanup() { cleanups.forEach(f => { try { f(); } catch (e) {} }); cleanups = []; BW.hush(); closeOverlay(); }
  function show(entry) { runCleanup(); const app = $("#app"); app.replaceChildren(); window.scrollTo(0, 0); entry.fn(app, ...(entry.args || [])); }
  BW.go = (fn, ...args) => { stack.push({ fn, args }); show(stack[stack.length - 1]); };
  BW.root = (fn, ...args) => { stack.length = 0; BW.go(fn, ...args); };
  BW.replace = (fn, ...args) => { stack.pop(); BW.go(fn, ...args); };
  BW.back = () => { if (overlayOpen()) { closeOverlay(); return "ok"; } if (stack.length > 1) { stack.pop(); show(stack[stack.length - 1]); return "ok"; } BW.leave(); return "ok"; };
  BW.refresh = () => show(stack[stack.length - 1]);
  BW.leave = () => { runCleanup(); location.href = "../kids/index.html#hub"; };
  window.goBack = () => BW.back();

  // ================= Общие элементы экрана =================
  BW.totalStars = () => Object.values(BW.S.stars).reduce((s, g) => s + Object.values(g).reduce((a, b) => a + b, 0), 0);
  BW.header = (title, opts) => {
    opts = opts || {};
    const h = el("div", "top");
    const b = el("button", "round", opts.home ? "🏠" : "⬅️"); b.setAttribute("aria-label", BW.t("back"));
    b.onclick = () => { BW.sfx.tap(); opts.onBack ? opts.onBack() : BW.back(); }; if (!opts.noBack) h.append(b);
    h.append(el("div", "t", title));
    if (!opts.noStars) { const s = el("div", "starpill", ART.STAR(true) + `<span id="starN">${BW.totalStars()}</span>`); h.append(s); }
    return h;
  };
  /** Лиса с репликой. sayText — что произнести (по умолчанию текст), pic — картинка-подсказка рядом (для тех, кто не читает). */
  BW.fox = (text, opts) => {
    opts = opts || {};
    const w = el("div", "foxrow"); w.innerHTML = ART.FOX;
    const bub = el("div", "bubble"); if (opts.pic) bub.insertAdjacentHTML("beforeend", opts.pic);
    const tx = el("div", "tx", text); bub.append(tx);
    const sayText = opts.say || text.replace(/<[^>]+>/g, "");
    const b = el("button", "say", "🔊"); b.setAttribute("aria-label", "Nochmal hören"); b.onclick = () => { BW.foxMood(w, "happy"); BW.say(sayText, 1.25); };
    bub.append(b); w.append(bub);
    w.setText = (t2, s2, pic) => { tx.innerHTML = t2; if (pic !== undefined) { const old = bub.querySelector("svg.hintpic"); if (old) old.remove(); if (pic) bub.insertAdjacentHTML("afterbegin", pic); } b.onclick = () => BW.say(s2 || t2.replace(/<[^>]+>/g, ""), 1.25); };
    if (opts.speak !== false) BW.later(() => BW.say(sayText, 1.25), 250);
    return w;
  };
  BW.foxMood = (row, mood) => { const f = row && row.querySelector(".fox"); if (!f) return; f.classList.remove("happy", "think"); void f.offsetWidth; f.classList.add(mood); };

  // ================= Окна, звёзды, конфетти =================
  function overlayOpen() { return !!$(".overlay"); }
  function closeOverlay() { document.querySelectorAll(".overlay").forEach(o => o.remove()); }
  BW.closeOverlay = closeOverlay;
  BW.dialog = (build) => { closeOverlay(); const o = el("div", "overlay"), d = el("div", "dlg"); o.append(d); build(d, () => o.remove()); document.body.append(o); return o; };
  BW.confetti = () => {
    const c = el("div", "confetti"); const cols = ["#FFC93C", "#FF6B6B", "#4D96FF", "#5CC98A", "#B983FF", "#FF9F45"];
    for (let i = 0; i < 40; i++) { const p = el("i"); p.style.left = Math.random() * 100 + "%"; p.style.background = BW.pick(cols); p.style.animationDelay = Math.random() * .8 + "s"; c.append(p); }
    document.body.append(c); setTimeout(() => c.remove(), 3500);
  };
  /** Звёзды за уровень (TASK-014): сохраняем лучший результат, показываем окно с анимацией. Возвращает Promise после закрытия. */
  /** Сохраняет лучший результат уровня сразу (даже если ребёнок уйдёт до окна с наградой). */
  BW.recordStars = (game, level, n) => { const g = BW.S.stars[game] || (BW.S.stars[game] = {}); if (n > (g[level] || 0)) g[level] = n; BW.save(); };
  BW.award = (game, level, n, opts) => new Promise((res) => {
    opts = opts || {};
    const zonesBefore = BW.zonesOpen();
    BW.recordStars(game, level, n);
    BW.sfx.fanfare(); BW.confetti();
    BW.dialog((d, close) => {
      d.innerHTML = ART.FOX.replace('class="fox"', 'class="fox happy"');
      d.append(el("div", "h1", opts.title || BW.t("done")));
      const st = el("div", "bigstars", [1, 2, 3].map(i => ART.STAR(i <= n)).join("")); d.append(st);
      if (opts.text) d.append(el("div", "h2", opts.text));
      const r = el("div", "row c");
      if (opts.again) { const a = el("button", "big ghost", "🔁 " + BW.t("again")); a.onclick = () => { close(); opts.again(); res(); }; r.append(a); }
      const go = el("button", "big green", opts.nextLabel || "👍 " + BW.t("next")); go.onclick = () => { close(); BW.afterProgress(zonesBefore); (opts.next || BW.back)(); res(); };
      r.append(go); d.append(r);
    });
    setTimeout(() => BW.sfx.star(), 500);
    BW.congrats(opts.say || "");
    const sn = $("#starN"); if (sn) sn.textContent = BW.totalStars();
  });

  // ================= Зоны карты (TASK-009) =================
  BW.SITE_STARS = 3;
  BW.zonesOpen = () => ({ shop: true, site: BW.totalStars() >= BW.SITE_STARS, museum: !!BW.S.plane.built });
  /** После прогресса: открылась новая зона? → поздравление (TASK-027). Затем проверка заданий. */
  BW.afterProgress = (before) => {
    const now = BW.zonesOpen(); const names = { site: BW.t("site"), museum: BW.t("museum") };
    for (const z of ["site", "museum"]) {
      if (now[z] && !BW.S.zonesSeen[z]) {
        BW.S.zonesSeen[z] = true; BW.save();
        setTimeout(() => {
          BW.sfx.fanfare(); BW.confetti();
          BW.dialog((d, close) => {
            d.innerHTML = ART.PLACE[z]; d.firstChild.style.width = "40%"; d.firstChild.style.height = "auto";
            d.append(el("div", "h1", BW.t("newPlace", { place: names[z] })));
            const ok = el("button", "big green", "👍"); ok.onclick = () => { close(); BW.checkQuests(); }; d.append(ok);
          });
          BW.congrats(BW.t("newPlace", { place: names[z] }));
        }, 400);
        return;
      }
    }
    BW.checkQuests();
  };

  // ================= Задания (TASK-023) =================
  const cnt = (o) => Object.keys(o || {}).length;
  const starsOf = (g) => Object.values(BW.S.stars[g] || {}).reduce((a, b) => a + b, 0);
  BW.QUESTS = [
    { id: "look", text: "Schau dir 5 Sachen im Baumarkt an.", goal: 5, prog: () => cnt(BW.S.seen), reward: "🔨" },
    { id: "find", text: "Spiele »Finde es« im Baumarkt.", goal: 1, prog: () => cnt(BW.S.stars.find), reward: "🔍" },
    { id: "memory", text: "Spiele Memory.", goal: 1, prog: () => cnt(BW.S.stars.memory), reward: "🃏" },
    { id: "stars", text: "Sammle 3 Sterne. Dann öffnet sich die Baustelle!", goal: 3, prog: () => BW.totalStars(), reward: "⭐" },
    { id: "plane", text: "Baue das Flugzeug auf der Baustelle.", goal: 1, prog: () => BW.S.plane.built ? 1 : 0, reward: "✈️" },
    { id: "repair", text: "Repariere ein Ausstellungsstück im Museum.", goal: 1, prog: () => cnt(BW.S.repaired), reward: "🔧" },
    { id: "more", text: "Spiele »Mehr oder weniger« bis Level 3.", goal: 3, prog: () => cnt(BW.S.stars.more), reward: "🧮" },
    { id: "story", text: "Hör dir eine Geschichte an.", goal: 1, prog: () => Object.values(BW.S.stories).filter(s => s.done).length, reward: "📖" },
    { id: "shadow", text: "Spiele »Schatten« im Baumarkt.", goal: 1, prog: () => cnt(BW.S.stars.shadow), reward: "🔦" },
    { id: "pattern", text: "Spiele »Muster« auf der Baustelle.", goal: 1, prog: () => cnt(BW.S.stars.pattern), reward: "🧩" },
  ];
  BW.currentQuest = () => BW.QUESTS.find(q => !BW.S.quests[q.id]) || null;
  /** Проверяет задания: выполненные отмечаются, за каждое — наклейка (награда) и поздравление лисы. */
  BW.checkQuests = () => {
    const doneNow = BW.QUESTS.filter(q => !BW.S.quests[q.id] && q.prog() >= q.goal);
    if (!doneNow.length) return;
    doneNow.forEach(q => { BW.S.quests[q.id] = true; BW.S.stickers.push(q.reward); }); BW.save();
    const q = doneNow[0];
    setTimeout(() => {
      if (overlayOpen()) return; BW.sfx.star();
      BW.dialog((d, close) => {
        d.innerHTML = ART.FOX.replace('class="fox"', 'class="fox happy"');
        d.append(el("div", "h2", "✅ " + q.text));
        d.append(el("div", "h1", `<span style="font-size:1.6em">${q.reward}</span>`));
        const next = BW.currentQuest(); if (next) d.append(el("div", "muted", BW.t("task") + ": " + next.text));
        const ok = el("button", "big green", "👍"); ok.onclick = () => { close(); BW.refreshIfMap && BW.refreshIfMap(); }; d.append(ok);
      });
      BW.say(withName("Aufgabe geschafft! Du bekommst einen Sticker."), 1.25);
    }, 300);
  };
  BW.starsOf = starsOf;
})();
