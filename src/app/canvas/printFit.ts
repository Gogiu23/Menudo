// Margen que la impresora no puede imprimir (casi todas dejan unos 5 mm blancos por lado y cortan lo que cae ahí).
// Se recuerda en este ordenador y, si se ajusta o no, por tamaño de hoja: una carta A4 puede ir ajustada mientras una
// tarjeta ya impresa, que necesita las posiciones exactas, sigue a tamaño real.
export type PrintPrefs = { margin: number; guide: boolean; fit: Record<string, boolean> };
type Sheet = { w: number; h: number; ox: number; oy: number };

const KEY = "menudo:print";
export const MAX_MARGIN = 20;
export const clampMargin = (v: number) => Math.min(MAX_MARGIN, Math.max(0, v));

export function readPrintPrefs(): PrintPrefs {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return {
      margin: typeof p?.margin === "number" && Number.isFinite(p.margin) ? clampMargin(p.margin) : 5,
      guide: p?.guide === true,
      fit: p?.fit && typeof p.fit === "object" && !Array.isArray(p.fit) ? p.fit : {},
    };
  } catch {
    return { margin: 5, guide: false, fit: {} };
  }
}
export function savePrintPrefs(p: PrintPrefs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {}
}

// Escala y posición (mm) para que la hoja entera quepa, centrada, dentro de los márgenes. Margen 0: tal cual
export function fitSheet({ w, h }: { w: number; h: number }, margin: number) {
  const m = Math.min(margin, Math.min(w, h) / 4); // en papeles pequeños, que quede sitio para el diseño
  const k = Math.min((w - 2 * m) / w, (h - 2 * m) / h);
  return { k, x: (w * (1 - k)) / 2, y: (h * (1 - k)) / 2 };
}
// Lo que se corta de la página a cada lado (mm). Con varias copias centradas en un folio, el hueco alrededor ya cuenta como margen
export const cutOf = (s: Sheet, margin: number) => ({ x: Math.max(0, margin - s.ox), y: Math.max(0, margin - s.oy) });
