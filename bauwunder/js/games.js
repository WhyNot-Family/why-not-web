/* BauWunder — места и мини-игры: Baumarkt (Finde es, Memory, Mehr oder weniger), Baustelle (Teilekiste, Flugzeug bauen),
   Museum (Technik-Halle, Reparieren), Geschichten. Без таймеров и штрафов: ошибка — это мягкая подсказка и ещё попытка. */
(function () {
  const BW = window.BW, el = BW.el, t = BW.t, esc = (s) => BW.esc(s);
  const starsFor = (mistakes) => mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1;
  const starRow = (game, level) => { const n = (BW.S.stars[game] || {})[level] || 0; return `<span class="st">${[1, 2, 3].map(i => ART.STAR(i <= n)).join("")}</span>`; };
  const itemById = (id) => BW.ITEMS.find(i => i.id === id);

  /** Выбор уровня: все уровни открыты, под каждым — лучшие звёзды. */
  function levels(app, game, title, n, play) {
    app.append(BW.header(title));
    const b = el("div", "body");
    b.append(BW.fox(t("level") + "?", { say: "Welches Level?" }));
    const g = el("div", "tiles");
    for (let i = 1; i <= n; i++) { const x = el("button", "tile", `<span class="h1">${i}</span>${starRow(game, i)}`); x.onclick = () => { BW.sfx.tap(); BW.go(play, i); }; g.append(x); }
    b.append(g); app.append(b);
  }
  const tile = (icon, title, sub, game, onclick) => {
    const x = el("button", "tile", `${icon}${title}<small>${sub}</small>${game ? `<small>⭐ ${BW.starsOf(game)}</small>` : ""}`);
    x.onclick = () => { BW.sfx.tap(); onclick(); }; return x;
  };

  // ======================= TASK-010: Baumarkt =======================
  BW.shopScreen = (app) => {
    app.append(BW.header(t("shop")));
    const b = el("div", "body");
    const fox = BW.fox(t("shopHi")); b.append(fox);
    let h3 = null; const shelf = el("div", "shelf");
    const tapItem = (it, x) => {
      BW.sfx.item(it.id); fox.setText(`<b>${esc(BW.Nom(it))}</b>`, BW.Nom(it) + "."); BW.later(() => BW.say(BW.Nom(it) + ".", 1.15), 350);
      if (x) { x.classList.remove("pop"); void x.offsetWidth; x.classList.add("pop"); x.querySelector(".lb").textContent = BW.Nom(it); }
      BW.pulse3d(h3, it.id);
      if (!BW.S.seen[it.id]) { BW.S.seen[it.id] = true; BW.save(); if (x) x.classList.add("seen"); BW.markSeen3d(h3, it.id); if (Object.keys(BW.S.seen).length === 5) BW.later(BW.checkQuests, 1500); }
    };
    if (BW.has3d()) {
      const st = el("div", "stage3d scene"); b.append(st);
      requestAnimationFrame(() => {
        h3 = BW._scene = BW.shop3d(st, (id) => {
          if (id === "fox") { BW.foxMood3d(h3, "happy"); BW.say("Hallo! Ich bin Fini, der Fuchs. Tippe auf die Sachen im Regal!", 1.25); return; }
          const it = itemById(id); if (it) { tapItem(it); BW.foxMood3d(h3, "wave"); }
        });
        if (!h3) { st.replaceWith(shelf); }
      });
    } else b.append(shelf);
    BW.ITEMS.forEach(it => {
      const x = el("button", "item" + (BW.S.seen[it.id] ? " seen" : ""), ART.item(it.id, "") + `<div class="lb">${BW.S.seen[it.id] ? esc(BW.Nom(it)) : ""}</div>`);
      x.onclick = () => tapItem(it, x); shelf.append(x);
    });
    const g = el("div", "tiles");
    g.append(tile(ART.item("hammer"), t("find"), t("findS"), "find", () => BW.go(levels, "find", t("find"), 5, gameFind)));
    g.append(tile(ART.item("wrench"), t("memory"), t("memoryS"), "memory", () => BW.go(levels, "memory", t("memory"), 3, gameMemory)));
    g.append(tile(ART.item("nails"), t("more"), t("moreS"), "more", () => BW.go(levels, "more", t("more"), 10, gameMore)));
    g.append(tile(ART.item("paint").replace('class="ic"', 'class="ic" style="filter:brightness(0) opacity(.75)"'), t("shadow"), t("shadowS"), "shadow", () => BW.go(levels, "shadow", t("shadow"), 5, gameShadow)));
    b.append(g); app.append(b);
  };

  // ======================= TASK-011: Finde es (5 уровней) =======================
  function gameFind(app, level) {
    app.append(BW.header(`${t("find")} · ${t("level")} ${level}`));
    const b = el("div", "body"); app.append(b);
    const ROUNDS = 3, nOpts = level + 1; let round = 0, mistakes = 0, alive = true; BW.onLeave(() => alive = false);
    const fox = BW.fox("", { speak: false }); b.append(fox);
    const dots = el("div", "dots", Array.from({ length: ROUNDS }, () => "<i></i>").join("")); b.append(dots);
    const opts = el("div", "opts"); b.append(opts);
    function next() {
      if (!alive) return;
      if (round >= ROUNDS) return BW.award("find", level, starsFor(mistakes), { again: () => BW.replace(gameFind, level) });
      dots.children[round].classList.add("on"); round++;
      const target = BW.pick(BW.ITEMS); let errs = 0, solved = false;
      const others = BW.shuffle(BW.ITEMS.filter(i => i.id !== target.id)).slice(0, nOpts - 1);
      const q = t("findIt", { akk: BW.akk(target) });
      fox.setText(esc(q), q, level <= 2 ? ART.item(target.id, "hintpic") : null); BW.say(q, 1.25);
      opts.replaceChildren();
      opts.style.gridTemplateColumns = `repeat(${nOpts <= 4 ? nOpts : Math.ceil(nOpts / 2)},1fr)`;
      BW.shuffle([target, ...others]).forEach(it => {
        const o = el("button", "opt", ART.item(it.id, "")); o.dataset.id = it.id;
        o.onclick = () => {
          if (solved) return;
          if (it.id === target.id) {
            solved = true; o.classList.add("ok"); BW.sfx.ok(); BW.foxMood(fox, "happy"); BW.say(BW.phrase("praise"), 1.2);
            BW.later(next, 1500);
          } else {
            errs++; mistakes++; BW.sfx.no(); o.classList.remove("no"); void o.offsetWidth; o.classList.add("no"); BW.foxMood(fox, "think");
            BW.say(`Das ist ${BW.nom(it)}. ${BW.phrase("hint")}`, 1.25);
            if (errs >= 2) { opts.querySelector(`[data-id="${target.id}"]`).classList.add("glow"); fox.setText(esc(q), q, ART.item(target.id, "hintpic")); }
          }
        };
        opts.append(o);
      });
    }
    BW.later(next, 200);
  }

  // ======================= Schatten: какой предмет отбрасывает тень (5 уровней) =======================
  function gameShadow(app, level) {
    app.append(BW.header(`${t("shadow")} · ${t("level")} ${level}`));
    const b = el("div", "body"); app.append(b);
    const ROUNDS = 3, nOpts = level + 1; let round = 0, mistakes = 0, alive = true; BW.onLeave(() => alive = false);
    const fox = BW.fox("", { speak: false }); b.append(fox);
    const dots = el("div", "dots", Array.from({ length: ROUNDS }, () => "<i></i>").join("")); b.append(dots);
    const sh = el("div", "silh"); b.append(sh);
    const opts = el("div", "opts"); b.append(opts);
    const used = [];
    function next() {
      if (!alive) return;
      if (round >= ROUNDS) return BW.award("shadow", level, starsFor(mistakes), { again: () => BW.replace(gameShadow, level) });
      dots.children[round].classList.add("on"); round++;
      const target = BW.pick(BW.ITEMS.filter(i => !used.includes(i.id))); used.push(target.id); let errs = 0, solved = false;
      const others = BW.shuffle(BW.ITEMS.filter(i => i.id !== target.id)).slice(0, nOpts - 1);
      const q = t("shadowQ");
      fox.setText(esc(q), q); BW.say(q, 1.25);
      sh.classList.remove("lit"); sh.innerHTML = ART.item(target.id, "");
      opts.replaceChildren();
      opts.style.gridTemplateColumns = `repeat(${nOpts <= 4 ? nOpts : Math.ceil(nOpts / 2)},1fr)`;
      BW.shuffle([target, ...others]).forEach(it => {
        const o = el("button", "opt", ART.item(it.id, "")); o.dataset.id = it.id;
        o.onclick = () => {
          if (solved) return;
          if (it.id === target.id) {
            solved = true; o.classList.add("ok"); sh.classList.add("lit"); BW.sfx.ok(); BW.foxMood(fox, "happy");
            BW.say(`${BW.Nom(it)}! ${BW.phrase("praise")}`, 1.2); BW.later(next, 1800);
          } else {
            errs++; mistakes++; BW.sfx.no(); o.classList.remove("no"); void o.offsetWidth; o.classList.add("no"); BW.foxMood(fox, "think");
            BW.say(`Das ist ${BW.nom(it)}. ${BW.phrase("hint")}`, 1.25);
            if (errs >= 2) opts.querySelector(`[data-id="${target.id}"]`).classList.add("glow");
          }
        };
        opts.append(o);
      });
    }
    BW.later(next, 200);
  }

  // ======================= Muster: что дальше в ряду (5 уровней) =======================
  const PATTERNS = [
    { p: "AB", show: 4, opts: 2 }, { p: "AB", show: 5, opts: 3 }, { p: "ABC", show: 5, opts: 3 },
    { p: "AAB", show: 5, opts: 3 }, { p: "ABB", show: 5, opts: 4 },
  ];
  function gamePattern(app, level) {
    const P = PATTERNS[level - 1];
    app.append(BW.header(`${t("pattern")} · ${t("level")} ${level}`));
    const b = el("div", "body"); app.append(b);
    const ROUNDS = 3; let round = 0, mistakes = 0, alive = true; BW.onLeave(() => alive = false);
    const fox = BW.fox("", { speak: false }); b.append(fox);
    const dots = el("div", "dots", Array.from({ length: ROUNDS }, () => "<i></i>").join("")); b.append(dots);
    const row = el("div", "patrow"); b.append(row);
    const opts = el("div", "opts"); b.append(opts);
    function next() {
      if (!alive) return;
      if (round >= ROUNDS) return BW.award("pattern", level, starsFor(mistakes), { again: () => BW.replace(gamePattern, level) });
      dots.children[round].classList.add("on"); round++;
      const letters = [...new Set(P.p)];
      const pool = BW.shuffle(BW.ITEMS).slice(0, Math.max(letters.length, P.opts));
      const map = {}; letters.forEach((L, i) => map[L] = pool[i]);
      const seq = Array.from({ length: P.show }, (_, i) => map[P.p[i % P.p.length]]);
      const target = map[P.p[P.show % P.p.length]];
      let errs = 0, solved = false;
      const q = t("patternQ"); fox.setText(esc(q), q); BW.say(q, 1.25);
      row.replaceChildren();
      seq.forEach(it => row.append(el("div", "pc", ART.item(it.id, ""))));
      const gap = el("div", "pc gap", "?"); row.append(gap);
      opts.replaceChildren();
      const choices = BW.shuffle(pool.slice(0, P.opts));
      opts.style.gridTemplateColumns = `repeat(${choices.length},1fr)`;
      choices.forEach(it => {
        const o = el("button", "opt", ART.item(it.id, "")); o.dataset.id = it.id;
        o.onclick = () => {
          if (solved) return;
          if (it.id === target.id) {
            solved = true; o.classList.add("ok"); gap.classList.remove("gap"); gap.innerHTML = ART.item(it.id, ""); BW.sfx.snap(); BW.foxMood(fox, "happy");
            BW.say(BW.phrase("praise"), 1.2); BW.later(next, 1700);
          } else {
            errs++; mistakes++; BW.sfx.no(); o.classList.remove("no"); void o.offsetWidth; o.classList.add("no"); BW.foxMood(fox, "think");
            BW.say(seq.map(x => BW.Nom(x)).join(", ") + " … ?", 1.2);
            if (errs >= 2) opts.querySelector(`[data-id="${target.id}"]`).classList.add("glow");
          }
        };
        opts.append(o);
      });
    }
    BW.later(next, 200);
  }

  // ======================= TASK-012: Memory (3 уровня) =======================
  const MEMSET = ["hammer", "wrench", "screwdriver", "paint", "propeller", "wing", "wheel", "fuselage", "tail", "cockpit", "ruler", "brush"];
  const memName = (id) => { const it = itemById(id) || BW.PARTS.find(p => p.id === id); return it ? BW.Nom(it) : ""; };
  function gameMemory(app, level) {
    const pairs = [3, 6, 8][level - 1];
    app.append(BW.header(`${t("memory")} · ${t("level")} ${level}`));
    const b = el("div", "body"); app.append(b);
    const fox = BW.fox(t("findPairs")); b.append(fox);
    const mv = el("div", "h2", t("moves", { n: 0 })); mv.style.textAlign = "center"; b.append(mv);
    const land = innerWidth > innerHeight;
    const cols = land ? { 3: 3, 6: 4, 8: 4 }[pairs] : { 3: 2, 6: 3, 8: 4 }[pairs], rows = Math.ceil(pairs * 2 / cols);
    const grid = el("div", "mem"); grid.style.gridTemplateColumns = `repeat(${cols},1fr)`; grid.style.setProperty("--ar", cols / rows); b.append(grid);
    const ids = BW.shuffle(MEMSET).slice(0, pairs); const deck = BW.shuffle([...ids, ...ids]);
    let open = [], moves = 0, found = 0, busy = false;
    deck.forEach(id => {
      const c = el("button", "flip", `<div class="in"><div class="f"></div><div class="bk">${ART.item(id, "")}</div></div>`); c.dataset.id = id;
      c.onclick = () => {
        if (busy || c.classList.contains("open")) return;
        BW.sfx.flip(); c.classList.add("open"); open.push(c);
        if (open.length < 2) return;
        moves++; mv.textContent = t("moves", { n: moves }); busy = true;
        const [a, d] = open; open = [];
        if (a.dataset.id === d.dataset.id) {
          BW.later(() => { a.classList.add("gone"); d.classList.add("gone"); BW.sfx.ok(); BW.say(memName(id) + "!", 1.2); busy = false; found++;
            if (found === pairs) { const ratio = moves / pairs; BW.later(() => BW.award("memory", level, ratio <= 1.5 ? 3 : ratio <= 2.2 ? 2 : 1, { again: () => BW.replace(gameMemory, level), text: t("moves", { n: moves }) }), 700); } }, 350);
        } else BW.later(() => { a.classList.remove("open"); d.classList.remove("open"); busy = false; }, 950);
      };
      grid.append(c);
    });
  }

  // ======================= TASK-013: Mehr oder weniger (10 уровней) =======================
  function gameMore(app, level) {
    app.append(BW.header(`${t("more")} · ${t("level")} ${level}`));
    const b = el("div", "body"); app.append(b);
    const ROUNDS = 3; let round = 0, mistakes = 0, alive = true; BW.onLeave(() => alive = false);
    const fox = BW.fox("", { speak: false }); b.append(fox);
    const dots = el("div", "dots", Array.from({ length: ROUNDS }, () => "<i></i>").join("")); b.append(dots);
    const groups = el("div", "groups"); b.append(groups);
    function next() {
      if (!alive) return;
      if (round >= ROUNDS) return BW.award("more", level, starsFor(mistakes), { again: () => BW.replace(gameMore, level) });
      dots.children[round].classList.add("on"); round++;
      const max = Math.min(3 + level, 10), minDiff = level <= 3 ? 2 : level <= 6 ? 1 : 1;
      let a, c; do { a = 1 + BW.rnd(max); c = 1 + BW.rnd(max); } while (Math.abs(a - c) < minDiff);
      const less = level >= 6 && Math.random() < .5; const q = less ? t("whereLess") : t("whereMore");
      const win = less ? (a < c ? 0 : 1) : (a > c ? 0 : 1);
      const it = BW.pick(BW.ITEMS); let errs = 0, solved = false;
      fox.setText(esc(q), q); BW.say(q, 1.25);
      groups.replaceChildren();
      [a, c].forEach((n, i) => {
        const g = el("button", "grp", Array.from({ length: n }, () => ART.item(it.id, "")).join(""));
        g.onclick = () => {
          if (solved) return;
          const showNums = () => groups.querySelectorAll(".grp").forEach((x, j) => { if (!x.querySelector(".n")) x.insertAdjacentHTML("beforeend", `<div class="n">${[a, c][j]}</div>`); });
          if (i === win) {
            solved = true; g.classList.add("ok"); showNums(); BW.sfx.ok(); BW.foxMood(fox, "happy");
            BW.say(`${BW.phrase("praise")} ${Math.max(a, c)} ist mehr als ${Math.min(a, c)}.`, 1.2); BW.later(next, 2600);
          } else {
            errs++; mistakes++; BW.sfx.no(); g.classList.remove("no"); void g.offsetWidth; g.classList.add("no"); BW.foxMood(fox, "think"); showNums();
            BW.say(`Lass uns zählen. Hier sind ${a}. Und hier sind ${c}. ${Math.max(a, c)} ist mehr.`, 1.25);
            if (errs >= 1) groups.children[win].classList.add("glow");
          }
        };
        groups.append(g);
      });
    }
    BW.later(next, 200);
  }

  // ======================= Перетаскивание (сборка и ремонт) =======================
  /** Делает .part перетаскиваемой. drop(x, y) → true, если деталь принята. tap() — короткое касание без перетаскивания. */
  function draggable(part, drop, tap) {
    part.addEventListener("pointerdown", (e) => {
      if (part.classList.contains("used")) return;
      e.preventDefault(); const r = part.getBoundingClientRect(), sx = e.clientX, sy = e.clientY; let moved = false, ghost = null;
      const dx = sx - r.left, dy = sy - r.top;
      const move = (ev) => {
        if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 8) return;
        if (!moved) { moved = true; ghost = part.cloneNode(true); ghost.classList.add("drag"); ghost.style.width = r.width + "px"; ghost.style.height = r.height + "px"; document.body.append(ghost); part.style.opacity = ".25"; BW.sfx.tap(); }
        ghost.style.left = ev.clientX - dx + "px"; ghost.style.top = ev.clientY - dy + "px";
      };
      const up = (ev) => {
        removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up);
        if (!moved) { tap && tap(); return; }
        const ok = drop(ev.clientX, ev.clientY);
        if (ok) { ghost.remove(); part.classList.add("used"); part.style.opacity = ""; return; }
        ghost.classList.add("back"); ghost.style.left = r.left + "px"; ghost.style.top = r.top + "px";
        setTimeout(() => { ghost.remove(); part.style.opacity = ""; }, 260);
      };
      addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
    });
  }

  // ======================= TASK-018: Baustelle =======================
  BW.siteScreen = (app) => {
    app.append(BW.header(t("site")));
    const b = el("div", "body");
    const fox = BW.fox(t("siteHi")); b.append(fox);
    const flat = () => {
      const sc = el("div", "card"); sc.style.display = "flex"; sc.style.alignItems = "center"; sc.style.justifyContent = "center"; sc.style.gap = "4%"; sc.style.minHeight = "22vh";
      sc.innerHTML = ART.PLACE.site + (BW.S.plane.built ? ART.planeWhole(BW.S.plane.color) : ART.item("board")) + ART.item("screws");
      sc.querySelectorAll("svg").forEach(s => { s.style.height = "18vh"; s.style.width = "auto"; s.style.maxWidth = "30%"; });
      return sc;
    };
    if (BW.has3d()) {
      const st = el("div", "stage3d scene"); b.append(st); let h3 = null;
      requestAnimationFrame(() => {
        h3 = BW._scene = BW.site3d(st, (id) => {
          BW.sfx.tap();
          if (id === "crane") { BW.craneLift3d(h3); BW.sfx.item("wheel"); fox.setText("<b>Der Kran</b>"); BW.say("Der Kran. Er hebt schwere Sachen ganz nach oben.", 1.2); }
          else if (id === "crate") { BW.go(partsScreen); }
          else if (id === "bench") { BW.go(gamePlane); }
          else if (id === "fox") { BW.foxMood3d(h3, "happy"); BW.say("Hallo! Hier bauen wir zusammen ein Flugzeug!", 1.25); }
        });
        if (!h3) st.replaceWith(flat());
      });
    } else b.append(flat());
    const g = el("div", "tiles");
    g.append(tile(ART.planeWhole(BW.S.plane.color), t("build"), t("buildS"), "plane", () => BW.go(gamePlane)));
    g.append(tile(ART.item("gear"), t("parts"), t("partsS"), null, () => BW.go(partsScreen)));
    g.append(tile(ART.item("screws"), t("pattern"), t("patternS"), "pattern", () => BW.go(levels, "pattern", t("pattern"), 5, gamePattern)));
    if (BW.S.plane.built) g.append(tile(ART.item("propeller"), t("see3d"), "", null, () => BW.go(planeShow, false)));
    b.append(g); app.append(b);
  };

  // ======================= TASK-019: Teilekiste =======================
  function partsScreen(app) {
    app.append(BW.header(t("parts")));
    const b = el("div", "body");
    const fox = BW.fox("Tippe auf ein Teil!"); b.append(fox);
    const shelf = el("div", "shelf"); shelf.style.background = "#8C96A8";
    BW.PARTS.forEach(p => {
      const x = el("button", "item", ART.item(p.id, "") + `<div class="lb">${esc(BW.Nom(p))}</div>`);
      x.onclick = () => { BW.sfx.item(p.id === "wing" ? "wing" : p.id === "propeller" ? "propeller" : "board"); x.classList.remove("pop"); void x.offsetWidth; x.classList.add("pop"); fox.setText(`<b>${esc(BW.Nom(p))}</b>`); BW.say(BW.Nom(p) + ".", 1.15); };
      shelf.append(x);
    });
    b.append(shelf); app.append(b);
  }

  // ======================= TASK-020: Flugzeug bauen =======================
  const PNAME = { tail: { n: "Leitwerk", g: "n" }, fuselage: { n: "Rumpf", g: "m" }, cockpit: { n: "Cockpit", g: "n" }, wings: { n: "Flügel", g: "pl" }, propeller: { n: "Propeller", g: "m" }, gear: { n: "Fahrwerk", g: "n" } };
  const PHINT = { tail: "Das Leitwerk gehört nach hinten.", fuselage: "Der Rumpf ist in der Mitte.", cockpit: "Das Cockpit sitzt oben auf dem Rumpf.", wings: "Die Flügel gehören an die Seite vom Rumpf.", propeller: "Der Propeller gehört ganz nach vorne.", gear: "Das Fahrwerk mit den Rädern gehört nach unten." };
  function gamePlane(app) {
    app.append(BW.header(t("build")));
    const b = el("div", "body"); app.append(b);
    const fox = BW.fox(t("dragPart")); b.append(fox);
    const play = el("div", "play"); b.append(play);
    const stage = el("div", "build"); play.append(stage);
    const ids = Object.keys(ART.PLANE).sort((x, y) => ART.PLANE[x].z - ART.PLANE[y].z);
    const placed = {}; let color = BW.S.plane.color || 0, mistakes = 0;
    const draw = (hi) => {
      stage.innerHTML = `<svg viewBox="0 0 400 200" xmlns="http://www.w3.org/2000/svg">${ids.map(id => `<g data-z="${id}" class="${placed[id] ? "solid" : "ghost"}${hi === id ? " zone-hi" : ""}">${ART.PLANE[id].draw(ART.PAINT[color])}</g>`).join("")}</svg>`;
    };
    draw();
    const tray = el("div", "tray"); play.append(tray);
    const hiZone = (id) => { draw(id); BW.later(() => draw(), 1800); };
    function inBox(id, x, y, pad) { const [bx, by, bw, bh] = ART.PLANE[id].box; return x >= bx - pad && x <= bx + bw + pad && y >= by - pad && y <= by + bh + pad; }
    BW.shuffle(ids).forEach(id => {
      const p = el("div", "part", ART.planePart(id, color) + `<div class="lb">${esc(BW.Nom(PNAME[id]))}</div>`);
      draggable(p, (cx, cy) => {
        const r = stage.getBoundingClientRect(); const x = (cx - r.left) / r.width * 400, y = (cy - r.top) / r.height * 200;
        if (inBox(id, x, y, 18)) {
          placed[id] = true; draw(); BW.sfx.snap(); BW.foxMood(fox, "happy"); BW.say(`${BW.Nom(PNAME[id])}. ${BW.phrase("praise")}`, 1.2);
          if (Object.keys(placed).length === ids.length) BW.later(paint, 900);
          return true;
        }
        if (x >= 0 && x <= 400 && y >= 0 && y <= 200) { mistakes++; BW.sfx.no(); BW.foxMood(fox, "think"); BW.say(`${BW.phrase("hint")} ${PHINT[id]}`, 1.25); hiZone(id); }
        return false;
      }, () => { BW.say(`${BW.Nom(PNAME[id])}. ${PHINT[id]}`, 1.25); hiZone(id); });
      tray.append(p);
    });
    // Покраска: «die Farbe» и «der Pinsel» из магазина
    function paint() {
      tray.replaceChildren(); fox.setText(t("paintQ")); BW.say(t("paintQ"), 1.25);
      const sw = el("div", "row c");
      ART.PAINT.forEach((P, i) => {
        const s = el("button", "swatch" + (i === color ? " on" : "")); s.style.background = `linear-gradient(135deg,${P.a} 50%,${P.b} 50%)`; s.setAttribute("aria-label", P.n);
        s.onclick = () => { color = i; BW.sfx.item("paint"); sw.querySelectorAll(".on").forEach(x => x.classList.remove("on")); s.classList.add("on"); draw(); BW.say(P.n + "!", 1.2); };
        sw.append(s);
      });
      const done = el("button", "big green", "✅ " + t("ready"));
      done.onclick = () => {
        done.disabled = true; BW.S.plane.color = color; BW.S.plane.built = true; BW.recordStars("plane", 1, starsFor(mistakes));
        stage.firstChild.classList.add("fly"); BW.sfx.item("propeller"); BW.later(() => BW.sfx.item("propeller"), 400);
        BW.later(() => BW.award("plane", 1, starsFor(mistakes), { title: t("planeDone"), say: t("planeDone"), again: () => BW.replace(gamePlane), nextLabel: "✈️ " + t("see3d"), next: () => BW.replace(planeShow, true) }), 2400);
      };
      tray.append(sw, done);
    }
  }
  /** Готовый самолёт в 3D (летает). После сборки — кнопка «в музей». */
  function planeShow(app, fresh) {
    app.append(BW.header(t("planeDone")));
    const b = el("div", "body center");
    const st = el("div", "stage3d"); st.style.width = "100%"; b.append(st);
    b.append(el("div", "h2", t("planeDone")));
    const r = el("div", "row c");
    if (fresh) { const m = el("button", "big", "🏛️ " + t("toMuseum")); m.onclick = () => BW.replace(BW.museumScreen); r.append(m); }
    const a = el("button", "big ghost", "🔁 " + t("again")); a.onclick = () => BW.replace(gamePlane); r.append(a);
    b.append(r); app.append(b);
    requestAnimationFrame(() => BW.plane3d(st, BW.S.plane.color, "fly"));
  }

  // ======================= TASK-021: Museum (Technik-Halle) =======================
  const EXHIBITS = [
    { id: "gears", n: "Die Zahnräder", say: "Die Zahnräder. Sie drehen sich zusammen." },
    { id: "clock", n: "Der Wecker", say: "Der Wecker. Er zeigt die Uhrzeit und klingelt am Morgen." },
    { id: "bike", n: "Das Fahrrad", say: "Das Fahrrad. Es hat zwei Räder und eine Kette." },
    { id: "lamp", n: "Die Lampe", say: "Die Lampe. Die Glühbirne macht Licht." },
    { id: "windmill", n: "Das Windrad", say: "Das Windrad. Der Wind dreht die Flügel und macht Strom." },
    { id: "car", n: "Das Auto", say: "Das Auto. Es hat vier Räder und fährt brumm, brumm." },
  ];
  BW.museumScreen = (app) => {
    app.append(BW.header(t("museum")));
    const b = el("div", "body");
    const fox = BW.fox(t("museumHi")); b.append(fox);
    const sayExh = (x) => { const ok = !!BW.S.repaired[x.id]; fox.setText(`<b>${x.n}</b>${ok ? "" : " 🔧"}`); BW.say(ok ? x.say : `${x.say} Oh, hier fehlt etwas! Kannst du es reparieren?`, 1.2); };
    const sayPlane = () => { BW.sfx.item("propeller"); fox.setText(`✈️ <b>Das Flugzeug</b> · gebaut von ${esc(BW.S.name)}`); BW.say(`Das Flugzeug. Gebaut von ${BW.voiceName()}!`, 1.2); };
    const flat = () => {
      const w = el("div"); w.style.display = "grid"; w.style.gap = "12px";
      const st = el("div", "stage3d museum"); st.style.flex = "none"; st.style.height = "34vh"; w.append(st);
      const plq = el("button", "exh", `<span class="plq">✈️ Das Flugzeug · gebaut von ${esc(BW.S.name)}</span>`); plq.style.flexDirection = "row"; plq.style.justifyContent = "center"; plq.onclick = sayPlane; w.append(plq);
      const hall = el("div", "museumhall");
      EXHIBITS.forEach(x => {
        const ok = !!BW.S.repaired[x.id];
        const e = el("button", "exh", ART.exh(x.id, ok, false) + `<span class="plq">${x.n}${ok ? "" : " 🔧"}</span>`);
        e.onclick = () => { BW.sfx.tap(); e.innerHTML = ART.exh(x.id, ok, ok) + `<span class="plq">${x.n}${ok ? "" : " 🔧"}</span>`; sayExh(x); BW.later(() => { e.innerHTML = ART.exh(x.id, ok, false) + `<span class="plq">${x.n}${ok ? "" : " 🔧"}</span>`; }, 3500); };
        hall.append(e);
      });
      w.append(hall); requestAnimationFrame(() => BW.plane3d(st, BW.S.plane.color, "show")); return w;
    };
    if (BW.has3d()) {
      const st = el("div", "stage3d museum scene tall"); b.append(st); let h3 = null;
      requestAnimationFrame(() => {
        h3 = BW._scene = BW.museum3d(st, (id) => {
          if (id === "plane") return sayPlane();
          if (id === "fox") { BW.foxMood3d(h3, "happy"); BW.say("Hallo! Tippe auf die Ausstellungsstücke. Die mit dem roten Punkt sind kaputt.", 1.25); return; }
          const x = EXHIBITS.find(e => e.id === id); if (!x) return;
          BW.sfx.tap(); BW.exhTap3d(h3, id); BW.foxMood3d(h3, BW.S.repaired[id] ? "wave" : "think"); sayExh(x);
        });
        if (!h3) st.replaceWith(flat());
      });
    } else b.append(flat());
    const g = el("div", "tiles");
    g.append(tile(ART.item("wrench"), t("repair"), t("repairS"), "repair", () => BW.go(levels, "repair", t("repair"), REPAIRS.length, gameRepair)));
    b.append(g); app.append(b);
  };

  // ======================= TASK-022: Reparieren =======================
  // box — где не хватает детали (координаты рисунка 100×100)
  const REPAIRS = [
    { id: "clock", fix: "hands", box: [34, 36, 32, 32], hint: "Beim Wecker fehlen die Zeiger." },
    { id: "bike", fix: "bikewheel", box: [54, 44, 40, 40], hint: "Dem Fahrrad fehlt ein Rad." },
    { id: "lamp", fix: "bulb", box: [24, 6, 52, 50], hint: "In der Lampe fehlt die Glühbirne." },
    { id: "gears", fix: "gear", box: [48, 44, 40, 40], hint: "Hier fehlt ein Zahnrad." },
    { id: "plane", fix: "propeller", box: [76, 26, 24, 40], hint: "Dem Flugzeug fehlt der Propeller." },
    { id: "windmill", fix: "blades", box: [22, 6, 56, 56], hint: "Dem Windrad fehlen die Flügel." },
    { id: "car", fix: "carwheel", box: [16, 60, 28, 28], hint: "Dem Auto fehlt ein Rad.", not: ["bikewheel"] },
  ];
  REPAIRS[1].not = ["carwheel"];
  const FIXNAME = { hands: "die Zeiger", bikewheel: "das Fahrradrad", bulb: "die Glühbirne", gear: "das Zahnrad", propeller: "der Propeller", blades: "die Flügel", carwheel: "das Autorad" };
  function gameRepair(app, level) {
    const R = REPAIRS[level - 1];
    app.append(BW.header(`${t("repair")} · ${t("level")} ${level}`));
    const b = el("div", "body"); app.append(b);
    const fox = BW.fox(t("repairQ")); b.append(fox);
    const play = el("div", "play"); b.append(play);
    const stage = el("div", "repair"); play.append(stage);
    const draw = (ok, spin, hi) => { stage.innerHTML = ART.exh(R.id, ok, spin, BW.S.plane.color) + (hi ? `<svg viewBox="0 0 100 100"><rect x="${R.box[0]}" y="${R.box[1]}" width="${R.box[2]}" height="${R.box[3]}" rx="8" fill="#FFE7BD88" stroke="#F4A62A" stroke-width="2" stroke-dasharray="4 3"/></svg>` : ""); };
    draw(false, false);
    const tray = el("div", "tray"); play.append(tray);
    let mistakes = 0, errs = 0;
    const opts = BW.shuffle([R.fix, ...BW.shuffle(Object.keys(ART.FIX).filter(k => k !== R.fix && !(R.not || []).includes(k))).slice(0, 2)]);
    opts.forEach(k => {
      const p = el("div", "part", ART.FIX[k] + `<div class="lb">${FIXNAME[k].replace(/^./, c => c.toUpperCase())}</div>`);
      draggable(p, (cx, cy) => {
        const r = stage.getBoundingClientRect(); const x = (cx - r.left) / r.width * 100, y = (cy - r.top) / r.height * 100;
        const [bx, by, bw, bh] = R.box, inside = x >= bx - 8 && x <= bx + bw + 8 && y >= by - 8 && y <= by + bh + 8;
        if (!inside) return false;
        if (k === R.fix) {
          draw(true, true); BW.sfx.fanfare(); BW.foxMood(fox, "happy"); fox.setText(t("fixed")); BW.say(t("fixed"), 1.2);
          BW.S.repaired[R.id] = true; BW.recordStars("repair", level, starsFor(mistakes));
          BW.later(() => BW.award("repair", level, starsFor(mistakes), { again: () => BW.replace(gameRepair, level), next: () => { BW.back(); } }), 2200);
          return true;
        }
        errs++; mistakes++; BW.sfx.no(); BW.foxMood(fox, "think"); BW.say(`Das passt hier nicht. ${R.hint}`, 1.25);
        draw(false, false, true); BW.later(() => draw(false, false), 1600);
        if (errs >= 2) tray.querySelectorAll(".part").forEach(x => { if (x.dataset.k === R.fix) x.classList.add("glow"); });
        return false;
      }, () => BW.say(FIXNAME[k].replace(/^./, c => c.toUpperCase()) + ".", 1.2));
      p.dataset.k = k; tray.append(p);
    });
  }

  // ======================= TASK-028: Geschichten =======================
  BW.STORIES = [
    { id: "hammer", title: "Der kleine Hammer", pic: ["hammer", "fox"], lines: [
      "Im Baumarkt wohnte ein kleiner Hammer.", "Er war der kleinste Hammer im ganzen Regal.", "»Ich bin zu klein«, sagte er traurig.",
      "Da kam Fini, der Fuchs, mit {name}.", "»Wir brauchen einen kleinen Hammer für einen kleinen Nagel!«", "Tock, tock, tock. Der Nagel saß fest.",
      "Der kleine Hammer strahlte. Klein sein ist manchmal genau richtig."] },
    { id: "plane", title: "Das Flugzeug, das fliegen wollte", pic: ["plane"], lines: [
      "Auf der Baustelle stand ein Flugzeug ohne Propeller.", "Es wollte so gern fliegen, wie die Vögel.", "{name} suchte überall nach dem Propeller.",
      "Unter einer Kiste lag er! Ganz verstaubt.", "Mit dem Schraubenschlüssel wurde er festgeschraubt.",
      "Brumm, brumm! Das Flugzeug flog eine Runde über die Wiese.", "Dann landete es sanft und sagte: Danke!"] },
    { id: "screw", title: "Die verlorene Schraube", pic: ["screws", "fox"], lines: [
      "Eine kleine Schraube rollte vom Tisch.", "Sie rollte und rollte, bis unter das Regal.", "»Hallo? Ist da jemand?«, rief sie leise.",
      "Fini hörte sie mit seinen großen Ohren.", "Er holte sie heraus und putzte sie blank.", "Jetzt hält die kleine Schraube ein Rad fest. Sie ist sehr stolz."] },
    { id: "museum", title: "Abends im Museum", pic: ["museum", "fox"], lines: [
      "Im Museum war es Abend. Alle Besucher waren nach Hause gegangen.", "Da fing der Wecker an zu ticken: tick, tack, tick, tack.",
      "Die Zahnräder drehten sich und summten ein Lied.", "Die Lampe machte ein warmes, gelbes Licht.",
      "Und das Flugzeug von {name} wackelte fröhlich mit den Flügeln.", "»Gute Nacht, Museum!«, flüsterten alle. Dann wurde es ganz still."] },
    { id: "rainbow", title: "Das Regenbogen-Brett", pic: ["board", "paint", "brush"], lines: [
      "Ein Brett lag ganz allein in der Ecke. Es war grau.", "{name} nahm einen Pinsel und viel Farbe.", "Ein Streifen Rot, ein Streifen Gelb, ein Streifen Blau.",
      "Jetzt war das Brett bunt wie ein Regenbogen!", "Fini machte daraus ein Schild: Willkommen auf der Baustelle!", "Und alle, die vorbeikamen, lächelten."] },
  ];
  BW.storyLine = (l, show) => l.replace(/\{name\}/g, show ? (BW.S.name || "Fini") : (BW.voiceName() || "Fini"));
  BW.storiesScreen = (app) => {
    app.append(BW.header(t("stories")));
    const b = el("div", "body");
    b.append(BW.fox("Welche Geschichte möchtest du hören?"));
    const g = el("div", "tiles");
    BW.STORIES.forEach(s => {
      const st = BW.S.stories[s.id] || {};
      const x = el("button", "tile", ART.storyPic(s.pic[0], BW.S.plane.color).replace(/class="[^"]*"/, 'class="ic"') + esc(s.title) + `<small>${st.pos ? "▶️ " + t("storyGo") : st.done ? "✅" : ""}</small>`);
      x.onclick = () => { BW.sfx.tap(); BW.go(storyPlayer, s.id); }; g.append(x);
    });
    b.append(g); app.append(b);
  };
  const sentencesOf = (s) => s.split(/(?<=[.!?…»])\s+/).map(x => x.trim()).filter(Boolean);
  function storyPlayer(app, id) {
    const s = BW.STORIES.find(x => x.id === id); const st = BW.S.stories[id] || (BW.S.stories[id] = { pos: 0, done: false });
    if (st.pos >= s.lines.length) st.pos = 0;
    app.append(BW.header(s.title));
    const b = el("div", "story body");
    const pic = el("div", "pic", s.pic.map(p => ART.storyPic(p, BW.S.plane.color)).join("")); b.append(pic);
    const line = el("div", "line"); const dots = el("div", "dots", s.lines.map(() => "<i></i>").join(""));
    const ctr = el("div", "row c"); const pp = el("button", "big", ""); const rs = el("button", "big ghost", "⏮️ " + t("storyRestart"));
    ctr.append(rs, pp); b.append(line, dots, ctr); app.append(b);
    let playing = false, token = 0;
    const paint = () => {
      line.textContent = BW.storyLine(s.lines[Math.min(st.pos, s.lines.length - 1)], true);
      [...dots.children].forEach((d, i) => d.classList.toggle("on", i <= st.pos && (playing || i < st.pos)));
      pp.textContent = playing ? "⏸️ " + t("storyPause") : st.pos > 0 ? "▶️ " + t("storyGo") : "▶️ " + t("storyPlay");
    };
    async function run() {
      const my = ++token; playing = true;
      while (st.pos < s.lines.length && my === token) {
        paint(); const text = BW.storyLine(s.lines[st.pos]);
        const rec = window.Voice && sentencesOf(text).every(x => Voice.has("de", x));
        await BW.say(text, 1.05);
        if (my !== token) return;
        if (!rec && BW.S.settings.voice) await BW.wait(700 + text.length * 80 / ((window.Voice && Voice.cfg.rate) || .9));
        else await BW.wait(500);
        if (my !== token) return;
        st.pos++; BW.save();
      }
      if (my !== token) return;
      playing = false; st.done = true; st.pos = 0; BW.save(); paint(); line.textContent = "🌟 Ende 🌟"; BW.sfx.fanfare(); BW.say("Ende.", 1.05); BW.later(BW.checkQuests, 1200);
    }
    const pause = () => { token++; playing = false; BW.hush(); BW.save(); paint(); };
    pp.onclick = () => { BW.sfx.tap(); if (playing) pause(); else run(); };
    rs.onclick = () => { BW.sfx.tap(); token++; BW.hush(); st.pos = 0; BW.save(); run(); };
    BW.onLeave(() => { token++; playing = false; BW.save(); });
    paint();
  }
})();
