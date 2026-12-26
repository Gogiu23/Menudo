import { type DecoCategory, type Pt, d, sparkle, bs, brush, dot, pathPts } from "./parts";

const W = "#ffffff";
const f = (n: number) => n.toFixed(1);
const poly = (p: Pt[]) => p.map(([x, y]) => `${f(x)},${f(y)}`).join(" ");
const ring = (x: number, y: number, r: number, c: string, sw: number, op = 1, dash = "") =>
  `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round"${dash ? ` stroke-dasharray="${dash}"` : ""}${op < 1 ? ` opacity="${op}"` : ""}/>`;
const glow = (x: number, y: number, r: number, c: string, op: number) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${c}" opacity="${op}"/>`;
const arcPts = (cx: number, cy: number, r: number, a0: number, a1: number): Pt[] =>
  Array.from({ length: 41 }, (_, i) => {
    const t = ((a0 + ((a1 - a0) * i) / 40) * Math.PI) / 180;
    return [cx + Math.cos(t) * r, cy + Math.sin(t) * r];
  });

// Puntas de una estrella de n brazos (la primera arriba), girada rot grados
const sPts = (cx: number, cy: number, R: number, r: number, n: number, rot = 0): Pt[] =>
  Array.from({ length: n * 2 }, (_, i) => {
    const t = (Math.PI * i) / n - Math.PI / 2 + (rot * Math.PI) / 180;
    const k = i % 2 ? r : R;
    return [cx + Math.cos(t) * k, cy + Math.sin(t) * k];
  });

// Estrella facetada: sombra desplazada, cuerpo, medio brazo sombreado (luz desde la izquierda) y un brillo
type SO = { rot?: number; sh?: number; round?: number; facet?: number; hi?: boolean };
const fStar = (cx: number, cy: number, R: number, r: number, n: number, c: string, a: string, o: SO = {}) => {
  const { rot = 0, sh = 0.07, round = 0, facet = 0.5, hi = false } = o;
  const p = sPts(cx, cy, R, r, n, rot);
  const sw = round || Math.max(1, R * 0.03);
  const edge = (col: string) => ` stroke="${col}" stroke-width="${f(sw)}" stroke-linejoin="round"`;
  let s = sh ? `<polygon points="${poly(p.map(([x, y]) => [x + R * sh, y + R * sh] as Pt))}" fill="${a}"${edge(a)}/>` : "";
  s += `<polygon points="${poly(p)}" fill="${c}"${edge(c)}/>`;
  if (facet) s += Array.from({ length: n }, (_, i) => `<polygon points="${poly([[cx, cy], p[2 * i], p[2 * i + 1]])}" fill="${a}" opacity="${facet}"/>`).join("");
  if (hi) {
    const q = p[2 * n - 1], t = p[0];
    const m: Pt = [cx + (q[0] - cx) * 0.55, cy + (q[1] - cy) * 0.55];
    s += bs(`M${f(m[0] + (t[0] - m[0]) * 0.12)} ${f(m[1] + (t[1] - m[1]) * 0.12)} L${f(m[0] + (t[0] - m[0]) * 0.72)} ${f(m[1] + (t[1] - m[1]) * 0.72)}`, R * 0.07, W, 0.3, 0.2, 0.6);
  }
  return s;
};
// Destello de cuatro puntas facetado
const fSpark = (cx: number, cy: number, r: number, c: string, a: string, sh = 0.08, facet = 0.5) =>
  (sh ? sparkle(cx + r * sh, cy + r * sh, r, a) : "") + sparkle(cx, cy, r, c) +
  (facet ? [0, 90, 180, 270].map((g) => `<path d="M${f(cx)} ${f(cy)} L${f(cx)} ${f(cy - r)} Q${f(cx + r * 0.06)} ${f(cy - r * 0.56)} ${f(cx + r * 0.31)} ${f(cy - r * 0.31)}Z" fill="${a}" opacity="${facet}" transform="rotate(${g} ${f(cx)} ${f(cy)})"/>`).join("") : "");

// Media luna entre dos círculos (el exterior menos el que la recorta)
const crescent = (cx: number, cy: number, R: number, ox: number, oy: number, r: number) => {
  const dx = ox - cx, dy = oy - cy, dd = Math.hypot(dx, dy);
  const l = (R * R - r * r + dd * dd) / (2 * dd), h = Math.sqrt(R * R - l * l);
  const mx = cx + (dx * l) / dd, my = cy + (dy * l) / dd;
  const p1: Pt = [mx + (dy * h) / dd, my - (dx * h) / dd], p2: Pt = [mx - (dy * h) / dd, my + (dx * h) / dd];
  return `M${f(p1[0])} ${f(p1[1])} A${R} ${R} 0 1 0 ${f(p2[0])} ${f(p2[1])} A${r} ${r} 0 0 1 ${f(p1[0])} ${f(p1[1])}Z`;
};

export const stars: DecoCategory = { id: "stars", it: "Stelle e luci", es: "Estrellas y brillos", items: [
    d("sparkle", 300, 300, (c, a) =>
      glow(146, 146, 74, a, 0.2) + ring(146, 146, 96, a, 3, 0.7, "1 10") + fSpark(146, 146, 128, c, a, 0.07) +
      bs("M138 62 Q137 104 112 132", 7, W, 0.2, 0.3, 0.55) + glow(146, 146, 7, W, 0.85) +
      sparkle(258, 52, 20, a) + sparkle(46, 250, 13, a) + dot(62, 66, 5, a) + dot(252, 252, 6, c) + dot(276, 214, 3.5, a) + dot(232, 22, 3.5, c)),
    d("sparkles", 300, 300, (c, a) =>
      glow(118, 176, 52, a, 0.18) + fSpark(118, 176, 98, c, a) + bs("M112 104 Q111 136 94 156", 6, W, 0.2, 0.3, 0.55) +
      fSpark(232, 72, 50, a, c, 0, 0.25) + fSpark(244, 228, 30, c, a) +
      dot(40, 60, 5, a) + dot(66, 34, 3, c) + dot(196, 150, 4, c) + dot(276, 150, 5, a) + dot(176, 270, 4, a) + sparkle(36, 120, 8, a)),
    d("star-5", 300, 300, (c, a) =>
      fStar(150, 160, 136, 58, 5, c, a, { hi: true }) + glow(150, 160, 6, W, 0.8) +
      sparkle(266, 36, 16, a) + sparkle(34, 40, 10, a) + dot(232, 26, 4, c) + dot(60, 18, 3, a) + dot(150, 292, 3.5, a)),
    d("star-round", 300, 300, (c, a) =>
      fStar(150, 160, 120, 56, 5, c, a, { round: 30, facet: 0.28 }) +
      `<polygon points="${poly(sPts(150, 160, 104, 48, 5))}" fill="none" stroke="${a}" stroke-width="5" stroke-dasharray="0.1 11" stroke-linecap="round" stroke-linejoin="round"/>` +
      bs("M106 140 Q118 114 132 98", 10, W, 0.3, 0.3, 0.55) + dot(98, 158, 5, W) +
      sparkle(270, 34, 14, a) + dot(240, 22, 4, c) + dot(28, 60, 4, a)),
    d("burst", 300, 300, (c, a) =>
      Array.from({ length: 16 }, (_, i) => {
        const t = (Math.PI * 2 * i) / 16 - Math.PI / 2, cs = Math.cos(t), sn = Math.sin(t);
        const r0 = i % 2 ? 66 : 58, r1 = i % 2 ? 110 : 140;
        const ray = bs(`M${f(150 + cs * r0)} ${f(150 + sn * r0)} L${f(150 + cs * r1)} ${f(150 + sn * r1)}`, i % 2 ? 10 : 15, i % 2 ? a : c, 0.85, 0.2);
        return ray + (i % 2 ? dot(150 + cs * 126, 150 + sn * 126, 4.5, a) : "");
      }).join("") +
      ring(150, 150, 46, a, 4, 1, "0.1 9") + fSpark(150, 150, 36, c, a, 0) + glow(150, 150, 4, W, 0.85)),
    d("sun", 300, 300, (c, a) =>
      Array.from({ length: 12 }, (_, i) => {
        const g = i * 30, long = i % 2 === 0;
        const ray = long ? `M150 10 L166 76 L134 76Z` : `M150 32 L161 78 L139 78Z`;
        const fac = long ? `M150 10 L166 76 L150 76Z` : `M150 32 L161 78 L150 78Z`;
        return `<g transform="rotate(${g} 150 150)"><path d="${ray}" fill="${c}" stroke="${c}" stroke-width="3" stroke-linejoin="round"/><path d="${fac}" fill="${a}" opacity="0.5"/></g>`;
      }).join("") +
      Array.from({ length: 12 }, (_, i) => {
        const t = ((i * 30 + 15) * Math.PI) / 180;
        return dot(150 + Math.cos(t) * 104, 150 + Math.sin(t) * 104, 4, a);
      }).join("") +
      glow(157, 157, 66, a, 1) + glow(150, 150, 66, c, 1) + ring(150, 150, 52, a, 4, 0.65) + ring(150, 150, 40, a, 3, 0.45, "0.1 8") +
      bs("M100 142 Q102 110 132 98", 8, W, 0.3, 0.3, 0.55) + dot(102, 162, 4, W)),
    d("moon", 300, 300, (c, a) => {
      const k = crescent(140, 160, 118, 196, 120, 100);
      return `<path d="${k}" fill="${a}" transform="translate(9 9)"/><path d="${k}" fill="${c}"/>` +
        [[82, 200, 14], [112, 242, 9], [62, 150, 8], [52, 196, 5]].map(([x, y, r]) => glow(x, y, r, a, 0.55) + glow(x - r * 0.25, y - r * 0.25, r * 0.55, W, 0.18)).join("") +
        brush(arcPts(140, 160, 104, 150, 205), 7, W, 0.2, 0.2, 0.5) +
        fStar(222, 156, 30, 13, 5, a, c, { sh: 0, facet: 0.25, rot: 8 }) + fSpark(252, 70, 20, a, c, 0, 0.25) + sparkle(194, 226, 9, a) +
        dot(180, 66, 4, c) + dot(278, 122, 5, a) + dot(262, 210, 3.5, c) + dot(214, 38, 3, a);
    }),
    d("stars-scatter", 400, 300, (c, a) =>
      ([[70, 72, 44, 0, -10], [205, 48, 22, 1, 8], [332, 98, 50, 0, 12], [130, 205, 30, 1, -6], [270, 226, 38, 0, -14], [44, 252, 16, 1, 10]] as number[][])
        .map(([x, y, R, k, rot]) => (k ? fStar(x, y, R, R * 0.43, 5, a, c, { sh: 0, facet: 0.28, rot }) : fStar(x, y, R, R * 0.43, 5, c, a, { rot, hi: R > 40 }))).join("") +
      sparkle(378, 24, 10, a) + sparkle(190, 140, 12, a) + sparkle(362, 256, 14, a) + sparkle(26, 150, 8, c) +
      [[120, 120, 4, c], [234, 132, 5, a], [296, 30, 4, a], [200, 282, 4, a], [380, 182, 4, c], [152, 26, 3, c], [96, 286, 3, c]].map(([x, y, r, col]) => dot(+x, +y, +r, `${col}`)).join("")),
    d("star-outline", 300, 300, (c, a) => {
      const p = sPts(150, 160, 130, 56, 5, -2), q = sPts(152, 162, 104, 44, 5, 4);
      const path = (s: Pt[], over: Pt) => `M${s.map(([x, y]) => `${f(x)} ${f(y)}`).join(" L")} L${f(s[0][0])} ${f(s[0][1])} L${f(over[0])} ${f(over[1])}`;
      const ov: Pt = [p[0][0] + (p[1][0] - p[0][0]) * 0.35, p[0][1] + (p[1][1] - p[0][1]) * 0.35];
      const oq: Pt = [q[0][0] + (q[1][0] - q[0][0]) * 0.25, q[0][1] + (q[1][1] - q[0][1]) * 0.25];
      return brush(pathPts(path(q, oq)), 4.5, a, 0.2, 0.2) + brush(pathPts(path(p, ov)), 11, c, 0.15, 0.3) +
        sparkle(262, 38, 18, a) + sparkle(286, 76, 9, a) + sparkle(36, 34, 10, a) + dot(150, 166, 5, a) + dot(40, 270, 4, c);
    }),
    d("star-6", 300, 300, (c, a) =>
      fStar(150, 150, 130, 76, 6, c, a, { hi: true }) + glow(150, 150, 40, a, 1) + ring(150, 150, 30, c, 4, 1, "0.1 9.4") + glow(150, 150, 14, c, 1) +
      glow(146, 146, 4.5, W, 0.85) + sparkle(270, 30, 13, a) + sparkle(30, 270, 10, a) + dot(34, 40, 4, c) + dot(268, 272, 4, c)),
    d("north-star", 300, 300, (c, a) =>
      `<polygon points="${poly(sPts(150, 150, 92, 14, 4, 45))}" fill="${a}" stroke="${a}" stroke-width="3" stroke-linejoin="round"/>` +
      ring(150, 150, 62, a, 3, 0.8) + ring(150, 150, 76, a, 3, 0.6, "0.1 9") +
      [45, 135, 225, 315].map((g) => { const t = (g * Math.PI) / 180; return dot(150 + Math.cos(t) * 116, 150 + Math.sin(t) * 116, 4, a); }).join("") +
      fStar(150, 150, 134, 20, 4, c, a, { sh: 0.05 }) + glow(150, 150, 5, W, 0.85) + bs("M144 62 L146 122", 5, W, 0.2, 0.4, 0.55)),
    d("comet", 400, 300, (c, a) =>
      bs("M290 96 C230 150 160 200 40 266", 30, a, 0.95, 0.04, 0.45) +
      bs("M278 86 C214 128 140 160 60 196", 12, c, 0.85, 0.04) +
      bs("M298 110 C258 168 196 222 124 272", 8, a, 0.8, 0.04) +
      bs("M270 100 C220 140 170 176 110 214", 4, W, 0.6, 0.05, 0.5) +
      glow(300, 82, 80, a, 0.14) + glow(300, 82, 60, a, 0.22) + fStar(300, 82, 54, 23, 5, c, a, { rot: 16, hi: true }) +
      sparkle(150, 120, 12, a) + sparkle(380, 166, 11, a) + sparkle(376, 24, 9, c) + dot(112, 168, 5, a) + dot(204, 246, 4, c) + dot(72, 240, 4, a) + dot(186, 110, 3.5, c) + dot(36, 220, 3, c)),
    d("glitter", 300, 300, (c, a) =>
      fSpark(70, 74, 38, c, a) + fSpark(196, 48, 20, a, c, 0, 0.3) + fSpark(236, 160, 46, c, a) + fSpark(104, 196, 24, a, c, 0, 0.3) +
      fStar(56, 262, 16, 7, 5, c, a, { sh: 0 }) + fSpark(204, 258, 18, c, a, 0) + fStar(150, 112, 10, 4.5, 5, a, c, { sh: 0, facet: 0 }) +
      ring(270, 268, 7, a, 3) + ring(28, 140, 6, c, 2.5) + ring(144, 268, 5, a, 2.5) +
      [[148, 160, 4, c], [28, 196, 4, a], [278, 232, 4, c], [270, 60, 4, c], [130, 30, 3, a], [30, 24, 3, a], [180, 210, 3, c], [110, 126, 3, c], [284, 100, 3, a]].map(([x, y, r, col]) => dot(+x, +y, +r, `${col}`)).join("")),
    d("stars-line", 600, 100, (c, a) =>
      `<path d="M20 50 L580 50" fill="none" stroke="${a}" stroke-width="3" stroke-linecap="round" stroke-dasharray="0.1 10"/>` +
      Array.from({ length: 7 }, (_, i) => { const x = 60 + i * 80; return i % 2 ? fSpark(x, 50, 18, a, c, 0, 0.28) : fStar(x, 52, 32, 13.5, 5, c, a, { sh: 0.06 }); }).join("")),
    d("constellation", 400, 300, (c, a) => {
      const P: number[][] = [[50, 220, 14], [118, 156, 22], [190, 190, 12], [252, 106, 26], [334, 66, 16], [352, 170, 20], [270, 238, 14]];
      const L = [[0, 1], [1, 2], [2, 3], [3, 4], [3, 5], [5, 6], [6, 2]];
      return L.map(([i, j]) => `<line x1="${P[i][0]}" y1="${P[i][1]}" x2="${P[j][0]}" y2="${P[j][1]}" stroke="${a}" stroke-width="3" stroke-linecap="round" stroke-dasharray="0.1 8"/>`).join("") +
        P.map(([x, y, r], i) => glow(x, y, r * 1.25, a, 0.22) + (i % 2 ? fStar(x, y, r, r * 0.43, 5, c, a, { sh: 0 }) : fSpark(x, y, r, c, a, 0))).join("") +
        [[30, 40, 4, a], [120, 60, 3, c], [200, 280, 4, a], [380, 260, 3, c], [72, 110, 3, a], [210, 40, 3, a], [322, 290, 3, a], [24, 290, 3, c]].map(([x, y, r, col]) => dot(+x, +y, +r, `${col}`)).join("") +
        sparkle(176, 82, 9, a) + sparkle(56, 286, 7, a);
    }),
    d("magic-wand", 300, 300, (c, a) =>
      `<path d="M50 262 L168 144" fill="none" stroke="${a}" stroke-width="20" stroke-linecap="round" transform="translate(4 4)"/>` +
      `<path d="M50 262 L168 144" fill="none" stroke="${c}" stroke-width="20" stroke-linecap="round"/>` +
      `<path d="M62 250 L160 152" fill="none" stroke="${a}" stroke-width="20" stroke-dasharray="9 17"/>` +
      `<path d="M50 255 L160 145" fill="none" stroke="${W}" stroke-width="3.5" stroke-linecap="round" opacity="0.5"/>` +
      bs("M110 92 C90 70 70 64 48 66", 6, a, 0.15, 0.7, 0.8) + bs("M250 176 C266 196 268 214 262 236", 6, a, 0.15, 0.7, 0.8) +
      glow(200, 108, 84, a, 0.1) + fStar(200, 108, 64, 27, 5, c, a, { rot: 12, hi: true }) + glow(200, 108, 5, W, 0.85) +
      fSpark(66, 120, 22, a, c, 0, 0.28) + sparkle(268, 46, 13, a) + sparkle(276, 272, 9, c) + sparkle(110, 30, 9, c) +
      dot(40, 160, 4, a) + dot(150, 40, 4, a) + dot(286, 122, 4, c) + dot(222, 270, 3.5, a) + dot(30, 50, 3, c)),
  ] };

