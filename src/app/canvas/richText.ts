// Texto con estilos por fragmento: dentro de una misma caja, una parte del texto puede ir en negrita, en otro color, tamaño
// o letra. El texto sigue siendo `text` (una cadena: la carta enlazada, el ajuste al papel… no cambian) y los cambios van
// aparte en `marks`: rangos [a, b) de caracteres con lo que cambia respecto al estilo de la caja. Sin marks, el texto es
// igual que siempre. Aquí solo hay funciones puras (las usan el lienzo, la vista SVG y las comprobaciones con Node).
import type { FontKey, Mark, MarkStyle, TextEl } from "./model";

export const MARK_KEYS = ["bold", "italic", "underline", "fill", "fontSize", "fontFamily"] as const;
type Key = (typeof MARK_KEYS)[number];

const clean = (s: MarkStyle): MarkStyle => {
  const o: MarkStyle = {};
  for (const k of MARK_KEYS) if (s[k] !== undefined) (o as Record<Key, unknown>)[k] = s[k];
  return o;
};
const same = (x: MarkStyle, y: MarkStyle) => MARK_KEYS.every((k) => x[k] === y[k]);
const empty = (s: MarkStyle) => MARK_KEYS.every((k) => s[k] === undefined);

// Estilo propio de cada carácter (solo lo que cambia respecto a la caja)
function perChar(len: number, marks: Mark[] | undefined): MarkStyle[] {
  const out = Array.from({ length: len }, () => ({}) as MarkStyle);
  for (const m of marks ?? []) for (let i = Math.max(0, m.a); i < Math.min(len, m.b); i++) Object.assign(out[i], clean(m));
  return out;
}
// Vuelta a rangos: caracteres seguidos con el mismo estilo forman uno; lo que coincide con la caja se quita
export function compress(chars: MarkStyle[], base: MarkStyle): Mark[] | undefined {
  const out: Mark[] = [];
  chars.forEach((c0, i) => {
    const c: MarkStyle = {};
    for (const k of MARK_KEYS) if (c0[k] !== undefined && c0[k] !== base[k]) (c as Record<Key, unknown>)[k] = c0[k];
    if (empty(c)) return;
    const last = out[out.length - 1];
    if (last && last.b === i && same(last, c)) last.b = i + 1;
    else out.push({ a: i, b: i + 1, ...c });
  });
  return out.length ? out : undefined;
}
export const baseOf = (el: TextEl): MarkStyle => ({ bold: el.bold, italic: el.italic, underline: !!el.underline, fill: el.fill, fontSize: el.fontSize, fontFamily: el.fontFamily });

// Aplica un estilo solo a los caracteres [a, b) del texto
export function applyMark(el: TextEl, a: number, b: number, p: MarkStyle): Mark[] | undefined {
  const chars = perChar(el.text.length, el.marks);
  for (let i = Math.max(0, a); i < Math.min(chars.length, b); i++) Object.assign(chars[i], clean(p));
  return compress(chars, baseOf(el));
}

// Se cambia una propiedad para toda la caja: los fragmentos dejan de tenerla propia (todo el texto queda igual)
export function stripMarks(marks: Mark[] | undefined, keys: readonly string[]): Mark[] | undefined {
  if (!marks?.length) return marks;
  const out = marks.map((m) => {
    const c = { ...m } as Record<string, unknown>;
    for (const k of keys) delete c[k];
    return c as Mark;
  }).filter((m) => !empty(m));
  return out.length ? out : undefined;
}

// Al agrandar o reducir la caja entera (tiradores, ajuste al papel), los tamaños propios cambian en la misma proporción
export function scaleMarks(marks: Mark[] | undefined, k: number): Mark[] | undefined {
  if (!marks?.length || k === 1) return marks;
  return marks.map((m) => (m.fontSize ? { ...m, fontSize: m.fontSize * k } : m));
}

export type RunStyle = { bold: boolean; italic: boolean; underline: boolean; fill: string; ownFill: boolean; fontSize: number; fontFamily: FontKey };
export type Run = RunStyle & { t: string };

// Estilo final de un carácter (el de la caja con lo propio encima)
export function styleAt(el: TextEl, i: number): RunStyle {
  const own = perChar(el.text.length, el.marks)[Math.min(Math.max(0, i), el.text.length - 1)] ?? {};
  return { bold: own.bold ?? el.bold, italic: own.italic ?? el.italic, underline: own.underline ?? !!el.underline, fill: own.fill ?? el.fill, ownFill: own.fill !== undefined, fontSize: own.fontSize ?? el.fontSize, fontFamily: own.fontFamily ?? el.fontFamily };
}

// El texto partido en tramos de estilo igual (en orden)
export function runsOf(el: TextEl, text = el.text): Run[] {
  const chars = perChar(text.length, text === el.text ? el.marks : undefined);
  const out: Run[] = [];
  chars.forEach((c, i) => {
    const st: RunStyle = { bold: c.bold ?? el.bold, italic: c.italic ?? el.italic, underline: c.underline ?? !!el.underline, fill: c.fill ?? el.fill, ownFill: c.fill !== undefined, fontSize: c.fontSize ?? el.fontSize, fontFamily: c.fontFamily ?? el.fontFamily };
    const last = out[out.length - 1];
    if (last && last.bold === st.bold && last.italic === st.italic && last.underline === st.underline && last.fill === st.fill && last.ownFill === st.ownFill && last.fontSize === st.fontSize && last.fontFamily === st.fontFamily) last.t += text[i];
    else out.push({ ...st, t: text[i] });
  });
  return out;
}

export const hasMarks = (el: TextEl) => !!el.marks?.length && el.text.length > 0;

// ---------- Maquetación: renglones con tramos de distinto tamaño ----------

export type LRun = Omit<Run, "fontFamily"> & { family: string }; // family: la familia CSS real (fontFamily() de model.ts)
export type Piece = LRun & { x: number; w: number };
export type Line = { top: number; h: number; base: number; w: number; pieces: Piece[] };
export type Measure = { width: (font: string, t: string) => number; metrics: (font: string) => { asc: number; desc: number } };

export const cssFont = (r: { italic: boolean; bold: boolean; fontSize: number; family: string }) => `${r.italic ? "italic " : ""}${r.bold ? "bold " : ""}${r.fontSize}px ${r.family}`;

// Corta en renglones por palabras (como Konva): una palabra no se parte entre tramos de estilo; si no cabe sola, por letras.
// width undefined: sin cortes automáticos (solo los saltos de línea). lh: interlineado (× el cuerpo mayor del renglón)
export function layoutRich(runs: LRun[], width: number | undefined, lh: number, align: "left" | "center" | "right", m: Measure, fallbackSize: number) {
  type Frag = LRun & { w: number };
  const lines: { pieces: Frag[]; size: number }[] = [];
  let cur: Frag[] = [];
  let curW = 0;
  let lastSize = runs[0]?.fontSize ?? fallbackSize;
  const frag = (r: LRun, t: string): Frag => ({ ...r, t, w: m.width(cssFont(r), t) });
  const trimEnd = (p: Frag[]) => {
    while (p.length && !p[p.length - 1].t.trim()) p.pop();
    return p;
  };
  const push = () => {
    lines.push({ pieces: cur, size: lastSize });
    cur = [];
    curW = 0;
  };
  // Fichas: palabras (pueden mezclar tramos), espacios y saltos de línea
  type Tok = { k: "word"; frags: Frag[] } | { k: "space"; f: Frag } | { k: "nl"; size: number };
  const toks: Tok[] = [];
  for (const r of runs) {
    for (const part of r.t.match(/\n|[^\S\n]+|[^\s]+/g) ?? []) {
      if (part === "\n") toks.push({ k: "nl", size: r.fontSize });
      else if (!part.trim()) toks.push({ k: "space", f: frag(r, part) });
      else {
        const prev = toks[toks.length - 1];
        if (prev?.k === "word") prev.frags.push(frag(r, part));
        else toks.push({ k: "word", frags: [frag(r, part)] });
      }
    }
  }
  for (const tk of toks) {
    if (tk.k === "nl") {
      lastSize = cur.length ? lastSize : tk.size;
      push();
      lastSize = tk.size;
      continue;
    }
    if (tk.k === "space") {
      if (cur.length) {
        cur.push(tk.f);
        curW += tk.f.w;
      }
      lastSize = tk.f.fontSize;
      continue;
    }
    const ww = tk.frags.reduce((s, f) => s + f.w, 0);
    if (width !== undefined && cur.length && curW + ww > width + 1e-6) {
      trimEnd(cur);
      push();
    }
    if (width !== undefined && ww > width + 1e-6) {
      // Palabra más larga que la caja: se parte por letras
      for (const f of tk.frags) {
        for (const ch of Array.from(f.t)) {
          const c = frag(f, ch);
          if (cur.length && curW + c.w > width + 1e-6) push();
          const last = cur[cur.length - 1];
          if (last && last.family === c.family && last.fontSize === c.fontSize && last.bold === c.bold && last.italic === c.italic && last.fill === c.fill && last.underline === c.underline) {
            last.t += ch;
            last.w += c.w;
          } else cur.push(c);
          curW += c.w;
        }
      }
    } else {
      cur.push(...tk.frags);
      curW += ww;
    }
    lastSize = tk.frags[tk.frags.length - 1].fontSize;
  }
  push();
  const out: Line[] = [];
  let top = 0;
  let maxW = 0;
  for (const l of lines) {
    const pieces = trimEnd(l.pieces);
    const big = pieces.reduce<Frag | undefined>((a, p) => (!a || p.fontSize > a.fontSize ? p : a), undefined);
    const size = big?.fontSize ?? l.size;
    const h = size * lh;
    const mt = big ? m.metrics(cssFont(big)) : { asc: size * 0.8, desc: size * 0.2 };
    let x = 0;
    const placed = pieces.map((p) => {
      const q = { ...p, x };
      x += p.w;
      return q;
    });
    out.push({ top, h, base: top + h / 2 + (mt.asc - mt.desc) / 2, w: x, pieces: placed });
    top += h;
    maxW = Math.max(maxW, x);
  }
  const W = width ?? maxW;
  for (const l of out) {
    const dx = align === "right" ? W - l.w : align === "center" ? (W - l.w) / 2 : 0;
    for (const p of l.pieces) p.x += dx;
  }
  return { lines: out, w: maxW, h: top };
}
