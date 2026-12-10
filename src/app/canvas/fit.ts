import type { El } from "./model";

/* Ajusta el diseño de una página a otro tamaño de papel (al cambiar el papel en el editor avanzado).

   Se mueve por bloques: cada grupo (una sección de la carta importada, un complemento…) o cada elemento suelto es un bloque.
   - Su centro se lleva a la misma posición relativa de la hoja nueva (en cada eje por separado), así el diseño se reparte por
     toda la hoja aunque cambie la proporción (de A4 a una minuta, alta y estrecha).
   - Su interior se escala igual en los dos ejes (k = el menor de los dos factores): no se deforma nada, las líneas de puntos
     siguen alineadas con los precios y el bloque no se sale de la hoja.
   - Rectángulos, baldosas y líneas que ocupan todo el ancho (o el alto) se estiran de borde a borde y siguen pegados al borde
     que tocaban (bandas de mayólica, fondos). Una foto que cubre la hoja la sigue cubriendo, sin deformarse. */

type Size = { w: number; h: number };
const NEAR = 0.02; // «ocupa todo el lado» o «toca el borde»: dentro del 2 % del lado

// Alto que se usa para la caja de un texto: el guardado o, como mínimo, una línea (crece con su contenido)
const heightOf = (e: El) => (e.type === "text" ? Math.max(e.height || 0, e.fontSize * (e.lineHeight ?? 1.2)) : e.type === "line" ? e.thickness : e.height);

// Todas las medidas del elemento multiplicadas por k (la posición se calcula aparte)
function scaled(e: El, k: number): El {
  const s = { ...e, width: e.width * k, height: e.height * k } as El;
  if (e.borderW !== undefined) s.borderW = e.borderW * k;
  if (s.type === "text" && e.type === "text") s.fontSize = e.fontSize * k;
  if (s.type === "rect" && e.type === "rect") {
    s.radius = e.radius * k;
    if (e.strokeW !== undefined) s.strokeW = e.strokeW * k;
  }
  if (s.type === "image" && e.type === "image" && e.radius !== undefined) s.radius = e.radius * k;
  if (s.type === "line" && e.type === "line") s.thickness = e.thickness * k;
  if (s.type === "tiles" && e.type === "tiles") s.k = e.k * k;
  return s;
}

// Posición en un eje de algo que no ocupa todo el lado: pegado al principio, pegado al final o, si no, por su centro
function place(p: number, size: number, newSize: number, L: number, newL: number, f: number) {
  if (p <= L * NEAR) return p * f;
  if (p + size >= L * (1 - NEAR)) return newL - newSize - Math.max(0, L - p - size) * f;
  return (p + size / 2) * f - newSize / 2;
}

const spans = (e: El, from: Size) =>
  !e.rotation && (e.type === "rect" || e.type === "tiles" || e.type === "line") && (e.width >= from.w * (1 - NEAR) || e.height >= from.h * (1 - NEAR));
const covers = (e: El, from: Size) => !e.rotation && e.type === "image" && e.width >= from.w * (1 - NEAR) && e.height >= from.h * (1 - NEAR);

export function fitPage(page: El[], from: Size, to: Size): El[] {
  const sx = to.w / from.w;
  const sy = to.h / from.h;
  if (Math.abs(sx - 1) < 1e-9 && Math.abs(sy - 1) < 1e-9) return page;
  const k = Math.min(sx, sy);

  const units = new Map<string, El[]>();
  for (const e of page) {
    const key = e.group ? `g:${e.group}` : `e:${e.id}`;
    units.set(key, [...(units.get(key) ?? []), e]);
  }

  const done = new Map<string, El>();
  for (const els of units.values()) {
    const one = els.length === 1 ? els[0] : null;
    if (one && covers(one, from)) {
      // foto de fondo: la misma proporción, lo bastante grande para cubrir la hoja nueva, centrada
      const c = Math.max(sx, sy);
      const s = scaled(one, c);
      done.set(one.id, { ...s, x: (one.x + one.width / 2) * sx - s.width / 2, y: (one.y + one.height / 2) * sy - s.height / 2 });
      continue;
    }
    if (one && spans(one, from)) {
      const s = scaled(one, k);
      const fullW = one.width >= from.w * (1 - NEAR);
      const fullH = one.height >= from.h * (1 - NEAR);
      const w = fullW ? one.width * sx : s.width;
      const h = fullH ? one.height * sy : s.height;
      done.set(one.id, { ...s, width: w, height: h, x: fullW ? one.x * sx : place(one.x, one.width, w, from.w, to.w, sx), y: fullH ? one.y * sy : place(one.y, heightOf(one), h, from.h, to.h, sy) });
      continue;
    }
    // Bloque: su centro va a la misma posición relativa; dentro, todo a escala k alrededor de ese centro
    const x0 = Math.min(...els.map((e) => e.x));
    const x1 = Math.max(...els.map((e) => e.x + e.width));
    const y0 = Math.min(...els.map((e) => e.y));
    const y1 = Math.max(...els.map((e) => e.y + heightOf(e)));
    const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
    for (const e of els) done.set(e.id, { ...scaled(e, k), x: cx * sx + (e.x - cx) * k, y: cy * sy + (e.y - cy) * k });
  }
  return page.map((e) => done.get(e.id) ?? e);
}
