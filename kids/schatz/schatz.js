/* «Dino-Schatzsuche» — поиск подарков по квартире (немецкий). Модуль «Лео учит», только на сайте.
 *
 * Marshall и Skye ищут друзей по очереди; найденный друг сам говорит, от кого он подарок
 * (Oma, Opa, Apa, Ata — кто что подарил, задаётся в «Für Eltern»). В конце все вместе находят летающего динозавра на новогодней ёлке.
 *
 * Имя ребёнка и ход игры — только в localStorage этого устройства, в коде имени нет.
 * Портреты — рисунки bilder/*.webp (oma, opa, apa, ata, kind), без имён.
 * Портреты, похожие на семью, — только в зашифрованном familie.json (PBKDF2 + AES-GCM). Код вводится в «Für Eltern» или приходит
 * в ссылке после «#f=» (эта часть адреса на сервер не уходит). Ни кода, ни самих портретов, ни фотографий в репозитории быть не должно.
 * Голоса — готовые файлы audio/*.mp3 (синтез речи Supertonic 3), интернет-сервисы не нужны.
 * Музыка — audio/musik.mp3: «O Tannenbaum» и «Jingle Bells» (общественное достояние), своя запись.
 */
(function () {
  const get = (k, d) => { try { const v = localStorage.getItem("schatz." + k); return v == null ? d : JSON.parse(v); } catch { return d; } };
  const set = (k, v) => { try { localStorage.setItem("schatz." + k, JSON.stringify(v)); } catch {} };
  const app = document.getElementById("app");
  const GIVERS = ["Oma", "Opa", "Apa", "Ata"];
  const FRIENDS = [
    { n: "Chase", c: "#3D7CC9", by: "Marshall", go: "",
      rhyme: ["Hier zieht man Schuh und Jacke an,", "bevor man draußen spielen kann.", "Ein Polizist hält dort schon Wacht.", "Schau bei den Schuhen, gib gut acht!"] },
    { n: "Rocky", c: "#3E9B5C", by: "Skye", go: "Breite die Arme aus und flieg dorthin!",
      rhyme: ["Hier wird gekocht, hier duftet’s fein.", "In welchem Raum kann Rocky sein?", "Wo Töpfe stehen, groß und klein,", "da guck mal in den Schrank hinein!"] },
    { n: "Rubble", c: "#F2BE2C", by: "Marshall", go: "Stampf wie ein großer Dino dorthin!",
      rhyme: ["Zum Kuscheln ist es hier so schön,", "hier kann man sitzen, Filme sehn.", "Und Rubble gräbt, das macht ihm Spaß:", "Unter den Kissen steckt doch was!"] },
    { n: "Zuma", c: "#E8762C", by: "Skye", go: "Galoppier wie ein Pferdchen dorthin!",
      rhyme: ["Ein Schloss steht hier mit Turm und Tor.", "Wer schaut denn da wohl keck hervor?", "Du hast es selber aufgebaut:", "Schau nach, ob Zuma runterschaut!"] },
  ];
  const LAST = ["Da steht ein Baum im Lichterglanz,", "mit Kugeln und mit Sternenkranz.", "Schau ganz genau, von Ast zu Ast:", "Dort macht der Flieger heute Rast!"];

  // step: -1 — главное меню; 0 — задание; 0.5 — взять Marshall и Skye; 1,3,5,7 — ищем друга; 2,4,6,8 — друг найден; 9 — ищем динозавра; 10 — конец
  const ORDER = [-1, 0, .5, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  let step = -1, saved = get("step", -1); if (!ORDER.includes(saved)) saved = -1;
  const giver = (i) => { const g = get("von", {})[i]; return GIVERS.includes(g) ? g : GIVERS[i - 1]; };
  let eigene = get("bilder", {}) || {};
  const bild = (who) => typeof eigene[who] === "string" && eigene[who].startsWith("data:image/") ? eigene[who] : `bilder/${who.toLowerCase()}.webp?v=1`;
  function face(who, cap) {
    const f = document.createElement("figure"), i = new Image(); i.src = bild(who); i.alt = cap === "" ? name() || "Kind" : who; f.append(i);
    if (cap) { const c = document.createElement("figcaption"); c.textContent = cap; f.append(c); } return f;
  }
  function family() {
    const r = el("div", "family"); GIVERS.forEach((g) => r.append(face(g, g))); app.append(r);
  }
  const name = () => String(get("name", "")).trim();

  // ---------- весь экран: у браузеров телевизоров разные названия, а некоторые совсем не разрешают ----------
  const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement || document.webkitIsFullScreen);
  function full(quiet) {
    const e = document.documentElement, f = e.requestFullscreen || e.webkitRequestFullscreen || e.webkitRequestFullScreen || e.mozRequestFullScreen || e.msRequestFullscreen;
    try { const p = f && f.call(e); if (p && p.catch) p.catch(() => {}); } catch {}
    if (!quiet) setTimeout(() => { if (!isFull()) note("Dieser Browser erlaubt kein Vollbild. Bitte im Menü des Browsers (☰) nach „Vollbild“ suchen."); }, 1200);
  }
  function unfull() { const f = document.exitFullscreen || document.webkitExitFullscreen || document.webkitCancelFullScreen || document.mozCancelFullScreen; try { const p = f && f.call(document); if (p && p.catch) p.catch(() => {}); } catch {} }
  function note(t) { const o = document.getElementById("note"); if (o) o.remove(); const n = el("div", "", t); n.id = "note"; n.setAttribute("role", "status"); document.body.append(n); setTimeout(() => n.remove(), 7000); }

  // ---------- чёрный экран: чтобы ребёнок не увидел игру раньше времени ----------
  // Включён и после обновления страницы. Выход: три быстрых нажатия (мышь, палец, OK на пульте, Enter).
  let dark = false, taps = [], hintT = 0;
  const TITLE = document.title;
  function black(on, wide) {
    dark = on; document.title = on ? "…" : TITLE; // название вкладки не выдаёт игру set("dark", on); const old = document.getElementById("dark"); if (old) old.remove();
    app.inert = on; clearTimeout(hintT); taps = [];
    if (!on) { render(); music(); return; }
    stop(); music();
    const d = el("button"); d.id = "dark"; d.type = "button"; d.setAttribute("aria-label", "Schwarzer Bildschirm. Zurück: dreimal schnell drücken");
    const h = el("span", "", "Zurück: 3-mal schnell klicken oder OK drücken"); d.append(h); hintT = setTimeout(() => h.remove(), 4000);
    d.onclick = () => { const t = Date.now(); taps = taps.filter((x) => t - x < 2500); taps.push(t); if (taps.length >= 3) black(false); };
    d.onblur = () => setTimeout(() => { if (dark) d.focus(); });
    document.body.append(d); d.focus();
    if (wide && !isFull()) full(true);
  }

  // ---------- звук ----------
  const audio = new Audio(); let next = "";
  // тихая музыка: Web Audio, чтобы на телевизоре она не перебивала голос; под голос становится ещё тише
  let ac = null, gain = null, src = null, buf = null, musicOn = get("music", true);
  const level = () => { if (gain) gain.gain.setTargetAtTime(audio.paused || audio.ended ? 1 : .3, ac.currentTime, .25); };
  async function music() {
    if (!musicOn || dark) { if (src) { src.stop(); src = null; } return; }
    try {
      if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); gain = ac.createGain(); gain.connect(ac.destination); }
      if (ac.state === "suspended") ac.resume();
      if (!buf) { buf = fetch("audio/musik.mp3?v=1").then((x) => x.arrayBuffer()).then((x) => new Promise((ok, no) => ac.decodeAudioData(x, ok, no))); buf.catch(() => { buf = null; }); }
      const b = await buf; if (src || !musicOn || dark || document.hidden) return;
      src = ac.createBufferSource(); src.buffer = b; src.loop = true; src.connect(gain); src.start(); level();
    } catch {}
  }
  ["play", "pause", "ended"].forEach((e) => audio.addEventListener(e, level));
  document.addEventListener("click", () => music());
  document.addEventListener("visibilitychange", () => { if (document.hidden) { audio.pause(); if (ac) ac.suspend(); } else if (ac) { ac.resume(); music(); } });

  const start = (id) => { audio.src = "audio/" + id + ".mp3?v=6"; audio.play().catch(() => {}); };
  audio.onended = () => { const id = next; next = ""; if (id) start(id); };
  // найденный друг: сначала представляется, потом сразу говорит, от кого он подарок
  function play(id) { const i = id.startsWith("fund") && id.slice(4); next = i ? `von${i}-${giver(i).toLowerCase()}` : ""; start(id); }
  const stop = () => { next = ""; audio.pause(); };
  const voiceOf = (s) => s === 0 ? "start" : s === .5 ? "nimm" : s === 9 ? "suche5" : s === 10 ? "ende" : (s % 2 ? "suche" : "fund") + Math.ceil(s / 2);

  // ---------- разметка ----------
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(text, cls, fn) { const b = el("button", "btn " + (cls || ""), text); b.type = "button"; b.onclick = fn; return b; }
  // ёлочный шар: пустой, пока друга ищем; цветной, когда найден
  const ball = (c, on) => `<svg viewBox="0 0 100 126" aria-hidden="true"><path d="M50 18C38 2 62 2 50 18" fill="none" stroke="#F6C945" stroke-width="5"/><rect x="39" y="17" width="22" height="13" rx="3" fill="#F6C945" stroke="#17301F" stroke-width="4"/><circle cx="50" cy="75" r="45" fill="${on ? c : "#fff"}" stroke="${on ? "#17301F" : c}" stroke-width="5"/>` +
    (on ? `<path d="M50 48L58 66L77 68L62 80L67 99L50 88L33 99L38 80L23 68L42 66Z" fill="#fff"/>` : `<path d="M7 66C22 82 36 52 50 66C64 80 78 52 93 66M11 92C24 104 37 78 50 92C63 104 76 78 89 92" fill="none" stroke="${c}" stroke-width="5"/>`) + "</svg>";

  function frame() {
    app.replaceChildren();
    const top = el("div", "top");
    const back = el("button", "round", "‹"); back.type = "button"; back.setAttribute("aria-label", "Zurück");
    back.onclick = () => { if (step > -1) go(ORDER[ORDER.indexOf(step) - 1], step === 0); else location.href = "../index.html"; };
    const eggs = el("div", "eggs"); eggs.innerHTML = FRIENDS.map((f, i) => ball(f.c, step >= 2 * i + 2)).join("") + ball("#7C83CC", step === 10);
    const again = el("button", "round", "🔊"); again.type = "button"; again.setAttribute("aria-label", "Nochmal hören"); again.onclick = () => play(voiceOf(step));
    const home = el("button", "round", "🏠"); home.type = "button"; home.setAttribute("aria-label", "Hauptmenü"); home.onclick = () => { saved = step; stop(); step = -1; render(); };
    const tools = el("div", "tools"), m = el("button", "round" + (musicOn ? "" : " off"), "🎵"); m.type = "button"; m.setAttribute("aria-label", "Musik"); m.setAttribute("aria-pressed", musicOn);
    m.onclick = () => { musicOn = !musicOn; set("music", musicOn); m.classList.toggle("off", !musicOn); m.setAttribute("aria-pressed", musicOn); };
    const fs = el("button", "round fs", "⛶"); fs.type = "button"; fs.setAttribute("aria-label", "Ganzer Bildschirm"); fs.onclick = () => isFull() ? unfull() : full(); tools.append(fs);
    const bl = el("button", "round fs", "🌙"); bl.type = "button"; bl.setAttribute("aria-label", "Schwarzer Bildschirm"); bl.onclick = () => black(true, true); tools.append(bl);
    tools.append(m); const nav = el("div", "tools"); nav.append(back); if (step > -1) { nav.append(home); tools.append(again); } top.append(nav, eggs, tools); app.append(top);
    const g = el("div", "garland"); g.innerHTML = DEKO.branch; app.append(g);
  }
  function pic(svg) { const p = el("div", "pic pop"); p.innerHTML = svg; app.append(p); }
  function card(who, lines, extra) {
    const c = el("div", "card"); if (who) c.append(el("div", "who", who));
    lines.forEach((l) => c.append(el("p", "", l))); if (extra) c.append(el("p", "who", extra)); app.append(c);
  }
  function go(s, silent) { stop(); step = s; set("step", s === 10 ? -1 : s); if (s === -1) saved = -1; render(); scrollTo(0, 0); if (!silent) play(voiceOf(s)); }

  // широкий экран (телевизор): слева картинка, справа текст и кнопки; на телефоне — всё в столбик (порядок — в CSS)
  function render() {
    screen(); app.className = "app play";
    const l = el("div", "left"), rr = el("div", "right"), acts = el("div", "acts");
    [...app.children].forEach((e) => { if (e.matches(".btn")) acts.append(e); else if (e.matches(".pic,.family")) l.append(e); else if (!e.matches(".top,.garland")) rr.append(e); });
    rr.append(acts); app.append(l, rr);
    const b = acts.querySelector(".main") || acts.firstChild; if (matchMedia("(min-width:800px)").matches && b) b.focus({ preventScroll: true });
  }
  // пульт и клавиатура: стрелки ходят по кнопкам
  addEventListener("keydown", (e) => {
    if (dark || !app.classList.contains("play")) return;
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return;
    const bs = [...app.querySelectorAll("button")], i = bs.indexOf(document.activeElement); e.preventDefault(); bs[(i + d + bs.length) % bs.length].focus();
  });
  function screen() {
    frame();
    if (step === -1) {
      app.append(el("h1", "", "Dino-Schatzsuche")); pic(DEKO.dino);
      card("", [name() ? `Hallo, ${name()}! Der Flugsaurier ist verschwunden. Hilfst du suchen?` : "Der Flugsaurier ist verschwunden. Hilfst du suchen?"]);
      const cont = saved > 0;
      app.append(btn("Von vorne starten", cont ? "" : "main", () => go(0)));
      if (cont) app.append(btn("Weiterspielen", "main", () => go(saved)));
      app.append(btn("Für Eltern", "half", parents), btn("Schwarzer Bildschirm", "half", () => black(true, true)));
      return;
    }
    if (step === 0) {
      app.append(el("h1", "", name() ? `Geheimauftrag für ${name()}!` : "Geheimauftrag für dich!"));
      const p = el("div", "pic pop kid"); p.append(face("Kind", "")); app.append(p);
      card("Marshall und Skye", ["Unser kleiner Flugsaurier ist verschwunden! Vier Freunde warten in der Wohnung: Geschenke von Oma, Opa, Apa und Ata."]);
      family();
      app.append(btn("Weiter", "main", () => go(.5))); return;
    }
    if (step === .5) {
      app.append(el("h1", "", "Nimm Marshall und Skye!")); pic(DEKO.tv);
      card("Marshall und Skye", ["Wir stehen unter dem Fernseher auf dem Schränkchen.", "Nimm uns beide in die Hand!"], "Dann ruf ganz laut: Los geht’s!");
      app.append(btn("Los geht’s!", "main", () => go(1))); return;
    }
    if (step === 9) {
      app.append(el("h1", "", "Alle suchen den Flugsaurier")); pic(DEKO.tree);
      card("Marshall und Skye", LAST, "Nur mit den Augen suchen!");
      app.append(btn("Gefunden!", "main", () => go(10))); return;
    }
    if (step === 10) {
      app.append(el("h1", "", name() ? `Hurra, ${name()}!` : "Hurra, gefunden!")); pic(DEKO.fest);
      card("Das ganze Team", ["Du bist die beste Dino-Retterin der Welt!", "Danke, Oma! Danke, Opa! Danke, Apa! Danke, Ata!", "Frohes neues Jahr!"]);
      family();
      app.append(btn("Von vorne starten", "main", () => go(0)), btn("Hauptmenü", "", () => go(-1, true))); return;
    }
    const i = Math.ceil(step / 2), f = FRIENDS[i - 1];
    if (step % 2) {
      app.append(el("h1", "", `${f.by} sucht ${f.n}`)); pic(ball(f.c, false)); card(f.by, f.rhyme, `${f.go} Bring ${f.n} zum Fernseher!`.trim());
      app.append(btn(`${f.n} ist gefunden!`, "main", () => go(step + 1))); return;
    }
    app.append(el("h1", "", `${f.n} ist da!`)); pic(ball(f.c, true));
    const g = giver(i);
    { const c = el("div", "card gift"); c.append(face(g), el("p", "", `Ich bin ein Geschenk von ${g}! Danke, ${g}!`)); app.append(c); }
    app.append(btn("Weiter", "main", () => go(step + 1)));
  }

  // портреты семьи: расшифровать кодом и сохранить на этом устройстве; возвращает текст ошибки или ""
  async function unlock(code) {
    code = String(code).replace(/\D/g, ""); if (!code) return "Bitte den Code eingeben.";
    let p; try { const x = await fetch("familie.json?v=1"); if (!x.ok) throw 0; p = await x.json(); } catch { return "Keine Verbindung. Bitte nochmal versuchen."; }
    if (!window.crypto || !crypto.subtle) return "Dieser Browser kann die Bilder nicht öffnen.";
    try {
      const b64 = (x) => Uint8Array.from(atob(x), (c) => c.charCodeAt(0));
      const raw = await crypto.subtle.importKey("raw", new TextEncoder().encode(code), "PBKDF2", false, ["deriveKey"]);
      const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: b64(p.salt), iterations: p.it, hash: "SHA-256" }, raw, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
      const d = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(p.iv) }, key, b64(p.data))));
      eigene = d.bilder; set("bilder", eigene); if (!name() && d.name) set("name", String(d.name).slice(0, 20));
      return "";
    } catch { return "Der Code stimmt nicht."; }
  }

  function parents() {
    stop(); app.className = "app"; app.replaceChildren();
    const top = el("div", "top"), back = el("button", "round", "‹"); back.type = "button"; back.setAttribute("aria-label", "Zurück"); back.onclick = render; top.append(back); app.append(top);
    app.append(el("h1", "", "Für Eltern"));
    const l = el("label", "", "Name des Kindes (bleibt nur auf diesem Gerät)"), inp = el("input"); inp.value = name(); inp.maxLength = 20; inp.autocomplete = "off"; inp.oninput = () => set("name", inp.value.trim()); l.append(inp); app.append(l);
    const fc = el("form", "card small"); fc.append(el("div", "who", "Familienbilder"), el("p", "", "Code eingeben, dann erscheinen die Bilder der Familie. Sie bleiben auf diesem Gerät gespeichert."));
    const ci = el("input"); ci.type = "tel"; ci.autocomplete = "off"; ci.placeholder = "Code"; ci.setAttribute("aria-label", "Familiencode");
    const ok = el("button", "btn main", "Bilder zeigen"); ok.type = "submit";
    const msg = el("p", "who", Object.keys(eigene).length ? "Die Familienbilder sind da." : ""); msg.setAttribute("role", "status");
    fc.onsubmit = async (e) => { e.preventDefault(); ci.blur(); msg.textContent = "Einen Moment …"; ok.disabled = true; const err = await unlock(ci.value); if (err) { msg.textContent = err; ok.disabled = false; } else go(0, true); };
    fc.append(ci, ok, msg); app.append(fc);
    const c = el("div", "card small"); c.append(el("div", "who", "Vorher verstecken"));
    const ul = el("ul"); ul.style.margin = 0;
    ["Marshall und Skye: auf das Schränkchen unter dem Fernseher stellen", "Chase: im Flur bei den Schuhen", "Rocky: in der Küche, unten im Schrank (nichts Heißes oder Scharfes daneben)", "Rubble: im Wohnzimmer unter den Sofakissen", "Zuma: im selbst gebauten Schloss", "Flugsaurier: am Tannenbaum, auf Augenhöhe des Kindes (der Baum muss fest stehen)"].forEach((t) => ul.append(el("li", "", t)));
    c.append(ul, el("p", "", "Die Stimmen erklären jeden Schritt. Jeder gefundene Freund kommt zum Fernseher und sagt selbst, von wem er ist.")); app.append(c);
    const w = el("div", "card small"); w.append(el("div", "who", "Wer hat was geschenkt?"));
    FRIENDS.forEach((f, k) => {
      const l2 = el("label", "pick", f.n), s = el("select"); GIVERS.forEach((x) => { const o = el("option", "", x); o.selected = giver(k + 1) === x; s.append(o); });
      s.onchange = () => { const v = get("von", {}); v[k + 1] = s.value; set("von", v); }; l2.append(s); w.append(l2);
    });
    app.append(w);
    app.append(btn("Fertig", "main", render));
  }
  render(); if (get("dark", false)) black(true);
  const hash = /[#&]f=(\d+)/.exec(location.hash);
  if (hash) { history.replaceState(null, "", location.pathname + location.search); unlock(hash[1]).then((e) => { if (e) note(e); else if (!dark && app.classList.contains("play")) render(); }); }

  // ---------- снег на фоне (не идёт, если в системе включено «меньше движения») ----------
  const cv = document.getElementById("snow"), cx = cv.getContext("2d"), calm = matchMedia("(prefers-reduced-motion: reduce)");
  let flakes = [], raf = 0;
  function size() { cv.width = innerWidth; cv.height = innerHeight; flakes = Array.from({ length: Math.min(70, innerWidth / 8 | 0) }, () => ({ x: Math.random() * cv.width, y: Math.random() * cv.height, r: 1 + Math.random() * 3, v: .3 + Math.random() * .7, p: Math.random() * 6 })); draw(); }
  function draw() { cx.clearRect(0, 0, cv.width, cv.height); cx.fillStyle = "rgba(255,255,255,.75)"; for (const f of flakes) { cx.beginPath(); cx.arc(f.x + Math.sin(f.p + f.y / 40) * 8, f.y, f.r, 0, 7); cx.fill(); } }
  function tick() { for (const f of flakes) { f.y += f.v; if (f.y > cv.height + 5) { f.y = -5; f.x = Math.random() * cv.width; } } draw(); raf = requestAnimationFrame(tick); }
  const move = () => { cancelAnimationFrame(raf); if (!calm.matches) raf = requestAnimationFrame(tick); };
  addEventListener("resize", size); calm.addEventListener("change", move); size(); move();
})();
