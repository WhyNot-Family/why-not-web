/* «Dino-Schatzsuche» — поиск подарков по квартире (немецкий). Модуль «Лео учит», только на сайте.
 *
 * Marshall и Skye ищут друзей по очереди; найденный друг говорит своим голосом, от кого он подарок
 * (Oma, Opa, Apa, Ata). В конце все вместе находят летающего динозавра на новогодней ёлке.
 *
 * Имя ребёнка и ход игры — только в localStorage этого устройства, в коде имени нет.
 * Голоса — готовые файлы audio/*.mp3 (синтез речи Supertonic 3), интернет-сервисы не нужны.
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
    { n: "Zuma", c: "#E8762C", by: "Skye", go: "Schwimm mit den Armen dorthin!",
      rhyme: ["Das große Bett ist heut das Meer,", "die Decke wogt drauf hin und her.", "Wer taucht da unten? Sieh mal nach,", "der Zuma ist schon lange wach!"] },
  ];
  const LAST = ["Da steht ein Baum im Lichterglanz,", "mit Kugeln und mit Sternenkranz.", "Schau ganz genau, von Ast zu Ast:", "Dort macht der Flieger heute Rast!"];

  // step: 0 — начало; 1,3,5,7 — ищем друга; 2,4,6,8 — друг найден; 9 — ищем динозавра; 10 — конец
  let step = Math.min(10, Math.max(0, get("step", 0) | 0));
  let von = get("von", {});
  const name = () => String(get("name", "")).trim();

  // ---------- звук ----------
  const audio = new Audio();
  function play(id) { audio.src = "audio/" + id + ".mp3?v=2"; audio.play().catch(() => {}); }
  const stop = () => audio.pause();
  const voiceOf = (s) => s === 0 ? "start" : s === 9 ? "suche5" : s === 10 ? "ende" : (s % 2 ? "suche" : "fund") + Math.ceil(s / 2);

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
    back.onclick = () => { if (step) go(step - 1); else location.href = "../index.html"; };
    const eggs = el("div", "eggs"); eggs.innerHTML = FRIENDS.map((f, i) => ball(f.c, step >= 2 * i + 2)).join("") + ball("#7C83CC", step === 10);
    const again = el("button", "round", "🔊"); again.type = "button"; again.setAttribute("aria-label", "Nochmal hören"); again.onclick = () => play(voiceOf(step));
    top.append(back, eggs, again); app.append(top);
    const g = el("div", "garland"); g.innerHTML = DEKO.branch; app.append(g);
  }
  function pic(svg) { const p = el("div", "pic pop"); p.innerHTML = svg; app.append(p); }
  function card(who, lines, extra) {
    const c = el("div", "card"); if (who) c.append(el("div", "who", who));
    lines.forEach((l) => c.append(el("p", "", l))); if (extra) c.append(el("p", "who", extra)); app.append(c);
  }
  function go(s, silent) { stop(); step = s; set("step", s); render(); scrollTo(0, 0); if (!silent) play(voiceOf(s)); }

  function render() {
    frame();
    if (step === 0) {
      app.append(el("h1", "", name() ? `Geheimauftrag für ${name()}!` : "Geheimauftrag für dich!"));
      pic(DEKO.tree);
      card("Marshall und Skye", ["Wir feiern Neujahr! Aber unser kleiner Flugsaurier ist verschwunden! Vier Freunde warten in der Wohnung: Geschenke von Oma, Opa, Apa und Ata."]);
      app.append(btn("Marshall und Skye anhören", "", () => play("start")), btn("Los geht’s!", "main", () => go(1)), btn("Für Eltern", "end", parents));
      return;
    }
    if (step === 9) {
      app.append(el("h1", "", "Alle suchen den Flugsaurier")); pic(DEKO.tree);
      card("Marshall und Skye", LAST, "Nur mit den Augen suchen!");
      app.append(btn("Gefunden!", "main", () => go(10))); return;
    }
    if (step === 10) {
      app.append(el("h1", "", name() ? `Hurra, ${name()}!` : "Hurra, gefunden!")); pic(DEKO.fest);
      card("Das ganze Team", ["Du bist die beste Dino-Retterin der Welt!", "Danke, Oma! Danke, Opa! Danke, Apa! Danke, Ata!", "Frohes neues Jahr!"]);
      app.append(btn("Nochmal spielen", "", () => { von = {}; set("von", von); go(0, true); })); return;
    }
    const i = Math.ceil(step / 2), f = FRIENDS[i - 1];
    if (step % 2) {
      app.append(el("h1", "", `${f.by} sucht ${f.n}`)); pic(ball(f.c, false)); card(f.by, f.rhyme, f.go);
      app.append(btn(`${f.n} ist gefunden!`, "main", () => go(step + 1))); return;
    }
    app.append(el("h1", "", `${f.n} ist da!`)); pic(ball(f.c, true));
    card(f.n, ["Ich bin ein Geschenk. Rate mal: Von wem bin ich?"]);
    const g = el("div", "four");
    GIVERS.forEach((x) => {
      const b = btn(x, "", () => { von[i] = x; set("von", von); play(`von${i}-${x.toLowerCase()}`); g.querySelectorAll("button").forEach((o) => o.setAttribute("aria-pressed", o === b)); });
      b.setAttribute("aria-pressed", von[i] === x); g.append(b);
    });
    app.append(g, btn("Weiter", "main", () => go(step + 1)));
  }

  function parents() {
    stop(); app.replaceChildren();
    const top = el("div", "top"), back = el("button", "round", "‹"); back.type = "button"; back.setAttribute("aria-label", "Zurück"); back.onclick = render; top.append(back); app.append(top);
    app.append(el("h1", "", "Für Eltern"));
    const l = el("label", "", "Name des Kindes (bleibt nur auf diesem Gerät)"), inp = el("input"); inp.value = name(); inp.maxLength = 20; inp.autocomplete = "off"; inp.oninput = () => set("name", inp.value.trim()); l.append(inp); app.append(l);
    const c = el("div", "card small"); c.append(el("div", "who", "Vorher verstecken"));
    const ul = el("ul"); ul.style.margin = 0;
    ["Chase: im Flur bei den Schuhen", "Rocky: in der Küche, unten im Schrank (nichts Heißes oder Scharfes daneben)", "Rubble: im Wohnzimmer unter den Sofakissen", "Zuma: im Schlafzimmer unter der Bettdecke", "Flugsaurier: am Tannenbaum, auf Augenhöhe des Kindes (der Baum muss fest stehen)"].forEach((t) => ul.append(el("li", "", t)));
    c.append(ul, el("p", "", "Marshall und Skye dürfen mitfahren und suchen abwechselnd. Wenn ein Freund gefunden ist, tippt ihr an, von wem das Geschenk ist.")); app.append(c);
    const a = el("a", "btn main", "A4-Blätter drucken"); a.href = "druck.html"; app.append(a, btn("Fertig", "", render));
  }
  render();

  // ---------- снег на фоне (не идёт, если в системе включено «меньше движения») ----------
  const cv = document.getElementById("snow"), cx = cv.getContext("2d"), calm = matchMedia("(prefers-reduced-motion: reduce)");
  let flakes = [], raf = 0;
  function size() { cv.width = innerWidth; cv.height = innerHeight; flakes = Array.from({ length: Math.min(70, innerWidth / 8 | 0) }, () => ({ x: Math.random() * cv.width, y: Math.random() * cv.height, r: 1 + Math.random() * 3, v: .3 + Math.random() * .7, p: Math.random() * 6 })); draw(); }
  function draw() { cx.clearRect(0, 0, cv.width, cv.height); cx.fillStyle = "rgba(255,255,255,.75)"; for (const f of flakes) { cx.beginPath(); cx.arc(f.x + Math.sin(f.p + f.y / 40) * 8, f.y, f.r, 0, 7); cx.fill(); } }
  function tick() { for (const f of flakes) { f.y += f.v; if (f.y > cv.height + 5) { f.y = -5; f.x = Math.random() * cv.width; } } draw(); raf = requestAnimationFrame(tick); }
  const move = () => { cancelAnimationFrame(raf); if (!calm.matches) raf = requestAnimationFrame(tick); };
  addEventListener("resize", size); calm.addEventListener("change", move); size(); move();
})();
