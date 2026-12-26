/* Tipos y piezas comunes de las decoraciones (ver decoLibrary.ts) */

export type Deco = { id: string; w: number; h: number; draw: (c: string, a: string) => string };
export type DecoCategory = { id: string; it: string; es: string; items: Deco[] };

export const d = (id: string, w: number, h: number, draw: Deco["draw"]): Deco => ({ id, w, h, draw });
export const st = (c: string, sw: number, extra = "") => `fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" ${extra}`;

// Piezas que se repiten
export const petal = (cx: number, cy: number, r: number, ang: number, c: string) =>
  `<ellipse cx="${cx}" cy="${cy - r}" rx="${r * 0.42}" ry="${r}" fill="${c}" transform="rotate(${ang} ${cx} ${cy})"/>`;
export const flower = (cx: number, cy: number, r: number, n: number, c: string, a: string) =>
  Array.from({ length: n }, (_, i) => petal(cx, cy, r, (360 / n) * i, c)).join("") + `<circle cx="${cx}" cy="${cy}" r="${r * 0.38}" fill="${a}"/>`;
export const leaf = (x: number, y: number, len: number, ang: number, c: string) =>
  `<path d="M0 0 C ${len * 0.3} ${-len * 0.28} ${len * 0.75} ${-len * 0.24} ${len} 0 C ${len * 0.75} ${len * 0.24} ${len * 0.3} ${len * 0.28} 0 0Z" fill="${c}" transform="translate(${x} ${y}) rotate(${ang})"/>`;
export const star = (cx: number, cy: number, R: number, r: number, n: number) => {
  const p: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const rad = ((Math.PI * i) / n) - Math.PI / 2;
    const k = i % 2 ? r : R;
    p.push(`${(cx + Math.cos(rad) * k).toFixed(2)},${(cy + Math.sin(rad) * k).toFixed(2)}`);
  }
  return p.join(" ");
};
export const sparkle = (cx: number, cy: number, r: number, c: string) =>
  `<path d="M${cx} ${cy - r} Q${cx + r * 0.12} ${cy - r * 0.12} ${cx + r} ${cy} Q${cx + r * 0.12} ${cy + r * 0.12} ${cx} ${cy + r} Q${cx - r * 0.12} ${cy + r * 0.12} ${cx - r} ${cy} Q${cx - r * 0.12} ${cy - r * 0.12} ${cx} ${cy - r}Z" fill="${c}"/>`;
export const blob = (cx: number, cy: number, r: number, seed: number[], c: string, op = 1) => {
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
export const branch = (x: number, y: number, len: number, c: string, flip = 1) => {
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
export type Pt = [number, number];
export const pathPts = (dstr: string, steps = 24): Pt[] => {
  const t = dstr.match(/[MLCQZ]|-?\d*\.?\d+/g) ?? [];
  const out: Pt[] = [];
  let i = 0, cmd = "", cur: Pt = [0, 0], start: Pt = [0, 0];
  const n = () => +t[i++];
  // Puntos por tramo según su longitud (unos cada 6 unidades): los tramos cortos no necesitan 24 y el SVG pesa mucho menos
  const segs = (...p: Pt[]) => {
    let l = 0;
    for (let k = 1; k < p.length; k++) l += Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]);
    return Math.max(3, Math.min(steps, Math.ceil(l / 6)));
  };
  const line = (q: Pt) => {
    const m = segs(cur, q);
    for (let k = 1; k <= m; k++) out.push([cur[0] + ((q[0] - cur[0]) * k) / m, cur[1] + ((q[1] - cur[1]) * k) / m]);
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
      const m = segs(cur, c1, q);
      for (let k = 1; k <= m; k++) {
        const u = k / m, v = 1 - u;
        out.push([v * v * cur[0] + 2 * v * u * c1[0] + u * u * q[0], v * v * cur[1] + 2 * v * u * c1[1] + u * u * q[1]]);
      }
      cur = q;
    } else if (cmd === "C") {
      const c1: Pt = [n(), n()], c2: Pt = [n(), n()], q: Pt = [n(), n()];
      const m = segs(cur, c1, c2, q);
      for (let k = 1; k <= m; k++) {
        const u = k / m, v = 1 - u;
        out.push([v * v * v * cur[0] + 3 * v * v * u * c1[0] + 3 * v * u * u * c2[0] + u * u * u * q[0], v * v * v * cur[1] + 3 * v * v * u * c1[1] + 3 * v * u * u * c2[1] + u * u * u * q[1]]);
      }
      cur = q;
    } else i++; // algo que no se entiende: se salta
  }
  return out;
};
// m0 / m1: grosor relativo en el inicio y en el final del trazo (1 = lleno)
export const brush = (pts: Pt[], w: number, c: string, m0 = 0.15, m1 = 0.15, op = 1) => {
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
export const bs = (dstr: string, w: number, c: string, m0?: number, m1?: number, op?: number) => brush(pathPts(dstr), w, c, m0, m1, op);
export const dot = (x: number, y: number, r: number, c: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
export const miniHeart = (x: number, y: number, s: number, c: string, rot = 0) =>
  `<path d="M0 9 C-7 4 -10 0 -10 -4 C-10 -9 -3 -11 0 -5 C3 -11 10 -9 10 -4 C10 0 7 4 0 9Z" fill="${c}" transform="translate(${x} ${y}) rotate(${rot}) scale(${s / 10})"/>`;
// Círculo (o elipse) hecho a mano: da algo más de una vuelta y no cierra exacto
export const loop = (cx: number, cy: number, rx: number, ry: number, from = -100, turn = 400, wob = 0.04): Pt[] =>
  Array.from({ length: 121 }, (_, i) => {
    const t = ((from + (turn * i) / 120) * Math.PI) / 180;
    const k = 1 + Math.sin(t * 3) * wob + (i / 120) * 0.06;
    return [cx + Math.cos(t) * rx * k, cy + Math.sin(t) * ry * k] as Pt;
  });

