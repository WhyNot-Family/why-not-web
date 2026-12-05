/* BauWunder — экраны: язык, имя, аватар, меню, родительский вход, родительский раздел, карта. */
(function () {
  const BW = window.BW, el = BW.el, t = BW.t;

  BW.start = () => {
    const S = BW.S;
    if (!S.lang) return BW.root(langScreen);
    if (!S.name) return BW.root(nameScreen);
    if (!S.avatarDone) return BW.root(avatarScreen, true);
    BW.root(menuScreen);
  };

  // ---------------- TASK-004: язык ----------------
  function langScreen(app) {
    app.append(BW.header("BauWunder & Museum", { home: true, noStars: true }));
    const b = el("div", "body center");
    b.append(BW.fox(t("chooseLang"), { say: "Wähle deine Sprache." }));
    const g = el("div", "tiles"); g.style.width = "100%";
    BW.LANGS.forEach(L => {
      const x = el("button", "tile" + (L.on ? "" : " lock"), `<span style="font-size:3em">${L.flag}</span>${L.name}${L.on ? "" : `<small>🔒 ${BW.T[L.id].soon || "bald"}</small>`}`);
      x.onclick = () => {
        if (!L.on) { BW.sfx.no(); return; }
        BW.sfx.ok(); BW.S.lang = L.id; BW.save();
        BW.go(nameScreen);
      };
      g.append(x);
    });
    b.append(g); app.append(b);
  }

  // ---------------- TASK-005/017: имя и произношение ----------------
  function nameScreen(app, fromParents) {
    app.append(BW.header(t("nameQ"), { noStars: true, home: !fromParents && BW.S.lang == null }));
    const b = el("div", "body center");
    const fox = BW.fox(t("nameQ")); b.append(fox);
    const inp = el("input", "field"); inp.maxLength = 20; inp.placeholder = t("namePh"); inp.value = BW.S.name; inp.autocomplete = "off"; inp.setAttribute("enterkeyhint", "done");
    const lab = el("div", "muted", t("sayAs"));
    const say = el("input", "field small"); say.maxLength = 30; say.placeholder = t("sayAsPh"); say.value = BW.S.sayName;
    const check = el("div", "row c");
    const listen = el("button", "pill", "🔊 " + t("listen"));
    const q = el("div", "row c"); q.style.display = "none";
    listen.onclick = () => {
      const n = (say.value || inp.value).trim(); if (!n) { inp.classList.remove("bad"); void inp.offsetWidth; inp.classList.add("bad"); return; }
      BW.say(t("hello", { name: n }), 1.2); q.style.display = "flex";
    };
    q.append(el("span", "muted", t("soundsRight")));
    const yes = el("button", "pill on", "👍 " + t("yes")); yes.onclick = () => { q.style.display = "none"; BW.sfx.ok(); };
    const no = el("button", "pill", "✏️ " + t("change")); no.onclick = () => { q.style.display = "none"; say.focus(); };
    q.append(yes, no); check.append(listen);
    const go = el("button", "big", t("next"));
    const upd = () => { go.disabled = !inp.value.trim(); }; inp.oninput = upd; upd();
    const done = () => {
      const n = inp.value.trim().slice(0, 20);
      if (!n) { inp.classList.remove("bad"); void inp.offsetWidth; inp.classList.add("bad"); fox.setText(t("nameEmpty")); BW.say(t("nameEmpty"), 1.25); return; }
      BW.S.name = n; BW.S.sayName = say.value.trim(); BW.save(); BW.sfx.ok();
      const hi = t("hello", { name: BW.voiceName() }); fox.setText(t("hello", { name: escapeHtml(n) }), hi); BW.foxMood(fox, "happy");
      BW.say(hi, 1.25);
      BW.later(() => { if (fromParents) BW.back(); else BW.go(avatarScreen, true); }, 1300);
    };
    go.onclick = done; inp.onkeydown = (e) => { if (e.key === "Enter") done(); };
    b.append(inp, lab, say, check, q, go); app.append(b);
  }
  const escapeHtml = BW.esc = (s) => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---------------- TASK-006: аватар ----------------
  function avatarScreen(app, onboarding) {
    app.append(BW.header(t("avatarT"), { noStars: !!onboarding }));
    const b = el("div", "body"); const wrap = el("div", "av");
    const stage = el("div", "stage3d"); wrap.append(stage);
    let h = null; const draw = () => { if (h) h.dispose(); stage.replaceChildren(); h = BW.avatar3d(stage, BW.S.avatar); };
    const opts = el("div", "opts2");
    const group = (title, list, key, render) => {
      const box = el("div", "card"); box.append(el("div", "h2", title)); const ch = el("div", "chips"); ch.style.marginTop = "8px";
      list.forEach((v, i) => {
        const c = render(v, i); if (BW.S.avatar[key] === i) c.classList.add("on");
        c.onclick = () => { BW.sfx.tap(); BW.S.avatar[key] = i; BW.save(); ch.querySelectorAll(".on").forEach(x => x.classList.remove("on")); c.classList.add("on"); draw(); };
        ch.append(c);
      });
      box.append(ch); opts.append(box);
    };
    const colorChip = (c) => { const x = el("button", "chip color"); x.style.background = c; return x; };
    group(t("skin"), ART.SKIN, "skin", colorChip);
    group(t("hair"), ART.HAIR, "hair", colorChip);
    group(t("style"), t("styles"), "style", (s) => el("button", "chip", s));
    group(t("outfit"), t("outfits"), "outfit", (s, i) => { const x = el("button", "chip", s); x.style.borderBottom = `6px solid ${ART.OUTFIT[i].c}`; return x; });
    wrap.append(opts); b.append(wrap);
    const go = el("button", "big green", "✅ " + t("ready")); go.style.alignSelf = "center"; go.style.flex = "none";
    go.onclick = () => { BW.S.avatarDone = true; BW.save(); BW.sfx.ok(); BW.praise(); if (onboarding) BW.root(menuScreen); else BW.back(); };
    b.append(go); app.append(b);
    requestAnimationFrame(draw);
    BW.later(() => BW.say(t("avatarT"), 1.25), 300);
  }
  BW.avatarScreen = avatarScreen;

  // ---------------- TASK-007: главное меню ----------------
  function menuScreen(app) {
    app.append(BW.header("BauWunder & Museum", { home: true, onBack: () => BW.leave() }));
    const b = el("div", "body center");
    const stage = el("div", "stage3d"); stage.style.maxHeight = "38vh"; stage.style.width = "min(100%,520px)"; b.append(stage);
    b.append(el("div", "h1", t("hello", { name: escapeHtml(BW.S.name) })));
    if (BW.S.stickers.length) b.append(el("div", "stickers", BW.S.stickers.map(s => `<span>${s}</span>`).join("")));
    const play = el("button", "big", "▶️ " + t("play")); play.onclick = () => { BW.sfx.tap(); BW.go(mapScreen); };
    const st = el("button", "big blue", "📖 " + t("stories")); st.onclick = () => { BW.sfx.tap(); BW.go(BW.storiesScreen); };
    const r = el("div", "row c");
    const av = el("button", "pill", "🧒 " + t("avatarT")); av.onclick = () => BW.go(avatarScreen, false);
    const par = el("button", "pill", "🔒 " + t("parents")); par.onclick = () => BW.go(gateScreen);
    r.append(av, par);
    b.append(play, st, r); app.append(b);
    requestAnimationFrame(() => BW.avatar3d(stage, BW.S.avatar));
    BW.later(() => BW.say(t("hello", { name: BW.voiceName() }) + " " + "Wollen wir spielen?", 1.25), 300);
  }
  BW.menuScreen = menuScreen;

  // ---------------- TASK-008: родительский вход ----------------
  const WORDS = ["null", "eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun"];
  function gateScreen(app) {
    app.append(BW.header(t("gateT"), { noStars: true }));
    const b = el("div", "body center");
    const nums = BW.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 3); let got = [];
    b.append(el("div", "h2", t("gateQ")));
    b.append(el("div", "h1", nums.map(n => WORDS[n]).join(" – ")));
    const msg = el("div", "muted", "&nbsp;"); const dots = el("div", "dots", "<i></i><i></i><i></i>");
    const pad = el("div", "gate");
    BW.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).forEach(n => {
      const k = el("button", null, String(n)); k.onclick = () => {
        got.push(n); dots.children[got.length - 1].classList.add("on");
        if (got.length < 3) return;
        if (got.every((v, i) => v === nums[i])) { BW.sfx.ok(); BW.replace(parentsScreen); }
        else { BW.sfx.no(); msg.textContent = t("gateWrong"); got = []; [...dots.children].forEach(d => d.classList.remove("on")); }
      };
      pad.append(k);
    });
    b.append(dots, pad, msg); app.append(b);
  }

  // ---------------- TASK-008/015/016: родительский раздел ----------------
  /** Фразы для записи голосом родителя, по категориям. Тексты те же, что произносит игра (ключ записи = текст). */
  function phraseBook() {
    const n = BW.voiceName();
    return [
      { id: "name", t: "Name", list: n ? [`${n}!`, t("hello", { name: n })] : [] },
      { id: "praise", t: "Lob", list: [...BW.PHRASES.praise, ...BW.PHRASES.tryPraise] },
      { id: "hint", t: "Anleitung", list: [t("dragPart"), t("findPairs"), t("repairQ"), t("paintQ"), t("shopHi"), t("siteHi"), t("museumHi"), ...BW.ITEMS.map(i => t("findIt", { akk: BW.akk(i) })), ...BW.PHRASES.hint] },
      { id: "question", t: "Fragen", list: [t("whereMore"), t("whereLess"), t("nameQ"), t("paintQ")] },
      { id: "congrats", t: "Glückwunsch", list: [...BW.PHRASES.congrats, "Aufgabe geschafft!", "Du bekommst einen Sticker.", t("planeDone"), t("fixed")] },
      { id: "story", t: "Märchen", list: (BW.STORIES || []).flatMap(s => [s.title + ".", ...s.lines.map(l => BW.storyLine(l))]) },
    ];
  }
  BW.phraseBook = phraseBook;
  const sentences = (s) => String(s).split(/(?<=[.!?…])\s+/).map(x => x.trim()).filter(Boolean);

  function parentsScreen(app, tab) {
    app.append(BW.header(t("parents"), { noStars: true }));
    const b = el("div", "body"); const P = el("div", "parent");
    const S = BW.S;
    // Kind
    const kid = el("div", "card"); kid.append(el("h3", null, "👧 Kind"));
    kid.append(el("div", null, `Name: <b>${escapeHtml(S.name)}</b>${S.sayName ? ` · Aussprache: <b>${escapeHtml(S.sayName)}</b>` : ""}`));
    const kr = el("div", "row"); kr.style.marginTop = "8px";
    const bn = el("button", "pill", "✏️ Name & Aussprache"); bn.onclick = () => BW.go(nameScreen, true);
    const ba = el("button", "pill", "🧒 Avatar"); ba.onclick = () => BW.go(avatarScreen, false);
    const bl = el("button", "pill", "🔊 Name anhören"); bl.onclick = () => BW.say(BW.voiceName() + "!", 1.1);
    kr.append(bn, ba, bl); kid.append(kr); P.append(kid);
    // Ton
    const snd = el("div", "card"); snd.append(el("h3", null, "🔉 Ton"));
    const vr = el("div", "row"); const vb = el("button", "pill" + (S.settings.voice ? " on" : ""), S.settings.voice ? "🗣️ Stimme: an" : "🗣️ Stimme: aus");
    vb.onclick = () => { S.settings.voice = !S.settings.voice; BW.save(); BW.refresh(); }; vr.append(vb); snd.append(vr);
    const sl = el("input"); sl.type = "range"; sl.min = 0; sl.max = 1; sl.step = .1; sl.value = S.settings.sfx;
    sl.oninput = () => { S.settings.sfx = +sl.value; BW.save(); }; sl.onchange = () => BW.sfx.ok();
    snd.append(el("div", null, "Geräusche (Lautstärke)"), sl, el("div", "muted", "Die Lautstärke der Stimme ist die Lautstärke des Geräts."));
    P.append(snd);
    // Stimmen
    const rec = el("div", "card"); rec.append(el("h3", null, "🎙️ Stimme von Mama und Papa"));
    rec.append(el("div", "muted", "Nehmen Sie kurze Sätze mit Ihrer Stimme auf. Das Spiel spielt dann Ihre Aufnahme statt der Computerstimme. Für Lob mit Namen nehmen Sie auch den Namen auf (Kategorie »Name«). Nur Erwachsene nehmen auf — die Stimme des Kindes wird nie aufgenommen. Die Aufnahmen bleiben nur auf diesem Gerät."));
    if (!S.consent) {
      const c = el("button", "pill", "☐ Ich bin ein Elternteil und möchte meine Stimme auf diesem Gerät aufnehmen.");
      c.onclick = () => { S.consent = true; BW.save(); BW.refresh(); }; c.style.textAlign = "left"; c.style.marginTop = "8px"; rec.append(c);
    } else {
      const book = phraseBook(); const cur = book.find(x => x.id === tab) || book[0];
      const tabs = el("div", "row"); tabs.style.margin = "8px 0";
      book.forEach(x => { const tb = el("button", "pill" + (x === cur ? " on" : ""), x.t); tb.onclick = () => BW.replace(parentsScreen, x.id); tabs.append(tb); });
      rec.append(tabs);
      const list = el("div", "parent"); const msg = el("div", "muted");
      const seen = new Set();
      cur.list.flatMap(sentences).forEach(text => {
        if (seen.has(text)) return; seen.add(text);
        const has = () => window.Voice && Voice.has("de", text);
        const row = el("div", "ph" + (has() ? " has" : "")); row.append(el("div", "tx", escapeHtml(text)));
        const pl = el("button", "pill", "▶️"); pl.onclick = async () => { if (has()) await Voice.play("de", text); else BW.say(text); };
        const rb = el("button", "pill", "⏺️");
        rb.onclick = async () => {
          if (!window.Voice) return;
          if (Voice.recording()) { const ok = await Voice.recStop(); rb.classList.remove("live"); rb.textContent = "⏺️"; row.classList.toggle("has", has()); msg.textContent = ok ? "Gespeichert ✓" : "Zu kurz — bitte nochmal."; return; }
          const r = await Voice.recStart("de", text);
          if (r === "ok") { rb.classList.add("live"); rb.textContent = "⏹️"; msg.textContent = "Aufnahme läuft … zum Beenden nochmal tippen."; }
          else if (r === "permission") msg.textContent = "Bitte das Mikrofon erlauben und dann nochmal tippen.";
          else msg.textContent = "Aufnahme ist auf diesem Gerät nicht möglich.";
        };
        const del = el("button", "pill", "🗑️"); del.onclick = async () => { await Voice.del("de", text); row.classList.remove("has"); };
        row.append(pl, rb, del); list.append(row);
      });
      if (!cur.list.length) list.append(el("div", "muted", "Zuerst den Namen eingeben."));
      rec.append(msg, list);
    }
    P.append(rec);
    // Sprache
    const lg = el("div", "card"); lg.append(el("h3", null, "🌍 Sprache"));
    lg.append(el("div", null, BW.LANGS.map(L => `${L.flag} ${L.name} — ${L.on ? "aktiv" : "in Vorbereitung"}`).join("<br>"))); P.append(lg);
    // Datenschutz
    const pr = el("div", "card"); pr.append(el("h3", null, "🛡️ Datenschutz"));
    pr.append(el("div", null, "Das Spiel funktioniert ohne Internet. Keine Werbung, keine Käufe, keine Konten, keine Analyse. Name, Fortschritt, Avatar und Sprachaufnahmen werden nur auf diesem Gerät gespeichert und nirgendwohin gesendet. Sie können alles hier löschen.")); P.append(pr);
    // Löschen
    const dz = el("div", "card"); dz.append(el("h3", null, "🗑️ Daten löschen"));
    const d1 = el("button", "pill warn", "Fortschritt löschen (Name, Sterne, Avatar)");
    d1.onclick = () => confirmDlg("Wirklich den ganzen Fortschritt löschen? Name, Sterne, Avatar und Aufgaben werden gelöscht.", () => { BW.resetAll(); BW.start(); });
    const d2 = el("button", "pill warn", "Sprachaufnahmen für BauWunder löschen");
    d2.onclick = () => confirmDlg("Alle Sprachaufnahmen für BauWunder löschen?", async () => { for (const g of phraseBook()) for (const s of g.list.flatMap(sentences)) { try { await Voice.del("de", s); } catch (e) {} } BW.refresh(); });
    const dr = el("div", "row"); dr.append(d1, d2); dz.append(dr); P.append(dz);
    b.append(P); app.append(b);
    BW.onLeave(() => { if (window.Voice && Voice.recording()) Voice.recStop(); });
  }
  function confirmDlg(text, yes) {
    BW.dialog((d, close) => {
      d.append(el("div", "h2", "⚠️"), el("div", null, text));
      const r = el("div", "row c"); const n = el("button", "big ghost", "Abbrechen"); n.onclick = close;
      const y = el("button", "big", "Löschen"); y.style.background = "var(--r)"; y.onclick = () => { close(); yes(); }; r.append(n, y); d.append(r);
    });
  }

  // ---------------- TASK-009: карта ----------------
  const SPOTS = [{ id: "shop", x: 17, y: 70 }, { id: "site", x: 52, y: 50 }, { id: "museum", x: 82, y: 24 }];
  function mapScreen(app) {
    app.append(BW.header(t("map")));
    const b = el("div", "body");
    const fox = BW.fox(t("mapHi", { name: escapeHtml(BW.S.name) }), { say: t("mapHi", { name: BW.voiceName() }) }); b.append(fox);
    const qbox = el("div"); b.append(qbox);
    const drawQuest = () => {
      qbox.replaceChildren(); const q = BW.currentQuest();
      const c = el("div", "quest");
      if (!q) { c.innerHTML = `<span style="font-size:2em">🏆</span><div style="flex:1">${t("allQuests")}</div>`; }
      else {
        const p = Math.min(q.prog(), q.goal);
        c.innerHTML = `<span style="font-size:2em">📋</span><div style="flex:1"><div class="muted">${t("task")}</div>${q.text}<div class="bar"><i style="width:${(p / q.goal) * 100}%"></i></div></div>`;
        const s = el("button", "say", "🔊"); s.onclick = () => BW.say(t("task") + ": " + q.text, 1.25); c.append(s);
      }
      qbox.append(c);
      if (BW.S.stickers.length) qbox.append(el("div", "stickers", BW.S.stickers.map(s => `<span>${s}</span>`).join("")));
    };
    drawQuest(); BW.refreshIfMap = drawQuest; BW.onLeave(() => { BW.refreshIfMap = null; });
    const map = el("div", "map", ART.MAPBG.replace('preserveAspectRatio="xMidYMid slice"', 'preserveAspectRatio="none"'));
    const open = BW.zonesOpen();
    const zoneStars = { shop: ["find", "memory", "more", "shadow"], site: ["plane", "pattern"], museum: ["repair"] };
    SPOTS.forEach(s => {
      const lock = !open[s.id];
      const sp = el("button", "spot" + (lock ? " lock" : ""));
      sp.style.left = s.x + "%"; sp.style.top = s.y + "%";
      const n = zoneStars[s.id].reduce((a, g) => a + BW.starsOf(g), 0);
      sp.innerHTML = `<div class="ic">${ART.PLACE[s.id]}${lock ? `<div class="lk">${ART.LOCK}</div>` : ""}</div><div class="nm">${t(s.id)}</div>${n ? `<div class="st">⭐ ${n}</div>` : ""}`;
      sp.onclick = () => {
        if (lock) {
          BW.sfx.no(); BW.foxMood(fox, "think");
          const why = s.id === "site" ? t("needStars", { n: BW.SITE_STARS }) : t("needPlane");
          fox.setText(t("locked") + " " + why); BW.say(t("locked") + " " + why, 1.25); return;
        }
        BW.sfx.tap(); BW.go({ shop: BW.shopScreen, site: BW.siteScreen, museum: BW.museumScreen }[s.id]);
      };
      map.append(sp);
    });
    b.append(map); app.append(b);
    BW.later(() => BW.checkQuests(), 600);
  }
  BW.mapScreen = mapScreen;
})();
