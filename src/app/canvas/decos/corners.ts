import { type DecoCategory, type Pt, d, leaf, petal, star, sparkle, brush, bs, dot } from "./parts";

// Piezas propias de las esquinas (el adorno se ciñe a la esquina de arriba a la izquierda)
const f1 = (n: number) => n.toFixed(1);
const op = (o: number) => (o < 1 ? ` opacity="${o}"` : "");
// Reflejo sobre la diagonal (cambia x por y): la mitad de arriba se copia en el lado izquierdo
const diag = (s: string) => `<g transform="matrix(0 1 1 0 0 0)">${s}</g>`;
const sym = (s: string) => s + diag(s);
const diamond = (x: number, y: number, rx: number, ry: number, c: string, o = 1) =>
  `<path d="M${x} ${y - ry} L${x + rx} ${y} L${x} ${y + ry} L${x - rx} ${y}Z" fill="${c}"${op(o)}/>`;
const hi = (x: number, y: number, r: number, o = 0.45) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffffff"${op(o)}/>`;
// Hoja con nervio central
const vleaf = (x: number, y: number, len: number, ang: number, c: string, v: string) =>
  leaf(x, y, len, ang, c) +
  `<path d="M${f1(len * 0.12)} 0 Q${f1(len * 0.5)} ${f1(-len * 0.04)} ${f1(len * 0.84)} 0" fill="none" stroke="${v}" stroke-width="${f1(Math.max(1, len * 0.05))}" stroke-linecap="round" opacity="0.55" transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(ang)})"/>`;
// Flor de dos capas: pétalos de acento por detrás
const flower2 = (x: number, y: number, r: number, n: number, c: string, a: string) => {
  let s = "";
  for (let i = 0; i < n; i++) s += petal(x, y, r * 1.15, 180 / n + (360 / n) * i, a);
  for (let i = 0; i < n; i++) s += petal(x, y, r, (360 / n) * i, c);
  return s + dot(x, y, r * 0.42, a) + dot(x, y, r * 0.18, c) + hi(x - r * 0.15, y - r * 0.15, r * 0.1);
};
// Curva de Bézier cúbica: punto y ángulo de la tangente
type B = [Pt, Pt, Pt, Pt];
const bz = (p: B, t: number): Pt => {
  const v = 1 - t;
  return [0, 1].map((k) => v * v * v * p[0][k] + 3 * v * v * t * p[1][k] + 3 * v * t * t * p[2][k] + t * t * t * p[3][k]) as Pt;
};
const bzAng = (p: B, t: number) => {
  const a = bz(p, Math.max(0, t - 0.01)), b = bz(p, Math.min(1, t + 0.01));
  return (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
};
const bzPts = (p: B, t0 = 0, t1 = 1, n = 80) => Array.from({ length: n }, (_, i) => bz(p, t0 + ((t1 - t0) * i) / (n - 1)));
// Arco centrado en la esquina (0, 0), de ang0 a ang1 grados
const arcPts = (r: number, a0: number, a1: number, wob = 0, nw = 0, n = 90) =>
  Array.from({ length: n }, (_, i) => {
    const t = ((a0 + ((a1 - a0) * i) / (n - 1)) * Math.PI) / 180, u = i / (n - 1), rr = r + Math.sin(u * Math.PI * nw) * wob * (0.35 + 0.65 * Math.sin(u * Math.PI));
    return [Math.cos(t) * rr, Math.sin(t) * rr] as Pt;
  });
const quarter = (r: number, c: string, o = 1) => `<path d="M0 0 H${r} A${r} ${r} 0 0 1 0 ${r}Z" fill="${c}"${op(o)}/>`;
const arc = (r: number, c: string, w: number, o = 1, extra = "") =>
  `<path d="M${r} 0 A${r} ${r} 0 0 1 0 ${r}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"${op(o)} ${extra}/>`;

export const corners: DecoCategory = { id: "corners", it: "Angoli", es: "Esquinas", items: [
    d("corner-flourish", 300, 300, (c, a) =>
      bs("M22 272 L22 68 Q22 22 68 22 L272 22", 8, c, 0.04, 0.04) +
      sym(bs("M40 196 L40 74 Q40 40 74 40", 2.4, a, 0.1, 0.6) + dot(40, 208, 2.4, a) + dot(22, 284, 3.5, a) +
        bs("M58 58 C96 50 136 52 154 70 C168 86 152 104 136 96 C124 90 128 74 142 78", 5.5, c, 0.3, 0.45) +
        bs("M158 62 C186 52 216 52 240 58", 3, a, 0.5, 0.05) + vleaf(96, 54, 22, -28, a, c) + dot(250, 60, 2, a) + dot(176, 92, 2.2, a)) +
      vleaf(62, 62, 30, 45, a, c) + diamond(56, 56, 8, 8, c) + dot(56, 56, 3, a)),
    d("corner-lines", 300, 300, (c, a) =>
      bs("M20 280 L20 30 Q20 20 30 20 L280 20", 7, c, 0.05, 0.05) +
      bs("M36 236 L36 44 Q36 36 44 36 L236 36", 3.4, a, 0.1, 0.1) +
      bs("M50 176 L50 56 Q50 50 56 50 L176 50", 1.8, c, 0.2, 0.2) +
      sym(dot(20, 290, 3, a) + diamond(36, 250, 4, 6, c) + dot(50, 188, 2.2, a) + dot(66, 120, 1.6, a) + dot(66, 140, 1.2, a)) +
      diamond(72, 72, 12, 12, c) + diamond(72, 72, 5, 5, a) + diamond(94, 94, 4, 4, a) + hi(68, 68, 1.8)),
    d("corner-leaves", 300, 300, (c, a) => {
      const P: B = [[22, 288], [22, 120], [120, 22], [288, 22]];
      let s = brush(bzPts(P, 0.5, 1), 5, c, 1, 0.08);
      [0.56, 0.64, 0.72, 0.8, 0.88].forEach((t, i) => {
        const [x, y] = bz(P, t), g = bzAng(P, t), l = 36 - i * 3.5;
        s += vleaf(x, y, l, g - 42, i % 2 ? a : c, i % 2 ? c : a) + vleaf(x, y, l * 0.85, g + 40, i % 2 ? c : a, i % 2 ? a : c);
      });
      const [ex, ey] = bz(P, 1);
      s += vleaf(ex - 2, ey, 18, bzAng(P, 1) - 8, c, a) + dot(...(bz(P, 0.68).map((v, k) => v + (k ? 16 : 0)) as Pt), 2.4, a) + dot(...(bz(P, 0.84).map((v, k) => v + (k ? 13 : 0)) as Pt), 2, a);
      const [mx, my] = bz(P, 0.5);
      return sym(s) + vleaf(mx, my, 34, -135, a, c) + vleaf(mx, my, 26, -105, c, a) + vleaf(mx, my, 26, -165, c, a) + dot(mx, my, 8, a) + dot(mx, my, 3.6, c) + hi(mx - 2.5, my - 2.5, 1.6) +
        dot(mx + 14, my + 14, 3, c) + dot(mx + 22, my + 6, 2.2, a) + dot(mx + 6, my + 22, 2.2, a);
    }),
    d("corner-triangle", 300, 300, (c, a) =>
      `<path d="M0 0 H236 L0 236Z" fill="${c}"/><path d="M0 0 H150 L0 150Z" fill="${a}"/>` +
      `<path d="M0 0 H96 L0 96Z" fill="${c}"/><path d="M188 0 L0 188" fill="none" stroke="#ffffff" stroke-width="2" opacity="0.4"/>` +
      `<path d="M262 0 L0 262" fill="none" stroke="${c}" stroke-width="2.4"/>` +
      Array.from({ length: 13 }, (_, i) => { const t = (i + 0.5) / 13; return dot(286 * (1 - t), 286 * t, i % 2 ? 2 : 3.2, a); }).join("") +
      sparkle(40, 40, 11, "#ffffff").replace("/>", ' opacity="0.55"/>') + hi(70, 22, 2.5, 0.5) + hi(22, 70, 2.5, 0.5)),
    d("corner-dots", 300, 300, (c, a) => {
      let s = "";
      for (let k = 0; k < 8; k++) {
        const R = 40 + k * 31, n = Math.max(2, Math.round((R * Math.PI) / 2 / 32)), r = 9 - k * 1;
        for (let j = 0; j <= n; j++) {
          const t = ((j / n) * 90 * Math.PI) / 180, x = 14 + Math.cos(t) * R, y = 14 + Math.sin(t) * R;
          s += dot(+f1(x), +f1(y), r, k % 2 ? a : c) + (k < 3 ? hi(+f1(x - r * 0.3), +f1(y - r * 0.3), +f1(r * 0.28)) : "");
        }
      }
      return s + dot(14, 14, 16, c) + `<circle cx="14" cy="14" r="22" fill="none" stroke="${a}" stroke-width="2.4"/>` + hi(9, 9, 4) +
        sparkle(250, 120, 9, a) + sparkle(120, 250, 9, a);
    }),
    d("corner-flower", 300, 300, (c, a) =>
      sym(bs("M84 34 C130 24 180 24 222 34 C244 40 252 58 238 62 C228 65 226 52 234 50", 3.4, c, 0.7, 0.3) +
        vleaf(110, 30, 34, -22, c, a) + vleaf(128, 32, 28, 26, a, c) + vleaf(190, 28, 24, -26, a, c) + vleaf(204, 32, 20, 30, c, a) +
        flower2(158, 50, 11, 5, a, c) + dot(176, 22, 3, a) + dot(186, 16, 2, a) + dot(256, 44, 2.2, a) + sparkle(270, 70, 6, a)) +
      vleaf(70, 70, 46, 45, a, c) + vleaf(66, 66, 40, 20, c, a) + vleaf(66, 66, 40, 70, c, a) + flower2(58, 58, 20, 6, c, a)),
    d("corner-quarter", 300, 300, (c, a) =>
      quarter(200, c) + quarter(140, a) + quarter(82, c) +
      arc(172, "#ffffff", 2, 0.35) + arc(112, "#ffffff", 1.6, 0.35) + arc(112, c, 1.6, 0.5) +
      brush(arcPts(224, 4, 86), 4, c, 0.05, 0.05) +
      Array.from({ length: 11 }, (_, i) => { const t = ((6 + i * 7.8) * Math.PI) / 180; return dot(+f1(Math.cos(t) * 246), +f1(Math.sin(t) * 246), i % 2 ? 1.8 : 3, a); }).join("") +
      hi(26, 26, 3, 0.4) + sparkle(54, 30, 7, a)),
    d("corner-waves", 300, 300, (c, a) =>
      quarter(34, c) + arc(46, a, 3) +
      [0, 1, 2, 3, 4].map((k) => {
        const R = 76 + k * 42, col = k % 2 ? a : c, nw = Math.round(R / 24);
        return brush(arcPts(R, 5, 85, 6, nw, 160), k % 2 ? 4.5 : 6.5, col, 0.06, 0.06) +
          [20, 45, 70].map((g) => { const t = (g * Math.PI) / 180; return dot(+f1(Math.cos(t) * (R + 21)), +f1(Math.sin(t) * (R + 21)), k % 2 ? 2.6 : 1.8, k % 2 ? c : a); }).join("");
      }).join("") + hi(12, 12, 3, 0.45)),
    d("corner-stars", 300, 300, (c, a) =>
      bs("M20 276 L20 52 Q20 20 52 20 L276 20", 5, c, 0.05, 0.05) + bs("M34 200 L34 58 Q34 34 58 34 L200 34", 1.8, a, 0.1, 0.1) +
      `<polygon points="${star(76, 76, 30, 13, 5)}" fill="${a}" opacity="0.7"/><polygon points="${star(72, 72, 30, 13, 5)}" fill="${c}" stroke="${c}" stroke-width="2.5" stroke-linejoin="round"/>` +
      `<polygon points="${star(72, 72, 10, 4.3, 5)}" fill="#ffffff" opacity="0.4"/>` +
      sym(`<polygon points="${star(138, 54, 14, 6, 5)}" fill="${a}"/><polygon points="${star(184, 48, 8, 3.5, 5)}" fill="${c}"/>` +
        sparkle(118, 92, 7, a) + sparkle(222, 52, 6, a) + dot(160, 78, 2.4, c) + dot(20, 288, 3, a) + dot(250, 44, 1.8, c))),
    d("corner-bracket", 300, 300, (c, a) =>
      bs("M22 206 L22 70 Q22 22 70 22 L206 22", 9, c, 0.5, 0.5) +
      sym(dot(22, 222, 9, c) + dot(22, 222, 3.6, a) + `<circle cx="22" cy="222" r="14" fill="none" stroke="${a}" stroke-width="1.6"/>` + dot(22, 246, 2.6, a) +
        bs("M40 150 L40 80 Q40 40 80 40", 2.4, a, 0.1, 0.8) +
        bs("M60 56 C88 50 112 58 110 78 C108 94 88 94 88 82 C88 74 96 72 100 76", 4.2, c, 0.4, 0.4) +
        vleaf(118, 62, 22, -8, a, c) + dot(146, 60, 2.2, a)) +
      diamond(56, 56, 9, 9, c) + diamond(56, 56, 3.6, 3.6, a) + dot(80, 80, 2.6, a)),
    d("corner-branch", 300, 300, (c, a) => {
      const P: B = [[18, 288], [26, 150], [104, 42], [280, 18]];
      let s = brush(bzPts(P, 0, 1, 120), 7, c, 0.6, 0.06);
      [0.2, 0.29, 0.38, 0.47, 0.56, 0.65, 0.74, 0.83].forEach((t, i) => {
        const [x, y] = bz(P, t), g = bzAng(P, t), l = 46 - i * 3, up = i % 2 === 0;
        s += vleaf(x, y, l, g + (up ? -48 : 46), i % 4 < 2 ? c : a, i % 4 < 2 ? a : c);
      });
      s += vleaf(...bz(P, 0.1), 40, bzAng(P, 0.1) + 44, a, c) + vleaf(...bz(P, 0.03), 30, bzAng(P, 0.03) + 40, c, a);
      const tw = (t: number, dx: number, dy: number) => {
        const [x, y] = bz(P, t);
        return bs(`M${f1(x)} ${f1(y)} Q${f1(x + dx * 0.2)} ${f1(y + dy * 0.7)} ${f1(x + dx)} ${f1(y + dy)}`, 3, c, 0.9, 0.3) + dot(x + dx, y + dy, 5, a) + dot(x + dx + 8, y + dy - 5, 3.6, a) + hi(x + dx - 1.5, y + dy - 1.5, 1.4);
      };
      const [ex, ey] = bz(P, 1);
      return s + tw(0.3, 30, 18) + tw(0.6, 22, 30) + vleaf(ex - 2, ey, 18, bzAng(P, 1) - 6, c, a) + sparkle(250, 64, 6, a) + sparkle(56, 250, 6, a) + dot(120, 150, 2.4, a);
    }),
    // Nuevos
    d("corner-deco", 300, 300, (c, a) => {
      let rays = "";
      for (let i = 0; i < 9; i++) {
        const t = ((6 + i * 9.75) * Math.PI) / 180, r1 = i % 2 ? 140 : 182, cs = Math.cos(t), sn = Math.sin(t);
        rays += bs(`M${f1(cs * 62)} ${f1(sn * 62)} L${f1(cs * r1)} ${f1(sn * r1)}`, i % 2 ? 4 : 6, i % 2 ? a : c, 0.9, 0.2) +
          diamond(+f1(cs * (r1 + 12)), +f1(sn * (r1 + 12)), 3.4, 3.4, i % 2 ? c : a);
      }
      return quarter(40, c) + arc(50, a, 3) + arc(208, a, 2, 1, 'stroke-dasharray="0.1 9"') + rays + hi(14, 14, 3) +
        sym(bs("M226 12 L290 12", 3.4, c, 0.9, 0.05) + bs("M236 22 L280 22", 1.6, a, 0.9, 0.05));
    }),
    d("corner-lace", 300, 300, (c, a) => {
      const R = 164, n = 9;
      let sc = "", eye = "", pet = "";
      for (let i = 0; i <= n; i++) {
        const t = ((i / n) * 90 * Math.PI) / 180;
        sc += dot(+f1(Math.cos(t) * R), +f1(Math.sin(t) * R), 18, a);
        eye += dot(+f1(Math.cos(t) * (R + 6)), +f1(Math.sin(t) * (R + 6)), 3.4, c);
      }
      for (let i = 0; i < 8; i++) {
        const g = 5.6 + i * 11.25, t = (g * Math.PI) / 180;
        pet += `<ellipse cx="${f1(Math.cos(t) * 112)}" cy="${f1(Math.sin(t) * 112)}" rx="5" ry="13" fill="${a}" transform="rotate(${f1(g + 90)} ${f1(Math.cos(t) * 112)} ${f1(Math.sin(t) * 112)})"/>`;
      }
      return quarter(R, a) + sc + eye + quarter(R - 14, c) + arc(R - 26, "#ffffff", 1.6, 0.4, 'stroke-dasharray="0.1 6"') + pet +
        quarter(76, a) + quarter(56, c) + arc(66, c, 1.4, 0.6) + hi(18, 18, 3) +
        sym(dot(214, 18, 2.6, a) + dot(232, 14, 1.8, a) + sparkle(252, 30, 6, a));
    }),
  ] };
