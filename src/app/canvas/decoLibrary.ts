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
  ] },
  { id: "blobs", it: "Macchie", es: "Manchas", items: [
    d("blob-1", 300, 300, (c) => blob(150, 150, 120, [1, 0.85, 1.05, 0.9, 1.1, 0.8, 1, 0.92], c)),
    d("blob-2", 300, 300, (c, a) => blob(150, 150, 125, [0.9, 1.1, 0.75, 1.05, 0.95, 1.12, 0.8], c) + blob(190, 120, 45, [1, 0.8, 1.1, 0.9, 1], a)),
    d("blob-3", 400, 260, (c) => blob(200, 130, 160, [1.15, 0.55, 0.6, 1.1, 0.58, 0.62], c)),
    d("blob-duo", 300, 300, (c, a) => blob(130, 140, 100, [1, 0.8, 1.1, 0.9, 1.05, 0.85], c, 0.85) + blob(190, 170, 90, [0.9, 1.1, 0.8, 1, 0.95], a, 0.85)),
    d("brush", 600, 160, (c) => `<path d="M30 90 C120 40 260 50 380 60 C470 68 540 50 575 70 C585 80 570 100 540 104 C430 118 300 100 180 118 C110 128 60 130 35 118 C20 110 20 96 30 90Z" fill="${c}"/><path d="M60 128 C150 120 260 124 330 116" ${st(c, 4)}/>`),
    d("circle-soft", 300, 300, (c, a) => `<circle cx="150" cy="150" r="130" fill="${c}" opacity="0.35"/><circle cx="150" cy="150" r="90" fill="${c}" opacity="0.55"/><circle cx="150" cy="150" r="50" fill="${a}"/>`),
  ] },
  { id: "labels", it: "Etichette", es: "Etiquetas", items: [
    d("ribbon", 600, 180, (c, a) => `<path d="M10 60 H90 V150 H10 L40 105Z" fill="${a}"/><path d="M590 60 H510 V150 H590 L560 105Z" fill="${a}"/><path d="M70 30 H530 V130 H70Z" fill="${c}"/><path d="M70 130 L90 150 V130Z M530 130 L510 150 V130Z" fill="#000" opacity="0.3"/>`),
    d("seal", 300, 300, (c, a) => `<polygon points="${star(150, 150, 140, 118, 24)}" fill="${c}"/><circle cx="150" cy="150" r="100" ${st(a, 4)}/><circle cx="150" cy="150" r="88" ${st(a, 2)}/>`),
    d("badge-circle", 300, 300, (c, a) => `<circle cx="150" cy="150" r="140" fill="${c}"/><circle cx="150" cy="150" r="120" ${st(a, 3, 'stroke-dasharray="3 9"')}/>`),
    d("tag", 400, 200, (c, a) => `<path d="M20 30 H300 L380 100 L300 170 H20Z" fill="${c}"/><circle cx="300" cy="100" r="14" fill="${a}"/>`),
    d("label-round", 500, 160, (c, a) => `<rect x="10" y="10" width="480" height="140" rx="70" fill="${c}"/><rect x="26" y="26" width="448" height="108" rx="54" ${st(a, 3)}/>`),
    d("speech", 400, 300, (c) => `<path d="M60 30 H340 Q380 30 380 70 V180 Q380 220 340 220 H160 L90 280 L110 220 H60 Q20 220 20 180 V70 Q20 30 60 30Z" fill="${c}"/>`),
    d("banner-flag", 300, 400, (c, a) => `<path d="M30 10 H270 V390 L150 310 L30 390Z" fill="${c}"/><path d="M50 30 H250 V350 L150 285 L50 350Z" ${st(a, 3)}/>`),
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
  ] },
  { id: "doodles", it: "Scarabocchi", es: "Garabatos", items: [
    d("arrow-curl", 400, 200, (c) => `<path d="M20 150 C80 40 160 40 160 110 C160 160 100 150 120 100 C140 50 260 60 360 90" ${st(c, 6)}/><path d="M330 60 L365 92 L320 115" ${st(c, 6)}/>`),
    d("arrow-straight", 400, 120, (c) => `<path d="M20 70 C120 50 250 66 370 56" ${st(c, 6)}/><path d="M335 25 L372 56 L340 92" ${st(c, 6)}/>`),
    d("underline", 500, 80, (c) => `<path d="M20 40 C140 20 300 30 480 26 C360 40 200 46 80 60" ${st(c, 7)}/>`),
    d("circle-scribble", 400, 260, (c) => `<path d="M210 30 C320 30 390 80 380 140 C370 210 260 240 170 232 C80 224 20 180 26 124 C32 66 110 30 190 34 C260 38 330 60 340 90" ${st(c, 6)}/>`),
    d("heart", 300, 280, (c) => `<path d="M150 260 C40 180 10 120 30 70 C50 20 120 20 150 76 C180 20 250 20 270 70 C290 120 260 180 150 260Z" fill="${c}"/>`),
    d("heart-line", 300, 280, (c) => `<path d="M150 250 C50 180 22 124 40 78 C58 32 122 30 150 84 C178 30 242 32 260 78 C278 124 250 180 150 250Z" ${st(c, 8)}/>`),
    d("squiggle", 500, 100, (c) => `<path d="M20 50 ${Array.from({ length: 9 }, (_, i) => `C${40 + i * 52} ${i % 2 ? 90 : 10} ${60 + i * 52} ${i % 2 ? 90 : 10} ${72 + i * 52} 50`).join(" ")}" ${st(c, 6)}/>`),
    d("exclaim", 200, 300, (c) => `<path d="M80 30 L120 30 L110 200 L90 200Z" fill="${c}"/><circle cx="100" cy="255" r="22" fill="${c}"/><path d="M40 60 L20 40 M160 60 L180 40 M30 120 L8 120 M170 120 L192 120" ${st(c, 6)}/>`),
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
export const decoUrl = (x: Deco, c: string, a: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(decoSvg(x, c, a, 1))}`;
