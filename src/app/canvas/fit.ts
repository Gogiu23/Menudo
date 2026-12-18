import type { El, Mark } from "./model";

/* Ajusta el diseño de una página a otro tamaño de papel (al cambiar el papel en el editor avanzado).

   Se mueve por bloques: cada grupo (una sección de la carta importada, un complemento…) o cada elemento suelto es un bloque.
   - Tamaño: todo se escala con el ancho del papel, igual en los dos ejes (no se deforma nada y las líneas de puntos siguen
     alineadas con los precios), así el diseño guarda su proporción respecto a la hoja. Solo si a esa escala no cabe a lo alto
     se reduce lo justo.
   - Alto: los bloques se ordenan en franjas (de arriba abajo) y lo que cambia de alto lo absorben los huecos entre ellas, que se
     estiran o se encogen. Así, de una minuta a otra más baja el texto no se encoge: se juntan las secciones.
   - En el ancho, cada bloque conserva la posición relativa de su centro.
   - Rectángulos, baldosas y líneas de borde a borde se estiran y siguen pegados a su borde (bandas de mayólica, fondos). Una
     foto que cubre la hoja la sigue cubriendo, sin deformarse.
   Con la escala del ancho, ir y volver entre dos papeles deja el diseño como estaba. */

type Size = { w: number; h: number };
const NEAR = 0.02; // «ocupa todo el lado» o «toca el borde»: dentro del 2 % del lado

// Alto que se usa para la caja de un texto: el guardado o, como mínimo, una línea (crece con su contenido)
const heightOf = (e: El) => (e.type === "text" ? Math.max(e.height || 0, e.fontSize * (e.lineHeight ?? 1.2)) : e.type === "line" ? e.thickness : e.height);

// Tamaños propios de las partes de un texto (como scaleMarks de richText.ts: aquí no se puede importar, lo usan las pruebas con Node)
const marksScaled = (marks: Mark[], k: number) => marks.map((m) => (m.fontSize ? { ...m, fontSize: m.fontSize * k } : m));

// Todas las medidas del elemento multiplicadas por k (la posición se calcula aparte)
function scaled(e: El, k: number): El {
  const s = { ...e, width: e.width * k, height: e.height * k } as El;
  if (e.borderW !== undefined) s.borderW = e.borderW * k;
  if (s.type === "text" && e.type === "text") {
    s.fontSize = e.fontSize * k;
    if (e.marks) s.marks = marksScaled(e.marks, k);
  }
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

// Hueco mínimo entre franjas al comprimir en vertical: un tercio de lo que mediría a escala (no se juntan del todo)
const MIN_GAP = 0.35;

export function fitPage(page: El[], from: Size, to: Size): El[] {
  const sx = to.w / from.w;
  const sy = to.h / from.h;
  if (Math.abs(sx - 1) < 1e-9 && Math.abs(sy - 1) < 1e-9) return page;

  const units = new Map<string, El[]>();
  for (const e of page) {
    const key = e.group ? `g:${e.group}` : `e:${e.id}`;
    units.set(key, [...(units.get(key) ?? []), e]);
  }

  const done = new Map<string, El>();
  // Bloques que se colocan por franjas; las bandas de borde a borde entran también (ocupan su alto arriba o abajo)
  type Block = { els: El[]; band: boolean; x0: number; y0: number; x1: number; y1: number };
  const blocks: Block[] = [];
  for (const els of units.values()) {
    const one = els.length === 1 ? els[0] : null;
    if (one && covers(one, from)) {
      // foto de fondo: la misma proporción, lo bastante grande para cubrir la hoja nueva, centrada
      const c = Math.max(sx, sy);
      const s = scaled(one, c);
      done.set(one.id, { ...s, x: (one.x + one.width / 2) * sx - s.width / 2, y: (one.y + one.height / 2) * sy - s.height / 2 });
      continue;
    }
    if (one && spans(one, from) && one.height >= from.h * (1 - NEAR)) {
      // fondo o franja vertical de todo el alto: se estira de arriba abajo (y de lado a lado si también ocupa el ancho)
      const fullW = one.width >= from.w * (1 - NEAR);
      const s = scaled(one, Math.min(sx, sy));
      const w = fullW ? one.width * sx : s.width;
      done.set(one.id, { ...s, width: w, height: one.height * sy, x: fullW ? one.x * sx : place(one.x, one.width, w, from.w, to.w, sx), y: one.y * sy });
      continue;
    }
    blocks.push({
      els,
      band: !!one && spans(one, from),
      x0: Math.min(...els.map((e) => e.x)),
      x1: Math.max(...els.map((e) => e.x + e.width)),
      y0: Math.min(...els.map((e) => e.y)),
      y1: Math.max(...els.map((e) => e.y + heightOf(e))),
    });
  }
  if (!blocks.length) return page.map((e) => done.get(e.id) ?? e);

  // Franjas: bloques que se solapan en vertical (p. ej. el recuadro de mesa junto al título) van en la misma franja
  const sorted = [...blocks].sort((p, q) => p.y0 - q.y0);
  const bands: { top: number; bottom: number; blocks: Block[] }[] = [];
  for (const bl of sorted) {
    const last = bands[bands.length - 1];
    if (last && bl.y0 < last.bottom - 1e-6) {
      last.bottom = Math.max(last.bottom, bl.y1);
      last.blocks.push(bl);
    } else bands.push({ top: bl.y0, bottom: bl.y1, blocks: [bl] });
  }
  // Huecos: antes de la primera franja, entre franjas y después de la última
  const gaps = bands.map((bd, i) => Math.max(0, bd.top - (i ? bands[i - 1].bottom : 0)));
  gaps.push(Math.max(0, from.h - bands[bands.length - 1].bottom));
  const B = bands.reduce((a, bd) => a + (bd.bottom - bd.top), 0);
  const G = gaps.reduce((a, g) => a + g, 0);

  // Escala: la del ancho (el diseño guarda su proporción respecto al papel). Si con ella no cabe a lo alto ni juntando los
  // huecos hasta MIN_GAP, se reduce lo justo. Los huecos se estiran o se encogen para llenar el alto nuevo
  const kv = to.h / Math.max(1e-6, B + MIN_GAP * G);
  const k = Math.min(sx, kv);
  const gamma = G > 0 ? Math.max(0, (to.h - k * B) / G) : 0;

  let y = gaps[0] * gamma;
  bands.forEach((bd, i) => {
    for (const bl of bd.blocks) {
      const cx = (bl.x0 + bl.x1) / 2;
      for (const e of bl.els) {
        const s = scaled(e, k);
        const ny = y + (e.y - bd.top) * k;
        if (bl.band) {
          // banda de borde a borde: de lado a lado; si no, pegada al borde que tocaba o por su centro
          const fullW = e.width >= from.w * (1 - NEAR);
          const w = fullW ? e.width * sx : s.width;
          done.set(e.id, { ...s, width: w, x: fullW ? e.x * sx : place(e.x, e.width, w, from.w, to.w, sx), y: ny });
        } else done.set(e.id, { ...s, x: cx * sx + (e.x - cx) * k, y: ny }); // su centro, a la misma posición relativa del ancho
      }
    }
    y += (bd.bottom - bd.top) * k + gaps[i + 1] * gamma;
  });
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
    // Las partes con otro estilo (richText.ts), si el texto es el mismo; sus tamaños, en proporción al nuevo cuerpo
    if (o.marks && s.text === o.text) s.marks = marksScaled(o.marks, s.fontSize / o.fontSize);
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
