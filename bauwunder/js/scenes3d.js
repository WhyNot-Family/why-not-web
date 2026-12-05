/* BauWunder — 3D-сцены мест: Baumarkt, Baustelle, Museum, и 3D-лиса Fini.
   Низкополигональные простые формы (TASK-029). Касание предмета — onTap(id). Без WebGL экраны показывают 2D-вариант. */
(function () {
  const BW = window.BW;
  const D = () => BW._3d;

  // ---------------- Лиса Fini (TASK-024) ----------------
  function buildFox(THREE) {
    const { mat } = D();
    const O = mat(0xF08A24), W = mat(0xFFF3E0), K = mat(0x2B2B3A, { roughness: .3 });
    const root = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(.3, 18, 14), O); body.scale.set(1, 1.15, .9); body.position.y = .4; root.add(body);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(.22, 16, 12), W); belly.scale.set(1, 1.1, .6); belly.position.set(0, .38, .16); root.add(belly);
    [-1, 1].forEach(s => {
      const foot = new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 8), K); foot.scale.set(1, .6, 1.3); foot.position.set(s * .13, .05, .08); root.add(foot);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(.06, .16, 4, 8), O); arm.position.set(s * .27, .42, .06); arm.rotation.z = s * .5; root.add(arm);
    });
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(.2, .05, 8, 20), mat(0xFFC93C)); scarf.rotation.x = Math.PI / 2; scarf.position.y = .7; root.add(scarf);
    const head = new THREE.Group(); head.position.y = .92; root.add(head);
    head.add(new THREE.Mesh(new THREE.SphereGeometry(.27, 20, 16), O));
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(.15, 14, 10), W); muzzle.scale.set(1.25, .8, 1); muzzle.position.set(0, -.08, .17); head.add(muzzle);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 8), K); nose.position.set(0, -.04, .32); head.add(nose);
    [-1, 1].forEach(s => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(.04, 10, 8), K); eye.position.set(s * .1, .05, .23); head.add(eye);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(.013, 6, 6), mat(0xffffff, { emissive: 0xffffff })); hl.position.set(s * .1 + .015, .07, .265); head.add(hl);
      const ear = new THREE.Mesh(new THREE.ConeGeometry(.09, .22, 10), O); ear.position.set(s * .16, .27, 0); ear.rotation.z = -s * .35; head.add(ear);
      const inner = new THREE.Mesh(new THREE.ConeGeometry(.05, .13, 8), K); inner.position.set(s * .155, .25, .04); inner.rotation.z = -s * .35; head.add(inner);
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(.04, 8, 6), mat(0xFF9B9B, { transparent: true, opacity: .7 })); cheek.scale.z = .3; cheek.position.set(s * .17, -.06, .2); head.add(cheek);
    });
    const tail = new THREE.Group(); tail.position.set(0, .3, -.22); root.add(tail);
    const t1 = new THREE.Mesh(new THREE.CapsuleGeometry(.1, .32, 6, 10), O); t1.position.set(0, .14, -.12); t1.rotation.x = -.8; tail.add(t1);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(.1, 10, 8), W); tip.position.set(0, .3, -.27); tail.add(tip);
    return { root, head, tail, mood: "", t0: 0 };
  }
  function animFox(f, t, baseY) {
    f.tail.rotation.z = Math.sin(t * 4) * .35;
    const k = t - f.t0;
    f.root.position.y = baseY + Math.abs(Math.sin(t * 1.6)) * .02;
    f.head.rotation.z = 0; f.root.rotation.z = 0;
    if (f.mood === "happy" && k < 1.2) f.root.position.y = baseY + Math.abs(Math.sin(k * Math.PI * 2.5)) * .25;
    else if (f.mood === "think" && k < 1.6) f.head.rotation.z = Math.sin(k * Math.PI * 2) * .3;
    else if (f.mood === "wave" && k < 1.2) f.root.rotation.z = Math.sin(k * 10) * .12;
  }

  // ---------------- 12 предметов магазина в 3D ----------------
  function item3d(THREE, id) {
    const { mat } = D(); const g = new THREE.Group();
    const add = (geo, m, x, y, z, rx, ry, rz) => { const o = new THREE.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); o.rotation.set(rx || 0, ry || 0, rz || 0); g.add(o); return o; };
    const wood = mat(0xC98B4E), steel = mat(0x9AA3B2, { metalness: .4, roughness: .4 }), dark = mat(0x3B3F4A);
    const cyl = (r, h, n) => new THREE.CylinderGeometry(r, r, h, n || 12);
    switch (id) {
      case "hammer": add(cyl(.03, .4), wood, 0, .2); add(new THREE.BoxGeometry(.24, .09, .09), steel, .03, .4); break;
      case "screwdriver": add(cyl(.05, .18), mat(0xFF6B6B), 0, .09); add(cyl(.013, .22), steel, 0, .29); break;
      case "nails": [-.08, 0, .08].forEach((x, i) => { add(cyl(.012, .26, 6), steel, x, .13, 0, 0, 0, (i - 1) * .12); add(cyl(.035, .015), dark, x - (i - 1) * .03, .26, 0, 0, 0, (i - 1) * .12); }); break;
      case "paint": add(new THREE.CylinderGeometry(.13, .11, .24, 16), mat(0x4D96FF), 0, .12); add(cyl(.12, .02, 16), mat(0xFFC93C), 0, .245); add(new THREE.TorusGeometry(.12, .008, 4, 16, Math.PI), steel, 0, .25); break;
      case "brush": add(cyl(.025, .22), wood, 0, .33); add(new THREE.BoxGeometry(.1, .06, .045), steel, 0, .2); add(new THREE.BoxGeometry(.1, .14, .04), mat(0xFF9F45), 0, .08); break;
      case "board": add(new THREE.BoxGeometry(.46, .06, .15), mat(0xE0A869), 0, .03, 0, 0, .3); break;
      case "screws": [-.07, .07].forEach(x => { add(cyl(.028, .17, 8), steel, x, .11); add(new THREE.ConeGeometry(.028, .05, 8), steel, x, .0, 0, Math.PI); add(cyl(.05, .025), mat(0x6E7788), x, .2); }); break;
      case "wrench": add(new THREE.BoxGeometry(.05, .32, .025), steel, 0, .16); add(new THREE.TorusGeometry(.065, .022, 6, 14, Math.PI * 1.5), steel, 0, .37, 0, 0, 0, Math.PI * 1.25); break;
      case "ruler": add(new THREE.BoxGeometry(.07, .38, .015), mat(0xFFC93C), 0, .19, 0, 0, 0, .12); break;
      case "wheel": add(new THREE.TorusGeometry(.13, .05, 10, 20), dark, 0, .18); add(cyl(.08, .06, 14), steel, 0, .18, 0, Math.PI / 2); break;
      case "propeller": { const p = new THREE.Group(); p.position.y = .22; g.add(p); const bl = new THREE.Mesh(new THREE.BoxGeometry(.05, .42, .02), wood); p.add(bl); const hub = new THREE.Mesh(new THREE.SphereGeometry(.05, 10, 8), mat(0xFF6B6B)); p.add(hub); g.userData.spin = p; break; }
      case "wing": add(new THREE.BoxGeometry(.44, .03, .15), mat(0x4D96FF), 0, .1, 0, 0, .2, .15); add(new THREE.SphereGeometry(.03, 8, 6), mat(0xFF6B6B), .2, .135, -.04); break;
    }
    g.userData.pick = id; return g;
  }

  /** Камера так, чтобы прямоугольник w×h (с центром cy) влез в коробку. */
  function fit(box, w, h, cy, tilt) {
    const a = (box.clientWidth || 300) / (box.clientHeight || 300), tan = Math.tan(17.5 * Math.PI / 180);
    const d = Math.max((h / 2) / tan, (w / 2) / (tan * a)) * 1.06;
    return { cam: [0, cy + (tilt || .5), d], look: [0, cy, 0], a };
  }

  // ---------------- Baumarkt ----------------
  BW.shop3d = (box, onTap) => {
    if (!BW.has3d()) return null;
    const a = (box.clientWidth || 300) / (box.clientHeight || 300), portrait = a < 1;
    const cols = portrait ? 4 : 6, rows = portrait ? 3 : 2, sx = .55, sy = .62, base = .75;
    const W = cols * sx + .2, H = base + rows * sy + .1;
    const f = fit(box, W + .1, H + .1, H / 2, .35);
    try {
      return D().mount(box, (scene, THREE) => {
        const { mat } = D(); const o = { items: {}, pulse: {}, pickables: [] };
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), mat(0xE9D3A4)); floor.rotation.x = -Math.PI / 2; floor.position.z = 1; scene.add(floor);
        const wall = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), mat(0xFFF1DA)); wall.position.set(0, 3, -.45); scene.add(wall);
        const stripe = new THREE.Mesh(new THREE.PlaneGeometry(12, .25), mat(0xF4A62A)); stripe.position.set(0, H + .15, -.44); scene.add(stripe);
        const wood = mat(0xC98B4E), dark = mat(0x8A5A2B);
        [-W / 2, W / 2].forEach(x => { const side = new THREE.Mesh(new THREE.BoxGeometry(.08, H - base + .3, .5), dark); side.position.set(x, base + (H - base) / 2 - .1, -.15); scene.add(side); });
        BW.ITEMS.forEach((it, i) => {
          const r = Math.floor(i / cols), c = i % cols, y = base + (rows - 1 - r) * sy;
          if (c === 0) { const sh = new THREE.Mesh(new THREE.BoxGeometry(W, .06, .5), wood); sh.position.set(0, y - .03, -.15); scene.add(sh); }
          const g = item3d(THREE, it.id); g.position.set(-W / 2 + .1 + sx / 2 + c * sx, y, -.05); scene.add(g); o.items[it.id] = g; o.pickables.push(g);
          if (BW.S.seen[it.id]) markSeen(THREE, g);
          // невидимая зона нажатия на всю ячейку полки — по тонким предметам легко попасть
          const hit = new THREE.Mesh(new THREE.BoxGeometry(sx * .92, sy * .8, .45), new THREE.MeshBasicMaterial({ visible: false }));
          hit.position.set(g.position.x, y + sy * .4, 0); hit.userData.pick = it.id; scene.add(hit); o.pickables.push(hit);
        });
        const fox = buildFox(THREE); fox.root.scale.setScalar(.62); fox.root.position.set(W / 2 - .3, 0, .35); fox.root.rotation.y = -.35; fox.root.userData.pick = "fox"; scene.add(fox.root); o.pickables.push(fox.root);
        o.fox = fox; return o;
      }, (t, dt, o) => {
        animFox(o.fox, t, 0);
        for (const id in o.items) {
          const g = o.items[id], k = t - (o.pulse[id] || -9);
          g.rotation.y = k < .9 ? Math.sin(k * 14) * .4 * (1 - k / .9) : Math.sin(t * .8 + id.length) * .12;
          g.scale.setScalar(k < .5 ? 1 + Math.sin(k / .5 * Math.PI) * .35 : 1);
          if (g.userData.spin) g.userData.spin.rotation.z += dt * (k < 1.5 ? 18 : 1.5);
        }
      }, f.cam, { lookAt: f.look, noDrag: true, onTap: (id, obj) => onTap(id, obj) });
    } catch (e) { return null; }
  };
  function markSeen(THREE, g) {
    if (g.userData.dot) return; const d = new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 6), D().mat(0x2E9472, { emissive: 0x0b3a2a })); d.position.set(.2, .48, 0); g.add(d); g.userData.dot = d;
  }
  BW.markSeen3d = (h, id) => { if (h && h.obj.items[id]) markSeen(window.THREE, h.obj.items[id]); };
  BW.pulse3d = (h, id) => { if (h) h.obj.pulse[id] = performance.now() / 1000; };
  BW.foxMood3d = (h, m) => { if (h && h.obj.fox) { h.obj.fox.mood = m; h.obj.fox.t0 = performance.now() / 1000; } };

  // ---------------- Baustelle ----------------
  BW.site3d = (box, onTap) => {
    if (!BW.has3d()) return null;
    const f = fit(box, 4.2, 3.1, 1.35, .6);
    try {
      return D().mount(box, (scene, THREE) => {
        const { mat, buildPlane } = D(); const o = { pickables: [] };
        const ground = new THREE.Mesh(new THREE.CircleGeometry(5, 40), mat(0xE4C793)); ground.rotation.x = -Math.PI / 2; scene.add(ground);
        const Y = mat(0xFFC93C), G = mat(0x6E7788), wood = mat(0xC98B4E), dark = mat(0x8A5A2B);
        // кран
        const crane = new THREE.Group(); crane.position.set(-1.45, 0, -.6); crane.userData.pick = "crane"; scene.add(crane);
        const tower = new THREE.Mesh(new THREE.BoxGeometry(.16, 2.6, .16), Y); tower.position.y = 1.3; crane.add(tower);
        for (let i = 0; i < 8; i++) { const x = new THREE.Mesh(new THREE.BoxGeometry(.02, .32, .17), mat(0xE39B00)); x.position.y = .2 + i * .32; x.rotation.x = .78 * (i % 2 ? 1 : -1); crane.add(x); }
        const jib = new THREE.Group(); jib.position.y = 2.62; crane.add(jib);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(2.4, .12, .14), Y); arm.position.x = .8; jib.add(arm);
        const cw = new THREE.Mesh(new THREE.BoxGeometry(.32, .3, .3), G); cw.position.set(-.3, -.12, 0); jib.add(cw);
        const cab = new THREE.Mesh(new THREE.BoxGeometry(.3, .26, .26), mat(0xFF9F45)); cab.position.set(.05, -.2, 0); jib.add(cab);
        const hookG = new THREE.Group(); hookG.position.x = 1.7; jib.add(hookG);
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, 1.1, 4), mat(0x2B2B3A)); cable.position.y = -.55; hookG.add(cable);
        const load = new THREE.Mesh(new THREE.BoxGeometry(.4, .14, .14), mat(0xE0A869)); load.position.y = -1.15; hookG.add(load);
        o.crane = crane; o.hook = hookG; o.jib = jib; o.pickables.push(crane);
        // верстак с самолётом
        const bench = new THREE.Group(); bench.position.set(.35, 0, .05); bench.userData.pick = "bench"; scene.add(bench);
        const top = new THREE.Mesh(new THREE.BoxGeometry(1.5, .08, .7), wood); top.position.y = .62; bench.add(top);
        [[-.68, -.3], [.68, -.3], [-.68, .3], [.68, .3]].forEach(([x, z]) => { const l = new THREE.Mesh(new THREE.BoxGeometry(.07, .62, .07), dark); l.position.set(x, .31, z); bench.add(l); });
        let plane;
        if (BW.S.plane.built) { plane = buildPlane(THREE, BW.S.plane.color).root; plane.scale.setScalar(.36); plane.position.set(0, .98, 0); plane.rotation.y = -.5; }
        else { // каркас будущего самолёта
          plane = new THREE.Group(); const fr = mat(0xAEB7C6); const f1 = new THREE.Mesh(new THREE.CylinderGeometry(.13, .1, 1, 8, 1, true), new THREE.MeshStandardMaterial({ color: 0xAEB7C6, wireframe: true })); f1.rotation.z = Math.PI / 2; plane.add(f1);
          const w = new THREE.Mesh(new THREE.BoxGeometry(.3, .02, 1.1), fr); w.position.y = -.04; plane.add(w); plane.position.set(0, .82, 0); plane.rotation.y = -.5;
        }
        bench.add(plane); o.plane = plane; o.pickables.push(bench);
        // ящики с деталями
        const crates = new THREE.Group(); crates.position.set(1.55, 0, .55); crates.userData.pick = "crate"; scene.add(crates);
        [[0, .2, 0, .42], [-.15, .55, .05, .32], [.28, .16, -.32, .32]].forEach(([x, y, z, s]) => {
          const c = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), wood); c.position.set(x, y + (s - .42) / 2 + .01, z); crates.add(c);
          const band = new THREE.Mesh(new THREE.BoxGeometry(s + .01, .04, s + .01), dark); band.position.copy(c.position); crates.add(band);
        });
        const wheel = item3d(THREE, "wheel"); wheel.userData.pick = null; wheel.position.set(-.1, .72, 0); wheel.scale.setScalar(.8); crates.add(wheel);
        o.pickables.push(crates);
        // конусы
        [[-.6, 1.1], [1.1, 1.25]].forEach(([x, z]) => { const c = new THREE.Mesh(new THREE.ConeGeometry(.1, .3, 12), mat(0xFF6B6B)); c.position.set(x, .15, z); scene.add(c); const s2 = new THREE.Mesh(new THREE.CylinderGeometry(.075, .085, .05, 12), mat(0xffffff)); s2.position.set(x, .16, z); scene.add(s2); });
        const fox = buildFox(THREE); fox.root.scale.setScalar(.75); fox.root.position.set(-.55, 0, .75); fox.root.rotation.y = .4; fox.root.userData.pick = "fox"; scene.add(fox.root); o.pickables.push(fox.root);
        o.fox = fox; o.liftT = -9; return o;
      }, (t, dt, o) => {
        animFox(o.fox, t, 0);
        o.jib.rotation.y = Math.sin(t * .3) * .25;
        const k = t - o.liftT; o.hook.position.y = k < 2 ? Math.sin(k / 2 * Math.PI) * .5 : 0; o.hook.rotation.z = Math.sin(t * 1.3) * .05;
        o.plane.rotation.y = -.5 + Math.sin(t * .6) * .25;
      }, f.cam, { lookAt: f.look, noDrag: true, onTap });
    } catch (e) { return null; }
  };
  BW.craneLift3d = (h) => { if (h) h.obj.liftT = performance.now() / 1000; };

  // ---------------- Museum ----------------
  function exhibit3d(THREE, id, ok) {
    const { mat } = D(); const g = new THREE.Group(); g.userData.pick = id; g.userData.spinners = [];
    const add = (geo, m, x, y, z, rx, ry, rz, p) => { const o = new THREE.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); o.rotation.set(rx || 0, ry || 0, rz || 0); (p || g).add(o); return o; };
    const gear = (r, c, x, y) => { const gg = new THREE.Group(); gg.position.set(x, y, 0); g.add(gg); add(new THREE.CylinderGeometry(r, r, .06, 20), mat(c), 0, 0, 0, Math.PI / 2, 0, 0, gg); for (let i = 0; i < 8; i++) { const tth = add(new THREE.BoxGeometry(r * .35, r * .4, .06), mat(c), 0, 0, 0, 0, 0, 0, gg); const a = i / 8 * Math.PI * 2; tth.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); tth.rotation.z = a; } add(new THREE.CylinderGeometry(r * .3, r * .3, .08, 10), mat(0xffffff), 0, 0, 0, Math.PI / 2, 0, 0, gg); return gg; };
    switch (id) {
      case "gears": { const a = gear(.17, 0xFF9F45, -.08, .3); a.userData.sp = 1; g.userData.spinners.push(a); if (ok) { const b = gear(.12, 0x4D96FF, .17, .17); b.userData.sp = -1.4; g.userData.spinners.push(b); } break; }
      case "clock": {
        add(new THREE.CylinderGeometry(.2, .2, .06, 24), mat(0xffffff), 0, .3, 0, Math.PI / 2); add(new THREE.TorusGeometry(.2, .03, 8, 24), mat(0xFF6B6B), 0, .3, .0);
        [-1, 1].forEach(s => add(new THREE.SphereGeometry(.06, 10, 8), mat(0xFFC93C), s * .13, .5, 0));
        if (ok) { const h = new THREE.Group(); h.position.set(0, .3, .04); g.add(h); add(new THREE.BoxGeometry(.02, .15, .01), mat(0x2B2B3A), 0, .06, 0, 0, 0, 0, h); add(new THREE.BoxGeometry(.02, .1, .01), mat(0x4D96FF), .03, -.02, 0, 0, 0, 2, h); h.userData.sp = -2; g.userData.spinners.push(h); }
        break;
      }
      case "bike": {
        const w1 = new THREE.Group(); w1.position.set(-.18, .14, 0); g.add(w1); add(new THREE.TorusGeometry(.12, .018, 6, 18), mat(0x3B3F4A), 0, 0, 0, 0, 0, 0, w1); add(new THREE.BoxGeometry(.01, .24, .01), mat(0x8C96A8), 0, 0, 0, 0, 0, 0, w1); w1.userData.sp = -3; g.userData.spinners.push(w1);
        if (ok) { const w2 = new THREE.Group(); w2.position.set(.18, .14, 0); g.add(w2); add(new THREE.TorusGeometry(.12, .018, 6, 18), mat(0x3B3F4A), 0, 0, 0, 0, 0, 0, w2); add(new THREE.BoxGeometry(.01, .24, .01), mat(0x8C96A8), 0, 0, 0, 0, 0, 0, w2); w2.userData.sp = -3; g.userData.spinners.push(w2); }
        const G = mat(0x5CC98A); add(new THREE.CylinderGeometry(.015, .015, .38, 6), G, 0, .26, 0, 0, 0, Math.PI / 2); add(new THREE.CylinderGeometry(.015, .015, .26, 6), G, -.1, .2, 0, 0, 0, .9); add(new THREE.CylinderGeometry(.015, .015, .26, 6), G, .1, .2, 0, 0, 0, -.9);
        add(new THREE.BoxGeometry(.1, .025, .04), mat(0x3B3F4A), -.08, .33, 0); add(new THREE.BoxGeometry(.03, .12, .03), mat(0x3B3F4A), .19, .32, 0);
        break;
      }
      case "lamp": {
        add(new THREE.CylinderGeometry(.14, .16, .05, 18), mat(0x6E7788), 0, .025); add(new THREE.CylinderGeometry(.02, .02, .3, 8), mat(0x8C96A8), 0, .2); add(new THREE.CylinderGeometry(.06, .05, .07, 12), mat(0xAEB7C6), 0, .38);
        if (ok) { const b = add(new THREE.SphereGeometry(.11, 16, 12), new THREE.MeshStandardMaterial({ color: 0xFFE36E, emissive: 0xFFC400, emissiveIntensity: .9, roughness: .3 }), 0, .5); b.userData.glow = true; g.userData.bulb = b; }
        break;
      }
      case "windmill": {
        add(new THREE.CylinderGeometry(.06, .13, .5, 10), mat(0xffffff), 0, .25); add(new THREE.ConeGeometry(.09, .12, 10), mat(0xFF6B6B), 0, .56);
        if (ok) { const r = new THREE.Group(); r.position.set(0, .48, .1); g.add(r); for (let i = 0; i < 4; i++) { const bl = add(new THREE.BoxGeometry(.05, .2, .01), mat(0xB983FF), 0, 0, 0, 0, 0, 0, r); const a = i * Math.PI / 2; bl.position.set(Math.sin(a) * .11, Math.cos(a) * .11, 0); bl.rotation.z = -a; } add(new THREE.SphereGeometry(.03, 8, 6), mat(0xFFC93C), 0, 0, 0, 0, 0, 0, r); r.userData.sp = 2.5; g.userData.spinners.push(r); }
        break;
      }
      case "car": {
        add(new THREE.BoxGeometry(.46, .12, .22), mat(0xFF6B6B), 0, .14); add(new THREE.BoxGeometry(.24, .1, .2), mat(0xFF8E8E), -.02, .25); add(new THREE.BoxGeometry(.25, .07, .205), mat(0xBFE3FF), -.02, .255);
        [[-.15, .12], [.15, .12], [.15, -.12]].concat(ok ? [[-.15, -.12]] : []).forEach(([x, z]) => { const w = add(new THREE.CylinderGeometry(.06, .06, .04, 14), mat(0x2B2B3A), x, .07, z, Math.PI / 2); w.userData.sp = -4; });
        break;
      }
    }
    return g;
  }
  BW.museum3d = (box, onTap) => {
    if (!BW.has3d()) return null;
    const a = (box.clientWidth || 300) / (box.clientHeight || 300), portrait = a < 1;
    const ids = ["gears", "clock", "bike", "lamp", "windmill", "car"];
    const cols = portrait ? 3 : 6, rows = Math.ceil(ids.length / cols);
    const W = portrait ? 2.7 : 4.9, H = portrait ? 2.3 : 1.7;
    const f = fit(box, W, H, portrait ? .75 : .6, 1.1);
    try {
      return D().mount(box, (scene, THREE) => {
        const { mat, buildPlane } = D(); const o = { ex: {}, pickables: [] };
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), mat(0xCDB8A0)); floor.rotation.x = -Math.PI / 2; floor.position.z = 1; scene.add(floor);
        const wall = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), mat(0xEDE7F8)); wall.position.set(0, 4, -1.6); scene.add(wall);
        [-1, 1].forEach(s => { const col = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, 3, 12), mat(0xF8F4FF)); col.position.set(s * (W / 2 + .5), 1.5, -1.5); scene.add(col); });
        // самолёт в центре
        const ped = new THREE.Mesh(new THREE.CylinderGeometry(.55, .6, .35, 28), mat(0xF3EEFA)); ped.position.set(0, .175, -.9); scene.add(ped);
        const pt = new THREE.Mesh(new THREE.CylinderGeometry(.57, .57, .04, 28), mat(0xB983FF)); pt.position.set(0, .37, -.9); scene.add(pt);
        const p = buildPlane(THREE, BW.S.plane.color); p.root.scale.setScalar(.5); const pg = new THREE.Group(); pg.position.set(0, .75, -.9); pg.add(p.root); pg.userData.pick = "plane"; scene.add(pg);
        o.plane = pg; o.prop = p.prop; o.pickables.push(pg);
        // экспонаты
        ids.forEach((id, i) => {
          const r = Math.floor(i / cols), c = i % cols;
          const x = (c - (cols - 1) / 2) * (W / cols), z = portrait ? (r === 0 ? .05 : .85) : .3;
          const pd = new THREE.Mesh(new THREE.CylinderGeometry(.24, .27, .32, 18), mat(0xF8F4FF)); pd.position.set(x, .16, z); scene.add(pd);
          const plq = new THREE.Mesh(new THREE.BoxGeometry(.26, .07, .01), mat(0x6B4E2E)); plq.position.set(x, .2, z + .27); scene.add(plq);
          const g = exhibit3d(THREE, id, !!BW.S.repaired[id]); g.position.set(x, .32, z); g.userData.base = 1.35; g.scale.setScalar(1.35); scene.add(g); o.ex[id] = g; o.pickables.push(g);
          if (!BW.S.repaired[id]) { const m = new THREE.Mesh(new THREE.SphereGeometry(.045, 8, 6), mat(0xFF6B6B, { emissive: 0x551111 })); m.position.set(.2, .55, 0); g.add(m); g.userData.mark = m; }
        });
        const fox = buildFox(THREE); fox.root.scale.setScalar(.7); fox.root.position.set(portrait ? -1.05 : -1.05, 0, -1.35); fox.root.rotation.y = .35; fox.root.userData.pick = "fox"; scene.add(fox.root); o.pickables.push(fox.root);
        o.fox = fox; o.tap = {}; return o;
      }, (t, dt, o) => {
        animFox(o.fox, t, 0);
        o.plane.rotation.y += dt * .4; o.prop.rotation.x += dt * 25;
        for (const id in o.ex) {
          const g = o.ex[id], k = t - (o.tap[id] || -9), boost = k < 2 ? 3 : 1;
          g.userData.spinners.forEach(s => s.rotation.z += dt * s.userData.sp * boost);
          g.traverse(m => { if (m.userData.sp && !g.userData.spinners.includes(m)) m.rotation.y += dt * m.userData.sp * boost * .2; });
          if (g.userData.mark) g.userData.mark.position.y = .55 + Math.sin(t * 3) * .04;
          if (g.userData.bulb) g.userData.bulb.material.emissiveIntensity = .7 + Math.sin(t * 2) * .2 + (k < 2 ? .6 : 0);
          g.scale.setScalar(g.userData.base * (k < .5 ? 1 + Math.sin(k / .5 * Math.PI) * .2 : 1));
        }
      }, f.cam, { lookAt: f.look, noDrag: true, onTap });
    } catch (e) { return null; }
  };
  BW.exhTap3d = (h, id) => { if (h) h.obj.tap[id] = performance.now() / 1000; };
  /** Экранные координаты объекта сцены (для проверок и подсказок). */
  BW.where3d = (h, id) => {
    if (!h) return null; const THREE = window.THREE;
    const o = h.obj.pickables.find(p => p.userData.pick === id); if (!o) return null;
    const v = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()).project(h.cam);
    const r = h.canvas ? h.canvas.getBoundingClientRect() : null; if (!r) return null;
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
  };
})();
