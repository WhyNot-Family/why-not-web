/* BauWunder — 3D (three.js r160 из ../kids/lib). Простые формы, мультяшный стиль, без тяжёлых эффектов (TASK-029):
   pixelRatio ≤ 2, мало полигонов, рисуем только пока экран открыт и вкладка видна. Если WebGL нет — показываем 2D-рисунок. */
(function () {
  const BW = window.BW;
  let glOk = null;
  BW.has3d = () => {
    if (glOk != null) return glOk;
    try { const c = document.createElement("canvas"); glOk = !!(window.THREE && (c.getContext("webgl2") || c.getContext("webgl"))); } catch (e) { glOk = false; }
    return glOk;
  };
  const mat = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .65, metalness: .05, flatShading: false }, o || {}));

  /** Сцена в контейнере. build(scene) → объект, update(t, dt, obj) — анимация. Возвращает {obj, dispose}. */
  /** opt: {lookAt:[x,y,z], noDrag, onTap(id, object)} — onTap получает userData.pick ближайшего задетого объекта. */
  function mount(box, build, update, camPos, opt) {
    opt = opt || {};
    const THREE = window.THREE;
    const canvas = document.createElement("canvas"); canvas.className = "c3d"; box.append(canvas);
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(35, 1, .1, 100); cam.position.set(...(camPos || [0, 1.4, 6])); cam.lookAt(...(opt.lookAt || [0, .9, 0]));
    scene.add(new THREE.HemisphereLight(0xffffff, 0xC9A57A, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(3, 6, 5); scene.add(sun);
    const obj = build(scene, THREE);
    let raf = 0, last = performance.now(), dead = false, drag = null, spinY = 0;
    function size() { const w = box.clientWidth || 300, h = box.clientHeight || 300; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    const ro = new ResizeObserver(size); ro.observe(box); size();
    // пальцем можно покрутить модель
    let down = null; const ray = new THREE.Raycaster();
    canvas.addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY]; if (!opt.noDrag) { drag = e.clientX; canvas.setPointerCapture(e.pointerId); } });
    canvas.addEventListener("pointermove", (e) => { if (drag == null) return; spinY += (e.clientX - drag) * .012; drag = e.clientX; });
    canvas.addEventListener("pointerup", (e) => {
      drag = null;
      if (down && opt.onTap && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 10) {
        const r = canvas.getBoundingClientRect();
        ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), cam);
        const hit = ray.intersectObjects(obj.pickables || scene.children, true).find(h => { let o = h.object; while (o && !o.userData.pick) o = o.parent; return o; });
        if (hit) { let o = hit.object; while (!o.userData.pick) o = o.parent; opt.onTap(o.userData.pick, o); }
      }
      down = null;
    });
    canvas.addEventListener("pointercancel", () => { drag = null; down = null; });
    function loop(now) {
      if (dead) return; raf = requestAnimationFrame(loop);
      if (document.hidden) return;
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      if (obj.root && !opt.noDrag) obj.root.rotation.y += spinY * .2, spinY *= .8;
      update && update(now / 1000, dt, obj, drag != null);
      renderer.render(scene, cam);
    }
    raf = requestAnimationFrame(loop);
    function dispose() {
      dead = true; cancelAnimationFrame(raf); ro.disconnect();
      scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => m.dispose()); });
      renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) {} canvas.remove();
    }
    BW.onLeave(dispose);
    return { obj, dispose, cam, canvas };
  }

  // ---------------- Аватар (TASK-006) ----------------
  const hex = (s) => parseInt(s.slice(1), 16);
  function buildAvatar(THREE, a) {
    const root = new THREE.Group();
    const skin = mat(hex(ART.SKIN[a.skin] || ART.SKIN[0])), hairM = mat(hex(ART.HAIR[a.hair] || ART.HAIR[0]), { roughness: .9 });
    const o = ART.OUTFIT[a.outfit] || ART.OUTFIT[0], cloth = mat(hex(o.c));
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(.42, .5, 6, 16), cloth); body.position.y = .78; root.add(body);
    if (o.bib) { const bib = new THREE.Mesh(new THREE.CapsuleGeometry(.43, .25, 6, 16), mat(hex(o.bib))); bib.position.y = .58; root.add(bib); }
    if (o.helmet) { const vest = new THREE.Mesh(new THREE.TorusGeometry(.43, .05, 6, 24), mat(0xFFF15C, { emissive: 0x332a00 })); vest.rotation.x = Math.PI / 2; vest.position.y = .9; root.add(vest); }
    [-1, 1].forEach(s => {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(.11, .38, 4, 10), cloth); arm.position.set(s * .5, .82, 0); arm.rotation.z = s * .35; root.add(arm);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(.11, 12, 10), skin); hand.position.set(s * .6, .56, 0); root.add(hand);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(.13, .28, 4, 10), mat(o.bib ? hex(o.bib) : 0x3B4A6B)); leg.position.set(s * .17, .2, 0); root.add(leg);
      const shoe = new THREE.Mesh(new THREE.SphereGeometry(.15, 12, 8), mat(0x2B2B3A)); shoe.scale.set(1, .6, 1.4); shoe.position.set(s * .17, .03, .06); root.add(shoe);
    });
    const head = new THREE.Group(); head.position.y = 1.55; root.add(head);
    head.add(new THREE.Mesh(new THREE.SphereGeometry(.46, 24, 18), skin));
    [-1, 1].forEach(s => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(.055, 10, 8), mat(0x2B2B3A, { roughness: .3 })); eye.position.set(s * .16, .04, .42); head.add(eye);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(.018, 6, 6), mat(0xffffff, { emissive: 0xffffff })); hl.position.set(s * .16 + .02, .07, .47); head.add(hl);
      const ch = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), mat(0xFF9B9B, { transparent: true, opacity: .6 })); ch.scale.z = .3; ch.position.set(s * .26, -.1, .37); head.add(ch);
      const ear = new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 8), skin); ear.position.set(s * .45, 0, 0); head.add(ear);
    });
    const smile = new THREE.Mesh(new THREE.TorusGeometry(.1, .022, 6, 16, Math.PI), mat(0x2B2B3A)); smile.rotation.z = Math.PI; smile.position.set(0, -.12, .43); head.add(smile);
    // волосы
    const cap = new THREE.Mesh(new THREE.SphereGeometry(.49, 24, 14, 0, Math.PI * 2, 0, Math.PI * .45), hairM); cap.rotation.x = -.25; cap.position.z = -.02;
    if (!o.helmet) head.add(cap);
    if (a.style === 1) { const back = new THREE.Mesh(new THREE.CapsuleGeometry(.4, .45, 6, 16), hairM); back.position.set(0, -.3, -.2); back.scale.z = .6; head.add(back); }
    if (a.style === 2) { for (let i = 0; i < 14; i++) { const ang = (i / 14) * Math.PI * 2; const c = new THREE.Mesh(new THREE.SphereGeometry(.14, 10, 8), hairM); c.position.set(Math.cos(ang) * .42, .22 + Math.sin(i * 1.7) * .06, Math.sin(ang) * .42 - .05); if (c.position.z > .3) c.position.y += .14; head.add(c); } }
    if (a.style === 3) { [-1, 1].forEach(s => { const p = new THREE.Mesh(new THREE.SphereGeometry(.17, 12, 10), hairM); p.position.set(s * .5, .05, -.15); head.add(p); }); }
    if (o.helmet) {
      const hel = new THREE.Mesh(new THREE.SphereGeometry(.52, 24, 12, 0, Math.PI * 2, 0, Math.PI * .42), mat(0xFFC93C, { roughness: .4 })); hel.position.y = .02; head.add(hel);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, .05, 24), mat(0xE39B00)); brim.position.y = .2; head.add(brim);
    }
    return root;
  }
  BW.avatar3d = (box, a) => {
    if (!BW.has3d()) { box.innerHTML = ART.avatar2d(a); return null; }
    try {
      return mount(box, (scene, THREE) => {
        const root = buildAvatar(THREE, a); scene.add(root);
        const floor = new THREE.Mesh(new THREE.CircleGeometry(1.1, 32), mat(0xFFE2B0)); floor.rotation.x = -Math.PI / 2; scene.add(floor);
        return { root, base: 0 };
      }, (t, dt, o, dragging) => { if (!dragging) o.root.rotation.y += (Math.sin(t * .8) * .5 - o.root.rotation.y) * Math.min(1, dt * 1.5); o.root.position.y = Math.abs(Math.sin(t * 2)) * .04; }, [0, 1.3, 5.2]);
    } catch (e) { box.innerHTML = ART.avatar2d(a); return null; }
  };

  // ---------------- Самолёт (TASK-020/021) ----------------
  function buildPlane(THREE, colorIdx) {
    const P = ART.PAINT[colorIdx || 0], A = mat(hex(P.a)), B = mat(hex(P.b));
    const root = new THREE.Group();
    const fus = new THREE.Mesh(new THREE.CapsuleGeometry(.42, 2.1, 8, 20), A); fus.rotation.z = Math.PI / 2; root.add(fus);
    const glass = mat(0x8FD3FF, { roughness: .15, metalness: .1, transparent: true, opacity: .9 });
    const cock = new THREE.Mesh(new THREE.SphereGeometry(.34, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), glass); cock.scale.set(1.5, 1, 1); cock.position.set(.45, .3, 0); root.add(cock);
    for (let i = 0; i < 4; i++) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .02, 14), mat(0xBFE3FF, { roughness: .2 })); w.rotation.x = Math.PI / 2; w.position.set(-.7 + i * .38, .08, .42); root.add(w); const w2 = w.clone(); w2.position.z = -.42; root.add(w2); }
    const wing = new THREE.Mesh(new THREE.BoxGeometry(.9, .08, 3.6), B); wing.position.set(.15, -.12, 0); root.add(wing);
    [-1, 1].forEach(s => { const tip = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), mat(s > 0 ? 0x5CC98A : 0xFF6B6B, { emissive: s > 0 ? 0x0a3a1a : 0x3a0a0a })); tip.position.set(.15, -.12, s * 1.82); root.add(tip); });
    const stab = new THREE.Mesh(new THREE.BoxGeometry(.5, .06, 1.4), B); stab.position.set(-1.35, .05, 0); root.add(stab);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(.55, .7, .07), B); fin.position.set(-1.38, .42, 0); fin.rotation.z = -.35; root.add(fin);
    const hub = new THREE.Mesh(new THREE.ConeGeometry(.17, .32, 16), mat(0xFF6B6B)); hub.rotation.z = -Math.PI / 2; hub.position.x = 1.62; root.add(hub);
    const prop = new THREE.Group(); prop.position.x = 1.55; root.add(prop);
    [0, 1].forEach(i => { const bl = new THREE.Mesh(new THREE.BoxGeometry(.05, 1.15, .14), mat(0xC98B4E)); bl.rotation.x = i * Math.PI / 2; prop.add(bl); });
    [-1, 1].forEach(s => {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .45, 6), mat(0x6E7788)); strut.position.set(.3, -.55, s * .35); strut.rotation.x = s * -.3; root.add(strut);
      const wh = new THREE.Mesh(new THREE.TorusGeometry(.13, .07, 8, 16), mat(0x3B3F4A)); wh.position.set(.3, -.78, s * .43); root.add(wh);
    });
    const tw = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), mat(0x3B3F4A)); tw.position.set(-1.45, -.3, 0); root.add(tw);
    return { root, prop };
  }
  /** mode: "show" — крутится на подставке (музей), "fly" — летает кругами (праздник после сборки). */
  BW.plane3d = (box, colorIdx, mode) => {
    if (!BW.has3d()) { box.innerHTML = ART.planeWhole(colorIdx); return null; }
    try {
      return mount(box, (scene, THREE) => {
        const p = buildPlane(THREE, colorIdx); const holder = new THREE.Group(); holder.add(p.root); scene.add(holder);
        if (mode === "show") {
          const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.35, .35, 32), mat(0xF3EEFA)); ped.position.y = -.2; scene.add(ped);
          const top = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, .05, 32), mat(0xB983FF)); top.position.y = 0; scene.add(top);
          p.root.position.y = 1.0;
        } else { p.root.position.y = 1.0; }
        return { root: holder, plane: p.root, prop: p.prop };
      }, (t, dt, o, dragging) => {
        o.prop.rotation.x += dt * 30;
        if (mode === "show") { if (!dragging) o.root.rotation.y += dt * .4; }
        else { o.plane.position.y = 1.0 + Math.sin(t * 1.4) * .25; o.plane.rotation.x = Math.sin(t * 1.4) * .15; if (!dragging) o.root.rotation.y += dt * .7; }
      }, mode === "show" ? [0, 2.2, 6.4] : [0, 1.8, 7]);
    } catch (e) { box.innerHTML = ART.planeWhole(colorIdx); return null; }
  };
  BW._3d = { mount, mat, hex, buildPlane, buildAvatar };
})();
