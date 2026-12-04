/* BauWunder — рисунки (SVG). Всё нарисовано здесь: без фото, без брендов, одинаково на всех телефонах. */
(function () {
  const S = (vb, body, cls) => `<svg viewBox="${vb}" class="${cls || "ic"}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;
  const sh = `<ellipse cx="50" cy="92" rx="30" ry="5" fill="#0001"/>`;

  // ---------- 12 предметов строительного магазина ----------
  const ITEM = {
    hammer: sh + `<rect x="45" y="30" width="11" height="58" rx="5" fill="#C98B4E"/><rect x="45" y="30" width="5" height="58" rx="2.5" fill="#E0A869"/>
      <path d="M22 18h50a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6H22c-6 0-10-5-10-11s4-11 10-11z" fill="#8C96A8"/><path d="M22 18h50a6 6 0 0 1 6 6v3H12c0-5 4-9 10-9z" fill="#B6C0D0"/><rect x="78" y="22" width="10" height="14" rx="3" fill="#6E7788"/>`,
    screwdriver: sh + `<rect x="47" y="8" width="6" height="40" rx="2" fill="#AEB7C6"/><path d="M47 8h6l-1 -4h-4z" fill="#6E7788"/>
      <rect x="38" y="46" width="24" height="42" rx="11" fill="#FF6B6B"/><rect x="42" y="50" width="5" height="34" rx="2.5" fill="#FF9B9B"/><rect x="38" y="58" width="24" height="5" fill="#D94C4C"/>`,
    nails: sh + [[30, 0], [50, 6], [70, -4]].map(([x, r]) => `<g transform="rotate(${r} ${x} 50)"><rect x="${x - 3}" y="24" width="6" height="56" fill="#AEB7C6"/><path d="M${x - 3} 80l3 10 3-10z" fill="#8C96A8"/><rect x="${x - 10}" y="18" width="20" height="7" rx="3" fill="#6E7788"/></g>`).join(""),
    paint: sh + `<path d="M22 34h56l-6 54H28z" fill="#4D96FF"/><path d="M22 34h56l-1 9H23z" fill="#2F6FCC"/><ellipse cx="50" cy="34" rx="28" ry="8" fill="#FFC93C"/><ellipse cx="50" cy="34" rx="22" ry="5" fill="#FFB000"/>
      <path d="M30 40c0 8 6 8 6 0" fill="#FFC93C"/><path d="M60 40c0 12 7 12 7 0" fill="#FFC93C"/><path d="M28 30c0-26 44-26 44 0" fill="none" stroke="#6E7788" stroke-width="4"/>`,
    brush: sh + `<rect x="44" y="6" width="12" height="44" rx="6" fill="#C98B4E"/><rect x="40" y="48" width="20" height="12" rx="2" fill="#AEB7C6"/>
      <path d="M38 60h24l2 26c-8 4-20 4-28 0z" fill="#FF9F45"/><path d="M42 62v22M50 62v24M58 62v22" stroke="#D97B1F" stroke-width="2"/>`,
    board: sh + `<g transform="rotate(-14 50 55)"><rect x="8" y="40" width="84" height="26" rx="4" fill="#E0A869"/><rect x="8" y="40" width="84" height="6" rx="3" fill="#F0C48E"/>
      <path d="M16 54c14-4 24 4 40 0s22-2 30 2M22 60c10-2 18 2 26 0" stroke="#B57A3E" stroke-width="2" fill="none"/><ellipse cx="66" cy="54" rx="4" ry="2.5" fill="#B57A3E"/></g>`,
    screws: sh + [[35, -8], [63, 8]].map(([x, r]) => `<g transform="rotate(${r} ${x} 50)"><path d="M${x - 5} 32h10v40l-5 14-5-14z" fill="#AEB7C6"/>${[38, 46, 54, 62, 70].map(y => `<path d="M${x - 6} ${y}l12 4" stroke="#6E7788" stroke-width="2.5"/>`).join("")}
      <ellipse cx="${x}" cy="28" rx="13" ry="6" fill="#8C96A8"/><path d="M${x - 6} 27h12" stroke="#4E5666" stroke-width="2.5"/></g>`).join(""),
    wrench: sh + `<g transform="rotate(-35 50 50)"><rect x="44" y="26" width="12" height="62" rx="6" fill="#8C96A8"/><rect x="46" y="30" width="4" height="54" rx="2" fill="#C3CBD8"/>
      <path d="M32 6a18 18 0 1 0 36 0l-8 0v12h-20v-12z" fill="#8C96A8"/><path d="M36 9a14 14 0 0 0 4 13" stroke="#C3CBD8" stroke-width="3" fill="none"/></g>`,
    ruler: sh + `<g transform="rotate(-20 50 50)"><rect x="6" y="38" width="88" height="22" rx="4" fill="#FFC93C"/><rect x="6" y="38" width="88" height="5" rx="2" fill="#FFE08A"/>
      ${Array.from({ length: 11 }, (_, i) => `<rect x="${12 + i * 7.6}" y="38" width="2" height="${i % 2 ? 7 : 12}" fill="#8A6A00"/>`).join("")}</g>`,
    wheel: sh + `<circle cx="50" cy="50" r="40" fill="#3B3F4A"/><circle cx="50" cy="50" r="28" fill="#C3CBD8"/><circle cx="50" cy="50" r="22" fill="#E6EAF1"/>
      ${[0, 60, 120].map(a => `<rect x="47" y="28" width="6" height="44" rx="3" fill="#8C96A8" transform="rotate(${a} 50 50)"/>`).join("")}<circle cx="50" cy="50" r="7" fill="#6E7788"/><path d="M20 34a34 34 0 0 1 18-18" stroke="#5A5F6C" stroke-width="5" fill="none" stroke-linecap="round"/>`,
    propeller: sh + `<path d="M50 50C38 40 36 8 50 6s12 34 0 44z" fill="#E0A869"/><path d="M50 50c12 10 14 42 0 44s-12-34 0-44z" fill="#C98B4E"/>
      <circle cx="50" cy="50" r="10" fill="#FF6B6B"/><circle cx="47" cy="47" r="3" fill="#FFB4B4"/>`,
    wing: sh + `<path d="M8 60C20 42 60 34 92 40c2 6 0 12-4 14C60 62 30 66 8 60z" fill="#4D96FF"/><path d="M8 60C20 42 60 34 92 40l-1 5C60 40 26 48 12 58z" fill="#8CBBFF"/>
      <circle cx="62" cy="50" r="6" fill="#fff"/><circle cx="62" cy="50" r="3" fill="#FF6B6B"/>`,
  };
  // ---------- детали самолёта для каталога (TASK-019) ----------
  ITEM.fuselage = sh + `<path d="M8 50c0-12 10-18 26-18h40c12 0 18 8 18 18s-6 18-18 18H34C18 68 8 62 8 50z" fill="#FFC93C"/><path d="M14 44c4-8 12-10 20-10h40c8 0 13 4 15 9z" fill="#FFE08A"/>
    ${[38, 52, 66].map(x => `<circle cx="${x}" cy="48" r="5" fill="#BFE3FF" stroke="#2F6FCC" stroke-width="2"/>`).join("")}`;
  ITEM.tail = sh + `<path d="M24 80V30c0-6 4-10 10-10h6l26 44v16z" fill="#FF6B6B"/><path d="M34 20h6l26 44h-8L34 26z" fill="#FF9B9B"/><rect x="10" y="70" width="80" height="12" rx="6" fill="#D94C4C"/>`;
  ITEM.gear = sh + `<rect x="30" y="14" width="40" height="10" rx="4" fill="#8C96A8"/><path d="M38 24l-8 40M62 24l8 40" stroke="#6E7788" stroke-width="7" stroke-linecap="round"/>
    <circle cx="30" cy="70" r="16" fill="#3B3F4A"/><circle cx="30" cy="70" r="7" fill="#C3CBD8"/><circle cx="70" cy="70" r="16" fill="#3B3F4A"/><circle cx="70" cy="70" r="7" fill="#C3CBD8"/>`;
  ITEM.wheels = sh + `<circle cx="30" cy="58" r="22" fill="#3B3F4A"/><circle cx="30" cy="58" r="10" fill="#C3CBD8"/><circle cx="72" cy="58" r="22" fill="#3B3F4A"/><circle cx="72" cy="58" r="10" fill="#C3CBD8"/>`;
  ITEM.cockpit = sh + `<path d="M14 76c0-30 16-50 40-50s32 22 32 50z" fill="#8FD3FF"/><path d="M24 70c2-22 14-36 30-36" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" opacity=".8"/><rect x="10" y="74" width="80" height="10" rx="5" fill="#2F6FCC"/>`;
  ITEM.windows = sh + [24, 50, 76].map(x => `<circle cx="${x}" cy="50" r="14" fill="#BFE3FF" stroke="#2F6FCC" stroke-width="5"/><path d="M${x - 6} ${45}a8 8 0 0 1 8-6" stroke="#fff" stroke-width="3" fill="none"/>`).join("");

  // ---------- самолёт сбоку для сборки: система координат 400×200, нос вправо ----------
  // box — где стоит деталь; рисунок детали задан в общих координатах, поэтому деталь «встаёт» ровно в свой контур.
  const PLANE = {
    tail: { box: [40, 22, 70, 74], z: 2, draw: (c) => `<path d="M48 96L58 28c1-5 5-6 9-6h10c4 0 6 3 5 6L92 96z" fill="${c.b}"/><path d="M62 28c1-4 4-6 8-6h7l-11 70h-8z" fill="#ffffff55"/><rect x="40" y="82" width="68" height="14" rx="7" fill="${c.b}"/>` },
    fuselage: { box: [58, 70, 284, 62], z: 3, draw: (c) => `<path d="M60 92c10-14 40-20 80-20h150c26 0 48 12 50 29s-22 29-50 29H140c-40 0-70-6-80-20z" fill="${c.a}"/><path d="M78 86c18-9 42-12 62-12h150c18 0 34 6 42 16H82z" fill="#ffffff55"/>
      ${[150, 178, 206, 234, 262].map(x => `<circle cx="${x}" cy="98" r="8" fill="#BFE3FF" stroke="#2F6FCC" stroke-width="3"/>`).join("")}<path d="M300 76v50" stroke="#0002" stroke-width="3"/>` },
    cockpit: { box: [236, 40, 74, 40], z: 4, draw: () => `<path d="M238 80c6-26 24-40 44-40 16 0 26 12 28 40z" fill="#8FD3FF" stroke="#2F6FCC" stroke-width="3"/><path d="M252 74c4-14 14-24 28-26" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" opacity=".8"/>` },
    wings: { box: [140, 96, 136, 34], z: 5, draw: (c) => `<path d="M142 110c20-12 80-16 132-10 4 6 2 14-4 18-40 12-100 14-128 6z" fill="${c.b}"/><path d="M142 110c20-12 80-16 132-10l-1 5c-50-4-104 0-128 9z" fill="#ffffff66"/>` },
    propeller: { box: [338, 40, 40, 120], z: 6, draw: () => `<path d="M356 100c-8-12-10-56 2-58s10 46-2 58z" fill="#E0A869"/><path d="M356 100c8 12 10 56-2 58s-10-46 2-58z" fill="#C98B4E"/><circle cx="358" cy="100" r="14" fill="#FF6B6B"/><circle cx="354" cy="96" r="4" fill="#FFB4B4"/>` },
    gear: { box: [196, 124, 84, 68], z: 1, draw: () => `<path d="M218 126l-6 40M262 126l6 40" stroke="#6E7788" stroke-width="8" stroke-linecap="round"/><circle cx="212" cy="174" r="16" fill="#3B3F4A"/><circle cx="212" cy="174" r="7" fill="#C3CBD8"/><circle cx="266" cy="174" r="16" fill="#3B3F4A"/><circle cx="266" cy="174" r="7" fill="#C3CBD8"/>` },
  };
  const PAINT = [{ a: "#FFC93C", b: "#FF6B6B", n: "Gelb" }, { a: "#FF6B6B", b: "#4D96FF", n: "Rot" }, { a: "#4D96FF", b: "#FFC93C", n: "Blau" }, { a: "#5CC98A", b: "#FF9F45", n: "Grün" }, { a: "#B983FF", b: "#FFC93C", n: "Lila" }];
  function planePart(id, colorIdx, cls) {
    const p = PLANE[id], [x, y, w, h] = p.box;
    return `<svg viewBox="${x} ${y} ${w} ${h}" class="${cls || ""}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">${p.draw(PAINT[colorIdx || 0])}</svg>`;
  }
  function planeWhole(colorIdx, cls) {
    const order = Object.keys(PLANE).sort((a, b) => PLANE[a].z - PLANE[b].z);
    return `<svg viewBox="30 18 356 178" class="${cls || "ic"}" xmlns="http://www.w3.org/2000/svg">${order.map(k => PLANE[k].draw(PAINT[colorIdx || 0])).join("")}</svg>`;
  }

  // ---------- лиса Fini ----------
  const FOX = S("0 0 120 120", `<ellipse cx="60" cy="112" rx="34" ry="6" fill="#0002"/>
    <path d="M86 92c22-4 30-24 22-40-4 14-14 22-28 24z" fill="#F08A24"/><path d="M104 58c4 8 2 18-6 24-2-8 0-16 6-24z" fill="#fff"/>
    <ellipse cx="58" cy="88" rx="26" ry="22" fill="#F08A24"/><ellipse cx="58" cy="94" rx="15" ry="14" fill="#FFF3E0"/>
    <path d="M28 20l12 30-20 4z" fill="#F08A24"/><path d="M30 28l7 18-11 2z" fill="#3B2A20"/><path d="M90 20l-12 30 20 4z" fill="#F08A24"/><path d="M88 28l-7 18 11 2z" fill="#3B2A20"/>
    <path d="M22 52c0-18 16-28 38-28s38 10 38 28c0 16-18 30-38 30S22 68 22 52z" fill="#F08A24"/>
    <path d="M60 82c-12 0-26-6-30-20 8 4 18 2 30 2s22 2 30-2c-4 14-18 20-30 20z" fill="#FFF3E0"/>
    <ellipse cx="46" cy="52" rx="5" ry="6" fill="#2B2B3A"/><ellipse cx="74" cy="52" rx="5" ry="6" fill="#2B2B3A"/><circle cx="47.5" cy="50" r="1.8" fill="#fff"/><circle cx="75.5" cy="50" r="1.8" fill="#fff"/>
    <ellipse cx="60" cy="64" rx="6" ry="4.5" fill="#2B2B3A"/><path d="M53 70q7 6 14 0" stroke="#2B2B3A" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    <ellipse cx="38" cy="62" rx="5" ry="3" fill="#FF9B9B" opacity=".7"/><ellipse cx="82" cy="62" rx="5" ry="3" fill="#FF9B9B" opacity=".7"/>
    <path d="M30 30c8-10 20-14 30-14s22 4 30 14l-4 4c-8-6-16-9-26-9s-18 3-26 9z" fill="#FFC93C"/><rect x="54" y="14" width="12" height="6" rx="3" fill="#F4A62A"/>`, "fox");

  const STAR = (on) => `<svg viewBox="0 0 24 24" class="${on ? "on" : ""}"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5L2.5 9.3l6.6-.8z" fill="${on ? "#FFC93C" : "#E3DED3"}" stroke="${on ? "#E39B00" : "#CFC8BA"}" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
  const LOCK = `<svg viewBox="0 0 48 48"><rect x="8" y="20" width="32" height="24" rx="6" fill="#F4A62A"/><path d="M15 20v-6a9 9 0 0 1 18 0v6" stroke="#8C96A8" stroke-width="5" fill="none"/><circle cx="24" cy="31" r="4" fill="#7A4E00"/><rect x="22.5" y="31" width="3" height="7" rx="1.5" fill="#7A4E00"/></svg>`;

  // ---------- места на карте ----------
  const PLACE = {
    shop: S("0 0 100 100", `<rect x="10" y="38" width="80" height="50" rx="4" fill="#FFF1DA"/><path d="M6 40l8-22h72l8 22z" fill="#F4A62A"/>
      ${[0, 1, 2, 3, 4, 5, 6].map(i => `<path d="M${6 + i * 12.6} 40a6.3 6.3 0 0 0 12.6 0" fill="${i % 2 ? "#fff" : "#F4A62A"}"/>`).join("")}
      <rect x="40" y="58" width="20" height="30" rx="2" fill="#C98B4E"/><rect x="16" y="54" width="18" height="16" rx="2" fill="#BFE3FF"/><rect x="66" y="54" width="18" height="16" rx="2" fill="#BFE3FF"/>
      <g transform="translate(40 4) scale(.2)">${ITEM.hammer}</g>`, "main"),
    site: S("0 0 100 100", `<rect x="6" y="80" width="88" height="10" rx="3" fill="#C98B4E"/><rect x="26" y="14" width="7" height="66" fill="#FFC93C"/>
      ${[20, 34, 48, 62].map(y => `<path d="M26 ${y}l7 10M33 ${y}l-7 10" stroke="#E39B00" stroke-width="1.5"/>`).join("")}
      <rect x="10" y="12" width="78" height="6" fill="#FFC93C"/><rect x="12" y="18" width="12" height="10" fill="#6E7788"/><path d="M76 18v24" stroke="#3B3F4A" stroke-width="1.5"/>
      <path d="M72 42h8v4h-8z" fill="#8C96A8"/><rect x="58" y="60" width="30" height="20" rx="2" fill="#FF9F45"/><rect x="62" y="64" width="9" height="8" fill="#BFE3FF"/><rect x="75" y="64" width="9" height="8" fill="#BFE3FF"/>
      <path d="M40 80l6-14h8l6 14z" fill="#FF6B6B"/>`, "main"),
    museum: S("0 0 100 100", `<path d="M8 34L50 10l42 24z" fill="#B983FF"/><rect x="10" y="34" width="80" height="6" fill="#9C66E6"/>
      ${[16, 32, 48, 64, 80].map(x => `<rect x="${x - 1}" y="42" width="8" height="38" rx="2" fill="#F3EEFA"/>`).join("")}
      <rect x="6" y="80" width="88" height="10" rx="2" fill="#9C66E6"/><circle cx="50" cy="26" r="6" fill="#FFC93C"/>`, "main"),
  };
  const MAPBG = `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <rect width="400" height="300" fill="#9ED58B"/><path d="M0 230c60-30 120 20 200-10s140-20 200 0v80H0z" fill="#8CC97A"/>
    <path d="M60 210C120 160 170 230 210 160S320 110 330 80" stroke="#F3E2BE" stroke-width="22" fill="none" stroke-linecap="round" stroke-dasharray="1 0"/>
    <path d="M60 210C120 160 170 230 210 160S320 110 330 80" stroke="#E9D3A4" stroke-width="3" fill="none" stroke-dasharray="10 12"/>
    ${[[30, 40], [120, 30], [370, 190], [260, 260], [20, 140], [360, 30], [180, 90]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="16" fill="#5DAE5A"/><circle cx="${x - 6}" cy="${y - 5}" r="9" fill="#77C26F"/><rect x="${x - 2}" y="${y + 12}" width="4" height="10" fill="#8A5A2B"/>`).join("")}
    <ellipse cx="300" cy="230" rx="40" ry="16" fill="#7CC4F2"/><ellipse cx="290" cy="226" rx="14" ry="4" fill="#BFE3FF"/></svg>`;

  // ---------- музей: экспонаты и что в них «сломано» ----------
  const EXH = {
    gears: (ok, spin) => `<g class="${spin ? "spin" : ""}" style="transform-origin:38px 46px">${gearPath(38, 46, 22, "#FF9F45")}</g>${ok ? `<g class="${spin ? "spin" : ""}" style="transform-origin:68px 64px;animation-direction:reverse">${gearPath(68, 64, 16, "#4D96FF")}</g>` : `<circle cx="68" cy="64" r="17" fill="none" stroke="#0004" stroke-width="2.5" stroke-dasharray="5 4"/>`}`,
    clock: (ok, spin) => `<circle cx="50" cy="52" r="34" fill="#fff" stroke="#FF6B6B" stroke-width="7"/>${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => `<rect x="49" y="22" width="2" height="${i % 3 ? 4 : 8}" fill="#2B2B3A" transform="rotate(${i * 30} 50 52)"/>`).join("")}
      <circle cx="28" cy="16" r="9" fill="#FFC93C"/><circle cx="72" cy="16" r="9" fill="#FFC93C"/>
      ${ok ? `<g class="${spin ? "spin" : ""}" style="transform-origin:50px 52px"><rect x="48" y="30" width="4" height="24" rx="2" fill="#2B2B3A"/><rect x="48" y="40" width="4" height="14" rx="2" fill="#4D96FF" transform="rotate(100 50 52)"/></g>` : `<circle cx="50" cy="52" r="12" fill="none" stroke="#0004" stroke-width="2.5" stroke-dasharray="5 4"/>`}<circle cx="50" cy="52" r="4" fill="#2B2B3A"/>`,
    bike: (ok, spin) => `<g class="${spin ? "spin" : ""}" style="transform-origin:26px 64px">${wheelPath(26, 64, 16)}</g>${ok ? `<g class="${spin ? "spin" : ""}" style="transform-origin:74px 64px">${wheelPath(74, 64, 16)}</g>` : `<circle cx="74" cy="64" r="17" fill="none" stroke="#0004" stroke-width="2.5" stroke-dasharray="5 4"/>`}
      <path d="M26 64l16-26h26l6 26M42 38l8 26 18-26M50 64H26" stroke="#5CC98A" stroke-width="5" fill="none" stroke-linejoin="round"/><path d="M38 32h10M66 30l4-6h8" stroke="#3B3F4A" stroke-width="5" stroke-linecap="round"/>`,
    lamp: (ok, spin) => `<rect x="40" y="76" width="20" height="10" rx="3" fill="#8C96A8"/><rect x="28" y="86" width="44" height="6" rx="3" fill="#6E7788"/><path d="M50 76V58" stroke="#6E7788" stroke-width="4"/><rect x="42" y="50" width="16" height="10" rx="2" fill="#AEB7C6"/>
      ${ok ? `<g class="${spin ? "lit" : ""}"><path d="M50 12c-14 0-22 10-22 20 0 8 6 12 9 18h26c3-6 9-10 9-18 0-10-8-20-22-20z" fill="${spin ? "#FFE36E" : "#F4F1E6"}" stroke="#E3C200" stroke-width="2"/><path d="M44 46c0-8 2-12 6-16 4 4 6 8 6 16" stroke="#C99A00" stroke-width="2" fill="none"/></g>` : `<path d="M50 12c-14 0-22 10-22 20 0 8 6 12 9 18h26c3-6 9-10 9-18 0-10-8-20-22-20z" fill="none" stroke="#0004" stroke-width="2.5" stroke-dasharray="5 4"/>`}`,
    windmill: (ok, spin) => `<path d="M44 40h12l6 52H38z" fill="#fff" stroke="#C9C2D8" stroke-width="2"/><path d="M42 40l8-10 8 10z" fill="#FF6B6B"/><rect x="46" y="76" width="8" height="16" rx="3" fill="#C98B4E"/>
      ${ok ? `<g class="${spin ? "spin" : ""}" style="transform-origin:50px 34px">${[0, 90, 180, 270].map(a => `<path d="M48 34L46 10h8l-2 24z" fill="#B983FF" transform="rotate(${a} 50 34)"/>`).join("")}</g>` : `<circle cx="50" cy="34" r="25" fill="none" stroke="#0004" stroke-width="2.5" stroke-dasharray="5 4"/>`}<circle cx="50" cy="34" r="4" fill="#FFC93C"/>`,
    car: (ok, spin) => `<path d="M30 52l8-16h24l10 16z" fill="#FF8E8E"/><path d="M40 38h9v13h-15zM52 38h9l7 13H52z" fill="#BFE3FF"/><rect x="12" y="50" width="76" height="22" rx="9" fill="#FF6B6B"/><circle cx="84" cy="58" r="3" fill="#FFE36E"/>
      <g class="${spin ? "spin" : ""}" style="transform-origin:70px 74px">${carWheel(70, 74)}</g>${ok ? `<g class="${spin ? "spin" : ""}" style="transform-origin:30px 74px">${carWheel(30, 74)}</g>` : `<circle cx="30" cy="74" r="11" fill="none" stroke="#0004" stroke-width="2.5" stroke-dasharray="5 4"/>`}`,
    plane: (ok, spin, color) => {
      const P = PAINT[color || 0];
      return `<g transform="translate(2 22) scale(.24)">${["gear", "tail", "fuselage", "cockpit", "wings"].map(k => PLANE[k].draw(P)).join("")}</g>` +
        (ok ? `<g class="${spin ? "spin" : ""}" style="transform-origin:87.9px 46px"><g transform="translate(2 22) scale(.24)">${PLANE.propeller.draw(P)}</g></g>` : `<ellipse cx="88" cy="46" rx="6" ry="15" fill="none" stroke="#0004" stroke-width="2.5" stroke-dasharray="5 4"/>`);
    },
  };
  function gearPath(cx, cy, r, c) {
    let d = ""; const n = 8;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; d += `<rect x="${cx - r * .18}" y="${cy - r - r * .28}" width="${r * .36}" height="${r * .5}" rx="2" fill="${c}" transform="rotate(${a * 180 / Math.PI} ${cx} ${cy})"/>`; }
    return d + `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c}"/><circle cx="${cx}" cy="${cy}" r="${r * .35}" fill="#fff"/>`;
  }
  function carWheel(cx, cy) { return `<circle cx="${cx}" cy="${cy}" r="10" fill="#2B2B3A"/><circle cx="${cx}" cy="${cy}" r="4.5" fill="#C3CBD8"/><rect x="${cx - .8}" y="${cy - 4.5}" width="1.6" height="9" fill="#6E7788"/>`; }
  function wheelPath(cx, cy, r) {
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#3B3F4A" stroke-width="5"/>${[0, 45, 90, 135].map(a => `<rect x="${cx - .8}" y="${cy - r}" width="1.6" height="${r * 2}" fill="#8C96A8" transform="rotate(${a} ${cx} ${cy})"/>`).join("")}<circle cx="${cx}" cy="${cy}" r="3" fill="#6E7788"/>`;
  }
  // детали для ремонта: что подходит и что нет (картинки 100×100)
  const FIX = {
    gear: S("0 0 100 100", gearPath(50, 50, 30, "#4D96FF")),
    hands: S("0 0 100 100", `<circle cx="50" cy="50" r="30" fill="#F6F1E7"/><rect x="47" y="20" width="6" height="34" rx="3" fill="#2B2B3A"/><rect x="47" y="34" width="6" height="20" rx="3" fill="#4D96FF" transform="rotate(100 50 50)"/><circle cx="50" cy="50" r="5" fill="#2B2B3A"/>`),
    bikewheel: S("0 0 100 100", wheelPath(50, 50, 34).replace('stroke-width="5"', 'stroke-width="8"')),
    bulb: S("0 0 100 100", `<path d="M50 10c-18 0-28 12-28 26 0 10 8 16 11 24h34c3-8 11-14 11-24 0-14-10-26-28-26z" fill="#FFE36E" stroke="#E3C200" stroke-width="3"/><rect x="36" y="62" width="28" height="18" rx="4" fill="#AEB7C6"/><path d="M36 68h28M36 74h28" stroke="#6E7788" stroke-width="2"/>`),
    propeller: S("0 0 100 100", ITEM.propeller),
    blades: S("0 0 100 100", [0, 90, 180, 270].map(a => `<path d="M47 50L44 12h12l-3 38z" fill="#B983FF" transform="rotate(${a} 50 50)"/>`).join("") + `<circle cx="50" cy="50" r="7" fill="#FFC93C"/>`),
    carwheel: S("0 0 100 100", `<circle cx="50" cy="50" r="34" fill="#2B2B3A"/><circle cx="50" cy="50" r="15" fill="#C3CBD8"/>${[0, 60, 120].map(a => `<rect x="48" y="36" width="4" height="28" fill="#6E7788" transform="rotate(${a} 50 50)"/>`).join("")}`),
  };
  const EXHSVG = (id, ok, spin, color) => S("0 0 100 100", EXH[id](ok, spin, color));

  // ---------- аватар 2D (меню, карта; 3D — в three3d.js) ----------
  const SKIN = ["#FFE0C7", "#F5C9A0", "#D9A06B", "#A86B3C", "#6B4226"];
  const HAIR = ["#2B1D14", "#6B4226", "#C9803A", "#F2CF6B", "#E05A3A", "#8C96A8"];
  const OUTFIT = [{ c: "#FF6B6B" }, { c: "#4D96FF" }, { c: "#5CC98A" }, { c: "#FFC93C", bib: "#2F6FCC" }, { c: "#FF9F45", helmet: true }];
  function avatar2d(a, cls) {
    const s = SKIN[a.skin] || SKIN[0], h = HAIR[a.hair] || HAIR[0], o = OUTFIT[a.outfit] || OUTFIT[0];
    const hair = [
      `<path d="M26 44c0-16 10-26 24-26s24 10 24 26c-6-8-14-10-24-10s-18 2-24 10z" fill="${h}"/>`,
      `<path d="M24 70V42c0-16 12-26 26-26s26 10 26 26v28h-8V42c-6-6-12-8-18-8s-12 2-18 8v28z" fill="${h}"/>`,
      [[30, 30], [40, 22], [50, 19], [60, 22], [70, 30], [26, 40], [74, 40]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="${h}"/>`).join(""),
      `<path d="M26 44c0-16 10-26 24-26s24 10 24 26c-6-8-14-10-24-10s-18 2-24 10z" fill="${h}"/><circle cx="20" cy="46" r="8" fill="${h}"/><circle cx="80" cy="46" r="8" fill="${h}"/>`,
    ][a.style] || "";
    return S("0 0 100 100", `<ellipse cx="50" cy="96" rx="26" ry="4" fill="#0002"/><path d="M24 98c0-20 10-30 26-30s26 10 26 30z" fill="${o.c}"/>${o.bib ? `<path d="M36 98V76h28v22z" fill="${o.bib}"/><circle cx="40" cy="80" r="2" fill="#FFC93C"/><circle cx="60" cy="80" r="2" fill="#FFC93C"/>` : ""}
      ${a.style === 1 ? hair : ""}<circle cx="50" cy="46" r="24" fill="${s}"/>${a.style !== 1 ? hair : `<path d="M26 44c0-16 10-26 24-26s24 10 24 26c-6-8-14-10-24-10s-18 2-24 10z" fill="${h}"/>`}
      ${o.helmet ? `<path d="M24 38c0-16 12-24 26-24s26 8 26 24z" fill="#FFC93C"/><rect x="20" y="36" width="60" height="6" rx="3" fill="#E39B00"/>` : ""}
      <circle cx="41" cy="48" r="3.2" fill="#2B2B3A"/><circle cx="59" cy="48" r="3.2" fill="#2B2B3A"/><path d="M42 58q8 7 16 0" stroke="#2B2B3A" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <circle cx="35" cy="56" r="3.5" fill="#FF9B9B" opacity=".6"/><circle cx="65" cy="56" r="3.5" fill="#FF9B9B" opacity=".6"/>`, cls || "ic");
  }

  // ---------- картинки для сказок ----------
  const STORYPIC = { hammer: ITEM.hammer, plane: null, screws: ITEM.screws, board: ITEM.board, museum: null, paint: ITEM.paint, wheel: ITEM.wheel, brush: ITEM.brush };

  window.ART = {
    item: (id, cls) => S("0 0 100 100", ITEM[id] || "", cls), ITEM, PLANE, PAINT, planePart, planeWhole, FOX, STAR, LOCK, PLACE, MAPBG,
    exh: EXHSVG, FIX, SKIN, HAIR, OUTFIT, avatar2d, STORYPIC,
    storyPic: (id, color) => id === "plane" ? planeWhole(color) : id === "museum" ? PLACE.museum : id === "fox" ? FOX : S("0 0 100 100", ITEM[id] || ""),
  };
})();
