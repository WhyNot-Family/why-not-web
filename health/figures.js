/* Здоровье — схематичные фигурки упражнений (canvas, без картинок и библиотек).
   Поза — углы частей тела в градусах по часовой стрелке от «вверх»: 0 — вверх, 90 — вправо (лицом вперёд), 180 — вниз, 270 — влево.
   t — корпус (от таза к шее), a/A — ближняя/дальняя рука [плечо, предплечье], l/L — ближняя/дальняя нога [бедро, голень],
   lift — прыжок вверх, bend — изгиб спины (+ горбом вверх), front — вид спереди (обе стороны одинаково яркие).
   Кадры идут по кругу с плавным переходом, period — секунд на весь цикл. */
"use strict";
const FIG = (() => {
  const st = { t: 0, a: [180, 180], A: [180, 180], l: [180, 180], L: [180, 180] };
  const P = (o) => Object.assign({}, st, o);
  const swap = (p) => Object.assign({}, p, { a: p.A, A: p.a, l: p.L, L: p.l });
  const F = {};
  const def = (ids, period, frames, extra = {}) => ids.split(" ").forEach((id) => F[id] = Object.assign({ period, frames }, extra));

  // прыжки и шаги (вид спереди)
  const jackA = P({ a: [168, 175], A: [192, 185], l: [176, 180], L: [184, 180] });
  const jackB = P({ a: [40, 20], A: [320, 340], l: [158, 165], L: [202, 195], lift: .05 });
  def("jacks k_star", 1.1, [jackA, jackB], { front: true });
  const sjB = P({ a: [40, 20], A: [320, 340], l: [150, 160] });
  def("stepjack", 2.4, [jackA, sjB, jackA, P(Object.assign({}, sjB, { l: [176, 180], L: [210, 200] }))], { front: true });
  const kneeA = P({ a: [205, 120], A: [140, 60], l: [95, 185], L: [185, 185] });
  def("knees k_run", .8, [Object.assign({}, kneeA, { lift: .03 }), Object.assign(swap(kneeA), { lift: .03 })]);
  def("march", 1.6, [kneeA, swap(kneeA)]);
  def("k_turtle", 3.2, [P({ a: [170, 150], A: [190, 150], l: [130, 185], L: [185, 185], t: 15 }), P({ a: [190, 150], A: [170, 150], L: [130, 185], l: [185, 185], t: 15 })]);
  // приседания, выпады
  const sqUp = P({ a: [95, 90], A: [95, 90] });
  def("squat", 2.2, [sqUp, P({ t: 35, a: [85, 85], A: [85, 85], l: [100, 195], L: [100, 195] })]);
  def("wallsit", 4, [P({ a: [90, 90], A: [90, 90], l: [90, 180], L: [90, 180] }), P({ a: [95, 95], A: [95, 95], l: [90, 180], L: [90, 180] })], { prop: "wall" });
  const sumoA = P({ a: [150, 280], A: [210, 80], l: [160, 175], L: [200, 185] });
  def("sumo", 2.2, [sumoA, P({ a: [150, 280], A: [210, 80], l: [115, 178], L: [245, 182] })], { front: true });
  def("k_frog", 1.3, [P({ a: [165, 180], A: [195, 180], l: [110, 190], L: [250, 170] }), P({ a: [30, 15], A: [330, 345], l: [168, 178], L: [192, 182], lift: .14 })], { front: true });
  def("k_rocket", 2.2, [P({ a: [160, 170], A: [200, 190], l: [120, 200], L: [240, 160] }), P({ a: [25, 12], A: [335, 348], l: [176, 180], L: [184, 180], lift: .2 })], { front: true });
  const lungeB = P({ a: [180, 180], A: [180, 180], l: [100, 180], L: [205, 268] });
  def("lunge revlunge dblunge", 2.4, [st, lungeB]);
  def("calf", 1.6, [st, P({ lift: .035 })]);
  // упор лёжа
  def("push", 2, [P({ t: 78, l: [258, 258], L: [258, 258] }), P({ t: 87, a: [228, 132], A: [228, 132], l: [266, 266], L: [266, 266] })]);
  def("pushk", 2, [P({ t: 64, l: [236, 300], L: [236, 300] }), P({ t: 82, a: [228, 132], A: [228, 132], l: [250, 300], L: [250, 300] })]);
  def("plank", 3, [P({ t: 80, a: [180, 90], A: [180, 90], l: [260, 260], L: [260, 260] }), P({ t: 79, a: [180, 90], A: [180, 90], l: [259, 259], L: [259, 259] })]);
  def("splank", 3, [P({ t: 68, a: [178, 92], A: [5, 0], l: [248, 248], L: [250, 250] }), P({ t: 70, a: [178, 92], A: [0, 355], l: [250, 250], L: [252, 252] })]);
  const clA = P({ t: 72, l: [150, 245], L: [256, 256] });
  def("climber", .9, [clA, Object.assign({}, clA, { l: [256, 256], L: [150, 245] })]);
  def("burpee", 3.6, [st, P({ t: 40, a: [175, 180], A: [175, 180], l: [80, 200], L: [80, 200] }), P({ t: 78, l: [258, 258], L: [258, 258] }),
    P({ t: 40, a: [175, 180], A: [175, 180], l: [80, 200], L: [80, 200] }), P({ a: [10, 5], A: [10, 5], lift: .12 })]);
  def("k_bear", 1.6, [P({ t: 118, a: [175, 175], A: [190, 190], l: [195, 195], L: [168, 168] }), P({ t: 118, a: [190, 190], A: [175, 175], l: [168, 168], L: [195, 195] })]);
  // на спине (голова справа)
  def("crunch", 2, [P({ t: 90, a: [60, 250], A: [60, 250], l: [320, 205], L: [320, 205] }), P({ t: 62, a: [40, 230], A: [40, 230], l: [320, 205], L: [320, 205] })]);
  def("bike", 1.4, [P({ t: 68, a: [40, 230], A: [40, 230], l: [20, 270], L: [280, 280] }), P({ t: 68, a: [40, 230], A: [40, 230], L: [20, 270], l: [280, 280] })]);
  def("legraise", 3, [P({ t: 90, a: [270, 270], A: [270, 270], l: [276, 276], L: [276, 276] }), P({ t: 90, a: [270, 270], A: [270, 270], l: [0, 0], L: [0, 0] })]);
  def("revcrunch", 2, [P({ t: 90, a: [270, 270], A: [270, 270], l: [320, 240], L: [320, 240] }), P({ t: 98, a: [270, 270], A: [270, 270], l: [30, 300], L: [30, 300] })]);
  def("flutter", .7, [P({ t: 90, a: [270, 270], A: [270, 270], l: [282, 282], L: [266, 266] }), P({ t: 90, a: [270, 270], A: [270, 270], l: [266, 266], L: [282, 282] })]);
  def("bridge bridge1", 2.4, [P({ t: 90, a: [270, 270], A: [270, 270], l: [312, 200], L: [312, 200] }), P({ t: 118, a: [272, 272], A: [272, 272], l: [272, 180], L: [272, 180] })]);
  def("deadbug", 2.4, [P({ t: 90, a: [0, 0], A: [0, 0], l: [0, 270], L: [0, 270] }), P({ t: 90, a: [80, 80], A: [0, 0], l: [0, 270], L: [272, 272] }),
    P({ t: 90, a: [0, 0], A: [0, 0], l: [0, 270], L: [0, 270] }), P({ t: 90, A: [80, 80], a: [0, 0], L: [0, 270], l: [272, 272] })]);
  // на животе (голова справа)
  def("superman", 2.4, [P({ t: 90, a: [92, 92], A: [92, 92], l: [270, 270], L: [270, 270] }), P({ t: 82, a: [76, 76], A: [76, 76], l: [278, 278], L: [278, 278] })]);
  def("cobra k_snake", 3, [P({ t: 92, a: [200, 100], A: [200, 100], l: [270, 270], L: [270, 270] }), P({ t: 58, a: [175, 175], A: [175, 175], l: [270, 270], L: [270, 270] })]);
  // на четвереньках
  const quad = P({ t: 90, a: [180, 180], A: [180, 180], l: [180, 270], L: [180, 270] });
  def("catcow k_cat", 3.2, [Object.assign({}, quad, { bend: .07, head: 30 }), Object.assign({}, quad, { bend: -.05, head: -25 })]);
  def("birddog", 3, [quad, Object.assign({}, quad, { a: [88, 88], L: [270, 270] }), quad, Object.assign({}, quad, { A: [88, 88], l: [270, 270] })]);
  def("kickback", 1.8, [quad, Object.assign({}, quad, { l: [290, 0] })]);
  // отведение в сторону — вид сзади: корпус «укорочен», голени смотрят на нас
  const quadB = P({ t: 0, a: [172, 180], A: [188, 180], l: [176, 180], L: [184, 180] });
  def("hydrant", 1.8, [quadB, Object.assign({}, quadB, { l: [95, 175] })], { front: true, S: { torso: .13, shin: .03, neck: .02 } });
  def("child", 4, [P({ t: 122, a: [100, 92], A: [100, 92], l: [140, 272], L: [140, 272] }), P({ t: 125, a: [98, 92], A: [98, 92], l: [140, 272], L: [140, 272] })]);
  // сидя
  def("hamstring", 4, [P({ t: 15, a: [120, 100], A: [120, 100], l: [90, 90], L: [90, 90] }), P({ t: 62, a: [100, 92], A: [100, 92], l: [90, 90], L: [90, 90] })]);
  def("twist", 1.4, [P({ t: 340, a: [150, 200], A: [120, 170], l: [60, 150], L: [60, 150] }), P({ t: 340, a: [120, 60], A: [100, 40], l: [60, 150], L: [60, 150] })]);
  def("k_butterfly", .9, [P({ a: [165, 175], A: [195, 185], l: [112, 238], L: [248, 122] }), P({ a: [165, 175], A: [195, 185], l: [80, 215], L: [280, 145] })], { front: true, sit: true });
  def("k_crab", 1.6, [P({ t: 270, a: [190, 190], A: [205, 205], l: [85, 180], L: [95, 175] }), P({ t: 270, a: [205, 205], A: [190, 190], l: [95, 175], L: [85, 180] })]);
  // равновесие и руки
  def("k_flamingo", 4, [P({ a: [90, 90], A: [270, 270], l: [120, 225], L: [180, 180] }), P({ a: [85, 85], A: [275, 275], l: [125, 230], L: [180, 180] })]);
  def("k_plane", 3.4, [P({ t: 90, a: [215, 215], A: [235, 235], l: [180, 180], L: [270, 270] }), P({ t: 84, a: [205, 205], A: [225, 225], l: [180, 180], L: [264, 264] })]);
  def("k_tree", 3.4, [P({ t: 356, a: [28, 8], A: [332, 352], l: [128, 238], L: [182, 180] }), P({ t: 4, a: [24, 4], A: [336, 356], l: [128, 238], L: [182, 180] })], { front: true });
  def("k_bunny", .9, [P({ a: [60, 350], A: [300, 10], l: [160, 190], L: [200, 170] }), P({ a: [60, 350], A: [300, 10], l: [176, 180], L: [184, 180], lift: .12 })], { front: true });
  def("k_hug", 3, [P({ a: [160, 290], A: [200, 70] }), P({ a: [15, 5], A: [345, 355], lift: .02 })], { front: true });
  def("box", .9, [P({ a: [90, 90], A: [150, 40], l: [160, 180], L: [200, 180] }), P({ a: [150, 40], A: [90, 90], l: [160, 180], L: [200, 180] })]);
  def("circles", 1, [P({ a: [80, 80], A: [280, 280] }), P({ a: [100, 100], A: [260, 260] })], { front: true });
  // разминка, офис, перед сном
  def("easysquat", 2.4, [sqUp, P({ t: 25, a: [88, 88], A: [88, 88], l: [125, 200], L: [125, 200] })]);
  def("armswing", 1.6, [P({ a: [200, 200], A: [200, 200] }), P({ a: [20, 20], A: [20, 20] })]);
  def("reach", 2.6, [P({ a: [170, 175], A: [190, 185] }), P({ a: [8, 2], A: [352, 358], lift: .04 })], { front: true });
  const bendR = P({ t: 15, a: [175, 180], A: [330, 20], l: [172, 180], L: [188, 180] });
  def("sidebend", 4, [bendR, P({ t: 0, a: [168, 180], A: [192, 180], l: [172, 180], L: [188, 180] }),
    P({ t: 345, A: [185, 180], a: [30, 340], l: [172, 180], L: [188, 180] }), P({ t: 0, a: [168, 180], A: [192, 180], l: [172, 180], L: [188, 180] })], { front: true });
  def("chestopen", 3, [P({ a: [190, 180], A: [190, 180] }), P({ t: 356, a: [215, 205], A: [215, 205], head: -8 })]);
  const seat = P({ a: [160, 95], A: [160, 95], l: [90, 180], L: [90, 180] });
  def("neckside", 5, [P({ a: [172, 180], A: [188, 180], l: [174, 180], L: [186, 180], head: 40 }), P({ a: [172, 180], A: [188, 180], l: [174, 180], L: [186, 180], head: -40 })], { front: true });
  def("seatcat", 3.4, [Object.assign({}, seat, { t: 8, bend: -.05, head: -15 }), Object.assign({}, seat, { t: 18, bend: .06, head: 30 })], { prop: "chair" });
  def("seatfold", 4, [Object.assign({}, seat, { t: 5 }), Object.assign({}, seat, { t: 75, a: [180, 180], A: [180, 180], head: 40 })], { prop: "chair" });
  def("bellybreath", 4, [P({ t: 90, a: [270, 270], A: [300, 240], l: [312, 200], L: [312, 200] }), P({ t: 90, bend: .03, a: [270, 270], A: [300, 240], l: [312, 200], L: [312, 200] })]);
  def("kneehug", 3, [P({ t: 90, a: [300, 340], A: [300, 340], l: [20, 260], L: [20, 260] }), P({ t: 86, a: [310, 345], A: [310, 345], l: [40, 250], L: [40, 250] })]);
  def("supinetwist", 5, [P({ t: 90, a: [92, 92], A: [92, 92], l: [320, 210], L: [320, 210] }), P({ t: 90, a: [92, 92], A: [92, 92], l: [285, 195], L: [295, 200] })]);
  def("legsup", 4, [P({ t: 90, a: [270, 270], A: [270, 270], l: [0, 0], L: [0, 0] }), P({ t: 90, a: [270, 270], A: [270, 270], l: [355, 355], L: [355, 355] })]);
  F.butterfly = F.k_butterfly;
  return F;
})();

/** Нарисовать фигурку упражнения id в прямоугольнике (x, y, w, h) в момент времени t (сек). false — фигурки нет. */
function drawFigure(ctx, id, t, x, y, w, h, color, far) {
  const f = FIG[id]; if (!f) return false;
  const n = f.frames.length, ph = ((t / f.period) % 1 + 1) % 1 * n, i = Math.floor(ph), k = (1 - Math.cos((ph - i) * Math.PI)) / 2;
  const A = f.frames[i], B = f.frames[(i + 1) % n];
  const mixA = (p, q) => { let d = ((q - p) % 360 + 540) % 360 - 180; return p + d * k; };
  const mix = (p, q) => (p || 0) + ((q || 0) - (p || 0)) * k;
  const pose = { t: mixA(A.t, B.t), a: [mixA(A.a[0], B.a[0]), mixA(A.a[1], B.a[1])], A: [mixA(A.A[0], B.A[0]), mixA(A.A[1], B.A[1])],
    l: [mixA(A.l[0], B.l[0]), mixA(A.l[1], B.l[1])], L: [mixA(A.L[0], B.L[0]), mixA(A.L[1], B.L[1])],
    lift: mix(A.lift, B.lift), bend: mix(A.bend, B.bend), head: mix(A.head, B.head) };
  const S = Object.assign({ torso: .32, neck: .045, head: .075, up: .16, fore: .15, thigh: .22, shin: .22 }, f.S);
  const dir = (a) => [Math.sin(a * Math.PI / 180), -Math.cos(a * Math.PI / 180)];
  const add = (p, a, len) => { const d = dir(a); return [p[0] + d[0] * len, p[1] + d[1] * len]; };
  const pts = (q) => {
    const hip = [0, 0], neck = add(hip, q.t, S.torso), sh = add(hip, q.t, S.torso * .92), head = add(neck, q.t + (q.head || 0), S.neck + S.head);
    const limb = (from, ang, l1, l2) => { const m = add(from, ang[0], l1); return [from, m, add(m, ang[1], l2)]; };
    return { hip, neck, head, a: limb(sh, q.a, S.up, S.fore), A: limb(sh, q.A, S.up, S.fore), l: limb(hip, q.l, S.thigh, S.shin), L: limb(hip, q.L, S.thigh, S.shin) };
  };
  // центр по всем кадрам (чтобы фигурка не прыгала), низ — по текущей позе
  if (!f.box) {
    let x0 = Infinity, x1 = -Infinity;
    f.frames.forEach((fr) => { const p = pts(fr); [p.hip, p.head, ...p.a, ...p.A, ...p.l, ...p.L].forEach((q) => { x0 = Math.min(x0, q[0] - S.head); x1 = Math.max(x1, q[0] + S.head); }); });
    f.box = { cx: (x0 + x1) / 2, w: x1 - x0 };
  }
  const p = pts(pose), all = [p.hip, ...p.a, ...p.A, ...p.l, ...p.L, [p.head[0], p.head[1] + S.head]];
  const bottom = Math.max(...all.map((q) => q[1]));
  const sc = Math.min(h / 1.12, w / (f.box.w + .1));
  const gy = y + h - h * .04, ox = x + w / 2 - f.box.cx * sc, oy = gy - (bottom + (pose.lift || 0)) * sc;
  const X = (q) => ox + q[0] * sc, Y = (q) => oy + q[1] * sc;
  ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
  // пол и опора
  ctx.strokeStyle = far; ctx.lineWidth = Math.max(2, sc * .012);
  ctx.beginPath(); ctx.moveTo(x + w * .08, gy); ctx.lineTo(x + w * .92, gy); ctx.stroke();
  if (f.prop === "chair") { const sx = X(p.hip), sy = Y(p.hip) + sc * .04, half = sc * .14; ctx.lineWidth = Math.max(3, sc * .02);
    ctx.beginPath(); ctx.moveTo(sx - half, gy); ctx.lineTo(sx - half, sy); ctx.lineTo(sx + half, sy); ctx.lineTo(sx + half, gy);
    ctx.moveTo(sx - half, sy); ctx.lineTo(sx - half, sy - sc * .32); ctx.stroke(); }
  if (f.prop === "wall") { const wx = X(p.hip) - sc * .06; ctx.lineWidth = Math.max(3, sc * .02); ctx.beginPath(); ctx.moveTo(wx, gy); ctx.lineTo(wx, gy - sc * 1); ctx.stroke(); }
  const lw = Math.max(4, sc * .055);
  const line = (q, c, wd) => { ctx.strokeStyle = c; ctx.lineWidth = wd; ctx.beginPath(); ctx.moveTo(X(q[0]), Y(q[0])); for (let j = 1; j < q.length; j++) ctx.lineTo(X(q[j]), Y(q[j])); ctx.stroke(); };
  const back = f.front ? color : far;
  line(p.A, back, lw * .9); line(p.L, back, lw * .9);
  // корпус (с изгибом спины)
  ctx.strokeStyle = color; ctx.lineWidth = lw * 1.15; ctx.beginPath(); ctx.moveTo(X(p.hip), Y(p.hip));
  if (pose.bend) { const mx = (p.hip[0] + p.neck[0]) / 2, my = (p.hip[1] + p.neck[1]) / 2, d = dir(pose.t - 90); ctx.quadraticCurveTo(X([mx + d[0] * pose.bend * 2, 0]), Y([0, my + d[1] * pose.bend * 2]), X(p.neck), Y(p.neck)); }
  else ctx.lineTo(X(p.neck), Y(p.neck));
  ctx.stroke();
  line(p.l, color, lw); line(p.a, color, lw);
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(X(p.head), Y(p.head), S.head * sc, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  return true;
}
const hasFigure = (id) => !!FIG[id];
