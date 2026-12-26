/* Galería de decoraciones (sección «Immagini»): dibujos propios en SVG, listos para cualquier diseño (marcos, separadores,
   hojas, etiquetas…), sin buscar en la web y sin licencias de terceros. Cada uno es una función del color elegido en la
   galería (c) y de uno de acompañamiento (a), así el mismo dibujo sirve en cualquier paleta. Al añadirlo se convierte en
   PNG transparente (como cualquier imagen) a buen tamaño para imprimir. */

export type Deco = { id: string; w: number; h: number; draw: (c: string, a: string) => string };
export type DecoCategory = { id: string; it: string; es: string; items: Deco[] };

const d = (id: string, w: number, h: number, draw: Deco["draw"]): Deco => ({ id, w, h, draw });
const st = (c: string, sw: number, extra = "") => `fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" ${extra}`;

// Piezas que se repiten
const petal = (cx: number, cy: number, r: number, ang: number, c: string) =>
  `<ellipse cx="${cx}" cy="${cy - r}" rx="${r * 0.42}" ry="${r}" fill="${c}" transform="rotate(${ang} ${cx} ${cy})"/>`;
const flower = (cx: number, cy: number, r: number, n: number, c: string, a: string) =>
  Array.from({ length: n }, (_, i) => petal(cx, cy, r, (360 / n) * i, c)).join("") + `<circle cx="${cx}" cy="${cy}" r="${r * 0.38}" fill="${a}"/>`;
const leaf = (x: number, y: number, len: number, ang: number, c: string) =>
  `<path d="M0 0 C ${len * 0.3} ${-len * 0.28} ${len * 0.75} ${-len * 0.24} ${len} 0 C ${len * 0.75} ${len * 0.24} ${len * 0.3} ${len * 0.28} 0 0Z" fill="${c}" transform="translate(${x} ${y}) rotate(${ang})"/>`;
const star = (cx: number, cy: number, R: number, r: number, n: number) => {
  const p: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const rad = ((Math.PI * i) / n) - Math.PI / 2;
    const k = i % 2 ? r : R;
    p.push(`${(cx + Math.cos(rad) * k).toFixed(2)},${(cy + Math.sin(rad) * k).toFixed(2)}`);
  }
  return p.join(" ");
};
const sparkle = (cx: number, cy: number, r: number, c: string) =>
  `<path d="M${cx} ${cy - r} Q${cx + r * 0.12} ${cy - r * 0.12} ${cx + r} ${cy} Q${cx + r * 0.12} ${cy + r * 0.12} ${cx} ${cy + r} Q${cx - r * 0.12} ${cy + r * 0.12} ${cx - r} ${cy} Q${cx - r * 0.12} ${cy - r * 0.12} ${cx} ${cy - r}Z" fill="${c}"/>`;
const blob = (cx: number, cy: number, r: number, seed: number[], c: string, op = 1) => {
  const n = seed.length;
  const pts = seed.map((k, i) => {
    const t = (2 * Math.PI * i) / n;
    return [cx + Math.cos(t) * r * k, cy + Math.sin(t) * r * k];
  });
  let path = "";
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    if (i === 0) path += `M${p1[0].toFixed(1)} ${p1[1].toFixed(1)}`;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    path += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return `<path d="${path}Z" fill="${c}" opacity="${op}"/>`;
};
const branch = (x: number, y: number, len: number, c: string, flip = 1) => {
  const l = len * 0.085; // las hojas, a escala de la rama
  let s = `<path d="M${x} ${y} Q${x + len / 2} ${y - 10 * flip} ${x + len} ${y}" ${st(c, 4)}/>`;
  for (let i = 1; i < 7; i++) {
    const px = x + (len * i) / 7;
    const py = y - Math.sin((Math.PI * i) / 7) * 5 * flip;
    s += leaf(px, py, l, -50 * flip, c) + leaf(px, py, l, 30 * flip, c);
  }
  s += leaf(x + len, y, l, -10 * flip, c);
  return s;
};

// Trazo de pincel para los garabatos: el camino (M, L, Q, C, Z absolutos) se convierte en una forma rellena de
// grosor variable, fino en las puntas y lleno en el centro, como hecho a mano con rotulador de punta pincel
type Pt = [number, number];
const pathPts = (dstr: string, steps = 24): Pt[] => {
  const t = dstr.match(/[MLCQZ]|-?\d*\.?\d+/g) ?? [];
  const out: Pt[] = [];
  let i = 0, cmd = "", cur: Pt = [0, 0], start: Pt = [0, 0];
  const n = () => +t[i++];
  const line = (q: Pt) => {
    for (let k = 1; k <= steps; k++) out.push([cur[0] + ((q[0] - cur[0]) * k) / steps, cur[1] + ((q[1] - cur[1]) * k) / steps]);
    cur = q;
  };
  while (i < t.length) {
    if (/[MLCQZ]/.test(t[i])) cmd = t[i++];
    if (cmd === "M") {
      cur = start = [n(), n()];
      out.push(cur);
      cmd = "L";
    } else if (cmd === "L") line([n(), n()]);
    else if (cmd === "Z") {
      line(start);
      cmd = "";
    } else if (cmd === "Q") {
      const c1: Pt = [n(), n()], q: Pt = [n(), n()];
      for (let k = 1; k <= steps; k++) {
        const u = k / steps, v = 1 - u;
        out.push([v * v * cur[0] + 2 * v * u * c1[0] + u * u * q[0], v * v * cur[1] + 2 * v * u * c1[1] + u * u * q[1]]);
      }
      cur = q;
    } else if (cmd === "C") {
      const c1: Pt = [n(), n()], c2: Pt = [n(), n()], q: Pt = [n(), n()];
      for (let k = 1; k <= steps; k++) {
        const u = k / steps, v = 1 - u;
        out.push([v * v * v * cur[0] + 3 * v * v * u * c1[0] + 3 * v * u * u * c2[0] + u * u * u * q[0], v * v * v * cur[1] + 3 * v * v * u * c1[1] + 3 * v * u * u * c2[1] + u * u * u * q[1]]);
      }
      cur = q;
    } else i++; // algo que no se entiende: se salta
  }
  return out;
};
// m0 / m1: grosor relativo en el inicio y en el final del trazo (1 = lleno)
const brush = (pts: Pt[], w: number, c: string, m0 = 0.15, m1 = 0.15, op = 1) => {
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const tot = len[len.length - 1] || 1;
  const f = (t: number) => (t < 0.3 ? m0 + (1 - m0) * Math.sin(((t / 0.3) * Math.PI) / 2) : t > 0.7 ? m1 + (1 - m1) * Math.sin((((1 - t) / 0.3) * Math.PI) / 2) : 1);
  const L: string[] = [], R: string[] = [];
  pts.forEach((p, i) => {
    const q0 = pts[Math.max(0, i - 1)], q1 = pts[Math.min(pts.length - 1, i + 1)];
    const dx = q1[0] - q0[0], dy = q1[1] - q0[1], dl = Math.hypot(dx, dy) || 1;
    const hw = (w * f(len[i] / tot)) / 2, nx = (-dy / dl) * hw, ny = (dx / dl) * hw;
    L.push(`${(p[0] + nx).toFixed(1)} ${(p[1] + ny).toFixed(1)}`);
    R.push(`${(p[0] - nx).toFixed(1)} ${(p[1] - ny).toFixed(1)}`);
  });
  const e0 = pts[0], e1 = pts[pts.length - 1];
  const o = op < 1 ? ` opacity="${op}"` : "";
  // las puntas, redondeadas
  return `<g${o}><path d="M${L.join(" L")} L${R.reverse().join(" L")}Z" fill="${c}"/><circle cx="${e0[0].toFixed(1)}" cy="${e0[1].toFixed(1)}" r="${((w * m0) / 2).toFixed(1)}" fill="${c}"/><circle cx="${e1[0].toFixed(1)}" cy="${e1[1].toFixed(1)}" r="${((w * m1) / 2).toFixed(1)}" fill="${c}"/></g>`;
};
const bs = (dstr: string, w: number, c: string, m0?: number, m1?: number, op?: number) => brush(pathPts(dstr), w, c, m0, m1, op);
const dot = (x: number, y: number, r: number, c: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const miniHeart = (x: number, y: number, s: number, c: string, rot = 0) =>
  `<path d="M0 9 C-7 4 -10 0 -10 -4 C-10 -9 -3 -11 0 -5 C3 -11 10 -9 10 -4 C10 0 7 4 0 9Z" fill="${c}" transform="translate(${x} ${y}) rotate(${rot}) scale(${s / 10})"/>`;
// Círculo (o elipse) hecho a mano: da algo más de una vuelta y no cierra exacto
const loop = (cx: number, cy: number, rx: number, ry: number, from = -100, turn = 400, wob = 0.04): Pt[] =>
  Array.from({ length: 121 }, (_, i) => {
    const t = ((from + (turn * i) / 120) * Math.PI) / 180;
    const k = 1 + Math.sin(t * 3) * wob + (i / 120) * 0.06;
    return [cx + Math.cos(t) * rx * k, cy + Math.sin(t) * ry * k] as Pt;
  });

export const DECO_CATEGORIES: DecoCategory[] = [
  { id: "frames", it: "Cornici", es: "Marcos", items: [
    d("frame-double", 300, 400, (c) => `<rect x="10" y="10" width="280" height="380" rx="6" ${st(c, 5)}/><rect x="24" y="24" width="252" height="352" rx="3" ${st(c, 2)}/>`),
    d("frame-round", 300, 400, (c, a) => `<rect x="12" y="12" width="276" height="376" rx="40" ${st(c, 6)}/><rect x="26" y="26" width="248" height="348" rx="30" ${st(a, 2, 'stroke-dasharray="2 10"')}/>`),
    d("frame-corners", 300, 400, (c) => {
      const k = (x: number, y: number, sx: number, sy: number) => `<path d="M${x} ${y + 60 * sy} L${x} ${y} L${x + 60 * sx} ${y}" ${st(c, 6)}/><path d="M${x + 14 * sx} ${y + 40 * sy} Q${x + 14 * sx} ${y + 14 * sy} ${x + 40 * sx} ${y + 14 * sy}" ${st(c, 3)}/><circle cx="${x + 24 * sx}" cy="${y + 24 * sy}" r="5" fill="${c}"/>`;
      return k(12, 12, 1, 1) + k(288, 12, -1, 1) + k(12, 388, 1, -1) + k(288, 388, -1, -1);
    }),
    d("frame-dots", 300, 400, (c) => {
      let s = "";
      for (let x = 20; x <= 280; x += 20) s += `<circle cx="${x}" cy="20" r="4" fill="${c}"/><circle cx="${x}" cy="380" r="4" fill="${c}"/>`;
      for (let y = 40; y <= 360; y += 20) s += `<circle cx="20" cy="${y}" r="4" fill="${c}"/><circle cx="280" cy="${y}" r="4" fill="${c}"/>`;
      return s;
    }),
    d("frame-arch", 300, 400, (c, a) => `<path d="M20 390 V150 A130 130 0 0 1 280 150 V390 Z" ${st(c, 6)}/><path d="M36 376 V152 A114 114 0 0 1 264 152 V376 Z" ${st(a, 2)}/>`),
    d("frame-wreath", 400, 400, (c, a) => {
      let s = "";
      for (let i = 0; i < 28; i++) {
        const t = (2 * Math.PI * i) / 28;
        const x = 200 + Math.cos(t) * 160, y = 200 + Math.sin(t) * 160;
        s += leaf(x, y, 34, (t * 180) / Math.PI + 70, i % 2 ? c : a);
      }
      return `<circle cx="200" cy="200" r="160" ${st(c, 3)}/>` + s;
    }),
    d("frame-ticket", 400, 240, (c) => `<path d="M20 20 H380 V95 A25 25 0 0 0 380 145 V220 H20 V145 A25 25 0 0 0 20 95 Z" ${st(c, 6)}/><line x1="300" y1="30" x2="300" y2="210" ${st(c, 3, 'stroke-dasharray="8 10"')}/>`),
    d("frame-oval", 300, 400, (c, a) => `<ellipse cx="150" cy="200" rx="135" ry="185" ${st(c, 6)}/><ellipse cx="150" cy="200" rx="120" ry="170" ${st(a, 2)}/>`),
    d("frame-scallop", 300, 400, (c) => {
      let p = "M30 30";
      for (let x = 30; x < 270; x += 30) p += ` Q${x + 15} 8 ${x + 30} 30`;
      for (let y = 30; y < 370; y += 34) p += ` Q292 ${y + 17} 270 ${y + 34}`;
      for (let x = 270; x > 30; x -= 30) p += ` Q${x - 15} 392 ${x - 30} 370`;
      for (let y = 370; y > 30; y -= 34) p += ` Q8 ${y - 17} 30 ${y - 34}`;
      return `<path d="${p}Z" ${st(c, 5)}/>`;
    }),
    d("frame-circle-double", 400, 400, (c, a) => `<circle cx="200" cy="200" r="185" ${st(c, 7)}/><circle cx="200" cy="200" r="165" ${st(a, 3)}/><circle cx="200" cy="200" r="152" ${st(c, 1.5, 'stroke-dasharray="2 8"')}/>`),
    d("frame-hexagon", 400, 400, (c, a) => `<polygon points="200,15 360,107 360,293 200,385 40,293 40,107" ${st(c, 7)}/><polygon points="200,40 338,120 338,280 200,360 62,280 62,120" ${st(a, 2.5)}/>`),
    d("frame-braces", 400, 300, (c) => `<path d="M90 20 C50 20 60 60 60 110 C60 140 40 150 20 150 C40 150 60 160 60 190 C60 240 50 280 90 280" ${st(c, 7)}/><path d="M310 20 C350 20 340 60 340 110 C340 140 360 150 380 150 C360 150 340 160 340 190 C340 240 350 280 310 280" ${st(c, 7)}/>`),
    d("frame-deco", 300, 400, (c, a) => {
      const k = (x: number, y: number, sx: number, sy: number) => `<path d="M${x} ${y + 70 * sy} V${y + 30 * sy} H${x + 15 * sx} V${y + 15 * sy} H${x + 30 * sx} V${y} H${x + 70 * sx}" ${st(c, 5)}/><path d="M${x + 26 * sx} ${y + 26 * sy} L${x + 40 * sx} ${y + 40 * sy}" ${st(a, 4)}/>`;
      return `<rect x="40" y="40" width="220" height="320" ${st(a, 2)}/>` + k(15, 15, 1, 1) + k(285, 15, -1, 1) + k(15, 385, 1, -1) + k(285, 385, -1, -1);
    }),
    d("frame-polaroid", 300, 360, (c, a) => `<rect x="10" y="10" width="280" height="340" rx="6" fill="${c}"/><rect x="30" y="30" width="240" height="240" rx="3" fill="${a}" opacity="0.35"/><rect x="30" y="30" width="240" height="240" rx="3" ${st("#ffffff", 3)}/>`),
    d("frame-stitch", 300, 400, (c, a) => `<rect x="12" y="12" width="276" height="376" rx="18" fill="${c}" opacity="0.15"/><rect x="12" y="12" width="276" height="376" rx="18" ${st(c, 4)}/><rect x="28" y="28" width="244" height="344" rx="10" ${st(a, 3, 'stroke-dasharray="12 9"')}/>`),
  ] },
  { id: "dividers", it: "Divisori", es: "Separadores", items: [
    d("div-diamond", 600, 60, (c) => `<line x1="10" y1="30" x2="260" y2="30" ${st(c, 4)}/><line x1="340" y1="30" x2="590" y2="30" ${st(c, 4)}/><path d="M300 8 L322 30 L300 52 L278 30Z" fill="${c}"/>`),
    d("div-dots", 600, 40, (c, a) => `<line x1="10" y1="20" x2="250" y2="20" ${st(c, 3)}/><line x1="350" y1="20" x2="590" y2="20" ${st(c, 3)}/><circle cx="270" cy="20" r="6" fill="${a}"/><circle cx="300" cy="20" r="9" fill="${c}"/><circle cx="330" cy="20" r="6" fill="${a}"/>`),
    d("div-wave", 600, 50, (c) => `<path d="M10 25 ${Array.from({ length: 12 }, (_, i) => `Q${35 + i * 48} ${i % 2 ? 45 : 5} ${58 + i * 48} 25`).join(" ")}" ${st(c, 5)}/>`),
    d("div-flourish", 600, 80, (c) => `<path d="M20 40 C120 40 180 10 240 30 C270 40 280 60 260 62 C240 64 238 40 260 34 C285 28 300 40 300 40 C300 40 315 28 340 34 C362 40 360 64 340 62 C320 60 330 40 360 30 C420 10 480 40 580 40" ${st(c, 4)}/>`),
    d("div-stars", 600, 60, (c, a) => `<line x1="10" y1="30" x2="230" y2="30" ${st(c, 3)}/><line x1="370" y1="30" x2="590" y2="30" ${st(c, 3)}/><polygon points="${star(260, 30, 14, 6, 5)}" fill="${a}"/><polygon points="${star(300, 30, 20, 8, 5)}" fill="${c}"/><polygon points="${star(340, 30, 14, 6, 5)}" fill="${a}"/>`),
    d("div-branch", 600, 80, (c) => branch(30, 50, 540, c)),
    d("div-double", 600, 40, (c) => `<line x1="10" y1="12" x2="590" y2="12" ${st(c, 5)}/><line x1="10" y1="28" x2="590" y2="28" ${st(c, 2)}/>`),
    d("div-heart", 600, 60, (c) => `<line x1="10" y1="32" x2="265" y2="32" ${st(c, 3)}/><line x1="335" y1="32" x2="590" y2="32" ${st(c, 3)}/><path d="M300 52 C270 32 272 10 288 10 C296 10 300 18 300 20 C300 18 304 10 312 10 C328 10 330 32 300 52Z" fill="${c}"/>`),
    d("div-zigzag", 600, 50, (c) => `<path d="M10 25 ${Array.from({ length: 20 }, (_, i) => `L${39 + i * 29} ${i % 2 ? 10 : 40}`).join(" ")}" ${st(c, 4)}/>`),
    d("div-chevrons", 600, 60, (c, a) => `<line x1="10" y1="30" x2="240" y2="30" ${st(c, 3)}/><line x1="360" y1="30" x2="590" y2="30" ${st(c, 3)}/><path d="M262 14 L278 30 L262 46 M292 14 L308 30 L292 46 M322 14 L338 30 L322 46" ${st(a, 5)}/>`),
    d("div-dashes", 600, 40, (c) => `<line x1="10" y1="20" x2="590" y2="20" ${st(c, 5, 'stroke-dasharray="26 16"')}/>`),
    d("div-leaves", 600, 80, (c, a) => `<line x1="10" y1="40" x2="250" y2="40" ${st(c, 3)}/><line x1="350" y1="40" x2="590" y2="40" ${st(c, 3)}/>` + leaf(300, 40, 46, -155, c) + leaf(300, 40, 46, -25, c) + leaf(300, 40, 34, -90, a)),
    d("div-flower", 600, 80, (c, a) => `<line x1="10" y1="40" x2="262" y2="40" ${st(c, 3)}/><line x1="338" y1="40" x2="590" y2="40" ${st(c, 3)}/>` + flower(300, 40, 22, 6, c, a)),
    d("div-scroll", 600, 80, (c) => `<line x1="10" y1="40" x2="230" y2="40" ${st(c, 3)}/><line x1="370" y1="40" x2="590" y2="40" ${st(c, 3)}/><path d="M230 40 C250 40 255 18 275 22 C292 26 288 48 272 46 C260 44 264 30 276 32 M370 40 C350 40 345 62 325 58 C308 54 312 32 328 34 C340 36 336 50 324 48" ${st(c, 4)}/><circle cx="300" cy="40" r="6" fill="${c}"/>`),
    d("div-dots-row", 600, 40, (c, a) => Array.from({ length: 15 }, (_, i) => `<circle cx="${20 + i * 40}" cy="20" r="${i % 2 ? 4 : 7}" fill="${i % 2 ? a : c}"/>`).join("")),
  ] },
  { id: "corners", it: "Angoli", es: "Esquinas", items: [
    d("corner-flourish", 300, 300, (c) => `<path d="M20 280 V60 Q20 20 60 20 H280" ${st(c, 6)}/><path d="M50 230 V90 Q50 50 90 50 H230" ${st(c, 2)}/><path d="M60 60 C110 60 120 110 90 120 C70 126 66 100 82 96" ${st(c, 4)}/>`),
    d("corner-lines", 300, 300, (c, a) => `<path d="M20 280 V20 H280" ${st(c, 6)}/><path d="M40 220 V40 H220" ${st(a, 3)}/><path d="M60 160 V60 H160" ${st(c, 2)}/>`),
    d("corner-leaves", 300, 300, (c, a) => `<path d="M20 280 Q30 30 280 20" ${st(c, 4)}/>` + [0.2, 0.38, 0.56, 0.74].map((t, i) => leaf(20 + 260 * t * t * 0.5 + 10, 280 - 260 * t, 46, -70 + i * 15, i % 2 ? a : c) + leaf(20 + 260 * t, 280 - 260 * t * t * 0.4 - 140 * t, 46, -10 + i * 10, i % 2 ? c : a)).join("")),
    d("corner-triangle", 300, 300, (c, a) => `<path d="M0 0 H300 L0 300Z" fill="${c}"/><path d="M0 0 H200 L0 200Z" fill="${a}"/>`),
    d("corner-dots", 300, 300, (c) => {
      let s = "";
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8 - i; j++) s += `<circle cx="${20 + i * 34}" cy="${20 + j * 34}" r="${9 - (i + j) * 0.9}" fill="${c}"/>`;
      return s;
    }),
    d("corner-flower", 300, 300, (c, a) => `<path d="M10 290 Q40 120 290 10" ${st(c, 3)}/>` + flower(90, 160, 28, 5, c, a) + flower(170, 80, 20, 5, a, c) + leaf(50, 220, 50, -40, c) + leaf(130, 120, 40, -20, a)),
    d("corner-quarter", 300, 300, (c, a) => `<path d="M0 0 H200 A200 200 0 0 1 0 200Z" fill="${c}"/><path d="M0 0 H130 A130 130 0 0 1 0 130Z" fill="${a}"/>`),
    d("corner-waves", 300, 300, (c, a) => [40, 80, 120, 160].map((r, i) => `<path d="M0 ${r + 20} Q${r * 0.6} ${r * 0.6} ${r + 20} 0" ${st(i % 2 ? a : c, 6)}/>`).join("")),
    d("corner-stars", 300, 300, (c, a) => `<path d="M20 280 V20 H280" ${st(c, 4)}/>` + [[60, 60, 22], [120, 45, 12], [45, 120, 12], [165, 40, 7], [40, 165, 7]].map(([x, y, r], i) => `<polygon points="${star(x, y, r, r * 0.45, 5)}" fill="${i ? a : c}"/>`).join("")),
    d("corner-bracket", 300, 300, (c, a) => `<path d="M20 200 V60 Q20 20 60 20 H200" ${st(c, 7)}/><circle cx="20" cy="220" r="9" fill="${c}"/><circle cx="220" cy="20" r="9" fill="${c}"/><path d="M60 60 Q60 40 80 40 M40 80 Q40 60 60 60" ${st(a, 4)}/>`),
    d("corner-branch", 300, 300, (c, a) => `<path d="M10 290 C40 160 140 60 290 10" ${st(c, 4)}/>` + [0.15, 0.3, 0.45, 0.6, 0.75].map((t, i) => {
      const x = 10 + 280 * t, y = 290 - 280 * t - Math.sin(Math.PI * t) * 60;
      return leaf(x, y, 44, -100 + i * 4, i % 2 ? a : c) + leaf(x, y, 44, -10 - i * 4, i % 2 ? c : a);
    }).join("")),
  ] },
  { id: "botanic", it: "Foglie e fiori", es: "Hojas y flores", items: [
    d("leaf-single", 300, 300, (c, a) => leaf(40, 260, 300, -45, c).replace("/>", "/>") + `<path d="M40 260 L230 70" ${st(a, 4)}/>`),
    d("branch", 500, 200, (c) => branch(20, 120, 460, c)),
    d("flower-5", 300, 300, (c, a) => flower(150, 150, 70, 5, c, a)),
    d("daisy", 300, 300, (c, a) => flower(150, 150, 80, 14, c, a)),
    d("flowers-trio", 400, 300, (c, a) => `<path d="M200 290 Q190 200 120 120 M200 290 Q205 180 200 90 M200 290 Q220 200 290 130" ${st(a, 5)}/>` + flower(120, 110, 34, 5, c, a) + flower(200, 80, 40, 6, c, a) + flower(290, 120, 30, 5, c, a) + leaf(198, 230, 60, -150, a) + leaf(202, 210, 60, -30, a)),
    d("laurel", 400, 400, (c) => {
      let s = `<path d="M200 370 A170 170 0 0 1 60 120" ${st(c, 4)}/><path d="M200 370 A170 170 0 0 0 340 120" ${st(c, 4)}/>`;
      for (let i = 0; i < 10; i++) {
        const t = Math.PI / 2 + 0.2 * (i + 0.6);
        const x = 200 + Math.cos(t) * 170, y = 200 + Math.sin(t) * 170;
        const x2 = 200 - Math.cos(t) * 170;
        const ang = (t * 180) / Math.PI;
        s += leaf(x, y, 62, ang + 115, c) + leaf(x, y, 50, ang + 165, c) + leaf(x2, y, 62, 65 - ang, c) + leaf(x2, y, 50, 15 - ang, c);
      }
      return s;
    }),
    d("monstera", 300, 300, (c) => `<path d="M150 280 C40 260 20 120 90 60 C140 20 230 30 260 100 C290 170 250 250 150 280Z" fill="${c}"/><path d="M150 280 Q150 160 170 60" ${st("#ffffff", 5)}/>` + [90, 130, 170, 210].map((y) => `<path d="M${155 + (y - 90) * 0.1} ${y} L60 ${y - 40}" ${st("#ffffff", 9)}/><path d="M${158 + (y - 90) * 0.1} ${y} L255 ${y - 30}" ${st("#ffffff", 9)}/>`).join("")),
    d("sprig", 200, 400, (c, a) => `<path d="M100 390 Q90 200 110 20" ${st(c, 4)}/>` + Array.from({ length: 8 }, (_, i) => leaf(100 + (i % 2 ? 4 : -4), 360 - i * 42, 55, i % 2 ? -40 : -140, i % 3 ? c : a)).join("")),
    d("tulip", 200, 300, (c, a) => `<path d="M100 290 V150" ${st(a, 6)}/>` + leaf(100, 250, 70, -130, a) + leaf(100, 230, 60, -50, a) + `<path d="M50 70 L70 110 L100 60 L130 110 L150 70 C160 130 140 160 100 160 C60 160 40 130 50 70Z" fill="${c}"/>`),
    d("rose", 300, 300, (c, a) => `<circle cx="150" cy="150" r="110" fill="${c}"/><path d="M150 150 m0 -12 a12 12 0 1 1 -12 12 a26 26 0 0 1 26 -26 a40 40 0 0 1 40 40 a54 54 0 0 1 -54 54 a68 68 0 0 1 -68 -68 a82 82 0 0 1 82 -82" ${st(a, 7)}/>`),
    d("palm", 300, 300, (c) => `<path d="M150 290 Q160 200 150 150" ${st(c, 8)}/>` + [-150, -115, -80, -45, -10, 25].map((ang) => leaf(150, 150, 120, ang, c)).join("")),
    d("clover", 300, 300, (c, a) => `<path d="M150 150 Q170 230 210 280" ${st(a, 8)}/>` + [0, 90, 180, 270].map((r) => `<path d="M150 150 C110 110 110 60 150 70 C190 60 190 110 150 150Z" fill="${c}" transform="rotate(${r + 45} 150 150)"/>`).join("")),
    d("wheat", 200, 400, (c) => `<path d="M100 390 V60" ${st(c, 5)}/>` + Array.from({ length: 7 }, (_, i) => `<ellipse cx="80" cy="${90 + i * 36}" rx="13" ry="26" fill="${c}" transform="rotate(-30 80 ${90 + i * 36})"/><ellipse cx="120" cy="${90 + i * 36}" rx="13" ry="26" fill="${c}" transform="rotate(30 120 ${90 + i * 36})"/>`).join("") + `<ellipse cx="100" cy="50" rx="12" ry="26" fill="${c}"/>`),
    d("olive", 500, 200, (c, a) => branch(20, 110, 460, c) + [[130, 140], [260, 70], [380, 140]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="16" ry="22" fill="${a}"/>`).join("")),
    d("blossom", 300, 300, (c, a) => Array.from({ length: 5 }, (_, i) => `<path d="M150 150 C110 110 115 40 140 45 L150 60 L160 45 C185 40 190 110 150 150Z" fill="${c}" transform="rotate(${i * 72} 150 150)"/>`).join("") + `<circle cx="150" cy="150" r="20" fill="${a}"/>` + Array.from({ length: 5 }, (_, i) => `<circle cx="150" cy="118" r="5" fill="${a}" transform="rotate(${i * 72 + 36} 150 150)"/>`).join("")),
  ] },
  { id: "blobs", it: "Macchie", es: "Manchas", items: [
    d("blob-1", 300, 300, (c) => blob(150, 150, 120, [1, 0.85, 1.05, 0.9, 1.1, 0.8, 1, 0.92], c)),
    d("blob-2", 300, 300, (c, a) => blob(150, 150, 125, [0.9, 1.1, 0.75, 1.05, 0.95, 1.12, 0.8], c) + blob(190, 120, 45, [1, 0.8, 1.1, 0.9, 1], a)),
    d("blob-3", 400, 260, (c) => blob(200, 130, 160, [1.15, 0.55, 0.6, 1.1, 0.58, 0.62], c)),
    d("blob-duo", 300, 300, (c, a) => blob(130, 140, 100, [1, 0.8, 1.1, 0.9, 1.05, 0.85], c, 0.85) + blob(190, 170, 90, [0.9, 1.1, 0.8, 1, 0.95], a, 0.85)),
    d("brush", 600, 160, (c) => `<path d="M30 90 C120 40 260 50 380 60 C470 68 540 50 575 70 C585 80 570 100 540 104 C430 118 300 100 180 118 C110 128 60 130 35 118 C20 110 20 96 30 90Z" fill="${c}"/><path d="M60 128 C150 120 260 124 330 116" ${st(c, 4)}/>`),
    d("circle-soft", 300, 300, (c, a) => `<circle cx="150" cy="150" r="130" fill="${c}" opacity="0.35"/><circle cx="150" cy="150" r="90" fill="${c}" opacity="0.55"/><circle cx="150" cy="150" r="50" fill="${a}"/>`),
    d("blob-tall", 260, 400, (c) => `<g transform="translate(130 200) scale(0.8 1.25) translate(-150 -150)">${blob(150, 150, 118, [1, 0.86, 1.08, 0.9, 1.05, 0.84, 1.02], c)}</g>`),
    d("blob-ring", 300, 300, (c) => blob(150, 150, 105, [1, 0.88, 1.06, 0.92, 1.04, 0.86, 1], "none").replace('fill="none"', `fill="none" stroke="${c}" stroke-width="44"`)),
    d("splash", 300, 300, (c) => blob(150, 150, 95, [1, 0.8, 1.1, 0.85, 1.05, 0.9, 1], c) + [[45, 60, 16], [250, 70, 12], [260, 230, 20], [60, 240, 10], [150, 30, 9], [30, 150, 8]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join("")),
    d("brush-ring", 300, 300, (c) => `<path d="M150 30 C230 28 275 90 270 155 C265 225 205 272 140 268 C75 264 28 210 34 145 C40 80 90 40 160 38" ${st(c, 22)}/>`),
    d("dots-blob", 300, 300, (c) => {
      let s = "";
      for (let x = 20; x < 300; x += 22) for (let y = 20; y < 300; y += 22) if ((x - 150) ** 2 / 1.2 + (y - 150) ** 2 < 125 ** 2) s += `<circle cx="${x}" cy="${y}" r="6" fill="${c}"/>`;
      return s;
    }),
    d("brush-vertical", 160, 500, (c) => `<path d="M60 20 C110 30 120 120 110 220 C100 320 118 400 100 470 C92 490 60 490 52 470 C40 400 50 300 44 200 C38 110 30 30 60 20Z" fill="${c}"/>`),
  ] },
  { id: "labels", it: "Etichette", es: "Etiquetas", items: [
    d("ribbon", 600, 180, (c, a) => `<path d="M10 60 H90 V150 H10 L40 105Z" fill="${a}"/><path d="M590 60 H510 V150 H590 L560 105Z" fill="${a}"/><path d="M70 30 H530 V130 H70Z" fill="${c}"/><path d="M70 130 L90 150 V130Z M530 130 L510 150 V130Z" fill="#000" opacity="0.3"/>`),
    d("seal", 300, 300, (c, a) => `<polygon points="${star(150, 150, 140, 118, 24)}" fill="${c}"/><circle cx="150" cy="150" r="100" ${st(a, 4)}/><circle cx="150" cy="150" r="88" ${st(a, 2)}/>`),
    d("badge-circle", 300, 300, (c, a) => `<circle cx="150" cy="150" r="140" fill="${c}"/><circle cx="150" cy="150" r="120" ${st(a, 3, 'stroke-dasharray="3 9"')}/>`),
    d("tag", 400, 200, (c, a) => `<path d="M20 30 H300 L380 100 L300 170 H20Z" fill="${c}"/><circle cx="300" cy="100" r="14" fill="${a}"/>`),
    d("label-round", 500, 160, (c, a) => `<rect x="10" y="10" width="480" height="140" rx="70" fill="${c}"/><rect x="26" y="26" width="448" height="108" rx="54" ${st(a, 3)}/>`),
    d("speech", 400, 300, (c) => `<path d="M60 30 H340 Q380 30 380 70 V180 Q380 220 340 220 H160 L90 280 L110 220 H60 Q20 220 20 180 V70 Q20 30 60 30Z" fill="${c}"/>`),
    d("banner-flag", 300, 400, (c, a) => `<path d="M30 10 H270 V390 L150 310 L30 390Z" fill="${c}"/><path d="M50 30 H250 V350 L150 285 L50 350Z" ${st(a, 3)}/>`),
    d("price-tag", 300, 300, (c, a) => `<path d="M150 20 L280 150 L150 280 L30 160 L30 40 Z" fill="${c}" transform="rotate(-10 150 150)"/><circle cx="80" cy="80" r="16" fill="#ffffff"/><path d="M80 80 C60 40 30 30 10 40" ${st(a, 4)}/>`),
    d("stamp", 400, 260, (c) => `<rect x="15" y="15" width="370" height="230" rx="12" ${st(c, 8)}/><rect x="35" y="35" width="330" height="190" rx="6" ${st(c, 3, 'stroke-dasharray="14 8"')}/>`),
    d("ribbon-wave", 600, 180, (c, a) => `<path d="M60 50 Q180 20 300 50 T540 50 V130 Q420 100 300 130 T60 130Z" fill="${c}"/><path d="M60 50 L20 60 L45 95 L20 140 L60 130Z M540 50 L580 60 L555 95 L580 140 L540 130Z" fill="${a}"/>`),
    d("hex-badge", 300, 300, (c, a) => `<polygon points="150,15 270,82 270,218 150,285 30,218 30,82" fill="${c}"/><polygon points="150,40 248,95 248,205 150,260 52,205 52,95" ${st(a, 4)}/>`),
    d("shield", 300, 340, (c, a) => `<path d="M150 15 L275 55 V160 C275 240 220 295 150 325 C80 295 25 240 25 160 V55Z" fill="${c}"/><path d="M150 40 L250 72 V160 C250 225 205 270 150 296 C95 270 50 225 50 160 V72Z" ${st(a, 4)}/>`),
    d("burst-12", 300, 300, (c, a) => `<polygon points="${star(150, 150, 140, 100, 12)}" fill="${c}"/><circle cx="150" cy="150" r="80" fill="${a}" opacity="0.5"/>`),
  ] },
  { id: "stars", it: "Stelle e luci", es: "Estrellas y brillos", items: [
    d("sparkle", 300, 300, (c) => sparkle(150, 150, 140, c)),
    d("sparkles", 300, 300, (c, a) => sparkle(120, 170, 100, c) + sparkle(230, 70, 50, a) + sparkle(240, 230, 30, c)),
    d("star-5", 300, 300, (c) => `<polygon points="${star(150, 158, 140, 58, 5)}" fill="${c}"/>`),
    d("star-round", 300, 300, (c) => `<polygon points="${star(150, 158, 135, 58, 5)}" fill="${c}" stroke="${c}" stroke-width="22" stroke-linejoin="round"/>`),
    d("burst", 300, 300, (c) => Array.from({ length: 16 }, (_, i) => {
      const t = (Math.PI * 2 * i) / 16;
      return `<line x1="${150 + Math.cos(t) * 60}" y1="${150 + Math.sin(t) * 60}" x2="${150 + Math.cos(t) * (i % 2 ? 110 : 140)}" y2="${150 + Math.sin(t) * (i % 2 ? 110 : 140)}" ${st(c, 8)}/>`;
    }).join("")),
    d("sun", 300, 300, (c, a) => `<circle cx="150" cy="150" r="62" fill="${a}"/>` + Array.from({ length: 12 }, (_, i) => `<path d="M150 18 L162 66 L138 66Z" fill="${c}" transform="rotate(${i * 30} 150 150)"/>`).join("")),
    d("moon", 300, 300, (c, a) => `<path d="M190 30 A125 125 0 1 0 270 210 A100 100 0 1 1 190 30Z" fill="${c}"/>` + sparkle(230, 90, 24, a)),
    d("stars-scatter", 400, 300, (c, a) => [[60, 60, 30], [200, 40, 18], [330, 90, 36], [120, 200, 22], [280, 230, 28], [40, 260, 14]].map(([x, y, r], i) => `<polygon points="${star(x, y, r, r * 0.42, 5)}" fill="${i % 2 ? a : c}"/>`).join("")),
    d("star-outline", 300, 300, (c) => `<polygon points="${star(150, 158, 135, 58, 5)}" ${st(c, 10)}/>`),
    d("star-6", 300, 300, (c, a) => `<polygon points="${star(150, 150, 140, 80, 6)}" fill="${c}"/><circle cx="150" cy="150" r="40" fill="${a}"/>`),
    d("north-star", 300, 300, (c, a) => `<polygon points="${star(150, 150, 140, 22, 4)}" fill="${c}"/><polygon points="${star(150, 150, 80, 14, 4)}" fill="${a}" transform="rotate(45 150 150)"/>`),
    d("comet", 400, 300, (c, a) => `<path d="M40 260 L260 80" ${st(a, 6)}/><path d="M70 270 L250 120" ${st(a, 3)}/><path d="M30 210 L230 60" ${st(a, 3)}/><polygon points="${star(300, 60, 50, 22, 5)}" fill="${c}"/>`),
    d("glitter", 300, 300, (c, a) => [[60, 70, 30], [190, 50, 18], [240, 150, 40], [110, 190, 22], [60, 260, 14], [200, 255, 16]].map(([x, y, r], i) => sparkle(x, y, r, i % 2 ? a : c)).join("") + [[140, 110], [30, 170], [270, 260], [150, 280]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="${c}"/>`).join("")),
    d("stars-line", 600, 100, (c, a) => Array.from({ length: 7 }, (_, i) => `<polygon points="${star(60 + i * 80, 50, i % 2 ? 18 : 30, i % 2 ? 8 : 13, 5)}" fill="${i % 2 ? a : c}"/>`).join("")),
  ] },
  { id: "doodles", it: "Scarabocchi", es: "Garabatos", items: [
    d("arrow-curl", 400, 200, (c, a) =>
      bs("M28 150 C70 64 150 40 166 100 C178 150 108 160 118 112 C128 62 240 60 352 92", 10, c, 0.12, 0.55) +
      bs("M316 58 C332 70 346 82 356 93", 9, c, 0.25, 0.7) + bs("M356 93 C342 104 328 114 314 128", 9, c, 0.7, 0.25) +
      bs("M16 120 L30 106", 5, a, 0.4, 0.4) + bs("M10 144 L28 140", 5, a, 0.4, 0.4) + bs("M24 170 L38 180", 5, a, 0.4, 0.4)),
    d("arrow-straight", 400, 140, (c, a) =>
      bs("M60 78 C150 60 250 82 362 66", 11, c, 0.12, 0.6) +
      bs("M326 34 C342 46 356 56 366 66", 10, c, 0.25, 0.7) + bs("M366 66 C352 80 340 92 330 106", 10, c, 0.7, 0.25) +
      bs("M12 58 L44 56", 5, a, 0.3, 0.6) + bs("M20 80 L46 78", 5, a, 0.3, 0.6) + bs("M14 102 L42 98", 5, a, 0.3, 0.6)),
    d("underline", 500, 90, (c, a) =>
      bs("M20 46 C140 22 300 30 466 24 C484 24 486 32 470 34 C370 42 230 46 92 62", 13, c, 0.1, 0.2) +
      bs("M150 76 C240 70 330 68 420 64", 5, a, 0.2, 0.2)),
    d("circle-scribble", 400, 260, (c, a) => brush(loop(200, 132, 170, 100, -150, 395), 10, c, 0.1, 0.2) + brush(loop(204, 128, 158, 88, 30, 330, 0.06), 4, a, 0.2, 0.1)),
    d("heart", 300, 280, (c, a) => {
      const h = "M150 252 C46 178 16 122 34 74 C52 28 120 24 150 80 C180 24 248 28 266 74 C284 122 254 178 150 252Z";
      return `<path d="${h}" fill="${a}" transform="translate(12 10)"/><path d="${h}" fill="${c}"/>` +
        bs("M66 92 C66 70 80 56 102 54", 10, "#ffffff", 0.3, 0.3, 0.6) + dot(66, 112, 5, "#ffffff") + sparkle(262, 28, 20, a) + sparkle(282, 64, 10, a);
    }),
    d("heart-line", 300, 280, (c, a) =>
      bs("M150 250 C50 180 22 124 40 78 C58 32 122 30 150 84 C178 30 242 32 260 78 C278 124 250 180 158 242 C150 248 144 252 136 258", 11, c, 0.2, 0.15) +
      miniHeart(240, 34, 16, a, 14) + miniHeart(270, 70, 9, a, 24) + miniHeart(36, 196, 10, a, -18)),
    d("squiggle", 500, 100, (c, a) => {
      const pts = Array.from({ length: 200 }, (_, i) => {
        const t = i / 199;
        return [24 + t * 452, 50 + Math.sin(t * Math.PI * 9) * (12 + Math.sin(t * Math.PI) * 18)] as Pt;
      });
      return brush(pts, 10, c, 0.15, 0.15) + dot(10, 50, 5, a) + dot(490, 50, 5, a);
    }),
    d("exclaim", 200, 300, (c, a) =>
      bs("M102 34 C101 90 100 150 98 196", 34, c, 0.95, 0.3) + dot(98, 252, 20, c) +
      bs("M44 64 L22 40", 8, a, 0.3, 0.8) + bs("M156 64 L178 40", 8, a, 0.3, 0.8) + bs("M36 122 L10 120", 8, a, 0.3, 0.8) + bs("M164 122 L190 120", 8, a, 0.3, 0.8)),
    d("spiral", 300, 300, (c, a) => {
      const pts = Array.from({ length: 260 }, (_, i) => {
        const t = (i / 259) * 6.4 * Math.PI;
        return [150 + Math.cos(t) * t * 6.2, 150 + Math.sin(t) * t * 6.2] as Pt;
      });
      return brush(pts, 12, c, 0.15, 0.4) + dot(150, 150, 6, a) + sparkle(270, 40, 18, a);
    }),
    d("crown", 300, 230, (c, a) => {
      const k = "M44 196 L30 76 L96 128 L150 40 L204 128 L270 76 L256 196Z";
      return `<path d="${k}" fill="${c}" stroke="${c}" stroke-width="12" stroke-linejoin="round"/><rect x="38" y="160" width="224" height="38" rx="6" fill="${a}"/>` +
        [92, 150, 208].map((x) => `${dot(x, 179, 8, c)}`).join("") + [[30, 76], [150, 40], [270, 76]].map(([x, y]) => dot(x, y, 14, a) + dot(x, y, 6, c)).join("") +
        sparkle(150, 12, 10, a) + sparkle(16, 30, 12, a) + sparkle(286, 28, 9, a);
    }),
    d("cloud", 400, 260, (c, a) => {
      const k = "M92 216 C42 216 22 178 42 148 C32 108 72 80 112 96 C122 50 182 32 222 62 C252 32 322 42 332 96 C380 100 390 160 360 190 C364 214 340 222 312 216Z";
      return `<path d="${k}" fill="${a}" transform="translate(10 10)"/>` + bs(k, 9, c, 0.6, 0.6) +
        bs("M120 120 C130 104 150 98 166 104", 6, c, 0.3, 0.3) + bs("M110 236 L100 254", 5, a, 0.4, 0.4) + bs("M200 238 L192 256", 5, a, 0.4, 0.4) + bs("M290 236 L282 254", 5, a, 0.4, 0.4);
    }),
    d("smile", 300, 300, (c, a) =>
      brush(loop(150, 152, 122, 118, -80, 380), 10, c, 0.1, 0.2) +
      `<ellipse cx="110" cy="122" rx="10" ry="16" fill="${c}"/><ellipse cx="190" cy="122" rx="10" ry="16" fill="${c}"/>` +
      `<ellipse cx="84" cy="178" rx="20" ry="11" fill="${a}"/><ellipse cx="216" cy="178" rx="20" ry="11" fill="${a}"/>` +
      bs("M96 184 C120 234 184 234 206 184", 11, c, 0.25, 0.25) + sparkle(266, 36, 18, a)),
    d("double-underline", 500, 100, (c, a) =>
      bs("M20 40 C160 24 320 30 480 28", 12, c, 0.1, 0.25) + bs("M50 72 C190 58 320 64 456 58", 9, a, 0.1, 0.25)),
    d("emphasis", 300, 210, (c, a) =>
      [[60, 158, 22, 112], [96, 112, 72, 46], [150, 98, 150, 22], [204, 112, 228, 46], [240, 158, 278, 112]].map(([x1, y1, x2, y2]) => bs(`M${x1} ${y1} L${x2} ${y2}`, 13, c, 0.3, 0.75)).join("") +
      [[14, 100], [64, 30], [236, 30], [286, 100]].map(([x, y]) => dot(x, y, 6, a)).join("")),
    d("arrow-loop-down", 260, 400, (c, a) =>
      bs("M128 22 C60 60 50 140 110 160 C170 180 190 110 140 110 C80 110 70 230 128 356", 10, c, 0.12, 0.6) +
      bs("M92 324 C104 338 116 350 128 362", 9, c, 0.25, 0.7) + bs("M128 362 C140 348 152 334 166 322", 9, c, 0.7, 0.25) +
      dot(176, 30, 6, a) + dot(196, 50, 4, a) + dot(66, 260, 5, a)),
    d("flourish", 500, 160, (c, a) => {
      const side = bs("M268 80 C310 42 362 42 382 80 C396 110 362 128 348 104 C338 86 362 70 382 84 C420 112 462 102 486 78", 9, c, 0.5, 0.05);
      return side + `<g transform="translate(500 0) scale(-1 1)">${side}</g>` +
        `<path d="M250 62 L268 80 L250 98 L232 80Z" fill="${a}"/>` + dot(250, 80, 5, c) + dot(250, 40, 5, a) + dot(250, 120, 5, a);
    }),
    d("highlight", 500, 130, (c, a) =>
      bs("M30 52 C140 40 300 38 470 44", 30, a, 0.7, 0.7, 0.75) + bs("M40 80 C160 70 320 70 462 74", 26, a, 0.7, 0.7, 0.6) +
      bs("M36 108 C150 98 320 100 470 96", 8, c, 0.15, 0.3)),
    d("sun", 300, 300, (c, a) =>
      dot(150, 150, 64, a) + brush(loop(150, 150, 66, 66, -90, 380, 0.03), 9, c, 0.2, 0.2) +
      Array.from({ length: 12 }, (_, i) => {
        const t = (i / 12) * Math.PI * 2, r0 = 92, r1 = i % 2 ? 118 : 140;
        return bs(`M${(150 + Math.cos(t) * r0).toFixed(1)} ${(150 + Math.sin(t) * r0).toFixed(1)} L${(150 + Math.cos(t) * r1).toFixed(1)} ${(150 + Math.sin(t) * r1).toFixed(1)}`, 11, c, 0.5, 0.2);
      }).join("")),
    d("speech", 400, 300, (c, a) => {
      const k = "M200 30 C300 30 370 76 370 136 C370 196 300 238 210 238 C186 238 166 236 146 230 C120 256 90 270 56 272 C78 252 90 232 92 212 C52 192 30 166 30 136 C30 76 100 30 200 30Z";
      return `<path d="${k}" fill="${a}" transform="translate(10 10)"/>` + bs(k, 9, c, 0.5, 0.5) + dot(150, 136, 11, c) + dot(200, 136, 11, c) + dot(250, 136, 11, c);
    }),
    d("check", 300, 260, (c, a) =>
      brush(loop(140, 140, 116, 104, -140, 380, 0.05), 6, a, 0.15, 0.15) + bs("M70 140 C90 156 110 176 124 200 C160 130 210 70 280 24", 16, c, 0.3, 0.1)),
  ] },
  { id: "party", it: "Feste", es: "Fiestas", items: [
    d("confetti", 400, 300, (c, a) => {
      const pts = [[40, 40, 0], [120, 70, 40], [210, 30, 80], [300, 60, 20], [360, 120, 60], [70, 150, 110], [170, 170, 30], [260, 160, 140], [330, 240, 90], [100, 250, 10], [210, 250, 70], [30, 230, 120]];
      return pts.map(([x, y, r], i) => i % 3 === 0 ? `<circle cx="${x}" cy="${y}" r="10" fill="${i % 2 ? a : c}"/>` : `<rect x="${x - 6}" y="${y - 14}" width="12" height="28" rx="3" fill="${i % 2 ? a : c}" transform="rotate(${r} ${x} ${y})"/>`).join("");
    }),
    d("bunting", 600, 200, (c, a) => `<path d="M10 30 Q300 90 590 30" ${st(c, 3)}/>` + Array.from({ length: 8 }, (_, i) => {
      const x = 40 + i * 70;
      const y = 30 + Math.sin((Math.PI * (x - 10)) / 580) * 45;
      return `<path d="M${x} ${y} L${x + 50} ${y + 2} L${x + 25} ${y + 70}Z" fill="${i % 2 ? a : c}"/>`;
    }).join("")),
    d("balloons", 300, 400, (c, a) => `<path d="M100 200 Q110 300 150 390 M200 180 Q190 300 150 390" ${st(c, 2)}/><ellipse cx="100" cy="120" rx="70" ry="85" fill="${c}"/><ellipse cx="205" cy="105" rx="65" ry="80" fill="${a}"/><path d="M92 205 L100 196 L108 205Z M197 185 L205 176 L213 185Z" fill="${c}"/>`),
    d("gift", 300, 300, (c, a) => `<rect x="40" y="120" width="220" height="160" rx="10" fill="${c}"/><rect x="25" y="85" width="250" height="50" rx="10" fill="${c}"/><rect x="135" y="85" width="30" height="195" fill="${a}"/><path d="M150 85 C110 20 50 40 80 80 Z M150 85 C190 20 250 40 220 80 Z" fill="${a}"/>`),
    d("cheers", 300, 300, (c, a) => `<path d="M70 40 H140 L130 140 Q105 165 80 140Z" ${st(c, 6)}/><path d="M105 155 V250 M75 255 H135" ${st(c, 6)}/><path d="M170 50 H240 L230 150 Q205 175 180 150Z" ${st(c, 6)}/><path d="M205 165 V260 M175 265 H235" ${st(c, 6)}/>` + sparkle(155, 30, 22, a)),
    d("candle-cake", 300, 300, (c, a) => `<rect x="50" y="150" width="200" height="120" rx="14" fill="${c}"/><path d="M50 185 Q75 210 100 185 Q125 210 150 185 Q175 210 200 185 Q225 210 250 185" ${st("#ffffff", 8)}/><rect x="142" y="90" width="16" height="60" rx="4" fill="${a}"/><path d="M150 50 C165 70 160 85 150 88 C140 85 135 70 150 50Z" fill="${a}"/>`),
    d("party-hat", 300, 340, (c, a) => `<path d="M150 30 L250 300 H50Z" fill="${c}"/><path d="M110 140 L190 140 M90 200 L210 200 M70 260 L230 260" ${st(a, 9)}/><circle cx="150" cy="30" r="20" fill="${a}"/>`),
    d("fireworks", 400, 400, (c, a) => {
      const f = (cx: number, cy: number, r: number, col: string) => Array.from({ length: 12 }, (_, i) => {
        const t = (Math.PI * 2 * i) / 12;
        return `<line x1="${cx + Math.cos(t) * r * 0.3}" y1="${cy + Math.sin(t) * r * 0.3}" x2="${cx + Math.cos(t) * r}" y2="${cy + Math.sin(t) * r}" ${st(col, 6)}/><circle cx="${cx + Math.cos(t) * (r + 12)}" cy="${cy + Math.sin(t) * (r + 12)}" r="4" fill="${col}"/>`;
      }).join("");
      return f(150, 150, 110, c) + f(300, 290, 70, a);
    }),
    d("bow", 400, 260, (c, a) => `<path d="M200 130 C140 40 40 40 50 120 C60 190 150 170 200 130Z M200 130 C260 40 360 40 350 120 C340 190 250 170 200 130Z" fill="${c}"/><path d="M190 140 L150 250 M210 140 L250 250" ${st(c, 14)}/><circle cx="200" cy="130" r="26" fill="${a}"/>`),
    d("bottle", 200, 400, (c, a) => `<path d="M80 20 H120 V110 C160 140 170 170 170 210 V370 Q170 390 150 390 H50 Q30 390 30 370 V210 C30 170 40 140 80 110Z" fill="${c}"/><rect x="30" y="220" width="140" height="90" fill="${a}"/><rect x="76" y="10" width="48" height="30" rx="5" fill="${a}"/>`),
    d("lights", 600, 200, (c, a) => `<path d="M10 40 Q300 130 590 40" ${st(c, 3)}/>` + Array.from({ length: 9 }, (_, i) => {
      const x = 50 + i * 62;
      const y = 40 + Math.sin((Math.PI * (x - 10)) / 580) * 46;
      return `<rect x="${x - 6}" y="${y - 2}" width="12" height="12" fill="${c}"/><ellipse cx="${x}" cy="${y + 32}" rx="14" ry="22" fill="${i % 2 ? a : c}"/>`;
    }).join("")),
    d("star-garland", 600, 200, (c, a) => `<path d="M10 30 Q300 100 590 30" ${st(c, 2)}/>` + Array.from({ length: 7 }, (_, i) => {
      const x = 60 + i * 80;
      const y = 30 + Math.sin((Math.PI * (x - 10)) / 580) * 35;
      return `<line x1="${x}" y1="${y}" x2="${x}" y2="${y + 50 + (i % 2) * 30}" ${st(c, 2)}/><polygon points="${star(x, y + 70 + (i % 2) * 30, 22, 9, 5)}" fill="${i % 2 ? a : c}"/>`;
    }).join("")),
  ] },
];

// Paleta de la galería: el primero es el color de partida; el de acompañamiento sale de la misma familia
export const DECO_COLORS: [string, string][] = [
  ["#173033", "#68a7ad"],
  ["#c0392b", "#f2a477"],
  ["#a6812f", "#e5cb9f"],
  ["#4f8a3c", "#a8cf8e"],
  ["#2f6bff", "#9cc0ff"],
  ["#8e44ad", "#e3b3f2"],
  ["#e8783a", "#ffd36b"],
  ["#111111", "#9a9a9a"],
  ["#ffffff", "#e5cb9f"],
];

// El SVG completo, a 4 px por unidad (para que al pasarlo a PNG quede nítido al imprimir)
export function decoSvg(x: Deco, c: string, a: string, scale = 4) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${x.w} ${x.h}" width="${x.w * scale}" height="${x.h * scale}">${x.draw(c, a)}</svg>`;
}
export const decoUrl = (x: Deco, c: string, a: string, scale = 1) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(decoSvg(x, c, a, scale))}`;
