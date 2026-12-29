import { DECO_CATEGORIES, decoUrl } from "../decoLibrary";
import { common, designSize, type El, type FontKey, newText, PAPERS, type Paper, type ShapeKind, uid } from "../model";

/* Compone una plantilla en cualquier papel. La plantilla es un estilo (Look) y una lista de bloques, sin coordenadas: aquí se busca
   el tamaño más grande con el que todo cabe y se reparte el espacio que sobra. Se calcula con la superficie de un A4 (designSize).
   Los dibujos van en SVG (pesan poco en el guardado y se imprimen nítidos). */

export type Look = {
  bg: string; bgTo?: string; ink: string; accent: string; soft: string; on: string; // on: texto sobre el color de acento
  title: FontKey; body: FontKey;
  frame?: string; // un marco de la galería, o "line" (dos líneas finas)
  corners?: string; two?: boolean; cornerSize?: number; // two: solo arriba a la izquierda y abajo a la derecha
  top?: string; // guirnalda de lado a lado
  back?: string; // dibujo grande y muy suave detrás
  card?: string; // tarjeta de este color sobre el fondo: el texto va dentro
  band?: number; // franja de color arriba, con los primeros `band` bloques dentro
};
type Ink = "ink" | "accent" | "soft" | "on";
export type Block =
  | { t: "text"; s: string; size: number; title?: boolean; bold?: boolean; italic?: boolean; fill?: Ink; left?: boolean; gap?: number }
  | { t: "art"; id: string; h: number; gap?: number }
  | { t: "icon"; kind: ShapeKind; h: number; gap?: number }
  | { t: "nosmoke"; h: number; gap?: number }
  | { t: "pill"; s: string; size: number; gap?: number }
  | { t: "box"; label: string; value: string; gap?: number }
  | { t: "rows"; items: (readonly [string, string, string?])[]; gap?: number }
  | { t: "list"; items: (readonly [string, string?])[]; numbers?: boolean; gap?: number };

const ART = new Map(DECO_CATEGORIES.flatMap((c) => c.items).map((x) => [x.id, x]));
// Ancho de un texto en mm con esa letra. Lo da quien llama (en el navegador, la letra de verdad)
export type Measure = (s: string, size: number, font: FontKey, bold?: boolean, italic?: boolean) => number;
// Letras que a igual tamaño se ven más pequeñas: se agrandan para que se lean como las demás
const SMALL: Partial<Record<FontKey, number>> = { caveat: 1.4, cormorant: 1.18, garamond: 1.1 };
// Sitio que ocupa el dibujo de cada marco en los extremos de su lado largo (los adornos no deben pisar el texto)
const INSET: Record<string, number> = { "frame-deco": 0.17, "frame-dots": 0.11, "frame-round": 0.165, "frame-floral": 0.19, "frame-filigree": 0.18, "frame-double": 0.16 };
const NO_BOLD: FontKey[] = ["greatvibes", "pacifico", "satisfy", "bebas", "abril", "dmserif"];
const LH = 1.2;
export function buildLibrary(look: Look, raw: Block[], paper: Paper, measureText: Measure): El[] {
  const blocks = raw.map((b) => ("s" in b ? { ...b, s: b.s.replace(/ €/g, "\u00a0€") } : b)); // el precio no se separa del «€»
  // Un 3 % de holgura: el lienzo y el navegador no redondean igual, y un renglón de más descolocaría el resto
  const widthOf: Measure = (s, size, font, bold, italic) => measureText(s, size, font, bold && !NO_BOLD.includes(font), italic) * 1.03;
  const linesOf = (s: string, size: number, font: FontKey, w: number, bold?: boolean, italic?: boolean) => {
    let n = 0;
    for (const par of s.split("\n")) {
      let line = "";
      n++;
      for (const word of par.split(" ")) {
        const next = line ? `${line} ${word}` : word;
        if (line && widthOf(next, size, font, bold, italic) > w) {
          n++;
          line = word;
        } else line = next;
      }
    }
    return n;
  };
  // Nunca se parte una palabra: si la más larga no cabe, ese texto se hace más pequeño
  const sizeFor = (s: string, size: number, font: FontKey, w: number, bold?: boolean, italic?: boolean) => Math.min(size, ...s.split(/[ \n]/).map((x) => (size * w) / Math.max(1e-6, widthOf(x, size, font, bold, italic))));
  const big = SMALL[look.body] ?? 1;
  const { w: W, h: H } = designSize(paper);
  const k = PAPERS[paper].w / W;
  const out: El[] = [];
  const inkOf = (i: Ink | undefined, inBand: boolean) => (inBand && (!i || i === "ink" || i === "accent") ? look.on : look[i ?? "ink"]);

  const rect = (x: number, y: number, w: number, h: number, fill: string, o: { radius?: number; stroke?: string; strokeW?: number; locked?: boolean; to?: string; rotation?: number } = {}) =>
    out.push({ id: uid(), type: "rect", x: x * k, y: y * k, width: w * k, height: h * k, ...common, rotation: o.rotation ?? 0, locked: !!o.locked, fill, radius: (o.radius ?? 0) * k, stroke: o.stroke, strokeW: o.strokeW ? o.strokeW * k : undefined, grad: o.to ? { to: o.to, angle: 90 } : undefined });
  const text = (s: string, x: number, y: number, w: number, size: number, o: { font: FontKey; fill: string; bold?: boolean; italic?: boolean; align?: "left" | "center" | "right"; lines?: number }) =>
    out.push(newText({ x: x * k, y: y * k, width: w * k, height: size * LH * (o.lines ?? 1) * k, text: s, fontSize: size * k, fontFamily: o.font, bold: !!o.bold && !NO_BOLD.includes(o.font), italic: !!o.italic, align: o.align ?? "center", fill: o.fill, lineHeight: LH }));
  const art = (id: string, x: number, y: number, w: number, h: number, o: { rotation?: number; opacity?: number; locked?: boolean; c?: string } = {}) =>
    out.push({ id: uid(), type: "image", src: decoUrl(ART.get(id)!, o.c ?? look.accent, look.soft, 4), x: x * k, y: y * k, width: w * k, height: h * k, ...common, rotation: o.rotation ?? 0, opacity: o.opacity ?? 1, locked: !!o.locked });
  const icon = (kind: ShapeKind, x: number, y: number, size: number, fill: string) =>
    out.push({ id: uid(), type: "shape", kind, x: x * k, y: y * k, width: size * k, height: size * k, ...common, fill });

  // --- fondo y adornos (bloqueados: no estorban al tocar los textos)
  rect(0, 0, W, H, look.bg, { to: look.bgTo, locked: true });
  const short = Math.min(W, H);
  const lock = { locked: true };
  if (look.back) {
    const a = ART.get(look.back)!;
    const s = Math.min((W * 0.95) / a.w, (H * 0.95) / a.h);
    art(look.back, (W - a.w * s) / 2, (H - a.h * s) / 2, a.w * s, a.h * s, { opacity: 0.12, locked: true });
  }
  let [mx, top, bottom] = [short * 0.1, short * 0.1, short * 0.1];
  if (look.frame) {
    const e = short * 0.03;
    const [a, b] = [Math.max(W, H) / short, look.frame === "line" ? undefined : ART.get(look.frame)];
    if (b && a > 1.1 && a < 1.6) {
      // Los marcos están dibujados en vertical: en apaisado se giran
      if (H >= W) art(look.frame, e, e, W - 2 * e, H - 2 * e, lock);
      else art(look.frame, W - e, e, H - 2 * e, W - 2 * e, { ...lock, rotation: 90 });
      const inset = Math.max(W, H) * (INSET[look.frame!] ?? 0.14);
      const side = short * (look.frame === "frame-filigree" ? 0.23 : 0.17);
      [mx, top, bottom] = H >= W ? [side, inset, inset] : [inset, side, side];
    } else {
      rect(e * 1.4, e * 1.4, W - 2.8 * e, H - 2.8 * e, "transparent", { ...lock, stroke: look.accent, strokeW: 0.9 });
      rect(e * 2, e * 2, W - 4 * e, H - 4 * e, "transparent", { ...lock, stroke: look.accent, strokeW: 0.3 });
      mx = top = bottom = short * 0.13;
    }
  }
  if (look.corners) {
    const c = short * (look.cornerSize ?? 0.26);
    const e = look.two ? 0 : short * 0.03;
    art(look.corners, e, e, c, c, lock);
    if (!look.two) art(look.corners, W - e, e, c, c, { ...lock, rotation: 90 });
    art(look.corners, W - e, H - e, c, c, { ...lock, rotation: 180 });
    if (!look.two) art(look.corners, e, H - e, c, c, { ...lock, rotation: 270 });
    top = bottom = Math.max(top, short * (W > H ? 0.13 : 0.2));
    mx = Math.max(mx, W > H * 1.2 ? short * 0.24 : short * 0.13);
  }
  if (look.card) {
    const e = short * 0.07;
    rect(e, e, W - 2 * e, H - 2 * e, look.card, { locked: true, radius: short * 0.04 });
    mx = Math.max(mx, short * 0.15);
    top = bottom = Math.max(top, short * 0.14);
  }
  if (look.top) {
    const a = ART.get(look.top)!;
    const n = Math.max(1, Math.ceil(W / (short * 1.05)));
    const h = (W / n) * (a.h / a.w);
    for (let i = 0; i < n; i++) art(look.top, (i * W) / n, 0, W / n, h, lock);
    top = Math.max(top, h * 0.95);
  }

  // --- medida de cada bloque a la escala s
  const cw = W - 2 * mx;
  const rowW = Math.min(cw, 150);
  const boxW = Math.min(cw, 140);
  type M = { h: number; gap: number; size?: number; lines?: number };
  const measure = (b: Block, s: number): M => {
    const gap = (b.gap ?? 5) * s;
    if (b.t === "art" || b.t === "icon") return { h: b.h * s, gap };
    if (b.t === "text") {
      const font = b.title ? look.title : look.body;
      const size = sizeFor(b.s, b.size * s * (b.title ? 1 : big), font, cw, b.bold, b.italic);
      const lines = linesOf(b.s, size, font, cw, b.bold, b.italic);
      return { h: size * LH * lines, gap, size, lines };
    }
    if (b.t === "pill") {
      const size = Math.min(b.size * s, (cw * 0.8 * b.size * s) / widthOf(b.s, b.size * s, look.body, true));
      return { h: size * 2, gap, size };
    }
    if (b.t === "box") return { h: 21 * s, gap };
    const f = s * big;
    if (b.t === "nosmoke") return { h: Math.min(b.h * s, cw), gap };
    if (b.t === "rows") return { h: b.items.reduce((a, [n, , d]) => a + (linesOf(n, 5.4 * f, look.body, rowW - 26 * f, !!d) * 5.4 * LH + (d ? linesOf(d, 3.9 * f, look.body, rowW - 26 * f, false, true) * 3.9 * LH + 0.6 : 0)) * f + 3 * s, -3 * s), gap };
    return { h: b.items.reduce((a, [n, d]) => a + Math.max(9 * s, (linesOf(n, 5.6 * f, look.body, rowW - 14 * s, true) * 5.6 * LH + (d ? linesOf(d, 4 * f, look.body, rowW - 14 * s) * 4 * LH + 0.5 : 0)) * f) + 4 * s, -4 * s), gap };
  };
  const total = (s: number, list = blocks) => list.reduce((a, b, i) => a + measure(b, s).h + (i ? measure(b, s).gap : 0), 0);
  const nBand = look.band ?? 0;
  const pad = nBand ? short * 0.05 : 0; // aire por debajo de la franja y entre ella y lo demás
  const avail = H - top - bottom - pad * 2;
  let s = 1.7;
  while (s > 0.2 && total(s) > avail) s -= 0.02;
  const slack = Math.max(0, avail - total(s));
  const gaps = blocks.length - 1;
  const extra = gaps ? Math.min((slack * 0.7) / gaps, 7 * s) : 0;
  let y = nBand ? top : top + (slack - extra * gaps) / 2;

  if (nBand) rect(0, 0, W, y + total(s, blocks.slice(0, nBand)) + extra * (nBand - 1) + pad, look.accent, lock);

  // --- colocación
  blocks.forEach((b, i) => {
    const m = measure(b, s);
    const inBand = i < nBand;
    if (i) y += m.gap + extra + (i === nBand ? pad * 1.6 : 0);
    if (b.t === "text") text(b.s, mx, y, cw, m.size!, { font: b.title ? look.title : look.body, fill: inkOf(b.fill, inBand), bold: b.bold, italic: b.italic, align: b.left ? "left" : "center", lines: m.lines });
    else if (b.t === "art") {
      const a = ART.get(b.id)!;
      const w = Math.min(cw, (m.h * a.w) / a.h);
      const h = (w * a.h) / a.w;
      art(b.id, (W - w) / 2, y + (m.h - h) / 2, w, h, { c: inBand ? look.on : undefined });
    } else if (b.t === "icon") icon(b.kind, (W - m.h) / 2, y, m.h, inBand ? look.on : look.accent);
    else if (b.t === "pill") {
      const w = Math.min(cw, widthOf(b.s, m.size!, look.body, true) + m.size! * 2);
      rect((W - w) / 2, y, w, m.h, inBand ? look.on : look.accent, { radius: m.h / 2 });
      text(b.s, (W - w) / 2, y + m.size! * 0.42, w, m.size!, { font: look.body, fill: inBand ? look.accent : look.on, bold: true });
    } else if (b.t === "box") {
      rect((W - boxW) / 2, y, boxW, m.h, "transparent", { radius: 3 * s, stroke: look.accent, strokeW: 0.6 });
      text(b.label, (W - boxW) / 2, y + 3.2 * s, boxW, Math.min(4 * s, (boxW * 0.92 * 4 * s) / widthOf(b.label, 4 * s, look.body)), { font: look.body, fill: look.ink });
      const size = Math.min(8 * s, (boxW * 0.9 * 8 * s) / widthOf(b.value, 8 * s, look.body, true));
      text(b.value, (W - boxW) / 2, y + 9 * s, boxW, size, { font: look.body, fill: look.ink, bold: true });
    } else if (b.t === "nosmoke") {
      // Señal de prohibido fumar: cigarrillo, círculo y barra
      const d = m.h;
      const [x, cy] = [(W - d) / 2, y + d / 2];
      rect(x + d * 0.17, cy - d * 0.05, d * 0.46, d * 0.1, look.ink);
      rect(x + d * 0.65, cy - d * 0.05, d * 0.05, d * 0.1, look.ink);
      rect(x + d * 0.72, cy - d * 0.05, d * 0.05, d * 0.1, look.ink);
      const bar = d * 0.9;
      const c = Math.SQRT1_2;
      const t = d * 0.085;
      rect(W / 2 - (bar / 2) * c + (t / 2) * c, cy - (bar / 2) * c - (t / 2) * c, bar, t, look.accent, { rotation: 45 });
      rect(x + t / 2, y + t / 2, d - t, d - t, "transparent", { radius: (d - t) / 2, stroke: look.accent, strokeW: t });
    } else if (b.t === "rows") {
      const f = s * big;
      const x = (W - rowW) / 2;
      const w = rowW - 26 * f;
      let ry = y;
      for (const [n, p, d] of b.items) {
        const l = linesOf(n, 5.4 * f, look.body, w, !!d);
        text(n, x, ry, w, 5.4 * f, { font: look.body, fill: look.ink, align: "left", bold: !!d, lines: l });
        if (p) text(p, x + rowW - 25 * f, ry, 25 * f, sizeFor(p.replace(/ /g, "\u00a0"), 5.4 * f, look.body, 25 * f, true), { font: look.body, fill: look.accent, align: "right", bold: true });
        ry += l * 5.4 * LH * f;
        if (d) {
          const dl = linesOf(d, 3.9 * f, look.body, w, false, true);
          text(d, x, ry + 0.6 * f, w, 3.9 * f, { font: look.body, fill: look.ink, align: "left", italic: true, lines: dl });
          ry += (dl * 3.9 * LH + 0.6) * f;
        }
        ry += 3 * s;
      }
    } else {
      const f = s * big;
      const x = (W - rowW) / 2;
      const w = rowW - 14 * s;
      let ry = y;
      b.items.forEach(([n, d], j) => {
        const l = linesOf(n, 5.6 * f, look.body, w, true);
        const dl = d ? linesOf(d, 4 * f, look.body, w) : 0;
        if (b.numbers) {
          rect(x, ry - 0.6 * s, 9 * s, 9 * s, look.accent, { radius: 4.5 * s });
          text(String(j + 1), x, ry + 0.9 * s, 9 * s, 5 * s, { font: look.body, fill: look.on, bold: true });
        } else rect(x + 3 * s, ry + 2.1 * s, 3 * s, 3 * s, look.accent, { radius: 1.5 * s });
        text(n, x + 14 * s, ry, w, 5.6 * f, { font: look.body, fill: look.ink, bold: true, align: "left", lines: l });
        if (d) text(d, x + 14 * s, ry + (l * 5.6 * LH + 0.5) * f, w, 4 * f, { font: look.body, fill: look.ink, align: "left", lines: dl });
        ry += Math.max(9 * s, (l * 5.6 * LH + (d ? dl * 4 * LH + 0.5 : 0)) * f) + 4 * s;
      });
    }
    y += m.h;
  });
  return out;
}
