import { type DecoCategory, type Pt, d, blob, brush, bs, dot, sparkle, pathPts, loop } from "./parts";

/* Manchas: formas orgánicas en capas (sombra en el acento, brillo, textura de puntos o rayas finas), trazos de
   pincel seco con cerdas y salpicaduras pequeñas alrededor */

const f1 = (n: number) => n.toFixed(1);
// Azar con semilla: la misma mancha sale siempre igual
const rng = (seed: number) => {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};
const bpath = (cx: number, cy: number, r: number, seed: number[]) => /d="([^"]+)"/.exec(blob(cx, cy, r, seed, "x"))?.[1] ?? "";
const clip = (id: string, dd: string, inner: string) => `<defs><clipPath id="deco-${id}"><path d="${dd}"/></clipPath></defs><g clip-path="url(#deco-${id})">${inner}</g>`;
const op = (s: string, o: number) => `<g opacity="${o}">${s}</g>`;

// Pincel seco: un trazo central y cerdas sueltas a los lados que terminan a distinto largo
const dry = (pts: Pt[], w: number, c: string, seed = 1, n = 12) => {
  const r = rng(seed);
  let out = brush(pts, w * 0.74, c, 0.35, 0.2);
  const N = pts.map((_, i) => {
    const q0 = pts[Math.max(0, i - 1)], q1 = pts[Math.min(pts.length - 1, i + 1)];
    const dx = q1[0] - q0[0], dy = q1[1] - q0[1], l = Math.hypot(dx, dy) || 1;
    return [-dy / l, dx / l];
  });
  for (let k = 0; k < n; k++) {
    const o = (k / (n - 1) - 0.5) * w * 0.94;
    const edge = Math.abs(o) / (w / 2);
    const s0 = Math.floor(r() * pts.length * (0.02 + edge * 0.16));
    const e0 = pts.length - Math.floor(r() * pts.length * (0.03 + edge * 0.3));
    const ph = r() * 6;
    const seg = pts.slice(s0, e0).map((p, i) => {
      const oo = o + Math.sin(i * 0.08 + ph) * w * 0.025;
      return [p[0] + N[i + s0][0] * oo, p[1] + N[i + s0][1] * oo] as Pt;
    });
    if (seg.length > 3) out += brush(seg, (w / n) * (1.3 + r() * 1.3), c, 0.4 + r() * 0.4, 0.1 + r() * 0.3);
  }
  // salpicaduras finas al final del trazo
  const e = pts[pts.length - 1], q = pts[Math.max(0, pts.length - 6)];
  const dx = e[0] - q[0], dy = e[1] - q[1], l = Math.hypot(dx, dy) || 1;
  for (let k = 0; k < 4; k++) {
    const t = w * (0.3 + r() * 0.9), sd = (r() - 0.5) * w * 0.9;
    out += dot(+f1(e[0] + (dx / l) * t - (dy / l) * sd), +f1(e[1] + (dy / l) * t + (dx / l) * sd), +f1(w * (0.025 + r() * 0.04)), c);
  }
  return out;
};
const dryD = (dd: string, w: number, c: string, seed?: number, n?: number) => dry(pathPts(dd, 40), w, c, seed, n);

// Puntitos al azar dentro de un círculo (para dar grano)
const speckle = (cx: number, cy: number, rx: number, ry: number, n: number, rmax: number, c: string, seed = 3) => {
  const r = rng(seed);
  let s = "";
  for (let i = 0; i < n; i++) {
    const t = r() * Math.PI * 2, k = Math.sqrt(r());
    s += dot(+f1(cx + Math.cos(t) * rx * k), +f1(cy + Math.sin(t) * ry * k), +f1(rmax * (0.35 + r() * 0.65)), c);
  }
  return s;
};
// Gotita que sale disparada hacia `ang`
const drop = (x: number, y: number, r: number, ang: number, c: string) =>
  `<path d="M0 ${-r} C${r * 0.9} ${-r} ${r} ${-r * 0.2} ${r} 0 C${r} ${r * 0.6} ${r * 0.5} ${r} 0 ${r} C${-r * 1.2} ${r * 0.6} ${-r * 2.6} ${r * 0.15} ${-r * 3.2} 0 C${-r * 2.6} ${-r * 0.15} ${-r * 1.2} ${-r * 0.6} 0 ${-r}Z" fill="${c}" transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(ang)})"/>`;
// Brillo: arco blanco translúcido
const shine = (dd: string, w: number, o = 0.28) => `<path d="${dd}" fill="none" stroke="#ffffff" stroke-width="${w}" stroke-linecap="round" opacity="${o}"/>`;
// Rayas finas paralelas
const hatch = (x0: number, x1: number, y0: number, y1: number, gap: number, slope: number, c: string, w: number) => {
  let s = "";
  for (let x = x0 - (y1 - y0) * Math.abs(slope); x < x1; x += gap) s += `M${f1(x)} ${y1} L${f1(x + (y1 - y0) * slope)} ${y0} `;
  return `<path d="${s}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
};
// Ondas finas horizontales
const waves = (x0: number, x1: number, y0: number, y1: number, gap: number, amp: number, c: string, w: number) => {
  let s = "";
  for (let y = y0; y < y1; y += gap) {
    s += `M${x0} ${y}`;
    for (let x = x0; x < x1; x += 40) s += ` Q${x + 10} ${f1(y - amp)} ${x + 20} ${y} Q${x + 30} ${f1(y + amp)} ${x + 40} ${y}`;
  }
  return `<path d="${s}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
};

const S1 = [1, 0.85, 1.05, 0.9, 1.1, 0.8, 1, 0.92];
const S2 = [0.9, 1.1, 0.75, 1.05, 0.95, 1.12, 0.8];
const S3 = [1.15, 0.55, 0.6, 1.1, 0.58, 0.62];
const ST = [1, 0.86, 1.08, 0.9, 1.05, 0.84, 1.02];

export const blobs: DecoCategory = { id: "blobs", it: "Macchie", es: "Manchas", items: [
    d("blob-1", 300, 300, (c, a) =>
      blob(160, 160, 116, S1, a) + blob(148, 148, 116, S1, c) + blob(128, 122, 70, [1, 0.8, 1.05, 0.9, 1], "#ffffff", 0.1) +
      op(speckle(178, 186, 62, 50, 26, 3.6, a, 7), 0.75) + shine("M70 118 C78 88 98 66 126 54", 8) + dot(84, 152, 4.5, "#ffffff").replace("/>", ' opacity="0.3"/>') +
      dot(266, 58, 10, c) + dot(284, 84, 5, a) + dot(36, 262, 7, a) + dot(22, 240, 3.5, c) + sparkle(262, 252, 12, a)),
    d("blob-2", 300, 300, (c, a) => {
      const P = bpath(150, 154, 122, S2);
      return blob(160, 164, 122, S2, a, 0.55) + `<path d="${P}" fill="${c}"/>` +
        clip("blob2", P, hatch(20, 290, 20, 290, 16, 0.7, a, 2.4).replace("<path", '<path opacity="0.25"') + blob(196, 116, 56, [1, 0.8, 1.1, 0.9, 1], a) + blob(208, 104, 24, [1, 0.85, 1.1, 0.9], "#ffffff", 0.18)) +
        shine("M60 200 C58 168 66 136 86 110", 8, 0.25) + dot(40, 50, 9, a) + dot(62, 34, 4, c) + dot(270, 260, 6, a) + drop(286, 196, 5, -40, c);
    }),
    d("blob-3", 400, 260, (c, a) => {
      const P = bpath(200, 128, 160, S3);
      return blob(210, 142, 160, S3, a, 0.7) + `<path d="${P}" fill="${c}"/>` +
        clip("blob3", P, waves(30, 380, 108, 190, 14, 4, a, 2.4).replace("<path", '<path opacity="0.45"')) +
        shine("M98 104 C140 78 190 66 240 66", 8, 0.26) + dot(286, 82, 4, "#ffffff").replace("/>", ' opacity="0.35"/>') +
        dot(28, 40, 8, a) + dot(48, 26, 4, c) + dot(376, 222, 9, a) + dot(356, 240, 4, c) + sparkle(370, 40, 12, a);
    }),
    d("blob-duo", 300, 300, (c, a) => {
      const B = bpath(190, 172, 92, [0.9, 1.1, 0.8, 1, 0.95]);
      const dots = Array.from({ length: 14 }, (_, i) => Array.from({ length: 14 }, (_, j) => dot(90 + i * 14 + (j % 2) * 7, 70 + j * 14, 2.6, c)).join("")).join("");
      return brush(loop(132, 140, 112, 106, -60, 380, 0.05), 4, a, 0.2, 0.2) + blob(130, 140, 100, [1, 0.8, 1.1, 0.9, 1.05, 0.85], c, 0.92) +
        `<path d="${B}" fill="${a}" opacity="0.9"/>` + clip("blobduo", B, op(dots, 0.35)) +
        shine("M60 120 C64 92 82 70 108 60", 7, 0.25) + shine("M246 150 C254 172 252 200 238 222", 5, 0.35) +
        dot(262, 58, 8, c) + dot(280, 80, 4, a) + dot(48, 262, 5, a) + sparkle(270, 280, 11, c);
    }),
    d("brush", 600, 180, (c, a) =>
      bs("M70 150 C200 140 330 146 470 134", 6, a, 0.2, 0.15) + bs("M110 164 C200 158 280 160 360 154", 3.5, a, 0.2, 0.2) +
      dryD("M36 90 C130 60 260 68 380 72 C460 75 520 62 566 70", 66, c, 5, 15) +
      dot(584, 52, 4, a) + dot(574, 112, 3, a) + dot(20, 130, 3.5, a)),
    d("circle-soft", 300, 300, (c, a) => {
      const r = rng(11);
      let s = "";
      for (let i = 0; i < 4; i++) s += blob(150 + (r() - 0.5) * 12, 150 + (r() - 0.5) * 12, 132 - i * 4, Array.from({ length: 9 }, () => 0.92 + r() * 0.12), c, 0.16);
      s += blob(150, 150, 96, [1, 0.94, 1.03, 0.96, 1.02, 0.95, 1], c, 0.45) + blob(150, 150, 60, [1, 0.92, 1.04, 0.96, 1.02, 0.94], a);
      s += blob(140, 138, 30, [1, 0.9, 1.05, 0.95], "#ffffff", 0.22);
      for (let i = 0; i < 36; i++) {
        const t = (i / 36) * Math.PI * 2;
        s += dot(+f1(150 + Math.cos(t) * 114), +f1(150 + Math.sin(t) * 114), i % 3 ? 2.2 : 3.4, a);
      }
      return s + brush(loop(150, 150, 76, 76, -80, 300, 0.03), 3, a, 0.2, 0.2) + sparkle(258, 40, 13, a) + dot(40, 262, 5, a);
    }),
    d("blob-tall", 260, 400, (c, a) => {
      const g = (s: string) => `<g transform="translate(130 200) scale(0.8 1.25) translate(-150 -150)">${s}</g>`;
      const P = bpath(150, 150, 118, ST);
      return `<g transform="translate(10 8)">${g(`<path d="${P}" fill="${a}" opacity="0.6"/>`)}</g>` + g(`<path d="${P}" fill="${c}"/>`) +
        g(clip("blobtall", P, hatch(150, 290, 20, 290, 12, -0.25, a, 3).replace("<path", '<path opacity="0.35"'))) +
        op(speckle(98, 270, 30, 50, 16, 3, a, 19), 0.7) + shine("M64 150 C62 110 72 74 96 52", 8, 0.26) +
        dot(224, 46, 8, a) + dot(240, 70, 4, c) + dot(30, 360, 6, a) + sparkle(236, 360, 12, a);
    }),
    d("blob-ring", 300, 300, (c, a) => {
      const pts = pathPts(bpath(150, 150, 104, [1, 0.88, 1.06, 0.92, 1.04, 0.86, 1]), 14);
      const lp = [...pts, ...pts.slice(1, 12)];
      return blob(152, 152, 84, [1, 0.9, 1.05, 0.92, 1], a, 0.25) + dry(lp, 40, c, 23, 13) +
        brush(loop(150, 150, 60, 56, -40, 330, 0.06), 4, a, 0.2, 0.15) + dot(150, 150, 6, a) + dot(266, 44, 8, a) + dot(284, 66, 4, c) + dot(30, 270, 5, a);
    }),
    d("splash", 300, 300, (c, a) => {
      const seed = Array.from({ length: 16 }, (_, i) => (i % 2 ? 0.78 : 1.02) + ((i * 37) % 7) * 0.025);
      let s = blob(158, 158, 100, seed, a, 0.7) + blob(150, 150, 100, seed, c);
      const r = rng(31);
      for (let i = 0; i < 8; i++) {
        const t = (i / 8) * Math.PI * 2 + 0.3, dd = 112 + r() * 24, rr = 6 + r() * 7;
        s += drop(150 + Math.cos(t) * dd, 150 + Math.sin(t) * dd, rr, (t * 180) / Math.PI, i % 3 ? c : a);
      }
      s += speckle(150, 150, 140, 140, 18, 3.2, c, 37).replace(/<circle/g, '<circle opacity="0.8"');
      return s + blob(128, 126, 46, [1, 0.85, 1.1, 0.9, 1], "#ffffff", 0.12) + shine("M88 120 C94 98 108 82 128 74", 7, 0.3) + op(speckle(170, 172, 40, 34, 12, 3, a, 41), 0.8);
    }),
    d("brush-ring", 300, 300, (c, a) =>
      dry(loop(150, 152, 116, 112, -110, 345, 0.05), 30, c, 43, 12) + brush(loop(150, 152, 92, 88, 60, 250, 0.05), 3.5, a, 0.15, 0.15) +
      dot(150, 152, 5, a) + sparkle(256, 42, 14, a) + dot(278, 74, 4, a) + dot(30, 262, 5, a)),
    d("dots-blob", 300, 300, (c, a) => {
      let s = blob(160, 160, 118, [1, 0.9, 1.06, 0.94, 1.04, 0.9, 1], a, 0.3);
      for (let x = 14; x < 300; x += 17) for (let y = 14; y < 300; y += 17) {
        const xx = x + ((y / 17) % 2 ? 8.5 : 0);
        const dd = Math.hypot((xx - 150) / 1.08, y - 150) / 130;
        if (dd < 1) s += dot(xx, y, +f1(1.4 + (1 - dd) * 5.6), c);
      }
      return s + blob(200, 110, 36, [1, 0.85, 1.1, 0.9, 1], a, 0.85) + sparkle(266, 266, 13, a);
    }),
    d("brush-vertical", 180, 500, (c, a) =>
      bs("M140 70 C150 170 140 300 148 430", 5, a, 0.2, 0.15) + dryD("M86 26 C102 120 92 220 96 310 C99 380 92 430 88 474", 56, c, 53, 13) +
      dot(140, 40, 4, a) + dot(34, 480, 3, a)),
    // nuevas
    d("watercolor", 360, 300, (c, a) => {
      const r = rng(61);
      let s = "";
      for (let i = 0; i < 5; i++) s += blob(176 + (r() - 0.5) * 30, 150 + (r() - 0.5) * 20, 116 - i * 8, Array.from({ length: 10 }, () => 0.85 + r() * 0.25), c, 0.2);
      for (let i = 0; i < 3; i++) s += blob(150 + i * 18, 160 - i * 10, 62 - i * 8, Array.from({ length: 8 }, () => 0.85 + r() * 0.25), a, 0.32);
      s += brush(loop(178, 150, 122, 112, 150, 200, 0.04), 3, c, 0.15, 0.15, 0.6) + brush(loop(170, 152, 104, 96, -20, 120, 0.05), 2.4, a, 0.15, 0.15);
      return s + op(speckle(176, 150, 150, 120, 30, 3, c, 67), 0.4) + dot(330, 50, 8, c).replace("/>", ' opacity="0.5"/>') + dot(30, 250, 6, a) + sparkle(320, 260, 12, a);
    }),
    d("brush-swash", 600, 240, (c, a) =>
      dryD("M40 170 C150 120 300 110 420 96 C490 88 540 70 566 52", 40, a, 71, 12) +
      dryD("M30 96 C150 72 300 90 420 118 C480 132 530 150 570 176", 46, c, 73, 13) +
      sparkle(580, 110, 14, a) + dot(20, 200, 4, c)),
  ] };
