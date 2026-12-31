/* «Dino-Schatzsuche» — поиск подарков по квартире (немецкий). Модуль «Лео учит», только на сайте.
 *
 * Marshall и Skye ищут друзей по очереди; найденный друг говорит своим голосом, от кого он подарок
 * (Oma, Opa, Apa, Ata). В конце все вместе находят летающего динозавра.
 *
 * Имя ребёнка и ход игры — только в localStorage этого устройства, в коде имени нет.
 * Голоса — готовые файлы audio/*.mp3 (синтез речи Piper), интернет-сервисы не нужны.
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
  const LAST = ["Im Zimmer, wo man spielt und lacht,", "hat er sich still ein Nest gemacht.", "Ganz leise, Team, auf Zehenspitzen:", "Wo könnte unser Flieger sitzen?"];

  // step: 0 — начало; 1,3,5,7 — ищем друга; 2,4,6,8 — друг найден; 9 — ищем динозавра; 10 — конец
  let step = Math.min(10, Math.max(0, get("step", 0) | 0));
  let von = get("von", {});
  const name = () => String(get("name", "")).trim();

  // ---------- звук ----------
  const audio = new Audio();
  function play(id) { audio.src = "audio/" + id + ".mp3"; audio.play().catch(() => {}); }
  const stop = () => audio.pause();
  const voiceOf = (s) => s === 0 ? "start" : s === 9 ? "suche5" : s === 10 ? "ende" : (s % 2 ? "suche" : "fund") + Math.ceil(s / 2);

  // ---------- разметка ----------
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(text, cls, fn) { const b = el("button", "btn " + (cls || ""), text); b.type = "button"; b.onclick = fn; return b; }
  const EGG = "M50 6C74 6 92 48 92 76C92 104 74 120 50 120C26 120 8 104 8 76C8 48 26 6 50 6Z";
  const egg = (c, open) => `<svg viewBox="0 0 100 126" aria-hidden="true"><path d="${EGG}" fill="${open ? c : "#fff"}" stroke="#17301F" stroke-width="5"/>` +
    (open ? `<path d="M10 66L26 54L40 70L54 52L68 70L82 54L91 66" fill="none" stroke="#17301F" stroke-width="5" stroke-linejoin="round"/>` : `<circle cx="38" cy="46" r="8" fill="${c}"/><circle cx="62" cy="66" r="10" fill="${c}"/><circle cx="36" cy="88" r="7" fill="${c}"/>`) + "</svg>";
  const FLYER = `<svg viewBox="0 0 300 230" role="img" aria-label="Fröhlicher Flugsaurier"><g stroke="#2B2F66" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"><path d="M136 190L132 214L122 220M132 214L136 222M164 190L168 214L164 222M168 214L178 220" fill="none"/><path d="M128 128C95 80 50 70 10 90C30 105 36 120 34 142C50 130 65 135 73 153C86 142 102 148 120 172Z" fill="#A9AFE3"/><path d="M172 128C205 80 250 70 290 90C270 105 264 120 266 142C250 130 235 135 227 153C214 142 198 148 180 172Z" fill="#A9AFE3"/><path d="M150 90C182 96 190 140 182 172C176 198 124 198 118 172C110 140 118 96 150 90Z" fill="#7C83CC"/><path d="M172 44L240 62L172 78Z" fill="#F6C945"/><path d="M136 38C126 20 108 10 90 8C98 34 112 54 126 66C126 90 140 98 152 96C170 94 180 80 180 62C180 40 156 24 136 38Z" fill="#7C83CC"/></g><circle cx="156" cy="56" r="9" fill="#fff"/><circle cx="158" cy="57" r="5" fill="#17301F"/></svg>`;

  function frame() {
    app.replaceChildren();
    const top = el("div", "top");
    const back = el("button", "round", "‹"); back.type = "button"; back.setAttribute("aria-label", "Zurück");
    back.onclick = () => { if (step) go(step - 1); else location.href = "../index.html"; };
    const eggs = el("div", "eggs"); eggs.innerHTML = FRIENDS.map((f, i) => egg(f.c, step >= 2 * i + 2)).join("") + egg("#7C83CC", step === 10);
    const again = el("button", "round", "🔊"); again.type = "button"; again.setAttribute("aria-label", "Nochmal hören"); again.onclick = () => play(voiceOf(step));
    top.append(back, eggs, again); app.append(top);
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
      pic(egg("#7C83CC", false));
      card("Marshall und Skye", ["Unser kleiner Flugsaurier ist verschwunden! Vier Freunde warten in der Wohnung: Geschenke von Oma, Opa, Apa und Ata."]);
      app.append(btn("Marshall und Skye anhören", "", () => play("start")), btn("Los geht’s!", "main", () => go(1)), btn("Für Eltern", "end", parents));
      return;
    }
    if (step === 9) {
      app.append(el("h1", "", "Alle suchen den Flugsaurier")); pic(egg("#7C83CC", false));
      card("Marshall und Skye", LAST, "Nehmt alle Freunde mit!");
      app.append(btn("Gefunden!", "main", () => go(10))); return;
    }
    if (step === 10) {
      app.append(el("h1", "", name() ? `Hurra, ${name()}!` : "Hurra, gefunden!")); pic(FLYER);
      card("Das ganze Team", ["Du bist die beste Dino-Retterin der Welt!", "Danke, Oma! Danke, Opa! Danke, Apa! Danke, Ata!"]);
      app.append(btn("Nochmal spielen", "", () => { von = {}; set("von", von); go(0, true); })); return;
    }
    const i = Math.ceil(step / 2), f = FRIENDS[i - 1];
    if (step % 2) {
      app.append(el("h1", "", `${f.by} sucht ${f.n}`)); pic(egg(f.c, false)); card(f.by, f.rhyme, f.go);
      app.append(btn(`${f.n} ist gefunden!`, "main", () => go(step + 1))); return;
    }
    app.append(el("h1", "", `${f.n} ist da!`)); pic(egg(f.c, true));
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
    ["Chase: im Flur bei den Schuhen", "Rocky: in der Küche, unten im Schrank (nichts Heißes oder Scharfes daneben)", "Rubble: im Wohnzimmer unter den Sofakissen", "Zuma: im Schlafzimmer unter der Bettdecke", "Flugsaurier: im Kinderzimmer in einem Nest aus einer Decke"].forEach((t) => ul.append(el("li", "", t)));
    c.append(ul, el("p", "", "Marshall und Skye dürfen mitfahren und suchen abwechselnd. Wenn ein Freund gefunden ist, tippt ihr an, von wem das Geschenk ist.")); app.append(c);
    const a = el("a", "btn main", "A4-Blätter drucken"); a.href = "druck.html"; app.append(a, btn("Fertig", "", render));
  }
  render();
})();
