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

/* Al cambiar de papel, las páginas que salen de la carta («Importa il menù») no se encogen: se vuelven a maquetar con la
   plantilla de ese papel (la misma que el editor simple, también en minuta) y se les devuelve el estilo que el usuario les
   cambió en el lienzo. Las demás páginas, y lo que el usuario añadió a mano, se ajustan con fitPage.

   templates: las páginas de la carta ya maquetadas para el papel nuevo (menuToPages), o null si no hay carta guardada. */

export type MenuTemplates = { content?: El[]; cover?: El[] } | null;

const CONTENT = new Set(["sec", "item", "price", "desc"]);
const linked = (e: El) => (e.type === "text" ? e.link : undefined);

// Qué página de la carta es: la del menú (secciones y platos) o la portada (solo el nombre)
export function pageKind(page: El[]): "content" | "cover" | null {
  if (page.some((e) => CONTENT.has(linked(e)?.f ?? ""))) return "content";
  if (page.some((e) => linked(e)?.f === "name")) return "cover";
  return null;
}

// Lo que el usuario puede haber cambiado de estilo en el lienzo y se conserva (nunca posición ni tamaño: los pone la plantilla)
function carry(g: El, o: El): El {
  const s = { ...g, id: o.id, opacity: o.opacity, visible: o.visible, locked: o.locked, grad: o.grad } as El;
  if (s.type === "text" && o.type === "text") {
    Object.assign(s, { fill: o.fill, fontFamily: o.fontFamily, bold: o.bold, italic: o.italic, underline: o.underline, align: o.align });
    if (!o.link) s.text = o.text; // textos propios de la plantilla («Tavolo n.:»…): pueden estar reescritos
  } else if (s.type === "rect" && o.type === "rect") Object.assign(s, { fill: o.fill, stroke: o.stroke });
  else if ((s.type === "tiles" && o.type === "tiles") || (s.type === "line" && o.type === "line") || (s.type === "shape" && o.type === "shape")) s.fill = o.fill;
  if (s.type === "line" && o.type === "line") s.dash = o.dash;
  return s;
}

export function relayoutPage(old: El[], tpl: El[], from: Size, to: Size): El[] {
  // Elementos de la plantilla en la página vieja: los grupos que llevan textos de la carta o el número de mesa, y las bandas
  const tplGroups = new Set(old.flatMap((e) => (e.group && e.type === "text" && (e.link || e.table) ? [e.group] : [])));
  const isTpl = (e: El) => (e.type === "tiles" && !e.group) || (!!e.group && tplGroups.has(e.group)) || (e.type === "text" && (!!e.link || !!e.table));

  // Emparejar: los textos enlazados por su dato de la carta; el resto, por tipo y orden de aparición
  const counter = () => {
    const n = new Map<string, number>();
    return (e: El) => {
      const l = linked(e);
      const base = l ? `L:${l.f}:${l.s ?? ""}:${l.i ?? ""}` : `${e.type}${e.type === "text" && e.table ? ":table" : ""}`;
      const i = n.get(base) ?? 0;
      n.set(base, i + 1);
      return `${base}#${i}`;
    };
  };
  const oldKey = counter();
  const byKey = new Map<string, El>();
  for (const e of old) if (isTpl(e)) byKey.set(oldKey(e), e);
  const newKey = counter();
  const page = tpl.map((g) => {
    const o = byKey.get(newKey(g));
    return o ? carry(g, o) : g;
  });
  // Lo añadido a mano se queda, ajustado al papel nuevo, por encima de la carta
  return [...page, ...fitPage(old.filter((e) => !isTpl(e)), from, to)];
}

export function adaptPages(pages: El[][], from: Size, to: Size, templates: MenuTemplates): El[][] {
  return pages.map((pg) => {
    const kind = pageKind(pg);
    const tpl = kind === "content" ? templates?.content : kind === "cover" ? templates?.cover : undefined;
    return tpl ? relayoutPage(pg, tpl, from, to) : fitPage(pg, from, to);
  });
}
