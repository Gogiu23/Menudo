import { type DecoCategory, d, bs, dot, sparkle } from "./parts";

/* Hojas y flores: hojas con nervio central y nervios laterales, a dos tonos (color + acento), pétalos con
   capas de tono, tallos curvos de pincel, capullos y bayas */

const f1 = (n: number) => n.toFixed(1);

// Hoja con nervios. Base en (x, y), apunta hacia `ang`; `fill` es el color de la hoja y `det` el de los nervios
// y la mitad sombreada. w: anchura relativa; bend: cuánto se curva la punta (relativo al largo)
const vleaf = (x: number, y: number, len: number, ang: number, fill: string, det: string, w = 0.3, bend = 0, veins = 4) => {
  const W = len * w, b = bend * len, L = len;
  const top = `C${f1(L * 0.28)} ${f1(-W * 1.05 + b * 0.15)} ${f1(L * 0.72)} ${f1(-W * 0.9 + b * 0.6)} ${f1(L)} ${f1(b)}`;
  const bot = `C${f1(L * 0.72)} ${f1(W * 0.85 + b * 0.6)} ${f1(L * 0.28)} ${f1(W + b * 0.15)} 0 0`;
  const botFwd = `C${f1(L * 0.28)} ${f1(W + b * 0.15)} ${f1(L * 0.72)} ${f1(W * 0.85 + b * 0.6)} ${f1(L)} ${f1(b)}`;
  const mid = (t: number): [number, number] => {
    const u = 1 - t;
    return [3 * u * u * t * L * 0.28 + 3 * u * t * t * L * 0.72 + t * t * t * L, 3 * u * u * t * b * 0.15 + 3 * u * t * t * b * 0.6 + t * t * t * b];
  };
  const hw = (t: number) => 3 * (1 - t) * (1 - t) * t * W + 3 * (1 - t) * t * t * W * 0.875;
  if (veins < 0) return `<path d="M0 0 ${top} ${bot}Z" fill="${fill}" transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(ang)})"/>`; // solo la silueta
  let v = "";
  for (let i = 1; i <= veins; i++) {
    const t = 0.12 + (0.72 * i) / (veins + 0.4);
    const [px, py] = mid(t);
    const t2 = Math.min(0.97, t + 0.13);
    const [qx, qy] = mid(t2);
    for (const s of [-1, 1]) {
      const ex = qx, ey = qy + s * hw(t2) * 0.72;
      v += `<path d="M${f1(px)} ${f1(py)} Q${f1((px + ex) / 2)} ${f1(py + s * hw(t) * 0.5)} ${f1(ex)} ${f1(ey)}" fill="none" stroke="${det}" stroke-width="${f1(Math.max(1, len * 0.014))}" stroke-linecap="round" opacity="0.75"/>`;
    }
  }
  return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(ang)})"><path d="M0 0 ${top} ${bot}Z" fill="${fill}"/>` +
    `<path d="M0 0 ${botFwd} C${f1(L * 0.72)} ${f1(b * 0.6)} ${f1(L * 0.28)} ${f1(b * 0.15)} 0 0Z" fill="${det}" opacity="0.28"/>` + v +
    bs(`M${f1(-L * 0.04)} 0 C${f1(L * 0.28)} ${f1(b * 0.15)} ${f1(L * 0.72)} ${f1(b * 0.6)} ${f1(L * 0.94)} ${f1(b * 0.92)}`, Math.max(1.6, len * 0.035), det, 1, 0.15, 0.9) +
    `<path d="M${f1(L * 0.2)} ${f1(-W * 0.55 + b * 0.05)} Q${f1(L * 0.45)} ${f1(-W * 0.82 + b * 0.3)} ${f1(L * 0.66)} ${f1(-W * 0.6 + b * 0.45)}" fill="none" stroke="#ffffff" stroke-width="${f1(Math.max(1, len * 0.02))}" stroke-linecap="round" opacity="0.22"/></g>`;
};

// Pétalo con la base en (0,0) apuntando hacia arriba; tip < 1 lo hace más redondo
const petalPath = (r: number, k: number, tip = 1) =>
  `M0 0 C${f1(-k * 1.25)} ${f1(-r * 0.28)} ${f1(-k * (1.3 - tip * 0.45))} ${f1(-r * (0.82 + (1 - tip) * 0.2))} 0 ${f1(-r)} C${f1(k * (1.3 - tip * 0.45))} ${f1(-r * (0.82 + (1 - tip) * 0.2))} ${f1(k * 1.25)} ${f1(-r * 0.28)} 0 0Z`;

// Flor con pétalos de fondo en el acento, pétalos delanteros con tono interior y nervio, y centro con estambres
const fancy = (cx: number, cy: number, r: number, n: number, c: string, a: string, rot = 0, kw = 0.36, tip = 0.6) => {
  const k = r * Math.min(kw, 2.4 / n);
  let s = "";
  for (let i = 0; i < n; i++) s += `<path d="${petalPath(r * 0.9, k * 1.05, tip)}" fill="${a}" transform="translate(${cx} ${cy}) rotate(${f1(rot + (360 / n) * (i + 0.5))})"/>`;
  for (let i = 0; i < n; i++) {
    s += `<g transform="translate(${cx} ${cy}) rotate(${f1(rot + (360 / n) * i)})"><path d="${petalPath(r, k, tip)}" fill="${c}"/>` +
      `<path d="${petalPath(r * 0.55, k * 0.62, 0.4)}" fill="${a}" opacity="0.45"/>` +
      `<path d="M0 ${f1(-r * 0.3)} L0 ${f1(-r * 0.78)}" fill="none" stroke="${a}" stroke-width="${f1(Math.max(1.2, r * 0.03))}" stroke-linecap="round" opacity="0.8"/>` +
      `<path d="M${f1(-k * 0.3)} ${f1(-r * 0.4)} Q${f1(-k * 0.5)} ${f1(-r * 0.6)} ${f1(-k * 0.35)} ${f1(-r * 0.7)} M${f1(k * 0.3)} ${f1(-r * 0.4)} Q${f1(k * 0.5)} ${f1(-r * 0.6)} ${f1(k * 0.35)} ${f1(-r * 0.7)}" fill="none" stroke="${a}" stroke-width="${f1(Math.max(1, r * 0.018))}" stroke-linecap="round" opacity="0.6"/></g>`;
  }
  s += dot(cx, cy, r * 0.27, a) + dot(cx, cy, r * 0.17, c);
  for (let i = 0; i < 9; i++) {
    const t = (i / 9) * Math.PI * 2 + rot;
    s += dot(+f1(cx + Math.cos(t) * r * 0.22), +f1(cy + Math.sin(t) * r * 0.22), +f1(r * 0.035), c);
  }
  return s + dot(cx, cy, r * 0.08, a) + dot(+f1(cx - r * 0.06), +f1(cy - r * 0.07), +f1(r * 0.04), "#ffffff");
};

// Baya con brillo
const berry = (x: number, y: number, r: number, c: string) =>
  dot(x, y, r, c) + `<path d="M${f1(x - r * 0.55)} ${f1(y - r * 0.1)} Q${f1(x - r * 0.5)} ${f1(y - r * 0.55)} ${f1(x - r * 0.1)} ${f1(y - r * 0.6)}" fill="none" stroke="#ffffff" stroke-width="${f1(r * 0.22)}" stroke-linecap="round" opacity="0.5"/>` + dot(+f1(x + r * 0.35), +f1(y + r * 0.35), +f1(r * 0.14), "#ffffff").replace("/>", ' opacity="0.25"/>');

// Capullo cerrado
const bud = (x: number, y: number, s: number, ang: number, c: string, a: string) =>
  `<g transform="translate(${x} ${y}) rotate(${ang})"><path d="M0 0 C${-s * 0.7} ${-s * 0.4} ${-s * 0.5} ${-s * 1.3} 0 ${-s * 1.6} C${s * 0.5} ${-s * 1.3} ${s * 0.7} ${-s * 0.4} 0 0Z" fill="${c}"/>` +
  `<path d="M${-s * 0.1} ${-s * 0.2} C${-s * 0.2} ${-s * 0.7} ${-s * 0.05} ${-s * 1.2} ${s * 0.12} ${-s * 1.45}" fill="none" stroke="${a}" stroke-width="${f1(Math.max(1, s * 0.08))}" stroke-linecap="round" opacity="0.8"/>` +
  `<path d="M0 ${s * 0.05} C${-s * 0.5} ${-s * 0.1} ${-s * 0.55} ${-s * 0.5} ${-s * 0.45} ${-s * 0.7} C${-s * 0.25} ${-s * 0.4} ${-s * 0.1} ${-s * 0.3} 0 ${-s * 0.3} C${s * 0.1} ${-s * 0.3} ${s * 0.25} ${-s * 0.4} ${s * 0.45} ${-s * 0.7} C${s * 0.55} ${-s * 0.5} ${s * 0.5} ${-s * 0.1} 0 ${s * 0.05}Z" fill="${a}"/></g>`;

// Puntos de un camino cúbico, para colocar hojas a lo largo de un tallo
const cub = (p: number[], t: number): [number, number, number] => {
  const u = 1 - t;
  const x = u * u * u * p[0] + 3 * u * u * t * p[2] + 3 * u * t * t * p[4] + t * t * t * p[6];
  const y = u * u * u * p[1] + 3 * u * u * t * p[3] + 3 * u * t * t * p[5] + t * t * t * p[7];
  const dx = 3 * u * u * (p[2] - p[0]) + 6 * u * t * (p[4] - p[2]) + 3 * t * t * (p[6] - p[4]);
  const dy = 3 * u * u * (p[3] - p[1]) + 6 * u * t * (p[5] - p[3]) + 3 * t * t * (p[7] - p[5]);
  return [x, y, (Math.atan2(dy, dx) * 180) / Math.PI];
};
const cubD = (p: number[]) => `M${p[0]} ${p[1]} C${p[2]} ${p[3]} ${p[4]} ${p[5]} ${p[6]} ${p[7]}`;

// Hoja con forma de corazón (trébol), apunta hacia arriba desde (0,0)
const heartLeaf = "M0 0 C-26 -14 -50 -40 -46 -66 C-42 -90 -10 -94 0 -70 C10 -94 42 -90 46 -66 C50 -40 26 -14 0 0Z";

export const botanic: DecoCategory = { id: "botanic", it: "Foglie e fiori", es: "Hojas y flores", items: [
    d("leaf-single", 300, 300, (c, a) =>
      `<g opacity="0.5">${vleaf(62, 270, 262, -50, a, a, 0.3, 0.06, -1)}</g>` +
      bs("M22 292 C34 282 44 272 56 258", 7, c, 0.5, 1) + vleaf(52, 262, 262, -50, c, a, 0.3, 0.06, 5) +
      vleaf(70, 250, 70, -110, a, c, 0.34, -0.1, 2) + sparkle(262, 168, 12, a) + dot(240, 196, 4, a) + dot(276, 132, 3, a)),
    d("branch", 500, 200, (c, a) => {
      const p = [16, 150, 160, 168, 330, 120, 480, 64];
      let s = bs(cubD(p), 7, c, 1, 0.2);
      for (let i = 1; i <= 7; i++) {
        const t = i / 8.2;
        const [x, y, ang] = cub(p, t);
        const L = 72 - i * 5;
        s += vleaf(x, y, L, ang - 52, i % 3 === 1 ? a : c, i % 3 === 1 ? c : a, 0.32, -0.08, 3) + vleaf(x + 6, y, L * 0.9, ang + 48, i % 3 === 2 ? a : c, i % 3 === 2 ? c : a, 0.32, 0.08, 3);
      }
      const [ex, ey, ea] = cub(p, 1);
      return s + vleaf(ex - 4, ey + 2, 34, ea - 6, c, a, 0.32, 0, 2) + bud(ex - 30, ey + 10, 13, ea + 60, a, c) + berry(430, 118, 6, a) + berry(446, 126, 5, a);
    }),
    d("flower-5", 300, 300, (c, a) => fancy(150, 150, 118, 5, c, a, -8, 0.4, 0.45) + sparkle(270, 36, 14, a) + sparkle(30, 264, 10, a)),
    d("daisy", 300, 300, (c, a) => {
      let s = "";
      for (let i = 0; i < 16; i++) s += `<path d="${petalPath(128, 13, 0.3)}" fill="${a}" transform="translate(150 150) rotate(${i * 22.5 + 11})"/>`;
      for (let i = 0; i < 16; i++) s += `<g transform="translate(150 150) rotate(${i * 22.5})"><path d="${petalPath(118, 13, 0.3)}" fill="${c}"/><path d="M0 -40 L0 -104" stroke="${a}" stroke-width="2.4" stroke-linecap="round" opacity="0.7"/></g>`;
      s += dot(150, 150, 42, a) + dot(150, 150, 30, c);
      for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 8 + ring * 6; i++) {
        const t = (i / (8 + ring * 6)) * Math.PI * 2 + ring;
        s += dot(+f1(150 + Math.cos(t) * (7 + ring * 9)), +f1(150 + Math.sin(t) * (7 + ring * 9)), 2.6, a);
      }
      return s + `<path d="M126 134 Q132 124 142 121" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.4"/>`;
    }),
    d("flowers-trio", 400, 340, (c, a) =>
      bs("M200 330 C196 260 160 200 112 140", 7, a, 1, 0.5) + bs("M200 330 C204 250 204 170 206 108", 7, a, 1, 0.5) + bs("M200 330 C214 268 250 214 294 172", 7, a, 1, 0.5) + bs("M201 290 C230 270 262 268 300 284", 5, a, 0.8, 0.3) +
      vleaf(198, 272, 92, -152, a, c, 0.26, 0.12, 3) + vleaf(204, 244, 84, -36, c, a, 0.26, -0.12, 3) + vleaf(203, 210, 60, -118, c, a, 0.28, 0.1, 2) +
      bud(300, 284, 16, 70, c, a) + berry(318, 262, 7, c) + berry(330, 276, 6, c) + berry(312, 248, 5, c) +
      fancy(112, 132, 56, 5, c, a, 10) + fancy(206, 92, 66, 6, c, a, 0, 0.36, 0.5) + fancy(294, 162, 46, 5, c, a, -14) +
      sparkle(50, 60, 12, a) + sparkle(358, 70, 10, a) + dot(80, 40, 4, a) + dot(340, 110, 3, a)),
    d("laurel", 400, 400, (c, a) => {
      let s = "";
      for (const side of [-1, 1]) {
        s += bs(side < 0 ? "M196 360 C110 350 46 270 52 150 C54 120 62 96 74 76" : "M204 360 C290 350 354 270 348 150 C346 120 338 96 326 76", 6, c, 1, 0.2);
        for (let i = 0; i < 9; i++) {
          const t = Math.PI / 2 + side * (0.12 + i * 0.21);
          const x = 200 + Math.cos(t) * 150, y = 205 + Math.sin(t) * 158;
          const tg = (Math.atan2(Math.cos(t) * 158, -Math.sin(t) * 150) * 180) / Math.PI + (side < 0 ? 180 : 0);
          const L = 62 - i * 2.4;
          s += vleaf(x, y, L, tg + side * 28 + (side < 0 ? 0 : 0) - (side < 0 ? 0 : 0), i % 2 ? a : c, i % 2 ? c : a, 0.3, -0.06 * side, 2) +
            vleaf(x, y, L * 0.85, tg - side * 34, i % 2 ? c : a, i % 2 ? a : c, 0.3, 0.06 * side, 2);
        }
      }
      return s + berry(176, 352, 8, a) + berry(164, 340, 6, a) + berry(224, 352, 8, a) + berry(236, 340, 6, a) +
        bs("M184 362 C192 368 208 368 216 362", 8, a, 0.8, 0.8) + bs("M196 366 C186 380 176 386 168 392", 5, a, 0.9, 0.2) + bs("M204 366 C214 380 224 386 232 392", 5, a, 0.9, 0.2);
    }),
    d("monstera", 320, 320, (c, a) => {
      const L = "M160 262 C130 290 60 286 32 232 C4 178 18 98 78 54 C116 26 156 18 180 22 C240 34 296 80 302 152 C308 222 266 278 214 286 C190 290 172 280 160 262Z";
      const mx = (y: number) => 160 + ((262 - y) / 240) * 18; // el nervio central
      const edges: [number, number][] = [[28, 214], [20, 156], [42, 100], [90, 50], [298, 196], [304, 136], [276, 80], [228, 40]];
      let m = `<rect width="320" height="320" fill="#fff"/>`, veins = "";
      edges.forEach(([x, y], i) => {
        const my = y + 34, xm = mx(my), dx = xm - x, dy = my - y, dl = Math.hypot(dx, dy);
        const px = x - (dx / dl) * 14, py = y - (dy / dl) * 14;
        const k = i % 4 === 3 ? 0.5 : 0.64;
        m += bs(`M${f1(px)} ${f1(py)} Q${f1(x + dx * 0.3)} ${f1(y + dy * 0.3 - 4)} ${f1(x + dx * k)} ${f1(y + dy * k)}`, 20, "#000", 1, 0.2);
        // nervio entre dos cortes y un agujero junto al nervio central
        const vy = y + 30, vx = x < 160 ? x + 4 : x - 4;
        if (i % 4 !== 3) {
          const ey = vy + 30, ex = vx + (x < 160 ? 6 : -6);
          veins += `<path d="M${f1(mx(ey + 36))} ${f1(ey + 36)} Q${f1((mx(ey + 36) + ex) / 2)} ${f1(ey + 24)} ${f1(ex)} ${f1(ey)}" fill="none" stroke="${a}" stroke-width="3" stroke-linecap="round" opacity="0.65"/>`;
          const hx = mx(y + 48) + (x < 160 ? -26 : 26), hy = y + 46;
          m += `<ellipse cx="${f1(hx)}" cy="${f1(hy)}" rx="11" ry="5.5" fill="#000" transform="rotate(${x < 160 ? 28 : -28} ${f1(hx)} ${f1(hy)})"/>`;
        }
      });
      return `<defs><mask id="deco-monstera-m" maskUnits="userSpaceOnUse" x="0" y="0" width="320" height="320">${m}</mask><clipPath id="deco-monstera-c"><path d="${L}"/></clipPath></defs>` +
        `<g transform="translate(9 8)"><g mask="url(#deco-monstera-m)"><path d="${L}" fill="${a}" opacity="0.6"/></g></g>` +
        `<g mask="url(#deco-monstera-m)"><path d="${L}" fill="${c}"/><path d="M160 262 C130 290 60 286 32 232 C4 178 18 98 78 54 C116 26 156 18 180 22 C172 120 166 200 160 262Z" fill="${a}" opacity="0.2"/><g clip-path="url(#deco-monstera-c)">${veins}</g>` +
        `<path d="M58 104 Q76 70 112 50" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" opacity="0.25"/></g>` +
        bs("M156 318 C158 290 159 276 161 258 C164 200 170 120 178 30", 7, a, 1, 0.15) + sparkle(282, 290, 12, a) + dot(300, 262, 4, a);
    }),
    d("sprig", 200, 400, (c, a) => {
      const p = [100, 392, 86, 290, 124, 160, 104, 30];
      let s = bs(cubD(p), 6, c, 1, 0.2);
      for (let i = 0; i < 8; i++) {
        const t = 0.12 + i * 0.105;
        const [x, y, ang] = cub(p, t);
        const L = 62 - i * 4.5;
        const side = i % 2 ? 1 : -1;
        s += vleaf(x, y, L, ang + side * 52, i % 3 === 2 ? a : c, i % 3 === 2 ? c : a, 0.3, -side * 0.12, 3);
      }
      const [ex, ey] = cub(p, 1);
      return s + bud(ex, ey + 4, 14, 6, a, c) + berry(142, 104, 6, a) + berry(150, 92, 4.5, a) + berry(64, 146, 5, a) + sparkle(160, 40, 9, a);
    }),
    d("tulip", 220, 320, (c, a) =>
      bs("M112 312 C110 250 116 200 110 158", 8, a, 1, 0.6) +
      `<path d="M112 312 C70 290 36 240 30 180 C62 210 90 250 112 300Z" fill="${a}"/><path d="M112 300 C80 270 52 236 36 192" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" opacity="0.5"/>` +
      `<path d="M110 312 C150 300 186 260 198 206 C168 230 136 262 112 296Z" fill="${c}" opacity="0.92"/><path d="M114 298 C140 278 170 248 190 216" fill="none" stroke="${a}" stroke-width="2.2" stroke-linecap="round" opacity="0.7"/>` +
      `<path d="M110 166 C70 162 50 120 58 58 C76 74 92 90 104 112Z" fill="${a}"/><path d="M110 166 C150 162 170 120 162 58 C144 74 128 90 116 112Z" fill="${a}"/>` +
      `<path d="M110 168 C74 166 62 120 74 64 C90 86 104 70 110 36 C116 70 130 86 146 64 C158 120 146 166 110 168Z" fill="${c}"/>` +
      `<path d="M110 160 C92 150 88 120 92 92 C100 104 106 100 110 82 C114 100 120 104 128 92 C132 120 128 150 110 160Z" fill="${a}" opacity="0.35"/>` +
      `<path d="M110 48 C108 90 108 130 110 160" fill="none" stroke="${a}" stroke-width="2.6" stroke-linecap="round" opacity="0.75"/><path d="M82 82 C80 110 86 140 98 156 M138 82 C140 110 134 140 122 156" fill="none" stroke="${a}" stroke-width="2" stroke-linecap="round" opacity="0.6"/>` +
      `<path d="M82 96 Q80 120 88 138" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.3"/>` + sparkle(178, 42, 11, a) + dot(160, 22, 3.5, a) + dot(40, 120, 4, a)),
    d("rose", 300, 300, (c, a) => {
      let s = vleaf(150, 150, 146, 196, a, c, 0.3, 0.08, 4) + vleaf(150, 150, 146, -18, a, c, 0.3, -0.08, 4) + vleaf(150, 150, 140, 104, a, c, 0.3, 0.06, 4);
      const layer = (r: number, n: number, rot: number) => {
        let o = "";
        for (let i = 0; i < n; i++) o += `<path d="${petalPath(r, r * 0.62, 0.15)}" fill="${c}" stroke="${a}" stroke-width="${f1(r * 0.04)}" stroke-linejoin="round" transform="translate(150 150) rotate(${rot + (360 / n) * i})"/>`;
        return o;
      };
      s += layer(96, 5, 0) + layer(72, 5, 36) + layer(50, 4, 10);
      const pts = Array.from({ length: 120 }, (_, i) => {
        const t = (i / 119) * 4.2 * Math.PI;
        const rr = 4 + t * 2.9;
        return `${f1(150 + Math.cos(t) * rr)} ${f1(150 + Math.sin(t) * rr * 0.9)}`;
      });
      s += `<path d="M${pts.join(" L")}" fill="none" stroke="${a}" stroke-width="5" stroke-linecap="round"/>`;
      return s + `<path d="M86 118 Q96 92 120 80" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" opacity="0.28"/>` + dot(200, 96, 4, "#ffffff").replace("/>", ' opacity="0.4"/>');
    }),
    d("palm", 320, 320, (c, a) => {
      let s = bs("M150 316 C152 260 144 200 162 138", 16, c, 1, 0.55);
      for (let i = 0; i < 9; i++) {
        const y = 300 - i * 18, x = 151 + (i > 4 ? (i - 4) * 2.4 : 0) - (i < 3 ? 0 : 1);
        s += `<path d="M${x - 7 + i * 0.3} ${y} Q${x + 1} ${y + 4} ${x + 8 - i * 0.3} ${y - 2}" fill="none" stroke="${a}" stroke-width="2.4" stroke-linecap="round" opacity="0.85"/>`;
      }
      const cx = 162, cy = 132;
      const fronds: [number, number, number, number, boolean][] = [[-168, 110, -0.4, 0.9, true], [-130, 116, -0.25, 1, false], [-92, 96, 0.2, 1, true], [-60, 112, 0.25, 1, false], [-20, 118, 0.4, 1, true], [12, 104, 0.6, 1, false], [-200, 92, -0.6, 0.85, false]];
      fronds.forEach(([ang, len, droop, , back]) => {
        const r = (ang * Math.PI) / 180;
        const ex = cx + Math.cos(r) * len, ey = cy + Math.sin(r) * len + Math.abs(Math.cos(r)) * len * 0.35;
        const qx = cx + Math.cos(r) * len * 0.5, qy = cy + Math.sin(r) * len * 0.5 - 30;
        const col = back ? a : c;
        let f = "";
        for (let k = 2; k <= 15; k++) {
          const t = k / 16, u = 1 - t;
          const px = u * u * cx + 2 * u * t * qx + t * t * ex, py = u * u * cy + 2 * u * t * qy + t * t * ey;
          const tx = 2 * u * (qx - cx) + 2 * t * (ex - qx), ty = 2 * u * (qy - cy) + 2 * t * (ey - qy);
          const tl = Math.hypot(tx, ty);
          const ll = 34 * (1 - t * 0.6) + 6;
          for (const sd of [-1, 1]) {
            let dx = (-ty / tl) * sd * 0.85 + (tx / tl) * 0.55, dy = (tx / tl) * sd * 0.85 + (ty / tl) * 0.55 + 0.5;
            const dl = Math.hypot(dx, dy);
            dx /= dl;
            dy /= dl;
            f += bs(`M${f1(px)} ${f1(py)} Q${f1(px + dx * ll * 0.6)} ${f1(py + dy * ll * 0.4)} ${f1(px + dx * ll)} ${f1(py + dy * ll + ll * 0.15)}`, 5.5, col, 0.8, 0.1);
          }
        }
        s += (back ? `<g opacity="0.95">${f}</g>` : f) + bs(`M${cx} ${cy} Q${f1(qx)} ${f1(qy)} ${f1(ex)} ${f1(ey)}`, 4.5, back ? c : a, 1, 0.2) + (droop > 2 ? "" : "");
      });
      return s + berry(150, 146, 11, a) + berry(170, 150, 10, a) + berry(160, 160, 9, a);
    }),
    d("clover", 300, 300, (c, a) => {
      let s = bs("M150 158 C160 210 186 250 222 290", 8, a, 1, 0.3);
      for (const r of [45, 135, 225, 315]) s += `<path d="${heartLeaf}" fill="${a}" opacity="0.55" transform="translate(157 157) rotate(${r}) scale(1.45)"/>`;
      for (const r of [45, 135, 225, 315])
        s += `<g transform="translate(150 150) rotate(${r}) scale(1.45)"><path d="${heartLeaf}" fill="${c}"/><path d="M-22 -54 Q0 -30 22 -54 Q14 -40 0 -36 Q-14 -40 -22 -54Z" fill="${a}" opacity="0.5"/>` +
          `<path d="M0 -6 L0 -66" fill="none" stroke="${a}" stroke-width="2.2" stroke-linecap="round" opacity="0.85"/><path d="M0 -26 Q-12 -34 -24 -36 M0 -26 Q12 -34 24 -36 M0 -46 Q-12 -56 -26 -60 M0 -46 Q12 -56 26 -60" fill="none" stroke="${a}" stroke-width="1.2" stroke-linecap="round" opacity="0.6"/>` +
          `<path d="M-34 -62 Q-34 -78 -20 -82" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" opacity="0.3"/></g>`;
      return s + dot(150, 150, 7, a) + sparkle(258, 46, 16, a) + sparkle(284, 82, 8, a) + dot(40, 262, 5, a);
    }),
    d("wheat", 200, 400, (c, a) => {
      let s = bs("M104 396 C100 300 98 200 100 70", 6, c, 1, 0.4);
      s += vleaf(102, 352, 130, -128, a, c, 0.11, 0.3, 0) + vleaf(102, 312, 116, -50, c, a, 0.11, -0.32, 0);
      const grain = (x: number, y: number, ang: number, col: string, det: string) =>
        `<g transform="translate(${x} ${y}) rotate(${ang})"><path d="M0 0 C-13 -8 -13 -34 0 -46 C13 -34 13 -8 0 0Z" fill="${col}"/><path d="M0 -6 L0 -38" stroke="${det}" stroke-width="2" stroke-linecap="round" opacity="0.7"/>` +
        `<path d="M-4 -30 Q-6 -24 -5 -16" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity="0.3" fill="none"/><path d="M0 -44 Q2 -70 6 -92" fill="none" stroke="${col}" stroke-width="1.6" stroke-linecap="round"/></g>`;
      for (let i = 0; i < 7; i++) {
        const y = 232 - i * 26;
        s += grain(99, y, -28, i % 2 ? c : a, i % 2 ? a : c) + grain(101, y, 28, i % 2 ? a : c, i % 2 ? c : a);
      }
      return s + grain(100, 50, 0, c, a);
    }),
    d("olive", 500, 220, (c, a) => {
      const p = [14, 160, 150, 190, 320, 110, 486, 70];
      let s = bs(cubD(p), 7, c, 1, 0.2);
      for (let i = 1; i <= 8; i++) {
        const [x, y, ang] = cub(p, i / 9);
        const L = 78 - i * 4;
        s += vleaf(x, y, L, ang - 40 - (i % 2) * 10, c, a, 0.16, -0.06, 0) + vleaf(x + 10, y + 2, L * 0.92, ang + 38 + (i % 2) * 8, i % 2 ? a : c, i % 2 ? c : a, 0.16, 0.06, 0);
      }
      const olive = (x: number, y: number, ang: number) => `<path d="M${x} ${y - 24} Q${x + 2} ${y - 34} ${x - 2} ${y - 44}" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round"/>` +
        `<g transform="rotate(${ang} ${x} ${y})"><ellipse cx="${x}" cy="${y}" rx="15" ry="21" fill="${a}"/><ellipse cx="${x + 3}" cy="${y + 4}" rx="9" ry="13" fill="${c}" opacity="0.18"/><path d="M${x - 8} ${y - 6} Q${x - 7} ${y - 15} ${x - 1} ${y - 17}" fill="none" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round" opacity="0.55"/></g>`;
      return s + olive(140, 200, -12) + olive(170, 196, 18) + olive(308, 150, 8) + olive(424, 128, -10);
    }),
    d("blossom", 300, 300, (c, a) => {
      const P = "M0 0 C-34 -22 -46 -70 -30 -100 C-22 -112 -10 -110 -4 -98 L0 -90 L4 -98 C10 -110 22 -112 30 -100 C46 -70 34 -22 0 0Z";
      let s = "";
      for (let i = 0; i < 5; i++) s += `<path d="${P}" fill="${a}" transform="translate(150 150) rotate(${i * 72 + 36}) scale(0.82)"/>`;
      for (let i = 0; i < 5; i++)
        s += `<g transform="translate(150 150) rotate(${i * 72}) scale(1.12)"><path d="${P}" fill="${c}"/><path d="M0 0 C-18 -14 -22 -40 -12 -56 Q0 -50 12 -56 C22 -40 18 -14 0 0Z" fill="${a}" opacity="0.45"/>` +
          `<path d="M0 -14 L0 -80 M-6 -24 Q-16 -50 -18 -78 M6 -24 Q16 -50 18 -78" fill="none" stroke="${a}" stroke-width="1.6" stroke-linecap="round" opacity="0.65"/><path d="M-26 -92 Q-32 -76 -30 -62" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.3"/></g>`;
      for (let i = 0; i < 12; i++) {
        const t = (i / 12) * Math.PI * 2, rr = i % 2 ? 36 : 46;
        const x = 150 + Math.cos(t) * rr, y = 150 + Math.sin(t) * rr;
        s += `<path d="M150 150 Q${f1(150 + Math.cos(t + 0.2) * rr * 0.6)} ${f1(150 + Math.sin(t + 0.2) * rr * 0.6)} ${f1(x)} ${f1(y)}" fill="none" stroke="${a}" stroke-width="2" stroke-linecap="round"/>` + dot(+f1(x), +f1(y), 4.2, a) + dot(+f1(x), +f1(y), 1.8, c);
      }
      return s + dot(150, 150, 14, a) + dot(150, 150, 7, c) +
        `<path d="${P}" fill="${a}" transform="translate(268 260) rotate(150) scale(0.22)"/><path d="${P}" fill="${c}" transform="translate(30 40) rotate(-30) scale(0.18)"/>` + sparkle(272, 32, 12, a) + dot(24, 268, 4, a);
    }),
    // nuevas
    d("fern", 240, 420, (c, a) => {
      const p = [120, 414, 116, 300, 150, 160, 118, 24];
      let s = bs(cubD(p), 6, c, 1, 0.15);
      for (let i = 0; i < 13; i++) {
        const t = 0.1 + i * 0.068;
        const [x, y, ang] = cub(p, t);
        const L = 92 * (1 - t * 0.85) + 10;
        for (const sd of [-1, 1]) {
          const fa = ang + sd * 62;
          const r = (fa * Math.PI) / 180;
          s += bs(`M${f1(x)} ${f1(y)} L${f1(x + Math.cos(r) * L)} ${f1(y + Math.sin(r) * L)}`, 2.6, i % 2 ? a : c, 1, 0.3);
          for (let k = 0; k < 5; k++) {
            const u = 0.18 + k * 0.17;
            const lx = x + Math.cos(r) * L * u, ly = y + Math.sin(r) * L * u;
            const ll = L * 0.36 * (1 - u * 0.7);
            s += vleaf(lx, ly, ll, fa - 52, i % 2 ? a : c, i % 2 ? c : a, 0.34, 0, 0) + vleaf(lx, ly, ll, fa + 52, i % 2 ? a : c, i % 2 ? c : a, 0.34, 0, 0);
          }
        }
      }
      return s + vleaf(118, 30, 24, -90, c, a, 0.34, 0, 0) + sparkle(200, 50, 10, a) + dot(40, 90, 4, a);
    }),
    d("eucalyptus", 260, 420, (c, a) => {
      const p = [140, 414, 112, 300, 160, 170, 118, 22];
      let s = bs(cubD(p), 5, c, 1, 0.2);
      for (let i = 0; i < 9; i++) {
        const t = 0.08 + i * 0.105;
        const [x, y, ang] = cub(p, t);
        const r = 38 - i * 2.8;
        for (const sd of [-1, 1]) {
          const rad = ((ang + sd * 75) * Math.PI) / 180;
          const lx = x + Math.cos(rad) * r * 1.05, ly = y + Math.sin(rad) * r * 1.05;
          const col = (i + (sd > 0 ? 1 : 0)) % 2 ? a : c, det = col === a ? c : a;
          s += `<path d="M${f1(x)} ${f1(y)} L${f1(lx)} ${f1(ly)}" stroke="${c}" stroke-width="2" stroke-linecap="round"/>` +
            `<g transform="translate(${f1(lx)} ${f1(ly)}) rotate(${f1(ang + sd * 75)})"><ellipse cx="0" cy="0" rx="${f1(r)}" ry="${f1(r * 0.9)}" fill="${col}"/><path d="M${f1(r * 0.3)} ${f1(r * 0.86)} A${f1(r)} ${f1(r * 0.9)} 0 0 1 ${f1(-r * 0.9)} ${f1(-r * 0.3)} L${f1(r * 0.9)} 0Z" fill="${det}" opacity="0.22"/>` +
            `<path d="M${f1(-r * 0.95)} 0 L${f1(r * 0.85)} 0" stroke="${det}" stroke-width="${f1(r * 0.07)}" stroke-linecap="round" opacity="0.8"/>` +
            `<path d="M${f1(-r * 0.35)} 0 Q${f1(-r * 0.05)} ${f1(-r * 0.35)} ${f1(r * 0.25)} ${f1(-r * 0.62)} M${f1(-r * 0.35)} 0 Q${f1(-r * 0.05)} ${f1(r * 0.35)} ${f1(r * 0.25)} ${f1(r * 0.62)} M${f1(r * 0.15)} 0 Q${f1(r * 0.4)} ${f1(-r * 0.25)} ${f1(r * 0.6)} ${f1(-r * 0.45)} M${f1(r * 0.15)} 0 Q${f1(r * 0.4)} ${f1(r * 0.25)} ${f1(r * 0.6)} ${f1(r * 0.45)}" fill="none" stroke="${det}" stroke-width="${f1(r * 0.04)}" stroke-linecap="round" opacity="0.6"/>` +
            `<path d="M${f1(-r * 0.4)} ${f1(-r * 0.62)} Q${f1(r * 0.05)} ${f1(-r * 0.85)} ${f1(r * 0.45)} ${f1(-r * 0.66)}" fill="none" stroke="#ffffff" stroke-width="${f1(r * 0.09)}" stroke-linecap="round" opacity="0.25"/></g>`;
        }
      }
      return s + berry(120, 24, 7, a) + berry(132, 36, 5, a) + sparkle(220, 48, 10, a);
    }),
    d("lavender", 260, 400, (c, a) => {
      let s = "";
      const stems: [string, number, number, number][] = [["M130 392 C124 320 100 250 76 192", 76, 192, -22], ["M130 392 C132 320 132 240 132 168", 132, 168, 0], ["M130 392 C138 320 162 260 188 204", 188, 204, 24]];
      stems.forEach(([dd]) => (s += bs(dd, 5, a, 1, 0.5)));
      s += vleaf(128, 350, 120, -122, a, c, 0.1, 0.22, 0) + vleaf(132, 344, 112, -58, a, c, 0.1, -0.22, 0);
      stems.forEach(([, tx, ty, ang]) => {
        let g = "";
        for (let i = 0; i < 10; i++) {
          const y = -i * 12, sc = 1 - i * 0.055;
          const bud1 = (bx: number, rot: number) =>
            `<g transform="translate(${f1(bx)} ${f1(y)}) rotate(${rot})"><ellipse cx="0" cy="-6" rx="${f1(5.5 * sc)}" ry="${f1(9 * sc)}" fill="${c}"/><ellipse cx="${f1(-1.6 * sc)}" cy="${f1(-8 * sc)}" rx="${f1(1.6 * sc)}" ry="${f1(3.2 * sc)}" fill="#ffffff" opacity="0.3"/><path d="M${f1(-4 * sc)} ${f1(1)} Q0 ${f1(-3 * sc)} ${f1(4 * sc)} 1" fill="none" stroke="${a}" stroke-width="1.6" stroke-linecap="round"/></g>`;
          g += bud1(0, 0) + bud1(-7 * sc, -28) + bud1(7 * sc, 28);
        }
        g += `<ellipse cx="0" cy="-124" rx="3.5" ry="7" fill="${c}"/>`;
        s += `<g transform="translate(${tx} ${ty}) rotate(${ang})">${g}</g>`;
      });
      return s + bs("M110 330 C122 338 140 338 152 330", 9, c, 0.8, 0.8) + bs("M122 334 C110 348 102 356 94 364", 5, c, 0.9, 0.2) + bs("M140 334 C154 346 160 356 170 362", 5, c, 0.9, 0.2) + sparkle(226, 52, 11, a) + dot(32, 120, 4, a) + dot(240, 96, 3, a);
    }),
  ] };
