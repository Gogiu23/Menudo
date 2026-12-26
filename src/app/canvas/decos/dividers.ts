import { type DecoCategory, type Pt, d, leaf, petal, star, sparkle, brush, bs, dot, miniHeart } from "./parts";

// Piezas propias de los separadores (horizontales, largos y finos; el centro en x = 300)
const W = 600;
const f1 = (n: number) => n.toFixed(1);
// Lo mismo, reflejado a la derecha del centro
const mir = (s: string) => `<g transform="translate(${W} 0) scale(-1 1)">${s}</g>`;
const both = (s: string) => s + mir(s);
// Línea caligráfica: afilada en x1 (punta fina) y llena en x2 (punta redonda)
const taper = (x1: number, x2: number, y: number, w: number, c: string, op = 1) => {
  const h = w / 2, m = (x1 + x2) / 2, sw = x2 > x1 ? 1 : 0;
  return `<path d="M${x1} ${y} Q${m} ${y - h * 0.55} ${x2} ${y - h} A${h} ${h} 0 0 ${sw} ${x2} ${y + h} Q${m} ${y + h * 0.55} ${x1} ${y}Z" fill="${c}"${op < 1 ? ` opacity="${op}"` : ""}/>`;
};
// Huso: fino en las dos puntas y lleno en el medio
const lens = (x1: number, x2: number, y: number, w: number, c: string, op = 1) => {
  const m = (x1 + x2) / 2;
  return `<path d="M${x1} ${y} Q${m} ${y - w} ${x2} ${y} Q${m} ${y + w} ${x1} ${y}Z" fill="${c}"${op < 1 ? ` opacity="${op}"` : ""}/>`;
};
const diamond = (x: number, y: number, rx: number, ry: number, c: string, op = 1) =>
  `<path d="M${x} ${y - ry} L${x + rx} ${y} L${x} ${y + ry} L${x - rx} ${y}Z" fill="${c}"${op < 1 ? ` opacity="${op}"` : ""}/>`;
// Hoja con nervio central
const vleaf = (x: number, y: number, len: number, ang: number, c: string, v: string) =>
  leaf(x, y, len, ang, c) +
  `<path d="M${f1(len * 0.12)} 0 Q${f1(len * 0.5)} ${f1(-len * 0.04)} ${f1(len * 0.84)} 0" fill="none" stroke="${v}" stroke-width="${f1(Math.max(1, len * 0.05))}" stroke-linecap="round" opacity="0.55" transform="translate(${x} ${y}) rotate(${ang})"/>`;
const hi = (x: number, y: number, r: number) => dot(x, y, r, "#ffffff").replace("/>", ' opacity="0.45"/>');
// Espiral que se cierra hacia dentro, empezando en (x, y) y yendo hacia la derecha
const spiral = (x: number, y: number, r0: number, r1: number, turns: number, up = 1): Pt[] =>
  Array.from({ length: 90 }, (_, i) => {
    const u = i / 89, t = Math.PI / 2 - u * turns * Math.PI * 2, r = r0 + (r1 - r0) * u;
    return [x + Math.cos(t) * r, y - r0 * up + Math.sin(t) * r * up] as Pt;
  });
const line = (x1: number, y1: number, x2: number, y2: number, n = 30): Pt[] =>
  Array.from({ length: n }, (_, i) => [x1 + ((x2 - x1) * i) / (n - 1), y1 + ((y2 - y1) * i) / (n - 1)] as Pt);

export const dividers: DecoCategory = { id: "dividers", it: "Divisori", es: "Separadores", items: [
    d("div-diamond", 600, 64, (c, a) =>
      both(taper(12, 250, 32, 5, c) + lens(70, 246, 41, 1.2, a) + diamond(262, 32, 6, 6, a) + dot(240, 22, 2, a)) +
      diamond(304, 35, 25, 25, a, 0.7) + diamond(300, 32, 25, 25, c) + diamond(300, 32, 12, 12, a) + dot(300, 32, 3.5, c)),
    d("div-dots", 600, 44, (c, a) =>
      both(taper(12, 230, 22, 4, c) + lens(80, 226, 29, 1, a) + dot(242, 22, 2, a) + dot(254, 22, 3, a) + dot(268, 22, 4.5, c)) +
      `<circle cx="300" cy="22" r="16" fill="none" stroke="${a}" stroke-width="2.2"/>` + dot(300, 22, 11, c) + hi(296, 18, 3.2) +
      dot(300, 3.5, 2, a) + dot(300, 40.5, 2, a)),
    d("div-wave", 600, 60, (c, a) => {
      const wave = (ph: number, k: number) => Array.from({ length: 240 }, (_, i) => {
        const t = i / 239;
        return [24 + t * 552, 30 + Math.sin(t * Math.PI * 12 + ph) * (3 + Math.sin(Math.PI * t) * 15) * k] as Pt;
      });
      return brush(wave(Math.PI, 0.75), 3.5, a, 0.1, 0.1, 0.9) + brush(wave(0, 1), 7, c, 0.08, 0.08) +
        dot(12, 30, 3.5, a) + dot(588, 30, 3.5, a) + both(dot(32 + 46 * 5.5, 12, 2, a));
    }),
    d("div-flourish", 600, 90, (c, a) =>
      both(bs("M308 42 C330 20 376 16 396 38 C410 54 398 72 380 66 C366 61 368 44 382 44 C390 44 392 52 386 54", 6, c, 0.25, 0.55) +
        bs("M403 55 C440 68 506 58 588 42", 6, c, 0.6, 0.04) + bs("M336 60 C380 78 450 74 530 60", 2.4, a, 0.1, 0.1) +
        leaf(352, 24, 13, -60, a) + dot(546, 58, 2.2, a) + dot(560, 34, 1.8, a)) +
      diamond(300, 46, 11, 16, a) + diamond(300, 46, 4.5, 7, c) + dot(300, 18, 3.4, a) + dot(300, 74, 3.4, a)),
    d("div-stars", 600, 64, (c, a) =>
      both(taper(12, 226, 32, 4.5, c) + lens(80, 222, 40, 1.1, a) + dot(236, 32, 2.2, c) +
        `<polygon points="${star(256, 32, 12, 5, 5)}" fill="${a}"/>` + sparkle(276, 12, 5, a) + dot(272, 52, 2, c)) +
      `<polygon points="${star(303, 35, 25, 10.5, 5)}" fill="${a}" opacity="0.7"/><polygon points="${star(300, 32, 25, 10.5, 5)}" fill="${c}" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>` +
      `<polygon points="${star(300, 32, 8, 3.4, 5)}" fill="#ffffff" opacity="0.4"/>`),
    d("div-branch", 600, 84, (c, a) => {
      const y = (x: number) => 44 - Math.sin(((x - 300) / 288) * Math.PI) * 6;
      const pts = Array.from({ length: 60 }, (_, i) => { const x = 306 + (i / 59) * 280; return [x, y(x)] as Pt; });
      let s = brush(pts, 4, c, 0.9, 0.1);
      for (let k = 1; k <= 6; k++) {
        const x = 300 + k * 42, yy = y(x), l = 30 - k * 2.2;
        s += vleaf(x, yy, l, -36, k % 2 ? c : a, k % 2 ? a : c) + vleaf(x + 10, y(x + 10), l * 0.9, 34, k % 2 ? a : c, k % 2 ? c : a);
        if (k < 6) s += dot(x + 22, y(x + 22) - 9, 2.2, a);
      }
      s += vleaf(584, y(584), 16, -6, c, a);
      return both(s) + dot(300, 44, 9, a) + dot(300, 44, 4, c) + dot(286, 32, 2.6, c) + dot(314, 32, 2.6, c);
    }),
    d("div-double", 600, 40, (c, a) =>
      lens(12, 588, 14, 4.5, c) + lens(70, 530, 27, 1.5, a) + both(dot(56, 27, 2.4, a) + dot(42, 27, 1.5, a)) +
      diamond(300, 27, 6, 6, c) + dot(300, 27, 2, a)),
    d("div-heart", 600, 64, (c, a) => {
      const h = "M300 56 C266 36 264 10 285 10 C294 10 300 17 300 22 C300 17 306 10 315 10 C336 10 334 36 300 56Z";
      return both(taper(12, 246, 33, 4.5, c) + lens(80, 242, 41, 1.1, a) + miniHeart(262, 32, 7, a, -16) + dot(244, 22, 2, a)) +
        `<path d="${h}" fill="${a}" opacity="0.75" transform="translate(4 3)"/><path d="${h}" fill="${c}"/>` +
        bs("M281 26 C280 20 283 15 289 15", 3.2, "#ffffff", 0.4, 0.4, 0.5) + sparkle(334, 9, 5, a) + dot(266, 50, 1.8, a);
    }),
    d("div-zigzag", 600, 56, (c, a) => {
      const zig = (dy: number, k: number) => {
        const p: Pt[] = Array.from({ length: 21 }, (_, i) => { const t = i / 20; return [24 + t * 552, 28 + dy + (i % 2 ? -1 : 1) * (4 + Math.sin(Math.PI * t) * 12) * k]; });
        let s = `M${f1(p[0][0])} ${f1(p[0][1])}`;
        for (let i = 1; i < 20; i++) s += ` L${f1(p[i][0] - (p[i][0] - p[i - 1][0]) * 0.2)} ${f1(p[i][1] - (p[i][1] - p[i - 1][1]) * 0.2)} Q${f1(p[i][0])} ${f1(p[i][1])} ${f1(p[i][0] + (p[i + 1][0] - p[i][0]) * 0.2)} ${f1(p[i][1] + (p[i + 1][1] - p[i][1]) * 0.2)}`;
        return s + ` L${f1(p[20][0])} ${f1(p[20][1])}`;
      };
      let dots = "";
      for (let i = 1; i < 20; i += 2) { const t = i / 20; dots += dot(24 + t * 552, 28 + (4 + Math.sin(Math.PI * t) * 12) + 4.5, 1.8 + Math.sin(Math.PI * t) * 1.2, a); }
      return bs(zig(6, 0.8), 2.6, a, 0.1, 0.1, 0.8) + bs(zig(-2, 1), 5.5, c, 0.1, 0.1) + dot(12, 30, 3, a) + dot(588, 30, 3, a) + dots;
    }),
    d("div-chevrons", 600, 60, (c, a) => {
      const chev = (x: number, h: number, w: number, col: string) => bs(`M${x - h * 0.8} ${30 - h} L${x - 1.5} ${30 - 1.5} Q${x} 30 ${x - 1.5} ${31.5} L${x - h * 0.8} ${30 + h}`, w, col, 0.25, 0.25);
      return both(taper(12, 214, 30, 4.5, c) + lens(80, 210, 38, 1.1, a) + chev(234, 8, 4, a) + chev(252, 11, 4.5, a) + chev(272, 14, 5, c)) +
        diamond(300, 30, 11, 14, c) + diamond(300, 30, 4.5, 6, a) + dot(300, 8, 2.2, a) + dot(300, 52, 2.2, a);
    }),
    d("div-dashes", 600, 40, (c, a) => {
      let s = lens(272, 328, 20, 4.2, c);
      for (let k = 1, x = 328; k <= 6; k++) {
        const len = 44 - k * 4.5, g = 12 - k * 0.6, r = 3.2 - k * 0.3;
        s += mir(dot(x + g / 2 + r - 2, 20, r, a)) + dot(x + g / 2 + r - 2, 20, r, a);
        x += g + r * 2 - 4;
        s += lens(x, x + len, 20, 4.2 - k * 0.3, c) + mir(lens(x, x + len, 20, 4.2 - k * 0.3, c));
        x += len;
      }
      return s + dot(300, 9, 1.8, a) + dot(300, 31, 1.8, a);
    }),
    d("div-leaves", 600, 84, (c, a) =>
      both(taper(12, 238, 44, 4, c) + lens(80, 234, 51, 1.1, a) + dot(226, 34, 2, a)) +
      vleaf(300, 46, 38, -128, a, c) + vleaf(300, 46, 38, -52, a, c) +
      vleaf(300, 46, 52, -166, c, a) + vleaf(300, 46, 52, -14, c, a) + vleaf(300, 46, 34, -90, c, a) +
      dot(300, 50, 5, a) + hi(298.5, 48.5, 1.6) + dot(276, 62, 2.4, a) + dot(324, 62, 2.4, a) + dot(300, 66, 2, c)),
    d("div-flower", 600, 84, (c, a) => {
      let p = "";
      for (let i = 0; i < 6; i++) p += petal(300, 42, 19, 30 + i * 60, a);
      for (let i = 0; i < 6; i++) p += petal(300, 42, 16, i * 60, c);
      return both(taper(12, 236, 42, 4, c) + lens(80, 232, 49, 1.1, a) + vleaf(244, 42, 20, -32, a, c) + vleaf(244, 42, 20, 32, a, c) + dot(224, 32, 2, a) + dot(224, 52, 2, a)) +
        p + dot(300, 42, 8, a) + dot(300, 42, 3.4, c) + hi(297, 39, 2);
    }),
    d("div-scroll", 600, 80, (c, a) =>
      both(brush([...line(12, 46, 244, 46), ...spiral(244, 46, 15, 3, 1.35).slice(1)], 5, c, 0.04, 0.6) +
        bs("M120 54 C170 58 214 60 242 56", 2.2, a, 0.1, 0.5) + dot(268, 48, 2.6, a) + dot(210, 36, 2, a)) +
      diamond(300, 46, 10, 15, c) + diamond(300, 46, 4, 6, a) + dot(300, 22, 2.6, a) + dot(300, 70, 2.6, a)),
    d("div-dots-row", 600, 40, (c, a) =>
      lens(14, 586, 20, 1.3, a) +
      Array.from({ length: 15 }, (_, i) => {
        const k = 1 - Math.abs(i - 7) / 7, r = 2.4 + k * 5.6, x = 20 + i * 40;
        return dot(x, 20, r, i % 2 ? a : c) + hi(x - r * 0.32, 20 - r * 0.32, r * 0.3) + (i < 14 ? dot(x + 20, 20, 0.9 + k * 1.1, i % 2 ? c : a) : "");
      }).join("")),
    // Nuevos
    d("div-deco", 600, 64, (c, a) => {
      let fan = "";
      for (let i = 0; i < 11; i++) {
        const t = Math.PI + (Math.PI * (i + 0.5)) / 11, r1 = i % 2 ? 22 : 30;
        fan += bs(`M${f1(300 + Math.cos(t) * 13)} ${f1(50 + Math.sin(t) * 13)} L${f1(300 + Math.cos(t) * r1)} ${f1(50 + Math.sin(t) * r1)}`, i % 2 ? 2.6 : 3.6, i % 2 ? a : c, 0.9, 0.3);
      }
      return both(taper(12, 258, 50, 4.5, c) + taper(110, 258, 43, 1.8, a) + taper(160, 258, 57, 1.8, a) + dot(266, 43, 1.8, a) + dot(266, 57, 1.8, a)) +
        `<path d="M264 50 A36 36 0 0 1 336 50" fill="none" stroke="${a}" stroke-width="1.4" stroke-dasharray="0.1 5" stroke-linecap="round"/>` +
        `<path d="M290 50 A10 10 0 0 1 310 50Z" fill="${c}"/>` + fan + dot(300, 50, 3, a) + diamond(300, 7, 3, 4, c);
    }),
    d("div-swash", 600, 80, (c, a) =>
      both(bs("M300 42 C256 40 180 26 120 46 C84 58 46 60 36 42 C28 28 46 18 58 28 C66 36 58 46 48 42", 6.5, c, 0.95, 0.35) +
        bs("M292 52 C250 46 190 46 140 58", 2.2, a, 0.6, 0.05) + dot(70, 60, 2.4, a) + dot(124, 30, 1.8, a)) +
      sparkle(300, 20, 8, a) + dot(300, 60, 2.6, a) + dot(284, 24, 1.6, c) + dot(316, 24, 1.6, c)),
  ] };
