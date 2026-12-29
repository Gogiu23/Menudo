import { type El, type Grad, type Tint, TRANSPARENT } from "./model";
import { qrColors, qrSvg, qrUrl } from "./qr";

/* Cambiar el color de cualquier elemento. Los dibujos en SVG (decoraciones, adornos de las plantillas) tienen cada color por separado;
   las fotos y los PNG se tiñen (ImageEl.tint) sin tocar el original, así que siempre se puede volver atrás. */

const HEX = /(?<=["':\s])#[0-9a-f]{6}(?=["';\s])/gi; // no «url(#…)», que es una referencia
const SVG = "data:image/svg+xml";
const uniq = (a: string[]) => [...new Set(a.map((c) => c.toLowerCase()))];

function readSvg(src: string): string | null {
  if (!src.startsWith(SVG) || src.slice(0, 60).includes(";base64")) return null;
  try {
    return decodeURIComponent(src.slice(src.indexOf(",") + 1));
  } catch {
    return null;
  }
}
export const isVector = (e: El) => e.type === "image" && !e.qr && !e.tint && !!readSvg(e.src)?.match(HEX);

// Los colores de un elemento, sin repetir y siempre en el mismo orden
const known = new WeakMap<El, string[]>(); // los elementos no se modifican, se sustituyen: basta con mirarlos una vez
export function colorsOf(e: El): string[] {
  let c = known.get(e);
  if (!c) known.set(e, (c = findColors(e)));
  return c;
}
function findColors(e: El): string[] {
  if (e.type === "image") {
    if (e.qr) return qrColors(e.qr);
    if (e.tint) return [e.tint.color.toLowerCase()];
    return uniq(readSvg(e.src)?.match(HEX) ?? []);
  }
  return uniq([e.fill, e.grad && e.grad.to !== TRANSPARENT ? e.grad.to : "", e.inner ?? "", (e.type === "rect" && e.stroke) || "", ...((e.type === "text" && e.marks) || []).map((m) => m.fill ?? "")].filter((c) => /^#[0-9a-f]{6}$/i.test(c)));
}

// El mismo elemento con un color cambiado por otro allí donde aparezca
export function recolor(e: El, from: string, to: string): El {
  if (!colorsOf(e).includes(from)) return e;
  const c = <T extends string | undefined>(v: T) => (v?.toLowerCase() === from ? to : v) as T;
  if (e.type === "image") {
    if (e.qr) {
      const [q, g] = [e.qr, (v?: Grad) => v && { ...v, to: c(v.to) }];
      const qr = { ...q, color: c(q.color), grad: g(q.grad), eye: c(q.eye), eyeGrad: g(q.eyeGrad), bg: c(q.bg ?? "#ffffff"), bgGrad: g(q.bgGrad) };
      const svg = qrSvg(qr);
      return svg ? { ...e, qr, src: qrUrl(svg) } : e;
    }
    if (e.tint) return { ...e, tint: { ...e.tint, color: to } };
    const svg = readSvg(e.src)!.replace(HEX, (x) => c(x));
    return { ...e, src: `${e.src.slice(0, e.src.indexOf(",") + 1)}${encodeURIComponent(svg)}` };
  }
  return {
    ...e, fill: c(e.fill),
    ...(e.grad ? { grad: { ...e.grad, to: c(e.grad.to) } } : {}),
    ...(e.inner ? { inner: c(e.inner) } : {}),
    ...(e.type === "rect" && e.stroke ? { stroke: c(e.stroke) } : {}),
    ...(e.type === "text" && e.marks ? { marks: e.marks.map((m) => (m.fill ? { ...m, fill: c(m.fill) } : m)) } : {}),
  } as El;
}

export const okTint = (v: unknown): Tint | undefined => {
  const t = v as Partial<Tint> | null | undefined;
  return t && (t.mode === "tone" || t.mode === "solid") && /^#[0-9a-f]{6}$/i.test(t.color ?? "") ? { mode: t.mode, color: t.color! } : undefined;
};

// La imagen teñida, a su tamaño. Se guarda la última de cada una: los repintados la reutilizan.
// «tone»: del color (lo oscuro) al blanco (lo claro), con sus luces y sombras; «solid»: todo del mismo color, solo queda la silueta
const cache = new WeakMap<HTMLImageElement, { key: string; cv: HTMLCanvasElement }>();
export function tinted(img: HTMLImageElement, t: Tint): HTMLCanvasElement {
  const key = t.mode + t.color;
  const hit = cache.get(img);
  if (hit?.key === key) return hit.cv;
  const cv = document.createElement("canvas"); // siempre uno nuevo: el degradado a transparente se guarda por imagen
  cv.width = img.naturalWidth || 1;
  cv.height = img.naturalHeight || 1;
  const g = cv.getContext("2d")!;
  g.drawImage(img, 0, 0, cv.width, cv.height);
  if (t.mode === "solid") {
    g.globalCompositeOperation = "source-in";
    g.fillStyle = t.color;
    g.fillRect(0, 0, cv.width, cv.height);
  } else {
    const [r, gr, b] = [1, 3, 5].map((i) => parseInt(t.color.slice(i, i + 2), 16));
    const d = g.getImageData(0, 0, cv.width, cv.height);
    const p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      const l = (0.2125 * p[i] + 0.7154 * p[i + 1] + 0.0721 * p[i + 2]) / 255;
      p[i] = r + (255 - r) * l;
      p[i + 1] = gr + (255 - gr) * l;
      p[i + 2] = b + (255 - b) * l;
    }
    g.putImageData(d, 0, 0);
  }
  cache.set(img, { key, cv });
  return cv;
}
