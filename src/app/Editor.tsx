"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { askConfirm } from "./confirmDialog";
import { formatPrice } from "./price";
import type { FreeDoc } from "./canvas/model";
import { FreeSvg } from "./canvas/FreeSvg";
import { pullLinks } from "./canvas/menuLink";
import { designs, type Design } from "./canvas/archive";
import { PAPERS as FREE_PAPERS, type El, type Grad, type Paper as FreePaper } from "./canvas/model"; // los papeles del editor avanzado (incluye minutas), distintos de los del simple
import { LangCtx, T, useT, type Dict, type Lang } from "./i18n";

type Item = { name: string; desc: string; price: string };
type Section = { title: string; items: Item[] };
type Frame = "none" | "line" | "double";
// Desplazamiento (mm), letra y color propios de un texto retocado en escritorio; size: tamaño en pt de un campo
// de texto (clave: su ruta, p. ej. "sections.0.items.1.name"), antes del «Tamaño del texto» general;
// scale: zoom del bloque entero (1 = normal), se cambia con los tiradores
type Look = { dx?: number; dy?: number; font?: string; color?: string; size?: number; align?: Align; scale?: number; bold?: boolean; italic?: boolean; underline?: boolean };
type Align = "left" | "center" | "right";
// PNG decorativo: posición y ancho en mm sobre la hoja; back: detrás del texto (por defecto, delante)
type Sticker = { src: string; x: number; y: number; w: number; back?: boolean };
type Menu = {
  free?: FreeDoc; // diseño hecho en el editor libre: si está, se dibuja él en vez de la plantilla
  name: string;
  subtitle: string;
  logo: string;
  coverOn: boolean;
  tiles: boolean;
  frame: Frame;
  font: string;
  bodyFont: string;
  ink: string;
  indent: number;
  frameX: number;
  frameY: number;
  priceMode: "dish" | "total";
  align: "center" | "left";
  dishAlign: "center" | "left";
  dots: boolean;
  textSize: number;
  titleSize: number;
  noteSize: number;
  tableBox: boolean;
  tableNumbers: string[];
  totalLabel: string;
  totalPrice: string;
  totalNote: string;
  cover: string;
  accent: string;
  sections: Section[];
  stickers: Sticker[];
  // Cajas de texto libres, junto a las secciones; su sitio, letra y zoom están en looks["t0"], looks["t1"]…
  texts: { text: string; w?: number }[];
  looks: Record<string, Look>;
  address: string;
  phone: string;
  email: string;
  web: string;
};
type Layout = "1" | "2" | "4" | "6" | "m27" | "m19";

const INK = "#173033";
const PALETTE = ["#68A7AD", "#99C4C8", "#E5CB9F", "#EEE4AB", "#FFFFFF"];

const isWhite = (c: string) => c.toLowerCase() === "#ffffff";

// Variables CSS definidas en layout.tsx
const FONTS: [string, string][] = [
  ["bodoni", "Bodoni"],
  ["titillium", "Titillium"],
  ["playfair", "Playfair"],
  ["lora", "Lora"],
  ["montserrat", "Montserrat"],
  ["greatvibes", "Great Vibes"],
  ["dancing", "Dancing Script"],
];
const fontVar = (f: string) => `var(--font-${f}), serif`;

const STORAGE_KEY = "menudo:menu";
const LANG_KEY = "menudo:lang";
const PIN_KEY = "menudo:pinned";
const THEME_KEY = "menudo:theme";

// Escritorio (≥ 768 px): panel lateral con barra de iconos; más estrecho, secciones plegables
const WIDE = "(min-width: 768px)";
const isWide = () => matchMedia(WIDE).matches;
const onWideChange = (cb: () => void) => {
  const q = matchMedia(WIDE);
  q.addEventListener("change", cb);
  return () => q.removeEventListener("change", cb);
};

// Con el cursor en un campo del panel no se esconde al salir con el ratón (p. ej. se está escribiendo)
const typingIn = (el: Element | null) => {
  const a = document.activeElement;
  return !!a && !!el?.contains(a) && a.matches("input,select,textarea");
};

const EMPTY: Menu = {
  name: "Il Mio Ristorante",
  subtitle: "Menù",
  logo: "",
  coverOn: false,
  tiles: true,
  frame: "none",
  font: "bodoni",
  bodyFont: "titillium",
  ink: INK,
  indent: 0,
  frameX: 7,
  frameY: 0,
  priceMode: "dish",
  align: "center",
  dishAlign: "left",
  dots: true,
  textSize: 1,
  titleSize: 1,
  noteSize: 1,
  tableBox: true,
  tableNumbers: [],
  totalLabel: "Prezzo a persona",
  totalPrice: "",
  totalNote: "",
  cover: "",
  accent: "#68A7AD",
  sections: [
    {
      title: "Antipasti",
      items: [{ name: "Bruschetta al pomodoro", desc: "Pane casereccio, pomodoro, basilico", price: "6,50" }],
    },
  ],
  stickers: [],
  texts: [],
  looks: {},
  address: "Via Roma 1, Milano",
  phone: "+39 02 0000 0000",
  email: "",
  web: "",
};

// Diseños aplicables: solo tocan el estilo, nunca el contenido
const DESIGNS: Record<keyof Dict["designs"], Partial<Menu>> = {
  amalfi: { tiles: true, frame: "none", font: "bodoni", bodyFont: "titillium", accent: "#68A7AD", ink: INK, align: "center" },
  elegante: { tiles: false, frame: "double", font: "playfair", bodyFont: "lora", accent: "#B08D57", ink: "#2B2118", align: "center" },
  moderno: { tiles: false, frame: "none", font: "montserrat", bodyFont: "montserrat", accent: "#173033", ink: "#111111", align: "left" },
  trattoria: { tiles: false, frame: "line", font: "greatvibes", bodyFont: "lora", accent: "#8C2F2F", ink: "#5A1E1E", align: "center" },
};

// Hoja A4 en mm, cuántas copias caben (n) y el nombre corto del selector
// pw/ph: tamaño en mm con el que se maqueta cada copia antes de escalarla (por defecto A4)
const SHEETS: Record<Layout, { w: number; h: number; n: number; cols: number; scale: number; orient: string; tag: string; pw?: number; ph?: number }> = {
  "1": { w: 210, h: 297, n: 1, cols: 1, scale: 1, orient: "portrait", tag: "×1" },
  "2": { w: 297, h: 210, n: 2, cols: 2, scale: 148.5 / 210, orient: "landscape", tag: "×2" },
  "4": { w: 210, h: 297, n: 4, cols: 2, scale: 0.5, orient: "portrait", tag: "×4" },
  // Tarjetas de plato: 3×2 en vertical, 70×148,5 mm cada una (estrechas). Maquetadas a 100 mm de ancho
  // para escalarlas al 70 % y no al 33 %: el texto sigue siendo legible
  "6": { w: 210, h: 297, n: 6, cols: 3, scale: 0.7, orient: "portrait", tag: "×6", pw: 100, ph: 148.5 / 0.7 },
  // Minutas: dos por A4, a su medida exacta (95×270 y 100×195 mm), maquetadas al 70 % como las tarjetas
  m27: { w: 210, h: 297, n: 2, cols: 2, scale: 0.7, orient: "portrait", tag: "27×9,5", pw: 95 / 0.7, ph: 270 / 0.7 },
  m19: { w: 210, h: 297, n: 2, cols: 2, scale: 0.7, orient: "portrait", tag: "19,5×10", pw: 100 / 0.7, ph: 195 / 0.7 },
};

// Tipos de papel (ISO 216), medidas en mm en vertical. La carta se diseña en A4 y la hoja entera se escala al papel
type Paper = "A2" | "A3" | "A4" | "A5";
const PAPERS: Record<Paper, { w: number; h: number }> = {
  A2: { w: 420, h: 594 },
  A3: { w: 297, h: 420 },
  A4: { w: 210, h: 297 },
  A5: { w: 148, h: 210 },
};
// Solo 1, 2 y 4 por hoja se reparten por proporción. Tarjetas y minutas miden lo que dicen en mm reales: se quedan en A4
const SCALABLE: Layout[] = ["1", "2", "4"];
const paperLabel = (p: Paper) => `${p} (${PAPERS[p].w} × ${PAPERS[p].h} mm)`;

// La hoja del formato en el papel elegido: mismo reparto, todo multiplicado por lo que el papel mide respecto al A4
function sheetOf(layout: Layout, paper: Paper) {
  const s = SHEETS[layout];
  if (!SCALABLE.includes(layout)) return s;
  const p = PAPERS[paper];
  const land = s.w > s.h;
  return { ...s, w: land ? p.h : p.w, h: land ? p.w : p.h, scale: (s.scale * p.w) / 210 };
}

function load(): Menu {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...EMPTY, ...JSON.parse(raw) } : EMPTY;
  } catch {
    return EMPTY;
  }
}

function loadLang(): Lang {
  try {
    const l = localStorage.getItem(LANG_KEY);
    if (l === "it" || l === "es") return l;
  } catch {}
  return navigator.language.startsWith("es") ? "es" : "it";
}

// Reduce la imagen: las fotos del iPhone pesan varios MB y no caben en localStorage
async function readImage(file: Blob | undefined, maxPx: number, type: "image/jpeg" | "image/png", done: (url: string) => void) {
  if (!file) return;
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, maxPx / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * k);
  canvas.height = Math.round(bmp.height * k);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  done(canvas.toDataURL(type, 0.85));
}

/* ---------- Archivo: cada carta se guarda sola y se borra 30 días después de su último cambio ---------- */
/* IndexedDB y no localStorage: con logo y foto, localStorage (~5 MB) se llena con pocas cartas */

type Saved = { id: string; savedAt: number; menu: Menu };
const TTL = 30 * 24 * 60 * 60 * 1000;
const CURRENT_KEY = "menudo:current";

// id sin crypto.randomUUID: no existe en http (p. ej. iPhone en la red local)
const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

function loadCurrentId() {
  try {
    return localStorage.getItem(CURRENT_KEY) ?? newId();
  } catch {
    return newId();
  }
}

function idb<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("menudo", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("archive", { keyPath: "id" });
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const req = fn(open.result.transaction("archive", mode).objectStore("archive"));
      req.onsuccess = () => resolve(req.result as T);
      req.onerror = () => reject(req.error);
    };
  });
}

const archive = {
  // Devuelve las cartas de los últimos 30 días (más recientes primero) y borra las caducadas
  async list(): Promise<Saved[]> {
    const all = await idb<Saved[]>("readonly", (s) => s.getAll());
    const expired = all.filter((a) => Date.now() - a.savedAt > TTL);
    await Promise.all(expired.map((a) => idb("readwrite", (s) => s.delete(a.id))));
    return all.filter((a) => !expired.includes(a)).sort((a, b) => b.savedAt - a.savedAt);
  },
  save: (id: string, menu: Menu) => idb("readwrite", (s) => s.put({ id, savedAt: Date.now(), menu } satisfies Saved)),
  remove: (id: string) => idb("readwrite", (s) => s.delete(id)),
};

const fmtDate = (t: number, locale: string) => new Date(t).toLocaleDateString(locale, { day: "numeric", month: "long" });
const fmtTime = (t: number, locale: string) => new Date(t).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });

function move<T>(arr: T[], i: number, d: number) {
  const j = i + d;
  if (j >= 0 && j < arr.length) [arr[i], arr[j]] = [arr[j], arr[i]];
  return arr;
}

// Quita los retoques (posición, zoom, tamaño) del elemento i de una lista (secciones o cajas de texto) y baja un
// puesto los de los siguientes: lo que se borra no deja rastro y los demás conservan el suyo.
// Claves: «s2» y «sections.2.items.0.name»; «t2» y «texts.2.text»
function dropIndexedLooks(looks: Record<string, Look>, pre: RegExp, i: number) {
  const out: Record<string, Look> = {};
  for (const [k, v] of Object.entries(looks)) {
    const [, head, n, rest] = k.match(pre) ?? [];
    if (head === undefined) out[k] = v;
    else if (Number(n) !== i) out[`${head}${Number(n) > i ? Number(n) - 1 : n}${rest}`] = v;
  }
  return out;
}
const SECTION_KEYS = /^(s|sections\.)(\d+)(.*)$/;
const TEXT_KEYS = /^(t|texts\.)(\d+)(.*)$/;

/* ---------- Edición directa sobre la vista previa (solo escritorio) ---------- */

type Edit = {
  sel: string | null;
  pick: (k: string | null) => void;
  drop: (k: string, dx: number, dy: number) => void;
  resize: (i: number, patch: Pick<Sticker, "x" | "y" | "w">) => void;
  look: (k: string, patch: Look) => void;
  menu: (k: string, x: number, y: number) => void;
  text: (path: (string | number)[], v: string) => void;
  focusText: (k: string, el: HTMLElement) => void;
};
const EditCtx = createContext<Edit | null>(null);
const LooksCtx = createContext<Record<string, Look>>({});

// Texto de la carta que se escribe directamente en la vista previa de escritorio. No controlado mientras tiene
// el foco (si React reescribiera el nodo, el cursor saltaría); format: cómo se ve sin foco (p. ej. el precio con €)
function Text({ path, value, format }: { path: (string | number)[]; value: string; format?: (v: string) => string }) {
  const edit = useContext(EditCtx);
  const k = path.join(".");
  const size = useContext(LooksCtx)[k]?.size;
  const ref = useRef<HTMLSpanElement>(null);
  const show = format ? format(value) : value;
  const style = size ? { fontSize: `${size}pt` } : undefined;
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && document.activeElement !== el) el.textContent = show;
  });
  if (!edit) return style ? <span style={style}>{show}</span> : show;
  return (
    <span
      ref={ref}
      data-text
      style={style}
      contentEditable="plaintext-only"
      spellCheck={false}
      className="cursor-text outline-none select-text empty:inline-block empty:min-w-[2ch] focus:bg-laguna/25"
      onFocus={(e) => {
        if (format) e.currentTarget.textContent = value;
        edit.focusText(k, e.currentTarget);
      }}
      onBlur={(e) => (e.currentTarget.textContent = show)}
      onInput={(e) => edit.text(path, e.currentTarget.textContent ?? "")}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === "Escape") {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
    />
  );
}

// Cursor en el punto del clic (caretPositionFromPoint: Chrome/Firefox; caretRangeFromPoint: Safari)
function caretAt(x: number, y: number) {
  const p = document.caretPositionFromPoint?.(x, y);
  const r = p ? document.createRange() : document.caretRangeFromPoint?.(x, y);
  if (!r) return;
  if (p) r.setStart(p.offsetNode, p.offset);
  getSelection()?.removeAllRanges();
  getSelection()?.addRange(r);
}

const halfMm = (v: number) => Math.round(v * 2) / 2;
const halfPt = halfMm;
// Tamaños de la lista, como en Word
const PT_SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 60, 72];
// Zoom CSS acumulado (Chrome, Firefox, Safari 18.2+); sin soporte, 1
const cssZoom = (el: Element) => (el as Element & { currentCSSZoom?: number }).currentCSSZoom ?? 1;

// px de pantalla por mm de hoja, sea cual sea el zoom de la vista previa o la escala de la copia
function pxPerMm(el: Element) {
  const page = el.closest<HTMLElement>("[data-page]")!;
  return page.getBoundingClientRect().width / (parseFloat(getComputedStyle(page).getPropertyValue("--page-w")) || 210);
}

// Factor de la hoja actual respecto al A4 (variables --kx / --ky de pageSize)
const pageK = (page: HTMLElement, v: string) => parseFloat(getComputedStyle(page).getPropertyValue(v)) || 1;

// Guía de centrado sobre la hoja mientras se arrastra (x: línea vertical en el centro; y: horizontal), con la
// distancia en mm entre el bloque y cada lado. DOM directo, como el resto del arrastre: solo existe mientras se
// arrastra y nace oculta
const SNAP = 2;
const TAG = "pointer-events-none absolute z-50 -translate-x-1/2 -translate-y-1/2 rounded bg-mare px-[1.2mm] py-[0.4mm] text-[3mm] leading-none font-semibold whitespace-nowrap text-white tabular-nums print:hidden";
function guide(page: HTMLElement, axis: "x" | "y") {
  const mk = (cls: string) => {
    const d = document.createElement("div");
    d.className = cls;
    d.hidden = true;
    page.append(d);
    return d;
  };
  const line = mk(
    axis === "x"
      ? "pointer-events-none absolute inset-y-0 left-1/2 z-50 w-0 border-l border-mare print:hidden"
      : "pointer-events-none absolute inset-x-0 top-1/2 z-50 h-0 border-t border-mare print:hidden",
  );
  const tags = [mk(TAG), mk(TAG)];
  return {
    // gap: mm entre el bloque y cada lado; at: centro del bloque en el otro eje; size: largo de la hoja en este eje (mm)
    show(on: boolean, gap = 0, at = 0, size = 0, lineAt?: number) {
      line.hidden = !on;
      line.style.top = lineAt === undefined ? "" : `${lineAt}mm`;
      tags.forEach((t, i) => {
        t.hidden = !on || gap < 6;
        const along = i ? size - gap / 2 : gap / 2;
        t.style.left = `${axis === "x" ? along : at}mm`;
        t.style.top = `${axis === "x" ? at : along}mm`;
        t.textContent = `${gap.toFixed(1).replace(".", ",")} mm`;
      });
    },
    remove: () => [line, ...tags].forEach((e) => e.remove()),
  };
}

type Box = { left: number; top: number; right: number; bottom: number };
const clamp = (v: number, [lo, hi]: number[]) => Math.min(hi, Math.max(lo, v));
const round2 = (v: number) => Math.round(v * 100) / 100;

// Zona donde el bloque se ve: la hoja recortada por los contenedores con overflow oculto que lo rodean
function clipBox(el: Element): Box {
  const page = el.closest<HTMLElement>("[data-page]")!;
  const b = page.getBoundingClientRect();
  const box = { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
  for (let p = el.parentElement; p && p !== page; p = p.parentElement) {
    if (getComputedStyle(p).overflowX === "visible") continue;
    const c = p.getBoundingClientRect();
    box.left = Math.max(box.left, c.left);
    box.top = Math.max(box.top, c.top);
    box.right = Math.min(box.right, c.right);
    box.bottom = Math.min(box.bottom, c.bottom);
  }
  return box;
}

// Cuánto (px) puede moverse el bloque r en cada eje sin dejar a la vista menos de vx × vy. Siempre incluye 0:
// un bloque que ya está fuera (p. ej. una sección que desborda) no salta, solo no puede alejarse más
function room(r: DOMRect, box: Box, vx: number, vy: number) {
  const [wx, wy] = [Math.min(vx, r.width), Math.min(vy, r.height)];
  return [
    [box.left + wx - r.right, box.right - wx - r.left],
    [box.top + wy - r.bottom, box.bottom - wy - r.top],
  ].map(([a, b]) => [Math.min(a, b, 0), Math.max(a, b, 0)]);
}

// px de pantalla por unidad guardada (dx, dy), con el zoom propio del bloque descontado: ver Movable
function units(el: Element) {
  const page = el.closest<HTMLElement>("[data-page]")!;
  const [kx, ky] = [pageK(page, "--kx"), pageK(page, "--ky")];
  const k1 = pxPerMm(el) * (cssZoom(el) / cssZoom(page));
  return [k1 * kx, k1 * ky];
}

// Texto o imagen que se coloca con un desplazamiento en mm. Con EditCtx (vista previa de escritorio) además se arrastra y se selecciona.
// Nunca sale de la zona visible: el texto entero dentro de la hoja; la imagen, con 10 mm a la vista como mínimo
function Movable(props: { k: string; look?: Look; className?: string; style?: React.CSSProperties; children: React.ReactNode }) {
  const { k, look, className = "", style, children } = props;
  const edit = useContext(EditCtx);
  const ref = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState<[number, number, number] | null>(null);
  const [dx, dy, scale] = live ?? [look?.dx ?? 0, look?.dy ?? 0, look?.scale ?? 1];
  const img = k.startsWith("img");
  const visible = (el: Element, r: DOMRect) => {
    const min = img ? 10 * pxPerMm(el) : Infinity;
    return room(r, clipBox(el), min, min);
  };

  // El desplazamiento se guarda respecto al sitio que el bloque ocupa en el flujo, y ese sitio cambia al añadir o
  // quitar secciones: un bloque movido puede quedar fuera de lo visible (recortado por su contenedor o la hoja).
  // Tras cada pintado se le devuelve a la zona visible, entero (las imágenes, con 10 mm); si no cabe, se deja
  useEffect(() => {
    const el = ref.current;
    if (!edit || live || !el || !(img || dx || dy || scale !== 1)) return;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const box = clipBox(el);
    const min = img ? 10 * pxPerMm(el) : Infinity;
    const back = (lo: number, hi: number, a: number, b: number) => {
      const w = Math.min(min, b - a);
      const [l, h] = [lo + w - b, hi - w - a];
      return l > h ? 0 : clamp(0, [l, h]);
    };
    const [sx, sy] = [back(box.left, box.right, r.left, r.right), back(box.top, box.bottom, r.top, r.bottom)];
    const [ux, uy] = units(el);
    if (Math.abs(sx) > 2 || Math.abs(sy) > 2) edit.drop(k, round2(dx + sx / ux), round2(dy + sy / uy));
  });

  // Cuatro tiradores, uno por esquina, como en las imágenes: la esquina contraria queda fija
  const onScale = (left: boolean, top: boolean) => (e: React.PointerEvent<HTMLSpanElement>) => {
    if (!edit || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation(); // no mover el bloque
    const handle = e.currentTarget;
    const el = handle.closest<HTMLElement>("[data-k]")!;
    const [ux, uy] = units(el);
    const r = el.getBoundingClientRect();
    const box = clipBox(el);
    const [cx, cy] = [r.left + r.width / 2, r.top + r.height / 2];
    const d0 = Math.hypot(e.clientX - cx, e.clientY - cy) || 1;
    const [hw, hh] = [r.width / scale / 2, r.height / scale / 2]; // medio bloque a escala 1, en px
    // Crece desde la esquina fija hacia el tirador: hasta el borde de la zona visible
    const max = scale * Math.min(((left ? r.right - box.left : box.right - r.left) / r.width) || 1, ((top ? r.bottom - box.top : box.bottom - r.top) / r.height) || 1);
    let next: [number, number, number] = [dx, dy, scale];
    handle.setPointerCapture(e.pointerId);
    handle.onpointermove = (ev) => {
      const s = round2(clamp((scale * Math.hypot(ev.clientX - cx, ev.clientY - cy)) / d0, [0.3, Math.max(0.3, max)]));
      const d = scale - s;
      setLive((next = [round2(dx + (d * (left ? hw : -hw)) / ux), round2(dy + (d * (top ? hh : -hh)) / uy), s]));
    };
    handle.onpointerup = handle.onpointercancel = () => {
      handle.onpointermove = handle.onpointerup = handle.onpointercancel = null;
      setLive(null);
      if (next[2] !== scale) edit.look(k, { dx: next[0], dy: next[1], scale: next[2] });
    };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!edit || e.button !== 0) return;
    // Escribiendo en ese texto: el ratón mueve el cursor o selecciona letras, no arrastra
    const text = (e.target as Element).closest<HTMLElement>("[data-text]");
    if (text && text === document.activeElement) return;
    e.preventDefault();
    e.stopPropagation();
    // preventDefault no quita el foco del último campo: sin esto, Supr se quedaría en ese campo
    (document.activeElement as HTMLElement | null)?.blur();
    edit.pick(k);
    const el = e.currentTarget;
    const page = el.closest<HTMLElement>("[data-page]")!;
    const k1 = pxPerMm(el);
    // Dentro de «Tamaño del texto» (zoom) el desplazamiento en mm también se amplía: se descuenta para que el
    // bloque vaya a la par del ratón
    const z = cssZoom(el) / cssZoom(page);
    // mm de hoja por unidad guardada (--kx, --ky: ver pageSize); las posiciones se guardan relativas al A4
    const [kx, ky] = [pageK(page, "--kx"), pageK(page, "--ky")];
    const [x0, y0] = [e.clientX, e.clientY];
    // Centro del bloque sin desplazar y centro de la hoja, en mm de hoja
    const p = page.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const cx = (r.left + r.width / 2 - p.left) / k1 - dx * z * kx;
    const cy = (r.top + r.height / 2 - p.top) / k1 - dy * z * ky;
    const [mx, my] = [p.width / k1 / 2, p.height / k1 / 2];
    const [bw, bh] = [r.width / k1, r.height / k1];
    const [rx, ry] = visible(el, r);
    const gx = guide(page, "x");
    const gy = guide(page, "y");
    // Línea común con otros bloques: centros verticales (mm de hoja) de los demás, para alinear los que van en la misma línea
    const rows = [...page.querySelectorAll<HTMLElement>("[data-k]")]
      .filter((o) => !o.contains(el) && !el.contains(o))
      .map((o) => o.getBoundingClientRect())
      .filter((b) => b.width && b.height)
      .map((b) => (b.top + b.height / 2 - p.top) / k1);
    const gr = guide(page, "y");
    let pos: [number, number, number] = [dx, dy, scale];
    el.setPointerCapture(e.pointerId);
    el.onpointermove = (ev) => {
      let nx = halfMm(dx + clamp(ev.clientX - x0, rx) / k1 / z / kx);
      let ny = halfMm(dy + clamp(ev.clientY - y0, ry) / k1 / z / ky);
      // Guías: a menos de SNAP mm del centro de la hoja, el bloque se pega al centro y se ve la línea
      const snapX = Math.abs(cx + nx * z * kx - mx) < SNAP;
      const snapY = Math.abs(cy + ny * z * ky - my) < SNAP;
      if (snapX) nx = (mx - cx) / z / kx;
      if (snapY) ny = (my - cy) / z / ky;
      gx.show(snapX, mx - bw / 2, cy + ny * z * ky, mx * 2);
      gy.show(snapY, my - bh / 2, cx + nx * z * kx, my * 2);
      const row = snapY ? undefined : rows.find((c) => Math.abs(cy + ny * z * ky - c) < SNAP);
      if (row !== undefined) ny = (row - cy) / z / ky;
      gr.show(row !== undefined, 0, 0, 0, row);
      setLive((pos = [nx, ny, scale]));
    };
    el.onpointerup = el.onpointercancel = (ev) => {
      el.onpointermove = el.onpointerup = el.onpointercancel = null;
      gx.remove();
      gy.remove();
      gr.remove();
      setLive(null);
      if (pos[0] !== dx || pos[1] !== dy) edit.drop(k, pos[0], pos[1]);
      // Clic sin arrastrar sobre un texto: a escribir ahí mismo
      else if (text && ev.type === "pointerup") {
        text.focus();
        caretAt(ev.clientX, ev.clientY);
      }
    };
  };

  const selected = edit?.sel === k;
  const ring = !edit ? "" : selected ? (img ? "outline-2 outline-dashed outline-mare" : "") : "hover:outline-1 hover:outline-dashed hover:outline-mare/70";
  return (
    <div
      ref={ref}
      data-k={k}
      onPointerDown={onPointerDown}
      onContextMenu={edit && img ? (e) => (e.preventDefault(), edit.menu(k, e.clientX, e.clientY)) : undefined}
      className={`${className} ${edit ? "pointer-events-auto cursor-move touch-none select-none" : ""} ${selected && !/\babsolute\b/.test(className) ? "relative" : ""} ${ring}`}
      style={
        {
          ...style,
          translate: dx || dy ? `calc(${dx}mm * var(--kx, 1)) calc(${dy}mm * var(--ky, 1))` : undefined,
          scale: scale !== 1 ? String(scale) : undefined,
          textAlign: look?.align,
          ...(look?.bold && { fontWeight: 700 }),
          ...(look?.italic && { fontStyle: "italic" }),
          ...(look?.underline && { textDecoration: "underline" }),
          ...(look?.font && { fontFamily: fontVar(look.font), "--font-display": fontVar(look.font), "--font-sans": fontVar(look.font) }),
          ...(look?.color && { color: look.color, "--color-ink": look.color }),
        } as React.CSSProperties
      }
    >
      {children}
      {/* Marco punteado y tiradores: no crecen con la escala del bloque (tamaño propio, mitad del cual cancela el scale)
          y dejan siempre 1,5 mm de vía respecto al bloque; los tiradores van sobre el punteado, en las esquinas */}
      {selected && !img && (
        <span
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-1/2 border-2 border-dashed border-mare"
          style={{ width: `calc(${scale * 100}% + 3mm)`, height: `calc(${scale * 100}% + 3mm)`, translate: "-50% -50%", scale: String(1 / scale) }}
        >
          {([[true, true], [false, true], [true, false], [false, false]] as const).map(([left, top]) => (
            <span
              key={`${left}${top}`}
              data-resize
              onPointerDown={onScale(left, top)}
              className={`pointer-events-auto absolute size-[3.5mm] touch-none rounded-[0.8mm] border-[0.6mm] border-mare bg-white ${left ? "-left-[2.3mm]" : "-right-[2.3mm]"} ${top ? "-top-[2.3mm]" : "-bottom-[2.3mm]"} ${left === top ? "cursor-nwse-resize" : "cursor-nesw-resize"}`}
            />
          ))}
        </span>
      )}
    </div>
  );
}

/* ---------- Carta impresa ---------- */

// Baldosa de mayólica (costa amalfitana) en el color elegido; k escala el tamaño de la baldosa
function Tile({ color, k = 1, className = "", style }: { color: string; k?: number; className?: string; style?: React.CSSProperties }) {
  const id = `tile-${color.slice(1)}-${Math.round(k * 10)}`;
  return (
    <svg aria-hidden className={`block w-full shrink-0 ${className}`} style={style}>
      <defs>
        <pattern id={id} width="38" height="38" patternUnits="userSpaceOnUse" patternTransform={`scale(${k})`}>
          <rect width="38" height="38" fill={color} />
          <g fill={isWhite(color) ? INK : "#fff"} fillOpacity={isWhite(color) ? 0.12 : 1}>
            {[[0, 0], [38, 0], [0, 38], [38, 38]].map(([x, y]) => (
              <circle key={`${x}${y}`} cx={x} cy={y} r="9" />
            ))}
            <ellipse cx="19" cy="10" rx="3.6" ry="6.5" />
            <ellipse cx="19" cy="28" rx="3.6" ry="6.5" />
            <ellipse cx="10" cy="19" rx="6.5" ry="3.6" />
            <ellipse cx="28" cy="19" rx="6.5" ry="3.6" />
          </g>
          <g fill={INK}>
            <circle cx="19" cy="19" r="2.6" />
            {[[0, 0], [38, 0], [0, 38], [38, 38]].map(([x, y]) => (
              <circle key={`${x}${y}`} cx={x} cy={y} r="2.2" />
            ))}
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

// Letras y color de toda la hoja: se redefinen las variables que usan font-display, font-sans y text-ink
const pageVars = (m: Menu) =>
  ({ "--font-display": fontVar(m.font), "--font-sans": fontVar(m.bodyFont), "--color-ink": m.ink }) as React.CSSProperties;

const BAR_POS: Record<Align, string> = { left: "", center: "mx-auto", right: "ml-auto" };
const JUSTIFY: Record<Align, string> = { left: "justify-start", center: "justify-center", right: "justify-end" };

const decoColor = (m: Menu) => (isWhite(m.accent) ? "rgb(23 48 51 / 0.25)" : m.accent);
const frameBorder = (m: Menu) => (m.frame === "double" ? `1.6mm double ${decoColor(m)}` : `0.5mm solid ${decoColor(m)}`);

// p: prefijo de las claves, para que portada y página interior se muevan por separado
function Masthead({ m, size, p = "" }: { m: Menu; size: "cover" | "page"; p?: string }) {
  const cover = size === "cover";
  const mv = (k: string) => ({ k: p + k, look: m.looks[p + k] });
  return (
    <div className="text-center">
      {m.logo && (
        <Movable {...mv("logo")}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={m.logo} alt="" draggable={false} className={`mx-auto object-contain ${cover ? "mb-[6mm] max-h-[38mm] max-w-[80mm]" : "mb-[4mm] max-h-[24mm] max-w-[60mm]"}`} />
        </Movable>
      )}
      <Movable {...mv("name")}>
        <h1 className={`font-display leading-[1.05] font-semibold text-balance ${cover ? "text-[15mm]" : "text-[11mm]"}`} style={{ zoom: m.titleSize }}>
          <Text path={["name"]} value={m.name} />
        </h1>
      </Movable>
      {m.subtitle && (
        <Movable {...mv("subtitle")}>
          <p className={`mt-[2mm] font-display italic ${cover ? "text-[7mm]" : "text-[5.5mm]"}`}>
            <Text path={["subtitle"]} value={m.subtitle} />
          </p>
        </Movable>
      )}
    </div>
  );
}

function CoverPage({ m }: { m: Menu }) {
  return (
    <LooksCtx value={m.looks}>
    <div data-page className="relative grid h-[var(--page-h,297mm)] w-[var(--page-w,210mm)] place-items-center overflow-hidden bg-white font-sans text-ink" style={pageVars(m)}>
      {m.cover ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={m.cover} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        m.tiles && <Tile color={m.accent} k={1.6} className="absolute inset-0 h-full" />
      )}
      <div className="relative w-[min(150mm,calc(100%-16mm))] bg-white">
        {m.tiles && <Tile color={m.accent} style={{ height: "8mm" }} k={0.8} />}
        <div className="px-[14mm] py-[14mm]" style={m.frame === "none" || m.tiles ? undefined : { border: frameBorder(m) }}>
          <Masthead m={m} size="cover" p="cover-" />
        </div>
      </div>
    </div>
    </LooksCtx>
  );
}

function ContentPage({ m, table = "" }: { m: Menu; table?: string }) {
  const t = useT();
  // Con imágenes detrás del texto, el contenido deja pasar el ratón para poder cogerlas (cada bloque lo recupera)
  const behind = !!useContext(EditCtx) && m.stickers.some((s) => s.back);
  const contacts = (["phone", "email", "web"] as const).filter((f) => m[f]);
  const total = m.priceMode === "total";
  const bar = decoColor(m);
  const mv = (k: string) => ({ k, look: m.looks[k] });
  const framed = m.frame !== "none";
  const titleAlign = (i: number): Align => m.looks[`s${i}`]?.align ?? m.align;
  const dishAlign = (i: number): Align => m.looks[`s${i}`]?.align ?? m.dishAlign;
  const totalAlign = m.looks.total?.align ?? "center";
  const footerAlign = m.looks.footer?.align ?? "center";
  return (
    <LooksCtx value={m.looks}>
    <div data-page className="relative isolate flex h-[var(--page-h,297mm)] w-[var(--page-w,210mm)] flex-col overflow-hidden bg-white font-sans text-ink" style={pageVars(m)}>
      {m.tiles && <Tile color={m.accent} style={{ height: "10mm" }} />}
      {framed && (
        <div
          aria-hidden
          className="pointer-events-none absolute"
          style={{ left: `${m.frameX}mm`, right: `${m.frameX}mm`, top: `${(m.tiles ? 13 : 7) + m.frameY}mm`, bottom: `${(m.tiles ? 9 : 7) + m.frameY}mm`, border: frameBorder(m) }}
        />
      )}
      {/* Con marco, la mesa y el contenido se apartan para no pisar la línea */}
      <div
        className={`relative flex flex-1 flex-col overflow-hidden px-[20mm] pb-[8mm] ${behind ? "pointer-events-none" : ""} ${m.tableBox ? (framed ? "pt-[26mm]" : "pt-[18mm]") : framed ? "pt-[15mm]" : "pt-[11mm]"}`}
        // Con marco, el contenido sigue su tamaño: los márgenes de siempre (marco a 7 mm de los lados y 0 de ajuste vertical) más lo que se desplace
        style={
          {
            "--px": framed ? `${13 + m.frameX}mm` : "20mm",
            ...(framed && { paddingInline: `${13 + m.frameX}mm`, paddingTop: `${(m.tableBox ? 26 : 15) + m.frameY}mm`, paddingBottom: `${8 + m.frameY}mm` }),
          } as React.CSSProperties
        }
      >
        {/* Recuadro vacío para escribir a boli el número de mesa (hasta 4 cifras) */}
        {m.tableBox && (
          <Movable
            {...mv("table")}
            className={`absolute flex items-center gap-[2mm] text-[4.6mm] font-semibold ${framed ? "" : "top-[2mm] right-[10mm]"}`}
            style={framed ? { top: `${10 + m.frameY}mm`, right: `${6 + m.frameX}mm` } : undefined}
          >
            <span className="mr-[1mm]">{t.tableLabel}</span>
            <span className="grid h-[13mm] w-[32mm] place-items-center rounded-[1mm] border-[0.5mm] border-ink font-display text-[8mm] leading-none">
              {table}
            </span>
          </Movable>
        )}
        <Masthead m={m} size="page" />

        {/* justify-evenly: las secciones se reparten solas por todo el alto disponible */}
        <div
          data-sections
          // -mx/px: el recorte llega a los bordes de la hoja y el texto conserva su ancho; así un bloque puede crecer hasta el borde
          className="-mx-[var(--px)] mt-[9mm] flex flex-1 flex-col justify-evenly gap-[6mm] overflow-hidden px-[var(--px)]"
          style={{ zoom: m.textSize }}
        >
          {m.sections.map((s, i) => (
            // ponytail: la clave es la posición; al reordenar secciones, el retoque se queda en el hueco. Ids por sección si molesta.
            <Movable key={i} {...mv(`s${i}`)} className="break-inside-avoid">
              <h2 className="font-display text-[7.5mm] italic" style={{ textAlign: titleAlign(i) }}>
                <Text path={["sections", i, "title"]} value={s.title} />
              </h2>
              <div className={`mt-[1.5mm] mb-[5mm] h-[0.9mm] w-[14mm] rounded-full ${BAR_POS[titleAlign(i)]}`} style={{ background: bar }} />
              {s.items.map((it, j) => (
                <div key={j} className="mb-[3.5mm] last:mb-0" style={dishAlign(i) === "left" ? { paddingLeft: `${m.indent}mm` } : { textAlign: dishAlign(i) }}>
                  {/* Centrados o a la derecha, los puntos no se estiran: un trazo corto entre plato y precio */}
                  <div className={`flex items-baseline gap-[2mm] text-[4.4mm] font-semibold ${dishAlign(i) === "left" ? "" : `flex-wrap ${JUSTIFY[dishAlign(i)]}`}`}>
                    <span>
                      <Text path={["sections", i, "items", j, "name"]} value={it.name} />
                    </span>
                    {!(dishAlign(i) !== "left" && total) && (
                      <span className={`translate-y-[-0.8mm] ${dishAlign(i) === "left" ? "flex-1" : "w-[6mm]"} ${m.dots ? "border-b-[0.6mm] border-dotted border-ink/55" : ""}`} />
                    )}
                    {!total && (
                      <span className="tabular-nums">
                        <Text path={["sections", i, "items", j, "price"]} value={it.price} format={formatPrice} />
                      </span>
                    )}
                  </div>
                  {it.desc && (
                    <p className="mt-[0.5mm] text-[3.7mm] font-light italic text-ink/75">
                      <Text path={["sections", i, "items", j, "desc"]} value={it.desc} />
                    </p>
                  )}
                </div>
              ))}
            </Movable>
          ))}
        </div>

        {total && m.totalPrice && (
          <Movable {...mv("total")} className="mb-[7mm] text-center" style={{ zoom: m.textSize }}>
            <div className={`mb-[4mm] h-[0.9mm] w-[14mm] rounded-full ${BAR_POS[totalAlign]}`} style={{ background: bar }} />
            {m.totalLabel && (
              <p className="font-display text-[5.5mm] italic">
                <Text path={["totalLabel"]} value={m.totalLabel} />
              </p>
            )}
            <p className="font-display text-[11mm] leading-tight font-semibold tabular-nums">
              <Text path={["totalPrice"]} value={m.totalPrice} format={formatPrice} />
            </p>
            {m.totalNote && (
              <p className="mt-[0.5mm] text-[3.7mm] text-black italic" style={{ zoom: m.noteSize }}>
                <Text path={["totalNote"]} value={m.totalNote} />
              </p>
            )}
          </Movable>
        )}

        <Movable {...mv("footer")} className="text-center text-[3.7mm] leading-relaxed">
          <footer>
            {m.address && (
              <p className="font-semibold">
                <Text path={["address"]} value={m.address} />
              </p>
            )}
            {contacts.length > 0 && (
              <p className={`flex flex-wrap gap-x-[6mm] ${JUSTIFY[footerAlign]}`}>
                {contacts.map((f) => (
                  <span key={f}>
                    <Text path={[f]} value={m[f]} />
                  </span>
                ))}
              </p>
            )}
          </footer>
        </Movable>
      </div>
      {m.tiles && <Tile color={m.accent} style={{ height: "6mm" }} k={0.6} />}

      {/* PNG decorativos, delante del texto o (s.back) detrás */}
      {m.stickers.map((s, i) => (
        <StickerImg key={i} s={s} i={i} />
      ))}

      {/* Cajas de texto libres: absolutas en la hoja; su sitio es el desplazamiento de looks["t<i>"] */}
      {m.texts.map((tx, i) => (
        <Movable key={i} k={`t${i}`} look={m.looks[`t${i}`]} style={tx.w ? { maxWidth: `${tx.w}mm` } : undefined} className="absolute top-0 left-0 z-10 w-max max-w-[170mm] text-[4.4mm] whitespace-pre-wrap">
          <Text path={["texts", i, "text"]} value={tx.text} />
        </Movable>
      ))}
    </div>
    </LooksCtx>
  );
}

// Imagen del menú; seleccionada en escritorio, se agranda o reduce arrastrando el tirador de la esquina
function StickerImg({ s, i }: { s: Sticker; i: number }) {
  const edit = useContext(EditCtx);
  const k = `img${i}`;
  const [live, setLive] = useState<Pick<Sticker, "x" | "y" | "w"> | null>(null);
  const { x, y, w } = live ?? s;

  // Cuatro tiradores, uno por esquina: la esquina contraria queda fija y la imagen conserva su proporción
  const onResize = (left: boolean, top: boolean) => (e: React.PointerEvent<HTMLSpanElement>) => {
    if (!edit || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation(); // no mover la imagen
    const el = e.currentTarget;
    const page = el.closest<HTMLElement>("[data-page]")!;
    const [kx, ky] = [pageK(page, "--kx"), pageK(page, "--ky")];
    const k1 = pxPerMm(el) * kx;
    const box = el.parentElement!;
    const aspect = box.offsetHeight / box.offsetWidth;
    const x0 = e.clientX;
    let next = { x: s.x, y: s.y, w: s.w };
    el.setPointerCapture(e.pointerId);
    el.onpointermove = (ev) => {
      const nw = Math.min(200, Math.max(5, Math.round(s.w + ((left ? -1 : 1) * (ev.clientX - x0)) / k1)));
      const dw = nw - s.w;
      setLive((next = { w: nw, x: left ? s.x - dw : s.x, y: top ? s.y - (dw * aspect * kx) / ky : s.y }));
    };
    el.onpointerup = el.onpointercancel = () => {
      el.onpointermove = el.onpointerup = el.onpointercancel = null;
      setLive(null);
      if (next.w !== s.w) edit.resize(i, next);
    };
  };

  return (
    <Movable k={k} look={{ dx: x, dy: y }} className={`absolute top-0 left-0 ${s.back ? "-z-10" : "z-10"}`} style={{ width: `calc(${w}mm * var(--kx, 1))` }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={s.src} alt="" draggable={false} className="block w-full" />
      {edit?.sel === k &&
        ([[true, true], [false, true], [true, false], [false, false]] as const).map(([left, top]) => (
          <span
            key={`${left}${top}`}
            data-resize
            onPointerDown={onResize(left, top)}
            className={`absolute size-[4mm] touch-none rounded-[1mm] border-[0.6mm] border-mare bg-white ${left ? "-left-[2mm]" : "-right-[2mm]"} ${top ? "-top-[2mm]" : "-bottom-[2mm]"} ${left === top ? "cursor-nwse-resize" : "cursor-nesw-resize"}`}
          />
        ))}
    </Movable>
  );
}

// Variables CSS que fijan el tamaño de la página (ContentPage y CoverPage las leen)
const pageSize = (layout: Layout) => {
  const s = SHEETS[layout];
  // --kx, --ky: cuánto mide esta hoja respecto al A4; imágenes y textos movidos se guardan en mm de A4 y se
  // escalan con ellos, así conservan su sitio relativo al cambiar de formato
  const [pw, ph] = [s.pw ?? 210, s.ph ?? 297];
  return { "--page-w": `${pw}mm`, "--page-h": `${ph}mm`, "--kx": pw / 210, "--ky": ph / 297 } as React.CSSProperties;
};

// Cada hueco mide exactamente lo que la copia: la línea discontinua es la de corte
function Sheet({ layout, paper, page }: { layout: Layout; paper: Paper; page: (copy: number) => React.ReactNode }) {
  const s = sheetOf(layout, paper);
  const [cw, ch] = [(s.pw ?? 210) * s.scale, (s.ph ?? 297) * s.scale];
  return (
    <div
      className="grid place-content-center overflow-hidden bg-white"
      style={{ width: `${s.w}mm`, height: `${s.h}mm`, gridTemplateColumns: `repeat(${s.cols}, ${cw}mm)`, gridAutoRows: `${ch}mm` }}
    >
      {Array.from({ length: s.n }, (_, i) => (
        <div key={i} className="overflow-hidden outline-1 outline-laguna outline-dashed print:outline-none">
          <div style={{ width: `${cw}mm`, height: `${ch}mm` }}>
            <div style={{ ...pageSize(layout), transform: `scale(${s.scale})`, transformOrigin: "top left" }}>{page(i)}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

// Escala la hoja para que quepa en el ancho disponible (móvil incluido)
// scale: zoom elegido por el usuario sobre el ajuste a la pantalla (1 = ajustada)
function Preview({ layout, paper, scale, children }: { layout: Layout; paper: Paper; scale: number; children: React.ReactNode }) {
  const [fit, setFit] = useState(0.6);
  const ref = useRef<HTMLDivElement>(null);
  const sh = sheetOf(layout, paper);
  const [sheetW, sheetH] = [sh.w * 3.7795, sh.h * 3.7795]; // mm → px CSS
  useEffect(() => {
    const el = ref.current!;
    const main = el.closest("main")!;
    // Al 100 % la hoja entera cabe: de ancho siempre; de alto solo en escritorio, donde la vista previa
    // tiene su propio scroll (en móvil se desplaza toda la pantalla). 44 px = hueco bajo la barra + margen inferior
    const update = () => {
      const bar = main.querySelector<HTMLElement>("[data-toolbar]")?.offsetHeight ?? 0;
      const h = matchMedia("(min-width: 768px)").matches ? (main.clientHeight - bar - 44) / sheetH : Infinity;
      setFit(Math.min(1.5, el.clientWidth / sheetW, h));
    };
    const ro = new ResizeObserver(update);
    ro.observe(el);
    ro.observe(main);
    return () => ro.disconnect();
  }, [sheetW, sheetH]);
  return (
    // justify-center-safe: con zoom, la hoja se desplaza en vez de cortarse por la izquierda.
    // shrink-0: con overflow-x-auto la caja podía encogerse dentro de la columna y hacer ella el scroll vertical,
    // con su barra justo bajo las bolas del zoom. Así mide lo que la hoja y en vertical se desplaza el <main>
    <div ref={ref} className="flex w-full shrink-0 justify-center-safe overflow-x-auto overflow-y-hidden">
      <div className="w-fit shadow-[0_18px_40px_-18px_rgb(23_48_51/0.45)]" style={{ zoom: fit * scale }}>
        {children}
      </div>
    </div>
  );
}

// Documento en curso del editor libre (su guardado automático), para la página principal
const CANVAS_KEY = "menudo:canvas:v1";
type CanvasDoc = { paper: FreePaper; pages: El[][]; bg?: string; bgGrad?: Grad; title?: string }; // title: el que se pone en la cabecera del editor avanzado
function readCanvasDoc(): CanvasDoc | null {
  try {
    const d = JSON.parse(localStorage.getItem(CANVAS_KEY) ?? "null");
    return d && d.paper in FREE_PAPERS && Array.isArray(d.pages) && d.pages.length && d.pages.every(Array.isArray) ? d : null;
  } catch {
    return null;
  }
}

// Proyectos de un editor: desplegable (abierto al empezar) con la vista previa de los 5 primeros y «Ver todos»
const PREVIEW = 5;
const SHADOW = "shadow-[0_2px_6px_rgb(14_26_43/0.1),0_22px_48px_-12px_rgb(14_26_43/0.38)] ring-1 ring-laguna/50";
function ProjectGroup({ id, title, intro, action, items, empty }: { id: string; title: string; intro: string; action: React.ReactNode; items: React.ReactNode[]; empty: string }) {
  const t = useT();
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, PREVIEW);
  return (
    <details open className={`group overflow-hidden rounded-2xl bg-surface ${SHADOW}`}>
      <summary className={`flex cursor-pointer list-none items-center justify-between gap-3 bg-brand px-4 pt-4 pb-3.5 text-white [&::-webkit-details-marker]:hidden ${focus}`}>
        <span>
          <h2 id={id} className="font-display text-xl leading-tight font-bold">
            {title} <span className="ml-1 rounded-full bg-white/20 px-2 py-0.5 align-middle text-xs font-semibold tabular-nums">{items.length}</span>
          </h2>
          <span className="mt-1 block text-xs text-white/85">{intro}</span>
        </span>
        <Icon d="M6 9l6 6 6-6" className="size-5 shrink-0 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" />
      </summary>
      <div className="space-y-3 p-3 md:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {action}
          {items.length > PREVIEW && (
            <button type="button" className={`rounded-lg px-3 py-2 text-sm font-semibold text-mare hover:bg-laguna/25 ${focus}`} onClick={() => setAll((a) => !a)}>
              {all ? t.showLess : t.seeAll(items.length)}
            </button>
          )}
        </div>
        {items.length ? <ul aria-labelledby={id} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{shown}</ul> : <p className="rounded-lg p-4 text-ink/70">{empty}</p>}
      </div>
    </details>
  );
}

// Tarjeta de un diseño del editor libre: la tarjeta entera abre el diseño en el lienzo
function FreeCard({ doc, title, note, href, label, badge, onDelete, deleteLabel }: { doc: CanvasDoc; title: string; note: string; href: string; label: string; badge?: string; onDelete?: () => void; deleteLabel?: string }) {
  const t = useT();
  return (
    <li className="lift relative flex gap-4 rounded-lg bg-surface p-3 shadow-sm ring-1 ring-laguna/60 hover:ring-mare/60 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-ink">
      <Link href={href} aria-label={label} className="shrink-0 rounded-sm outline-none before:absolute before:inset-0 before:rounded-lg">
        <span className="block overflow-hidden rounded-sm bg-white shadow ring-1 ring-ink/10" style={{ width: "25.2mm", aspectRatio: `${FREE_PAPERS[doc.paper].w} / ${FREE_PAPERS[doc.paper].h}` }}>
          <FreeSvg page={doc.pages[0]} paper={doc.paper} bg={doc.bg ?? "#ffffff"} bgGrad={doc.bgGrad} />
        </span>
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        {badge && <span className="mb-1 w-fit rounded-full bg-mare/25 px-2 text-xs font-semibold">{badge}</span>}
        <p className="truncate font-display text-lg leading-tight font-semibold">{title}</p>
        <p className="mt-2 text-sm text-ink/70">{note}</p>
        <p className="text-sm text-ink/70">{t.freePages(doc.pages.length)}</p>
        {onDelete && (
          // relative z-10: por encima del enlace que cubre toda la tarjeta
          <div className="relative z-10 mt-auto flex items-center gap-1 self-start pt-3">
            <button className={iconBtn} aria-label={deleteLabel} title={deleteLabel} onClick={onDelete}>
              <Icon d={ICONS.trash} />
            </button>
          </div>
        )}
      </div>
    </li>
  );
}

function Thumbnail({ m, k = 0.12 }: { m: Menu; k?: number }) {
  return (
    <div className="shrink-0 overflow-hidden rounded-sm bg-white shadow ring-1 ring-ink/10" style={{ width: `${210 * k}mm`, height: `${297 * k}mm` }}>
      {m.free?.pages[0] ? (
        // diseño del editor libre: su primera página (con los textos enlazados al día)
        <FreeSvg page={pullLinks([m.free.pages[0]], m as unknown as Record<string, unknown>, formatPrice)[0]} paper={m.free.paper} bg={m.free.bg} bgGrad={m.free.bgGrad} />
      ) : (
        <div style={{ transform: `scale(${k})`, transformOrigin: "top left" }}>
          <ContentPage m={m} />
        </div>
      )}
    </div>
  );
}

/* ---------- Interfaz del editor ---------- */

const ICONS = {
  up: "M6 15l6-6 6 6",
  down: "M6 9l6 6 6-6",
  text: "M5 7V4h14v3M12 4v16M9 20h6",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  print: "M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z",
  image: "M4 5h16v14H4zM4 15l4-4 4 4 3-3 5 5M15 9.5a.5.5 0 1 0 0-1",
  edit: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  archive: "M3 4h18v4H3zM5 8v12h14V8M10 12h4",
  canvas: "M3 4h18v16H3zM3 9h18M9 9v11",
  paper: "M6 3h9l4 4v14H6zM14 3v5h5",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5",
  share: "M12 3v12M8 7l4-4 4 4M7 11H5v10h14V11h-2",
  close: "M6 6l12 12M18 6L6 18",
  pin: "M12 17v5M9 3h6l-1 7 4 4H6l4-4-1-7z",
  sun: "M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  moon: "M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z",
  logout: "M9 4H5v16h4M14 8l4 4-4 4M18 12H8",
  reset: "M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4",
  zoomIn: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5M8 11h6M11 8v6",
  zoomOut: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5M8 11h6",
  alignLeft: "M4 6h16M4 10h10M4 14h16M4 18h10",
  alignCenter: "M4 6h16M7 10h10M4 14h16M7 18h10",
  alignRight: "M4 6h16M10 10h10M4 14h16M10 18h10",
  // Secciones del panel lateral
  venue: "M3 10l2-6h14l2 6M4 10v10h16V10M3 10h18M9 20v-6h6v6",
  cover: "M6 3h12v18H6zM9 8h6",
  dishes: "M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 2-2 6 0 8v10",
  contacts: "M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2",
  table: "M5 9h14M5 15h14M10 4L8 20M16 4l-2 16",
  design: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  style: "M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.5 0-1.2-1-1.5-1-2.5s.8-1.5 2-1.5H17a4 4 0 0 0 4-4c0-4.7-4-8.5-9-8.5zM7.5 11.5h.01M10 7.5h.01M15 7.5h.01",
};

function Icon({ d, className = "size-5" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";
const input = `w-full rounded-lg border border-laguna bg-surface px-3 py-2.5 text-base placeholder:text-ink/40 md:py-2 md:text-[0.95em] focus:border-mare focus:outline-2 focus:outline-offset-0 focus:outline-mare/40`;
const primary = `inline-flex items-center justify-center gap-2 rounded-lg bg-brand px-5 py-2.5 font-semibold text-white lift hover:brightness-110 ${focus}`;
// relative: contiene el input sr-only (absolute) del botón de subir imagen
const secondary = `relative inline-flex cursor-pointer items-center gap-2 rounded-lg border border-mare bg-surface px-3 py-2 text-sm font-semibold lift hover:bg-laguna/25 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink`;
const iconBtn = `grid size-11 shrink-0 place-items-center rounded-lg text-ink/70 lift hover:bg-laguna/30 hover:text-ink disabled:pointer-events-none disabled:opacity-25 md:size-9 ${focus}`;
const colorSwatch =
  "size-11 cursor-pointer appearance-none rounded-full border-0 bg-transparent p-0 ring-1 ring-ink/15 ring-offset-2 [&::-moz-color-swatch]:rounded-full [&::-moz-color-swatch]:border-0 [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0";

const TEXT_SIZES = [0.85, 1, 1.15, 1.3, 1.5, 1.75];

const sizeName = (t: Dict, v: number) => t.sizes[TEXT_SIZES.indexOf(v)];

// Seis «A» de tamaño creciente
function SizePicker({ name, value, onChange }: { name: string; value: number; onChange: (v: number) => void }) {
  const t = useT();
  return (
    <Segmented
      name={name}
      value={String(value)}
      options={TEXT_SIZES.map((v, i) => [
        String(v),
        <span key={v} className="font-display leading-none font-semibold" style={{ fontSize: 13 + i * 3.5 }} title={t.sizes[i]}>
          A<span className="sr-only"> {t.sizes[i]}</span>
        </span>,
      ])}
      onChange={(v) => onChange(Number(v))}
    />
  );
}

function OverflowWarning() {
  const t = useT();
  return (
    <p role="status" className="mx-auto w-full max-w-md rounded-lg bg-sabbia px-3 py-2 text-sm font-semibold">
      {t.overflow}
    </p>
  );
}

function Segmented<T extends string>(props: { name: string; value: T; options: [T, React.ReactNode][]; onChange: (v: T) => void }) {
  const { name, value, options, onChange } = props;
  return (
    <div className="grid gap-1 rounded-lg bg-laguna/30 p-1" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
      {options.map(([v, label]) => (
        <label
          key={v}
          className={`relative grid cursor-pointer place-items-center rounded-md py-2 text-center text-sm transition-colors focus-within:outline-2 focus-within:outline-ink ${
            value === v ? "bg-surface font-semibold shadow-sm" : "text-ink/70"
          }`}
        >
          <input type="radio" name={name} className="sr-only" checked={value === v} onChange={() => onChange(v)} />
          {label}
        </label>
      ))}
    </div>
  );
}

function FontSelect(props: { value: string; onChange: (v: string) => void; className?: string; label?: string }) {
  const { value, onChange, className = input, label } = props;
  return (
    <select className={className} aria-label={label} title={label} value={value} onChange={(e) => onChange(e.target.value)}>
      {FONTS.map(([id, label]) => (
        <option key={id} value={id} style={{ fontFamily: fontVar(id) }}>
          {label}
        </option>
      ))}
    </select>
  );
}

// Tamaño en pt como en Word: se escribe el número (se aplica con Intro o al salir) o se elige de la lista;
// ↑/↓ pasan al tamaño siguiente de la lista
function PtSize({ value, onChange, label }: { value: number; onChange: (pt: number) => void; label: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const [list, setList] = useState(false);
  const commit = () => {
    const n = Number(draft?.replace(",", "."));
    if (draft !== null && n >= 4 && n <= 200) onChange(Math.round(n * 2) / 2);
    setDraft(null);
  };
  const step = (d: 1 | -1) => {
    const next = d > 0 ? PT_SIZES.find((v) => v > value) : PT_SIZES.findLast((v) => v < value);
    if (next) onChange(next);
    setDraft(null);
  };
  return (
    <div className="relative flex h-8 items-center rounded-md bg-surface" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setList(false)}>
      <input
        inputMode="decimal"
        aria-label={label}
        title={label}
        className="h-full w-10 rounded-l-md bg-transparent pl-2 text-sm tabular-nums outline-none focus:bg-laguna/15"
        value={draft ?? String(value).replace(".", ",")}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            step(e.key === "ArrowUp" ? 1 : -1);
          }
        }}
      />
      <button
        className={`grid h-full w-6 place-items-center rounded-r-md text-ink/60 hover:bg-laguna/25 hover:text-ink ${focus}`}
        aria-label={label}
        aria-expanded={list}
        onClick={() => setList(!list)}
      >
        <Icon d={ICONS.down} className="size-3.5" />
      </button>
      {list && (
        <ul role="listbox" aria-label={label} className="absolute top-9 left-0 z-20 max-h-72 w-full overflow-y-auto rounded-lg bg-surface py-1 shadow-lg ring-1 ring-laguna/60">
          {PT_SIZES.map((v) => (
            <li key={v} role="option" aria-selected={v === value}>
              <button
                className={`w-full px-3 py-1 text-left text-sm tabular-nums hover:bg-laguna/25 ${v === value ? "font-semibold text-mare" : ""} ${focus}`}
                onClick={() => {
                  onChange(v);
                  setList(false);
                }}
              >
                {v}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Precio sin escribir el €: el símbolo se ve fijo en el campo y se añade al imprimir (formatPrice)
function PriceInput(props: { value: string; onChange: (v: string) => void; label?: string; placeholder?: string; className?: string }) {
  const { value, onChange, label, placeholder = "0,00", className = "" } = props;
  return (
    <div className={`relative ${className}`}>
      <input
        className={`${input} pr-7 text-right tabular-nums`}
        aria-label={label}
        placeholder={placeholder}
        inputMode="decimal"
        value={value.replace(/\s*€\s*/g, "")}
        onChange={(e) => onChange(e.target.value.replace(/€/g, ""))}
      />
      <span aria-hidden className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink/60">
        €
      </span>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold">{label}</span>
      {children}
    </label>
  );
}

// Secciones del panel lateral. Móvil: plegables una debajo de otra (<details>). Escritorio: un botón en la barra
// de iconos y su contenido sale hacia la derecha, encima de la vista previa (Editor decide cuándo se esconde)
const SideCtx = createContext<{ wide: boolean; open: string | null; toggle: (k: string) => void }>({ wide: false, open: null, toggle: () => {} });

function RailButton({ icon, label, on, ...rest }: { icon: string; label: string; on: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...rest}
      className={`group/rail flex w-full shrink-0 flex-col items-center gap-1 px-1 py-1.5 text-[10px] leading-tight font-medium transition-colors ${on ? "text-ink" : "text-ink/65 hover:text-ink"} ${focus}`}
    >
      <span className={`grid size-9 place-items-center rounded-lg lift-on-group ${on ? "bg-brand text-white" : "bg-laguna/25 text-mare group-hover/rail:bg-laguna/40"}`}>
        <Icon d={icon} className="size-[18px]" />
      </span>
      {label}
    </button>
  );
}

function Group(props: { title: string; hint?: string; icon: string; children: React.ReactNode }) {
  const { title, hint, icon, children } = props;
  const side = useContext(SideCtx);
  const t = useT();
  const body = (
    <>
      {hint && <p className="text-sm text-ink/65">{hint}</p>}
      {children}
    </>
  );
  if (!side.wide)
    return (
      <details className="group border-b border-laguna/50">
        <summary className={`flex min-h-11 cursor-pointer list-none items-center gap-3 px-4 py-2.5 transition-colors hover:bg-laguna/15 [&::-webkit-details-marker]:hidden ${focus}`}>
          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-laguna/25 text-mare transition-colors group-open:bg-brand group-open:text-white">
            <Icon d={icon} className="size-4" />
          </span>
          <h2 className="flex-1 text-[13px] leading-tight font-semibold">{title}</h2>
          <Icon d={ICONS.down} className="size-4 shrink-0 text-ink/50 transition-transform group-open:rotate-180" />
        </summary>
        <div className="space-y-3 px-4 pb-4">{body}</div>
      </details>
    );
  const on = side.open === title;
  return (
    <>
      <RailButton icon={icon} label={title} on={on} aria-expanded={on} onClick={() => side.toggle(title)} />
      {/* absolute respecto al <aside>: se sale de la barra (que tiene su propio scroll) sin que esta lo recorte.
          Siempre montada para animar también al cerrar: se desenrolla desde la barra (clip-path) al abrir y se
          recoge hacia ella al cerrar, más rápido; cerrada queda invisible (ni se ve ni recibe el foco) */}
      <section
        aria-label={title}
        aria-hidden={!on}
        className={`absolute inset-y-0 left-[72px] z-30 w-[320px] overflow-y-auto border-r border-laguna/60 bg-surface shadow-[12px_0_40px_-12px_rgb(14_26_43/0.35)] transition-[opacity,translate,clip-path,visibility] motion-reduce:transition-none ${
          on
            ? "visible translate-x-0 opacity-100 [clip-path:inset(0_-60px_0_0)] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            : "invisible -translate-x-3 opacity-0 [clip-path:inset(0_100%_0_0)] duration-200 ease-in"
        }`}
      >
        <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-laguna/60 bg-surface py-1.5 pr-2 pl-5">
          <h2 className="flex-1 font-display text-[15px] font-semibold">{title}</h2>
          <button className={iconBtn} aria-label={t.close} onClick={() => side.toggle(title)}>
            <Icon d={ICONS.close} />
          </button>
        </div>
        <div className="space-y-4 px-5 py-4">{body}</div>
      </section>
    </>
  );
}

function ImagePicker(props: { label: string; value: string; maxPx: number; type: "image/jpeg" | "image/png"; onChange: (url: string) => void }) {
  const { label, value, maxPx, type, onChange } = props;
  const t = useT();
  return (
    <div className="flex items-center gap-4">
      <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-lg border border-dashed border-mare bg-laguna/15 text-mare">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {value ? <img src={value} alt="" className="h-full w-full object-contain" /> : <Icon d={ICONS.image} className="size-7" />}
      </div>
      <div className="flex flex-col items-start gap-1">
        <label className={secondary}>
          {value ? t.changeImage : label}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              readImage(e.target.files?.[0], maxPx, type, onChange);
              e.target.value = ""; // permite volver a elegir el mismo archivo
            }}
          />
        </label>
        {value && (
          <button className={`rounded px-1 py-2 text-sm text-ink/70 underline underline-offset-2 hover:text-ink ${focus}`} onClick={() => onChange("")}>
            {t.remove}
          </button>
        )}
      </div>
    </div>
  );
}

// Busca PNG transparentes en Pixabay (vía /api/images) y añade el elegido como imagen del menú
function ImageSearch({ onPick }: { onPick: (img: Blob) => void }) {
  const t = useT();
  const lang = useContext(LangCtx);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<{ id: number; thumb: string; src: string }[]>([]);
  const [status, setStatus] = useState<"" | "searching" | "noResults" | "searchError" | "searchNoKey">("");
  const [adding, setAdding] = useState<number | null>(null);

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return;
    setStatus("searching");
    try {
      const r = await fetch(`/api/images?lang=${lang}&q=${encodeURIComponent(q)}`);
      const data = await r.json();
      if (!r.ok) return setStatus(data.error === "nokey" ? "searchNoKey" : "searchError");
      setHits(data);
      setStatus(data.length ? "" : "noResults");
    } catch {
      setStatus("searchError");
    }
  };

  const pick = async (h: (typeof hits)[number]) => {
    setAdding(h.id);
    try {
      const r = await fetch(`/api/images?img=${encodeURIComponent(h.src)}`);
      if (!r.ok) throw new Error();
      onPick(await r.blob());
    } catch {
      setStatus("searchError");
    }
    setAdding(null);
  };

  return (
    <div className="space-y-3">
      <form role="search" className="flex gap-2" onSubmit={search}>
        <input className={input} type="search" aria-label={t.searchImages} placeholder={t.searchPlaceholder} value={q} onChange={(e) => setQ(e.target.value)} />
        <button className={`${primary} px-4`} disabled={status === "searching"}>
          {t.search}
        </button>
      </form>
      <p className="text-sm text-ink/65" aria-live="polite">
        {status && t[status]}
      </p>
      {hits.length > 0 && (
        <>
          <div className="grid grid-cols-4 gap-2">
            {hits.map((h) => (
              <button
                key={h.id}
                className={`aspect-square rounded-lg bg-[repeating-conic-gradient(#e5eef0_0_25%,#fff_0_50%)] bg-[length:16px_16px] p-1 ring-1 ring-laguna transition hover:ring-2 hover:ring-mare disabled:opacity-40 ${focus}`}
                aria-label={t.addImage}
                disabled={adding !== null}
                onClick={() => pick(h)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={h.thumb} alt="" loading="lazy" className="h-full w-full object-contain" />
              </button>
            ))}
          </div>
          {/* Pixabay exige indicar el origen junto a los resultados */}
          <a href="https://pixabay.com/" target="_blank" rel="noreferrer" className="text-sm text-ink/65 underline underline-offset-2">
            {t.fromPixabay}
          </a>
        </>
      )}
    </div>
  );
}

/* ---------- Acceso (modo desarrollador) ---------- */
// ponytail: cuentas solo en este navegador y el código de verificación se muestra en pantalla en vez de enviarse por email.
// Para producción: cuentas en servidor (base de datos + envío de email) y sesión con cookie.
type Account = { hash: string; code: string | null }; // code null = email verificado
const USERS_KEY = "menudo:users";
const SESSION_KEY = "menudo:session";

function loadAccounts(): Record<string, Account> {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY) ?? "{}");
  } catch {
    return {};
  }
}

function loadSession() {
  try {
    return localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

async function hashPassword(email: string, pw: string) {
  // crypto.subtle no existe en http (p. ej. iPhone en la red local): en ese caso, sin hash (solo desarrollo)
  if (!crypto.subtle) return pw;
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${email}\n${pw}`));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

// «Contactar»: <dialog> nativo (foco atrapado, Esc, fondo inerte) que entra y sale animado (.dialog en globals.css).
// El correo lo envía /api/contact: el destinatario no aparece en la página
function ContactDialog({ open, onClose, email }: { open: boolean; onClose: () => void; email: string }) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error" | "limit">("idle");
  useEffect(() => {
    const d = ref.current!;
    if (open && !d.open) {
      setState("idle");
      d.showModal();
    } else if (!open && d.open) d.close();
  }, [open]);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setState("sending");
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const r = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      setState(r.ok ? "sent" : r.status === 429 ? "limit" : "error");
    } catch {
      setState("error");
    }
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby="contact-title"
      onClose={onClose}
      // Clic en el fondo oscuro (fuera de la tarjeta): cerrar
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="dialog m-auto w-[min(28rem,calc(100%-2rem))] rounded-xl bg-surface p-0 text-ink shadow-[0_24px_60px_-12px_rgb(14_26_43/0.5)] ring-1 ring-laguna/60"
    >
      <div className="p-6">
        <div className="flex items-start gap-3">
          <h2 id="contact-title" className="flex-1 text-[20px] leading-tight font-semibold">
            {t.contactTitle}
          </h2>
          <button className={`${iconBtn} -mt-2 -mr-2`} aria-label={t.close} onClick={onClose}>
            <Icon d={ICONS.close} />
          </button>
        </div>
        {state === "sent" ? (
          <div className="mt-4 space-y-5">
            <p className="text-ink/80">{t.contactSent}</p>
            <button className={`${primary} w-full`} onClick={onClose}>
              {t.close}
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-2 space-y-4">
            <p className="text-sm text-ink/65">{t.contactIntro}</p>
            <Field label={t.contactName}>
              <input className={input} name="name" autoComplete="name" maxLength={100} />
            </Field>
            <Field label={t.email}>
              <input className={input} name="email" type="email" required autoComplete="email" defaultValue={email} maxLength={200} />
            </Field>
            <Field label={t.contactMessage}>
              <textarea className={`${input} min-h-32 resize-y`} name="message" required minLength={5} maxLength={5000} />
            </Field>
            {/* Trampa para bots: fuera de la vista y del teclado */}
            <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="pointer-events-none absolute size-px opacity-0" />
            {(state === "error" || state === "limit") && (
              <p role="alert" className="rounded-lg bg-sabbia px-3 py-2 text-sm font-semibold">
                {state === "limit" ? t.contactLimit : t.contactError}
              </p>
            )}
            <button className={`${primary} w-full`} disabled={state === "sending"}>
              {state === "sending" ? t.contactSending : t.contactSend}
            </button>
          </form>
        )}
      </div>
    </dialog>
  );
}

// Pie del archivo (pantalla de inicio): nombre, textos legales y contacto con el desarrollador
// Icono de usuario de la cabecera: abre un menú con el correo de la cuenta y «Salir»
function UserMenu({ email, onLogout }: { email: string; onLogout: () => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => () => setOpen(false), []); // al ocultarse la página (Activity), se cierra
  return (
    <div className="relative" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)} onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <button className={iconBtn} aria-label={t.account} aria-haspopup="menu" aria-expanded={open} title={email} onClick={() => setOpen((o) => !o)}>
        <Icon d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20a7.5 7.5 0 0 1 15 0" className="size-[18px]" />
      </button>
      {open && (
        <div role="menu" className="absolute top-full right-0 z-30 mt-2 w-60 rounded-xl bg-surface p-2 shadow-[0_18px_40px_-12px_rgb(14_26_43/0.45)] ring-1 ring-laguna/60">
          <p className="truncate px-3 py-2 text-sm text-ink/70">{email}</p>
          <button role="menuitem" className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold hover:bg-laguna/30 ${focus}`} onClick={onLogout}>
            <Icon d={ICONS.logout} className="size-4" />
            {t.logout}
          </button>
        </div>
      )}
    </div>
  );
}

function SiteFooter({ email, compact }: { email: string; compact?: boolean }) {
  const t = useT();
  const [contact, setContact] = useState(false);
  const link = `rounded text-ink/70 underline-offset-4 hover:text-ink hover:underline ${focus}`;
  return (
    <footer className={`mx-auto mt-auto w-full rounded-2xl bg-surface text-sm shadow-[0_2px_6px_rgb(14_26_43/0.1),0_22px_48px_-12px_rgb(14_26_43/0.38)] ring-1 ring-laguna/50 ${compact ? "max-w-6xl px-6 py-5" : "max-w-5xl p-6"}`}>
      <div className={`flex flex-wrap justify-between gap-x-8 ${compact ? "items-center gap-y-2" : "items-start gap-y-4"}`}>
        <div className={compact ? "flex items-center gap-3" : ""}>
          <Brand />
          <p className={compact ? "text-xs text-ink/60" : "mt-2 text-ink/60"}>{t.tagline}</p>
        </div>
        <nav aria-label={t.legal} className="flex flex-wrap gap-x-6 gap-y-2">
          <a className={link} href="/privacy">
            {t.privacy}
          </a>
          <a className={link} href="/terms">
            {t.terms}
          </a>
          <button className={link} onClick={() => setContact(true)}>
            {t.contact}
          </button>
        </nav>
        <ContactDialog open={contact} onClose={() => setContact(false)} email={email} />
      </div>
      <p className={compact ? "mt-1 text-xs text-ink/50" : "mt-6 text-xs text-ink/50"}>{t.rights(new Date().getFullYear())}</p>
    </footer>
  );
}

// Marca de la app: el icono (src/app/icon.svg) y el nombre
function Brand() {
  return (
    <p className="flex shrink-0 items-center gap-2 text-[17px] leading-none font-semibold tracking-tight">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/squema.svg" alt="Squema" className="size-7" />
      Menudo
    </p>
  );
}

function LangToggle({ lang, onChange }: { lang: Lang; onChange: (l: Lang) => void }) {
  const t = T[lang];
  return (
    <div role="group" aria-label={t.lang} className="flex shrink-0 gap-0.5 rounded-lg bg-laguna/30 p-0.5 text-xs">
      {(["it", "es"] as const).map((l) => (
        <button
          key={l}
          aria-pressed={lang === l}
          className={`rounded-md px-2 py-1 uppercase ${focus} ${lang === l ? "bg-surface font-semibold shadow-sm" : "text-ink/70"}`}
          onClick={() => onChange(l)}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

function Login({ onLogin, lang, onLang }: { onLogin: (email: string) => void; lang: Lang; onLang: (l: Lang) => void }) {
  const t = T[lang];
  const [mode, setMode] = useState<"login" | "signup" | "verify">("login");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<"" | "badLogin" | "accountExists" | "badCode">("");

  const save = (accounts: Record<string, Account>) => localStorage.setItem(USERS_KEY, JSON.stringify(accounts));
  const enter = (e: string) => {
    localStorage.setItem(SESSION_KEY, e);
    onLogin(e);
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError("");
    const e = email.trim().toLowerCase();
    const accounts = loadAccounts();
    if (mode === "verify") {
      if (code.trim() !== accounts[e]?.code) return setError("badCode");
      save({ ...accounts, [e]: { ...accounts[e], code: null } });
      return enter(e);
    }
    const hash = await hashPassword(e, pw);
    if (mode === "signup") {
      if (accounts[e]) return setError("accountExists");
      save({ ...accounts, [e]: { hash, code: String(100000 + Math.floor(Math.random() * 900000)) } });
      return setMode("verify");
    }
    if (accounts[e]?.hash !== hash) return setError("badLogin");
    if (accounts[e].code) return setMode("verify");
    enter(e);
  };

  const devCode = mode === "verify" ? loadAccounts()[email.trim().toLowerCase()]?.code : null;
  const title = { login: t.login, signup: t.signup, verify: t.verifyTitle }[mode];

  return (
    <LangCtx value={lang}>
      <div className="flex min-h-dvh flex-col canvas">
        <header className="bg-surface pt-[env(safe-area-inset-top)]">
          <div className="flex items-center justify-between border-b border-laguna/60 px-5 py-3">
            <Brand />
            <LangToggle lang={lang} onChange={onLang} />
          </div>
        </header>
        <main className="grid flex-1 place-items-center px-4 py-8">
          <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-xl bg-surface p-6 shadow-sm ring-1 ring-laguna/60">
            <h1 className="font-display text-[28px] leading-tight font-semibold">{title}</h1>
            {mode === "verify" ? (
              <>
                <p className="text-ink/70">{t.verifyIntro(email.trim())}</p>
                <p role="status" className="rounded-lg bg-sabbia px-3 py-2 text-sm font-semibold">
                  {t.devCode(devCode ?? "")}
                </p>
                <Field label={t.code}>
                  <input className={input} required inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" value={code} onChange={(e) => setCode(e.target.value)} />
                </Field>
              </>
            ) : (
              <>
                <Field label={t.email}>
                  <input className={input} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                </Field>
                <Field label={t.password}>
                  <input
                    className={input}
                    type="password"
                    required
                    minLength={mode === "signup" ? 8 : undefined}
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    value={pw}
                    onChange={(e) => setPw(e.target.value)}
                  />
                </Field>
                {mode === "signup" && <p className="-mt-2 text-sm text-ink/65">{t.passwordHint}</p>}
              </>
            )}
            {error && (
              <p role="alert" className="text-sm font-semibold text-red-700">
                {t[error]}
              </p>
            )}
            <button className={`${primary} w-full`}>{mode === "verify" ? t.verify : title}</button>
            <button
              type="button"
              className={`w-full rounded py-2 text-sm text-ink/70 underline underline-offset-2 hover:text-ink ${focus}`}
              onClick={() => {
                setError("");
                setMode(mode === "login" ? "signup" : "login");
              }}
            >
              {mode === "login" ? t.noAccount : t.haveAccount}
            </button>
          </form>
        </main>
      </div>
      <InstallPrompt />
    </LangCtx>
  );
}

const ZOOMS = [1, 1.5, 2, 3, 4];

// Zoom: dos bolas flotantes a la derecha de la vista previa. sticky dentro de la zona que se desplaza (y no fixed
// respecto a la ventana): así quedan dentro de su caja y nunca encima de su barra de desplazamiento.
// h-0 y -mb-5: no ocupan sitio ni suman el hueco entre la barra y la hoja
function ZoomControl({ value, onChange }: { value: number; onChange: (z: number) => void }) {
  const t = useT();
  const i = ZOOMS.indexOf(value);
  const ball = `grid size-11 place-items-center rounded-full bg-surface text-ink shadow-[0_8px_24px_-8px_rgb(14_26_43/0.45)] ring-1 ring-laguna/60 lift hover:text-mare disabled:pointer-events-none disabled:opacity-40 ${focus}`;
  return (
    <div className="pointer-events-none sticky top-1/2 z-20 -mb-5 h-0">
      <div data-toolbar role="group" aria-label={`${t.zoom} ${value * 100}%`} className="pointer-events-auto absolute right-0 flex -translate-y-1/2 flex-col gap-2">
        <button className={ball} aria-label={`${t.zoomIn} (${value * 100}%)`} title={`${t.zoomIn} · ${value * 100}%`} disabled={i === ZOOMS.length - 1} onClick={() => onChange(ZOOMS[i + 1])}>
          <Icon d={ICONS.zoomIn} />
        </button>
        <button className={ball} aria-label={`${t.zoomOut} (${value * 100}%)`} title={`${t.zoomOut} · ${value * 100}%`} disabled={i === 0} onClick={() => onChange(ZOOMS[i - 1])}>
          <Icon d={ICONS.zoomOut} />
        </button>
      </div>
    </div>
  );
}

// Dibujo de la hoja con sus copias, para el selector de formato
function SheetIcon({ l, on }: { l: Layout; on: boolean }) {
  const s = SHEETS[l];
  return (
    <span
      aria-hidden
      className="grid shrink-0 gap-px rounded-[2px] border border-ink/50 bg-surface p-px"
      style={{ width: s.w / 14, height: s.h / 14, gridTemplateColumns: `repeat(${s.cols}, 1fr)` }}
    >
      {Array.from({ length: s.n }, (_, i) => (
        <span key={i} className={`rounded-[1px] ${on ? "bg-mare" : "bg-laguna/70"}`} />
      ))}
    </span>
  );
}

// Selector de formato desplegable: botón con el dibujo y el nombre corto; la lista, con el nombre completo.
// Se cierra al elegir, al hacer clic fuera (el foco sale) o con Esc
// Tipo de papel: mismo desplegable que el de formato. Solo se aplica a 1, 2 y 4 por hoja
function PaperPicker({ value, onChange, layout }: { value: Paper; onChange: (p: Paper) => void; layout: Layout }) {
  const t = useT();
  const [list, setList] = useState(false);
  const fixed = !SCALABLE.includes(layout);
  return (
    <div
      className="relative"
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setList(false)}
      onKeyDown={(e) => e.key === "Escape" && setList(false)}
    >
      <button
        className={`flex h-9 items-center gap-2 rounded-lg bg-laguna/30 pr-2 pl-2.5 text-sm font-semibold lift hover:bg-laguna/45 disabled:pointer-events-none disabled:opacity-50 ${focus}`}
        aria-haspopup="listbox"
        aria-expanded={list}
        aria-label={`${t.paperLegend}: ${fixed ? "A4" : paperLabel(value)}`}
        title={fixed ? t.paperFixed : paperLabel(value)}
        disabled={fixed}
        onClick={() => setList(!list)}
      >
        <Icon d={ICONS.paper} className="size-4" />
        <span className="whitespace-nowrap">{fixed ? "A4" : value}</span>
        <Icon d={ICONS.down} className={`size-3.5 text-ink/60 transition-transform ${list ? "rotate-180" : ""}`} />
      </button>
      {list && (
        <ul role="listbox" aria-label={t.paperLegend} className="absolute top-11 left-0 z-30 w-56 rounded-lg bg-surface py-1 shadow-lg ring-1 ring-laguna/60">
          {(Object.keys(PAPERS) as Paper[]).map((p) => (
            <li key={p} role="option" aria-selected={p === value}>
              <button
                className={`flex w-full items-center gap-3 px-3 py-2 text-left text-sm transition-colors hover:bg-laguna/25 ${p === value ? "font-semibold text-mare" : ""} ${focus}`}
                onClick={() => {
                  onChange(p);
                  setList(false);
                }}
              >
                {paperLabel(p)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function LayoutPicker({ value, onChange }: { value: Layout; onChange: (l: Layout) => void }) {
  const t = useT();
  const [list, setList] = useState(false);
  return (
    <div
      className="relative"
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setList(false)}
      onKeyDown={(e) => e.key === "Escape" && setList(false)}
    >
      <button
        className={`flex h-9 items-center gap-2 rounded-lg bg-laguna/30 pr-2 pl-2.5 text-sm font-semibold lift hover:bg-laguna/45 ${focus}`}
        aria-haspopup="listbox"
        aria-expanded={list}
        aria-label={`${t.formatLegend}: ${t.layouts[value]}`}
        title={t.layouts[value]}
        onClick={() => setList(!list)}
      >
        <SheetIcon l={value} on />
        <span className="whitespace-nowrap">{SHEETS[value].tag}</span>
        <Icon d={ICONS.down} className={`size-3.5 text-ink/60 transition-transform ${list ? "rotate-180" : ""}`} />
      </button>
      {list && (
        <ul role="listbox" aria-label={t.formatLegend} className="absolute top-11 left-0 z-30 w-64 rounded-lg bg-surface py-1 shadow-lg ring-1 ring-laguna/60">
          {(Object.keys(SHEETS) as Layout[]).map((l) => (
            <li key={l} role="option" aria-selected={l === value}>
              <button
                className={`flex w-full items-center gap-3 px-3 py-2 text-left text-sm transition-colors hover:bg-laguna/25 ${l === value ? "font-semibold text-mare" : ""} ${focus}`}
                onClick={() => {
                  onChange(l);
                  setList(false);
                }}
              >
                <span className="grid w-6 place-items-center">
                  <SheetIcon l={l} on={l === value} />
                </span>
                {t.layouts[l]}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------- Instalación como app (PWA) ---------- */

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const INSTALL_KEY = "menudo:install-dismissed";

// PWA: el service worker se registra en cuanto carga la app, y beforeinstallprompt (llega una sola vez y pronto,
// a menudo con la pantalla de acceso aún delante) se guarda aquí para que el aviso lo encuentre cuando se monte
let installEvent: InstallEvent | null = (window as Window & { __installEvent?: InstallEvent }).__installEvent ?? null;
const installSubs = new Set<() => void>();
const setInstallEvent = (e: InstallEvent | null) => {
  installEvent = e;
  installSubs.forEach((f) => f());
};
navigator.serviceWorker?.register("/sw.js").catch(() => {});
addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault(); // sustituimos el aviso del navegador por el nuestro
  setInstallEvent(e as InstallEvent);
});
addEventListener("appinstalled", () => setInstallEvent(null));
const onInstallEvent = (f: () => void) => {
  installSubs.add(f);
  return () => installSubs.delete(f);
};

// Cerrar el aviso lo calla 7 días (guarda la hora; el antiguo "1" cuenta como caducado)
function isDismissed() {
  try {
    return Date.now() - Number(localStorage.getItem(INSTALL_KEY)) < 7 * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

// Android/Chrome/Edge: botón que abre el instalador. iPhone: Safari no tiene API de instalación, así que explicamos los pasos.
function InstallPrompt() {
  const t = useT();
  const event = useSyncExternalStore(onInstallEvent, () => installEvent);
  const [hidden, setHidden] = useState(isDismissed);
  // Sin aviso del navegador (iPhone/iPad y Safari en Mac), la tarjeta explica cómo instalar a mano
  const [help, setHelp] = useState<"ios" | "mac" | null>(() => {
    const ua = navigator.userAgent;
    const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    if (standalone || isDismissed()) return null;
    if (/iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "ios";
    if (/Macintosh/.test(ua) && /Version\/(1[7-9]|[2-9]\d)[\d.]* Safari/.test(ua)) return "mac"; // Safari 17+: Añadir al Dock
    return null;
  });

  const dismiss = () => {
    try {
      localStorage.setItem(INSTALL_KEY, String(Date.now()));
    } catch {}
    setHidden(true);
    setHelp(null);
  };

  const install = async () => {
    if (!event) return;
    await event.prompt();
    await event.userChoice;
    setInstallEvent(null); // prompt() solo vale una vez
  };

  if ((!event || hidden) && !help) return null;
  return (
    <aside
      aria-label={t.install}
      className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-20 flex items-start gap-3 rounded-xl bg-surface p-4 shadow-[0_18px_40px_-12px_rgb(14_26_43/0.45)] ring-1 ring-laguna md:inset-x-auto md:right-6 md:bottom-6 md:w-96 print:hidden"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icon-192.png" alt="" className="size-12 shrink-0 rounded-lg" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{t.install}</p>
        {event ? (
          <>
            <p className="text-sm text-ink/70">{t.installHint}</p>
            <button className={`${primary} mt-3 py-2`} onClick={install}>
              {t.installBtn}
            </button>
          </>
        ) : help === "mac" ? (
          <p className="text-sm text-ink/70">{t.macHelp}</p>
        ) : (
          <p className="text-sm text-ink/70">
            {t.iosTap} <Icon d={ICONS.share} className="inline size-4 -translate-y-0.5" /> <b>{t.iosShare}</b>
            {t.iosThen}
          </p>
        )}
      </div>
      <button className={`${iconBtn} -mt-2 -mr-2`} aria-label={t.close} onClick={dismiss}>
        <Icon d={ICONS.close} />
      </button>
    </aside>
  );
}

export default function Editor() {
  const [m, setM] = useState<Menu>(load);
  // Último menú, también dentro del mismo pintado: varios bloques pueden corregirse a la vez sin pisarse
  const mRef = useRef(m);
  mRef.current = m;
  const [lang, setLang] = useState<Lang>(loadLang);
  const t = T[lang];
  const [currentId, setCurrentId] = useState(loadCurrentId);
  const [layout, setLayout] = useState<Layout>("1");
  const [paper, setPaper] = useState<Paper>("A4");
  const [saveError, setSaveError] = useState(false);
  const [tab, setTab] = useState<"edit" | "preview" | "archive">("archive");
  const [saved, setSaved] = useState<Saved[]>([]);
  // Editor libre en la página principal: el documento en curso y los diseños guardados en su archivo
  const [freeSaved, setFreeSaved] = useState<Design[]>([]);
  const [freeDoc, setFreeDoc] = useState(readCanvasDoc);
  const [pending, setPending] = useState(false);
  const [archiveError, setArchiveError] = useState<"" | "archiveFull" | "archiveUnavailable">("");
  const [query, setQuery] = useState("");
  const [overflow, setOverflow] = useState(false);
  // Arrastrar textos e imágenes solo con ratón y pantalla ancha
  const [desktop] = useState(() => matchMedia("(min-width: 768px) and (pointer: fine)").matches);
  const [sel, setSel] = useState<string | null>(null);
  const [txt, setTxt] = useState<{ k: string; ratio: number; pt: number } | null>(null);
  // Herramienta «texto»: el siguiente clic sobre la hoja deja una caja de texto
  const [placing, setPlacing] = useState(false);
  const [rub, setRub] = useState<number[] | null>(null); // recuadro que se arrastra para dibujar la caja
  useEffect(() => {
    if (!placing) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setPlacing(false);
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [placing]);
  // Menú del botón derecho sobre una imagen: delante o detrás del texto
  const [ctx, setCtx] = useState<{ k: string; x: number; y: number } | null>(null);
  useEffect(() => {
    if (!ctx) return;
    const close = () => setCtx(null);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    addEventListener("pointerdown", close);
    addEventListener("keydown", onKey);
    addEventListener("resize", close);
    addEventListener("scroll", close, true);
    return () => {
      removeEventListener("pointerdown", close);
      removeEventListener("keydown", onKey);
      removeEventListener("resize", close);
      removeEventListener("scroll", close, true);
    };
  }, [ctx]);
  const [user, setUser] = useState(loadSession);
  const [zoom, setZoom] = useState(1);
  const [pinned, setPinned] = useState(() => {
    try {
      return localStorage.getItem(PIN_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem(THEME_KEY) === "dark";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);
  // Next conserva esta página oculta al navegar (Activity) y al volver no se vuelve a montar; los efectos sí se repiten.
  // Así llega lo que cambió fuera (la carta convertida o editada en el editor libre, el tema elegido allí)
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const fresh = load();
      if (JSON.stringify(fresh) !== JSON.stringify(mRef.current)) {
        mRef.current = fresh;
        setM(fresh);
        // también al archivo, que es lo que lista la página principal (miniaturas)
        archive.save(loadCurrentId(), fresh).then(() => archive.list()).then(setSaved, () => {});
      }
      try {
        setDark(localStorage.getItem(THEME_KEY) === "dark");
      } catch {}
      setFreeDoc(readCanvasDoc());
      if (new URLSearchParams(location.search).has("home")) {
        setTab("archive");
        history.replaceState(null, "", location.pathname);
      }
      designs.list().then(setFreeSaved, () => {});
    });
    return () => cancelAnimationFrame(id);
  }, []);
  // El tema nuevo se abre en círculo desde el botón (View Transitions); sin soporte o con animaciones reducidas, cambia sin más
  const toggleTheme = (e: React.MouseEvent<HTMLElement>) => {
    const next = !dark;
    try {
      localStorage.setItem(THEME_KEY, next ? "dark" : "light");
    } catch {}
    const apply = () => {
      flushSync(() => setDark(next));
      document.documentElement.dataset.theme = next ? "dark" : "light"; // ya, para la captura del estado nuevo
    };
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return apply();
    const b = e.currentTarget.getBoundingClientRect();
    const [x, y] = [b.left + b.width / 2, b.top + b.height / 2];
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(apply).ready.then(() =>
      document.documentElement.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 550, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" },
      ),
    );
  };

  // Panel lateral de escritorio: qué sección está abierta y cuándo se esconde
  const wide = useSyncExternalStore(onWideChange, isWide);
  const [open, setOpen] = useState<string | null>(null);
  const side = { wide, open, toggle: (k: string) => setOpen(open === k ? null : k) };
  const sideRef = useRef<HTMLElement>(null);
  const hideTimer = useRef<number>(undefined);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !pinned && !sideRef.current?.contains(e.target as Node) && setOpen(null);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    addEventListener("pointerdown", onDown);
    addEventListener("keydown", onKey);
    return () => {
      removeEventListener("pointerdown", onDown);
      removeEventListener("keydown", onKey);
    };
  }, [open, pinned]);

  const togglePinned = () => {
    setPinned(!pinned);
    try {
      localStorage.setItem(PIN_KEY, pinned ? "0" : "1");
    } catch {}
  };

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const changeLang = (l: Lang) => {
    setLang(l);
    try {
      localStorage.setItem(LANG_KEY, l);
    } catch {}
  };

  // Posición de desplazamiento de cada pantalla: la ventana (móvil) y los paneles con data-scroll (escritorio)
  const scrollPos = useRef<Record<string, number>>({});
  const go = (next: typeof tab, { top = false } = {}) => {
    const pos = scrollPos.current;
    pos[`window:${tab}`] = window.scrollY;
    document.querySelectorAll<HTMLElement>("[data-scroll]").forEach((el) => (pos[el.dataset.scroll!] = el.scrollTop));
    if (top) scrollPos.current = {}; // otra carta: empezar arriba
    setTab(next);
  };
  useLayoutEffect(() => {
    const pos = scrollPos.current;
    window.scrollTo(0, pos[`window:${tab}`] ?? 0);
    document.querySelectorAll<HTMLElement>("[data-scroll]").forEach((el) => (el.scrollTop = pos[el.dataset.scroll!] ?? 0));
  }, [tab]);
  const measure = useRef<HTMLDivElement>(null);

  // Mide una copia oculta de la carta: si el contenido no cabe en la hoja, avisamos (si no, se cortaría al imprimir)
  useEffect(() => {
    const check = () => {
      const el = measure.current?.querySelector<HTMLElement>("[data-sections]");
      if (el) setOverflow(el.scrollHeight > el.clientHeight + 2);
    };
    const id = requestAnimationFrame(check);
    document.fonts.ready.then(check);
    return () => cancelAnimationFrame(id);
  });
  const timer = useRef<number>(undefined);

  useEffect(() => {
    archive.list().then(setSaved, () => setArchiveError("archiveUnavailable"));
  }, []);

  // Borrador al instante en localStorage; en el archivo, 800 ms después del último cambio
  const update = (next: Menu, id = currentId) => {
    mRef.current = next;
    setM(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      localStorage.setItem(CURRENT_KEY, id);
      setSaveError(false);
    } catch {
      setSaveError(true); // normalmente imágenes demasiado grandes para localStorage (~5 MB)
    }
    setPending(true);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      try {
        await archive.save(id, next);
        setSaved(await archive.list());
        setArchiveError("");
      } catch {
        setArchiveError("archiveFull");
      }
      setPending(false);
    }, 800);
  };

  const set = <K extends keyof Menu>(k: K, v: Menu[K]) => update({ ...mRef.current, [k]: v });
  const setSections = (fn: (s: Section[]) => Section[]) => update({ ...m, sections: fn(structuredClone(m.sections)) });
  const setLook = (k: string, patch: Look | null) => {
    const looks = { ...mRef.current.looks };
    if (patch) looks[k] = { ...looks[k], ...patch };
    else delete looks[k];
    set("looks", looks);
  };
  const setSticker = (i: number, patch: Partial<Sticker>) => set("stickers", mRef.current.stickers.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const addSticker = (src: string) => set("stickers", [...m.stickers, { src, x: 80, y: 120, w: 50 }]);
  const removeSticker = (i: number) => {
    setSel(null);
    set("stickers", m.stickers.filter((_, j) => j !== i));
  };

  // Caja de texto entre dos puntos (clic suelto: ancho automático); su sitio va en mm de A4, como el resto de desplazamientos
  const addText = (page: HTMLElement, [x0, y0, x1, y1]: number[]) => {
    const p = page.getBoundingClientRect();
    const k1 = pxPerMm(page);
    const i = m.texts.length;
    const at = { dx: round2((Math.min(x0, x1) - p.left) / k1 / pageK(page, "--kx")), dy: round2((Math.min(y0, y1) - p.top) / k1 / pageK(page, "--ky")) };
    const w = Math.abs(x1 - x0) > 8 ? round2(Math.abs(x1 - x0) / k1) : undefined;
    update({ ...m, texts: [...m.texts, { text: t.newText, ...(w && { w }) }], looks: { ...m.looks, [`t${i}`]: at } });
    setSel(`t${i}`);
    setPlacing(false);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const el = page.querySelector<HTMLElement>(`[data-k="t${i}"] [data-text]`);
        if (!el) return;
        el.focus();
        getSelection()?.selectAllChildren(el);
      }),
    );
  };
  const removeSection = (i: number) => {
    setSel(null);
    update({ ...m, sections: m.sections.filter((_, j) => j !== i), looks: dropIndexedLooks(m.looks, SECTION_KEYS, i) });
  };
  // Borra lo seleccionado en la hoja y lo vacía en el panel de al lado; sin retoques, para que al volver nazca de cero
  const removeEl = (k: string) => {
    const b = k.replace(/^cover-/, "");
    if (b.startsWith("img")) return removeSticker(Number(b.slice(3)));
    if (/^s\d+$/.test(b)) return removeSection(Number(b.slice(1)));
    if (/^t\d+$/.test(b)) {
      const i = Number(b.slice(1));
      setSel(null);
      setTxt(null);
      return update({ ...m, texts: m.texts.filter((_, j) => j !== i), looks: dropIndexedLooks(m.looks, TEXT_KEYS, i) });
    }
    const cleared: Partial<Menu> = {
      name: { name: "" },
      subtitle: { subtitle: "" },
      logo: { logo: "" },
      table: { tableBox: false },
      total: { totalLabel: "", totalPrice: "", totalNote: "" },
      footer: { address: "", phone: "", email: "", web: "" },
    }[b as "name"];
    if (!cleared) return;
    const looks = { ...m.looks };
    delete looks[b];
    delete looks[`cover-${b}`];
    setSel(null);
    setTxt(null);
    update({ ...m, ...cleared, looks });
  };

  const edit: Edit | null = desktop
    ? {
        sel,
        pick: (k) => {
          setSel(k);
          setTxt(null);
        },
        drop: (k, dx, dy) => (k.startsWith("img") ? setSticker(Number(k.slice(3)), { x: dx, y: dy }) : setLook(k, { dx, dy })),
        resize: setSticker,
        look: setLook,
        menu: (k, x, y) => {
          setSel(k);
          setTxt(null);
          setCtx({ k, x, y });
        },
        // path: ["name"] o ["sections", i, "items", j, "price"]; solo se copian las secciones, no las imágenes
        text: (path, v) => {
          const next = { ...m, sections: structuredClone(m.sections), texts: structuredClone(m.texts) };
          let o = next as unknown as Record<string | number, unknown>;
          for (const p of path.slice(0, -1)) o = o[p] as typeof o;
          o[path[path.length - 1]] = v;
          update(next);
        },
        // ratio: zoom de «Tamaño del texto» / «Tamaño del nombre» sobre el campo (el zoom de la vista previa se descuenta)
        focusText: (k, el) => {
          const ratio = cssZoom(el) / cssZoom(el.closest("[data-page]")!);
          setTxt({ k, ratio, pt: halfPt(parseFloat(getComputedStyle(el).fontSize) * ratio * 0.75) });
        },
      }
    : null;

  // Nombre legible del elemento seleccionado en la vista previa
  const elName = (k: string) => {
    const b = k.replace(/^cover-/, "");
    if (b.startsWith("img")) return t.imageN(Number(b.slice(3)) + 1);
    if (/^s\d+$/.test(b)) return t.el.section(Number(b.slice(1)) + 1);
    if (/^t\d+$/.test(b)) return t.textBox;
    return String(t.el[b as Exclude<keyof Dict["el"], "section">] ?? b);
  };
  const selSticker = sel?.startsWith("img") ? Number(sel.slice(3)) : -1;

  // Supr / tecla de borrar del Mac: elimina lo seleccionado en la hoja (salvo mientras se escribe en un campo)
  useEffect(() => {
    if (!sel) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "Delete" || e.key === "Backspace") && !(e.target as Element).closest("input,textarea,select,[contenteditable]")) {
        e.preventDefault();
        removeEl(sel);
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });
  const selLook = (sel && m.looks[sel]) || {};
  // Alineación que se ve ahora: la propia o la de Estilo (secciones) o centrado (el resto)
  const selAlign: Align = selLook.align ?? (sel && /^s\d+$/.test(sel) ? m.align : "center");
  const txtSize = txt && (m.looks[txt.k]?.size ? halfPt(m.looks[txt.k].size! * txt.ratio) : txt.pt);
  const setTxtSize = (pt: number) => txt && pt >= 4 && pt <= 200 && setLook(txt.k, { size: pt / txt.ratio });
  // Restablecer: letra, color y posición del bloque y tamaño del campo que se escribía
  const resetLook = (k: string) => {
    const looks = { ...m.looks };
    delete looks[k];
    if (txt) delete looks[txt.k];
    set("looks", looks);
  };

  // Abre una carta del archivo sin cambiar su fecha (solo se actualiza al editarla)
  const openSaved = (a: Saved, thenPrint = false) => {
    const menu = { ...EMPTY, ...a.menu };
    flushSync(() => {
      setM(menu);
      setCurrentId(a.id);
      setSel(null);
    });
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(menu));
      localStorage.setItem(CURRENT_KEY, a.id);
    } catch {
      setSaveError(true);
    }
    if (thenPrint) window.print();
    else go("edit", { top: true });
  };

  // Nueva carta a partir de la actual: conserva logo, contactos y estilo
  const newMenu = () => {
    const id = newId();
    setCurrentId(id);
    update({ ...m }, id);
    go("edit", { top: true });
  };

  // Proyectos del editor avanzado: el que está en curso (se vacía el lienzo) o uno guardado en su archivo
  const removeFreeCurrent = async () => {
    const name = freeDoc?.title?.trim() || t.inProgress;
    if (!(await askConfirm({ message: t.deleteAsk(name), confirmLabel: t.deleteBtn, danger: true }))) return;
    try {
      localStorage.removeItem(CANVAS_KEY);
    } catch {}
    setFreeDoc(null);
  };
  const removeFreeSaved = async (d: Design) => {
    if (!(await askConfirm({ message: t.deleteAsk(d.name), confirmLabel: t.deleteBtn, danger: true }))) return;
    await designs.remove(d.id).catch(() => {});
    setFreeSaved(await designs.list().catch(() => []));
  };

  const removeSaved = async (id: string) => {
    await archive.remove(id);
    setSaved(await archive.list());
  };

  const current = saved.find((a) => a.id === currentId);
  const status = pending ? t.saving : current ? t.savedAt(fmtTime(current.savedAt, t.locale)) : t.autosave;

  const q = query.trim().toLowerCase();
  const found = q
    ? saved.filter((a) =>
        [a.menu.name, a.menu.subtitle, fmtDate(a.savedAt, t.locale), ...a.menu.sections.map((s) => s.title)].join(" ").toLowerCase().includes(q),
      )
    : saved;

  const content = (copy: number) => <ContentPage m={m} table={m.tableNumbers[copy]} />;
  // Con diseño del editor libre se dibujan sus páginas, con los textos enlazados al día con los formularios
  const free = m.free;
  const pages = free
    ? pullLinks(free.pages, m as unknown as Record<string, unknown>, formatPrice).map((pg) =>
        function FreePage(copy: number) {
          return (
            <div data-page className="h-[var(--page-h,297mm)] w-[var(--page-w,210mm)] overflow-hidden bg-white">
              <FreeSvg page={pg} paper={free.paper} bg={free.bg} bgGrad={free.bgGrad} table={m.tableNumbers[copy] ?? ""} />
            </div>
          );
        },
      )
    : m.coverOn ? [() => <CoverPage m={m} />, content] : [content];

  const tabs = [
    { id: "edit", label: t.edit, icon: ICONS.edit },
    { id: "preview", label: t.preview, icon: ICONS.eye },
    { id: "archive", label: t.archive, icon: ICONS.archive },
  ] as const;

  if (!user) return <Login onLogin={setUser} lang={lang} onLang={changeLang} />;

  const logout = () => {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {}
    setUser(null);
  };

  return (
    <LangCtx value={lang}>
      <style>{`@page { size: ${sheetOf(layout, paper).w}mm ${sheetOf(layout, paper).h}mm; margin: 0; }`}</style>

      {ctx && m.stickers[Number(ctx.k.slice(3))] && (
        <div
          role="menu"
          className="fixed z-[60] w-48 rounded-lg border border-laguna bg-surface p-1 text-sm shadow-lg print:hidden"
          style={{ left: Math.max(4, Math.min(ctx.x, innerWidth - 196)), top: Math.max(4, Math.min(ctx.y, innerHeight - 84)) }}
          onPointerDown={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
        >
          {([[false, t.inFront], [true, t.behind]] as const).map(([back, label]) => {
            const on = !!m.stickers[Number(ctx.k.slice(3))].back === back;
            return (
              <button
                key={label}
                role="menuitemradio"
                aria-checked={on}
                className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-laguna/25 ${focus}`}
                onClick={() => {
                  setSticker(Number(ctx.k.slice(3)), { back });
                  setCtx(null);
                }}
              >
                <span className="w-4 text-mare">{on ? "✓" : ""}</span>
                {label}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex min-h-dvh flex-col pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:h-dvh md:pb-0 print:hidden">
        <header className="shrink-0 border-b border-laguna/60 bg-surface pt-[env(safe-area-inset-top)]">
          <div className="flex h-12 items-center gap-2 px-3 md:gap-3 md:px-4">
            <Brand />
            <p className="min-w-0 flex-1 truncate text-xs text-ink/60" aria-live="polite">
              {tab !== "archive" && status}
            </p>

            {/* Pestañas de escritorio (en la página principal no: cada sección lleva a su editor) */}
            {tab !== "archive" && (
              <button className={iconBtn} aria-label={t.home} title={t.home} onClick={() => go("archive")}>
                <Icon d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10" className="size-[18px]" />
              </button>
            )}
            <button className={iconBtn} aria-label={dark ? t.lightTheme : t.darkTheme} title={dark ? t.lightTheme : t.darkTheme} onClick={toggleTheme}>
              <Icon d={dark ? ICONS.sun : ICONS.moon} className="size-[18px]" />
            </button>
            <LangToggle lang={lang} onChange={changeLang} />
            {tab === "archive" && <UserMenu email={user ?? ""} onLogout={logout} />}
            {tab !== "archive" && <button
              className={`hidden h-9 shrink-0 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white lift hover:brightness-110 md:inline-flex ${focus}`}
              title={t.print}
              onClick={() => window.print()}
            >
              <Icon d={ICONS.print} className="size-[18px]" />
              {t.print}
            </button>}
          </div>
          {(saveError || archiveError) && (
            <p role="alert" className="bg-sabbia px-5 py-2 text-sm font-semibold">
              {archiveError ? t[archiveError] : t.imgTooBig}
            </p>
          )}
        </header>

        {tab === "archive" ? (
          <main data-scroll="archive" className={`flex flex-1 flex-col gap-4 canvas px-4 py-4 md:overflow-auto md:px-8 md:py-5 canvas-drift`}
            // Como el lienzo del editor libre: colores suaves que se van alternando bajo los puntos (en oscuro, en tonos profundos)
            style={dark ? { backgroundColor: "#0b1322", backgroundImage: "radial-gradient(#2a3a58 1px, transparent 1px), linear-gradient(135deg, #10203d 0%, #0b1322 18%, #142a52 34%, #0b1322 46%, #2a1f4d 60%, #0b1322 72%, #0f3a36 84%, #3d2418 100%)", backgroundSize: "16px 16px, 400% 400%" } : { backgroundColor: "#ffffff", backgroundImage: "radial-gradient(#c5d3ea 1px, transparent 1px), linear-gradient(135deg, #d3e3ff 0%, #ffffff 18%, #d6e4ff 34%, #ffffff 46%, #e8defc 60%, #ffffff 72%, #d4f2e8 84%, #ffe3d1 100%)", backgroundSize: "16px 16px, 400% 400%" }}>
            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 md:flex-row md:items-start">
              {/* Lateral suelto: el archivo y su buscador (se queda fijo al desplazar) */}
              <aside className="flex shrink-0 flex-col gap-4 rounded-2xl bg-surface p-5 shadow-[0_2px_6px_rgb(14_26_43/0.1),0_22px_48px_-12px_rgb(14_26_43/0.38)] ring-1 ring-laguna/50 md:sticky md:top-0 md:w-72">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/squema.svg" alt="Squema" className="size-12 rounded-[22%] shadow-md" />
                <div>
                  <h1 className="font-display text-[26px] leading-tight font-bold">{t.archive}</h1>
                  <p className="mt-1 text-sm text-ink/80">{t.archiveIntro}</p>
                </div>
                <label className="relative block">
                  <span className="sr-only">{t.searchLabel}</span>
                  <Icon d={ICONS.search} className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-ink/50" />
                  <input className={`${input} pl-10`} type="search" placeholder={t.searchPh} value={query} onChange={(e) => setQuery(e.target.value)} />
                </label>
              </aside>

              {/* Centro: los proyectos de cada editor */}
              <div className="flex min-w-0 flex-1 flex-col gap-4">
                <ProjectGroup
                  id="free-title" title={t.freeEditor} intro={t.freeIntro} empty={t.freeEmpty}
                  action={
                    <div className="flex flex-wrap gap-2">
                      <Link href="/canvas" className={primary}>
                        <Icon d={ICONS.canvas} />
                        {t.openFreeEditor}
                      </Link>
                      {/* /canvas?new: el editor avanzado guarda en el archivo lo que había en curso y empieza en blanco */}
                      <Link href="/canvas?new" className={secondary}>
                        <Icon d={ICONS.plus} />
                        {t.newProject}
                      </Link>
                    </div>
                  }
                  items={[
                    ...(freeDoc && (!q || (freeDoc.title ?? "").toLowerCase().includes(q))
                      ? [(() => {
                          const named = freeDoc.title?.trim();
                          return <FreeCard key="current" doc={freeDoc} title={named || t.inProgress} badge={named ? t.inProgress : undefined} note={t.autosave} href="/canvas" label={t.openFreeEditor}
                            onDelete={removeFreeCurrent} deleteLabel={t.deleteProject(named || t.inProgress)} />;
                        })()]
                      : []),
                    ...freeSaved.filter((d) => !q || d.name.toLowerCase().includes(q)).map((d) => (
                      <FreeCard key={d.id} doc={d.doc} title={d.name} note={t.modified(fmtDate(d.savedAt, t.locale), fmtTime(d.savedAt, t.locale))} href={`/canvas?design=${encodeURIComponent(d.id)}`} label={t.openA(d.name)}
                        onDelete={() => removeFreeSaved(d)} deleteLabel={t.deleteProject(d.name)} />
                    )),
                  ]}
                />
                <ProjectGroup
                  id="classic-title" title={t.classicTitle} intro={t.classicIntro}
                  empty={saved.length === 0 ? t.emptyArchive : t.notFound(query)}
                  action={
                    <div className="flex flex-wrap gap-2">
                      <button className={primary} onClick={() => go("edit")}>
                        <Icon d={ICONS.edit} />
                        {t.openSimpleEditor}
                      </button>
                      <button className={secondary} onClick={newMenu}>
                        <Icon d={ICONS.plus} />
                        {t.newMenu}
                      </button>
                    </div>
                  }
                  items={found.map((a) => {
                    const inUse = a.id === currentId;
                    const am = { ...EMPTY, ...a.menu };
                    return (
                      // Toda la tarjeta abre la carta: el botón de la miniatura se estira por encima (before:inset-0) e
                      // imprimir y borrar quedan sobre él (relative z-10); el foco de teclado se ve en la tarjeta entera
                      <li
                        key={a.id}
                        className={`lift relative flex gap-4 rounded-lg bg-surface p-3 shadow-sm has-[[data-open]:focus-visible]:outline-2 has-[[data-open]:focus-visible]:outline-offset-2 has-[[data-open]:focus-visible]:outline-ink ${inUse ? "ring-2 ring-mare" : "ring-1 ring-laguna/60 hover:ring-mare/60"}`}
                      >
                        <button data-open className="rounded-sm outline-none before:absolute before:inset-0 before:rounded-lg" aria-label={t.openA(am.name)} onClick={() => openSaved(a)}>
                          <Thumbnail m={am} />
                        </button>
                        <div className="flex min-w-0 flex-1 flex-col">
                          {inUse && <span className="mb-1 w-fit rounded-full bg-mare/25 px-2 text-xs font-semibold">{t.openNow}</span>}
                          <p className="truncate font-display text-lg leading-tight font-semibold">{am.name}</p>
                          {am.subtitle && <p className="truncate text-sm text-ink/70">{am.subtitle}</p>}
                          <p className="mt-2 text-sm text-ink/70">{t.modified(fmtDate(a.savedAt, t.locale), fmtTime(a.savedAt, t.locale))}</p>
                          <p className="text-sm text-ink/70">{t.deletesOn(fmtDate(a.savedAt + TTL, t.locale))}</p>
                          <div className="relative z-10 mt-auto flex items-center gap-1 self-start pt-3">
                            <button className={iconBtn} aria-label={t.printA(am.name)} onClick={() => openSaved(a, true)}>
                              <Icon d={ICONS.print} />
                            </button>
                            {!inUse && (
                              <button className={iconBtn} aria-label={t.deleteA(am.name, fmtDate(a.savedAt, t.locale))} onClick={async () => (await askConfirm({ message: t.deleteAsk(am.name), confirmLabel: t.deleteBtn, danger: true })) && removeSaved(a.id)}>
                                <Icon d={ICONS.trash} />
                              </button>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                />
              </div>
            </div>
            <SiteFooter email={user} compact />
          </main>
        ) : (
          <div className="flex flex-1 flex-col md:min-h-0 md:flex-row">
            {/* Escritorio: barra de iconos de 72 px con su nombre debajo; la sección elegida sale hacia la derecha
                encima de la vista previa y se esconde sola al salir con el ratón o al hacer clic fuera.
                Fijada, no se esconde y ocupa su sitio (la hoja se hace más pequeña) */}
            <aside
              ref={sideRef}
              className={`${tab === "edit" ? "block" : "hidden"} bg-surface md:relative md:block md:shrink-0 md:border-r md:border-laguna/60 md:text-[13.5px] md:transition-[width] md:duration-300 md:ease-[cubic-bezier(0.22,1,0.36,1)] md:[--text-lg:15px] md:[--text-sm:12.5px] ${pinned && open ? "md:w-[392px]" : "md:w-[72px]"}`}
              onPointerEnter={() => clearTimeout(hideTimer.current)}
              onPointerLeave={() => {
                if (pinned) return;
                hideTimer.current = window.setTimeout(() => !typingIn(sideRef.current) && setOpen(null), 400);
              }}
            >
            <SideCtx value={side}>
            <div className="md:flex md:h-full md:w-[72px] md:flex-col md:justify-center-safe md:gap-1 md:overflow-y-auto md:py-2">
            {wide && (
              <RailButton icon={ICONS.pin} label={t.pin} on={pinned} aria-pressed={pinned} title={pinned ? t.unpinPanel : t.pinPanel} onClick={togglePinned} />
            )}
            <Group title={t.venue} hint={t.venueHint} icon={ICONS.venue}>
              <Field label={t.name}>
                <input className={input} value={m.name} onChange={(e) => set("name", e.target.value)} />
              </Field>
              <fieldset className="space-y-2">
                <legend className="mb-1 text-sm font-semibold">{t.nameSize}</legend>
                <SizePicker name="titleSize" value={m.titleSize} onChange={(v) => set("titleSize", v)} />
                <p className="text-sm text-ink/65">{sizeName(t, m.titleSize)}.</p>
              </fieldset>
              <Field label={t.subtitle}>
                <input className={input} value={m.subtitle} placeholder={t.subtitlePh} onChange={(e) => set("subtitle", e.target.value)} />
              </Field>
              <ImagePicker label={t.uploadLogo} value={m.logo} maxPx={600} type="image/png" onChange={(u) => set("logo", u)} />
            </Group>

            <Group title={t.cover} hint={t.coverHint} icon={ICONS.cover}>
              <label className="flex cursor-pointer items-center gap-3">
                <input type="checkbox" className="size-5 accent-mare" checked={m.coverOn} onChange={(e) => set("coverOn", e.target.checked)} />
                <span className="font-semibold">{t.printCover}</span>
              </label>
              {m.coverOn && (
                <ImagePicker label={t.addPhoto} value={m.cover} maxPx={1600} type="image/jpeg" onChange={(u) => set("cover", u)} />
              )}
            </Group>

            <Group title={t.dishes} hint={t.dishesHint} icon={ICONS.dishes}>
              {m.sections.map((s, i) => (
                <div key={i} className="space-y-3 rounded-lg border border-laguna/70 bg-laguna/10 p-3">
                  <div className="flex items-center gap-1">
                    <input
                      className={`${input} font-display text-lg font-semibold md:text-lg`}
                      aria-label={t.sectionName}
                      value={s.title}
                      onChange={(e) => setSections((ss) => ((ss[i].title = e.target.value), ss))}
                    />
                    <button className={iconBtn} aria-label={t.moveUp} disabled={i === 0} onClick={() => setSections((ss) => move(ss, i, -1))}>
                      <Icon d={ICONS.up} />
                    </button>
                    <button className={iconBtn} aria-label={t.moveDown} disabled={i === m.sections.length - 1} onClick={() => setSections((ss) => move(ss, i, 1))}>
                      <Icon d={ICONS.down} />
                    </button>
                    <button className={iconBtn} aria-label={t.deleteSection(s.title)} onClick={() => removeSection(i)}>
                      <Icon d={ICONS.trash} />
                    </button>
                  </div>

                  {s.items.length === 0 && <p className="px-1 text-sm text-ink/65">{t.noDishes}</p>}

                  {s.items.map((it, j) => (
                    <div key={j} className="space-y-2 rounded-lg bg-surface p-2 ring-1 ring-laguna/60">
                      <div className="flex gap-2">
                        <input
                          className={`${input} min-w-0 flex-1 font-semibold`}
                          aria-label={t.dishName}
                          placeholder={t.dishName}
                          value={it.name}
                          onChange={(e) => setSections((ss) => ((ss[i].items[j].name = e.target.value), ss))}
                        />
                        {m.priceMode === "dish" && (
                          <PriceInput
                            className="w-24 shrink-0"
                            label={t.price}
                            value={it.price}
                            onChange={(v) => setSections((ss) => ((ss[i].items[j].price = v), ss))}
                          />
                        )}
                      </div>
                      <div className="flex gap-1">
                        <input
                          className={`${input} min-w-0 flex-1`}
                          aria-label={t.desc}
                          placeholder={t.descPh}
                          value={it.desc}
                          onChange={(e) => setSections((ss) => ((ss[i].items[j].desc = e.target.value), ss))}
                        />
                        <button
                          className={iconBtn}
                          aria-label={t.deleteDish(it.name)}
                          onClick={() => setSections((ss) => (ss[i].items.splice(j, 1), ss))}
                        >
                          <Icon d={ICONS.trash} />
                        </button>
                      </div>
                    </div>
                  ))}

                  <button className={secondary} onClick={() => setSections((ss) => (ss[i].items.push({ name: "", desc: "", price: "" }), ss))}>
                    <Icon d={ICONS.plus} className="size-4" />
                    {t.addDish}
                  </button>
                </div>
              ))}
              <button
                className={`${secondary} w-full justify-center border-dashed py-3`}
                onClick={() => setSections((ss) => [...ss, { title: t.newSection, items: [{ name: "", desc: "", price: "" }] }])}
              >
                <Icon d={ICONS.plus} className="size-4" />
                {t.addSection}
              </button>

              <fieldset className="space-y-3 rounded-lg border border-laguna p-3">
                <legend className="px-1 font-semibold">{t.price}</legend>
                <Segmented
                  name="priceMode"
                  value={m.priceMode}
                  options={[
                    ["dish", t.perDish],
                    ["total", t.single],
                  ]}
                  onChange={(v) => set("priceMode", v)}
                />
                {m.priceMode === "total" && (
                  <>
                    <div className="flex gap-2">
                      <div className="min-w-0 flex-1">
                        <Field label={t.text}>
                          <input className={input} value={m.totalLabel} placeholder={t.totalLabelPh} onChange={(e) => set("totalLabel", e.target.value)} />
                        </Field>
                      </div>
                      <div className="w-28 shrink-0">
                        <Field label={t.price}>
                          <PriceInput placeholder="25,00" value={m.totalPrice} onChange={(v) => set("totalPrice", v)} />
                        </Field>
                      </div>
                    </div>
                    <Field label={t.note}>
                      <input className={input} value={m.totalNote} placeholder={t.notePh} onChange={(e) => set("totalNote", e.target.value)} />
                    </Field>
                    <fieldset className="space-y-2">
                      <legend className="mb-1 text-sm font-semibold">{t.noteSize}</legend>
                      <SizePicker name="noteSize" value={m.noteSize} onChange={(v) => set("noteSize", v)} />
                      <p className="text-sm text-ink/65">{sizeName(t, m.noteSize)}.</p>
                    </fieldset>
                    <p className="text-sm text-ink/65">{t.totalHint}</p>
                  </>
                )}
              </fieldset>
            </Group>

            <Group title={t.contacts} hint={t.contactsHint} icon={ICONS.contacts}>
              <Field label={t.address}>
                <input className={input} value={m.address} autoComplete="street-address" onChange={(e) => set("address", e.target.value)} />
              </Field>
              <Field label={t.phone}>
                <input className={input} type="tel" value={m.phone} onChange={(e) => set("phone", e.target.value)} />
              </Field>
              <Field label={t.email}>
                <input className={input} type="email" value={m.email} onChange={(e) => set("email", e.target.value)} />
              </Field>
              <Field label={t.web}>
                <input className={input} inputMode="url" value={m.web} placeholder="@ristorante" onChange={(e) => set("web", e.target.value)} />
              </Field>
            </Group>

            <Group title={t.table} hint={t.tableHint} icon={ICONS.table}>
              <label className="flex cursor-pointer items-center gap-3">
                <input type="checkbox" className="size-5 accent-mare" checked={m.tableBox} onChange={(e) => set("tableBox", e.target.checked)} />
                <span className="font-semibold">{t.showTable}</span>
              </label>
              {m.tableBox && (
                <fieldset className="space-y-3">
                  <legend className="mb-1 text-sm font-semibold">{t.tableNumber}</legend>
                  <p className="text-sm text-ink/65">{t.tableCopies(t.layouts[layout])}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {t.copies[layout].map((where, c) => (
                      <Field key={c} label={where}>
                        <input
                          className={`${input} text-center font-display text-lg`}
                          inputMode="numeric"
                          maxLength={4}
                          placeholder="—"
                          value={m.tableNumbers[c] ?? ""}
                          onChange={(e) => {
                            const nums = [...m.tableNumbers];
                            nums[c] = e.target.value;
                            set("tableNumbers", nums);
                          }}
                        />
                      </Field>
                    ))}
                  </div>
                </fieldset>
              )}
            </Group>

            <Group title={t.design} hint={t.designHint} icon={ICONS.design}>
              <div className="grid grid-cols-4 gap-1">
                {(Object.keys(DESIGNS) as (keyof typeof DESIGNS)[]).map((d) => (
                  <button
                    key={d}
                    className={`flex flex-col items-center gap-1.5 rounded-lg p-1.5 text-sm transition-colors hover:bg-laguna/25 ${focus}`}
                    onClick={() => update({ ...m, ...DESIGNS[d] })}
                  >
                    <Thumbnail m={{ ...m, ...DESIGNS[d], free: undefined }} k={0.075} />
                    {t.designs[d]}
                  </button>
                ))}
              </div>
            </Group>

            <Group title={t.style} hint={t.styleHint} icon={ICONS.style}>
              <fieldset className="space-y-2">
                <legend className="mb-1 text-sm font-semibold">{t.align}</legend>
                <Segmented
                  name="align"
                  value={m.align}
                  options={[
                    ["center", t.center],
                    ["left", t.left],
                  ]}
                  onChange={(v) => set("align", v)}
                />
              </fieldset>
              <fieldset className="space-y-2">
                <legend className="mb-1 text-sm font-semibold">{t.dishAlign}</legend>
                <Segmented
                  name="dishAlign"
                  value={m.dishAlign}
                  options={[
                    ["left", t.left],
                    ["center", t.center],
                  ]}
                  onChange={(v) => set("dishAlign", v)}
                />
              </fieldset>
              <label className="flex cursor-pointer items-center gap-3">
                <input type="checkbox" className="size-5 accent-mare" checked={m.dots} onChange={(e) => set("dots", e.target.checked)} />
                <span className="font-semibold">{t.dots}</span>
              </label>
              <Field label={`${t.indent}: ${m.indent} mm`}>
                <input type="range" className="w-full accent-mare" min={0} max={30} value={m.indent} onChange={(e) => set("indent", Number(e.target.value))} />
              </Field>
              <fieldset className="space-y-2">
                <legend className="mb-1 text-sm font-semibold">{t.textSize}</legend>
                <SizePicker name="textSize" value={m.textSize} onChange={(v) => set("textSize", v)} />
                <p className="text-sm text-ink/65">{t.textSizeHint(sizeName(t, m.textSize))}</p>
                {overflow && <OverflowWarning />}
              </fieldset>
              <div className="grid grid-cols-2 gap-2">
                <Field label={t.titleFont}>
                  <FontSelect value={m.font} onChange={(v) => set("font", v)} />
                </Field>
                <Field label={t.bodyFont}>
                  <FontSelect value={m.bodyFont} onChange={(v) => set("bodyFont", v)} />
                </Field>
              </div>
              <label className="flex cursor-pointer items-center gap-3">
                <input type="color" className={colorSwatch} value={m.ink} onChange={(e) => set("ink", e.target.value)} />
                <span className="font-semibold">{t.inkColor}</span>
              </label>
              <fieldset className="space-y-2">
                <legend className="mb-1 text-sm font-semibold">{t.frame}</legend>
                <Segmented
                  name="frame"
                  value={m.frame}
                  options={(["none", "line", "double"] as const).map((f) => [f, t.frames[f]])}
                  onChange={(v) => set("frame", v)}
                />
                {m.frame !== "none" && (
                  <>
                    <Field label={`${t.frameX}: ${m.frameX} mm`}>
                      <input type="range" className="w-full accent-mare" min={3} max={18} value={m.frameX} onChange={(e) => set("frameX", Number(e.target.value))} />
                    </Field>
                    <Field label={`${t.frameY}: ${m.frameY} mm`}>
                      <input type="range" className="w-full accent-mare" min={-4} max={30} value={m.frameY} onChange={(e) => set("frameY", Number(e.target.value))} />
                    </Field>
                  </>
                )}
              </fieldset>
              <label className="flex cursor-pointer items-center gap-3">
                <input type="checkbox" className="size-5 accent-mare" checked={m.tiles} onChange={(e) => set("tiles", e.target.checked)} />
                <span className="font-semibold">{t.tiles}</span>
              </label>
              <fieldset>
                <legend className="mb-1 text-sm font-semibold">{t.accent}</legend>
                <div className="flex flex-wrap items-start gap-1">
                  {PALETTE.map((hex, i) => {
                    const on = m.accent.toLowerCase() === hex.toLowerCase();
                    return (
                      <button key={hex} className={`flex flex-col items-center gap-1 rounded-lg p-1 text-sm ${focus}`} aria-pressed={on} onClick={() => set("accent", hex)}>
                        <span className={`block size-11 rounded-full ring-offset-2 ${on ? "ring-2 ring-ink" : "ring-1 ring-ink/15"}`} style={{ background: hex }} />
                        <span className={on ? "font-semibold" : ""}>{t.palette[i]}</span>
                      </button>
                    );
                  })}
                  <label className="flex cursor-pointer flex-col items-center gap-1 p-1 text-sm">
                    <input type="color" className={colorSwatch} value={m.accent} onChange={(e) => set("accent", e.target.value)} />
                    {t.other}
                  </label>
                </div>
              </fieldset>
            </Group>

            <Group title={t.images} hint={t.imagesHint} icon={ICONS.image}>
              {m.stickers.map((s, i) => (
                <div key={i} className="flex gap-3 rounded-lg border border-laguna p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.src} alt="" className="size-16 shrink-0 rounded-lg bg-laguna/15 object-contain" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{t.imageN(i + 1)}</span>
                      <button className={iconBtn} aria-label={`${t.remove} ${t.imageN(i + 1)}`} onClick={() => removeSticker(i)}>
                        <Icon d={ICONS.trash} />
                      </button>
                    </div>
                    {/* En escritorio se mueve y redimensiona arrastrando en la vista previa */}
                    {!desktop &&
                      (
                      [
                        ["w", t.size, 10, 150],
                        ["x", t.posX, -20, 200],
                        ["y", t.posY, -20, 290],
                      ] as const
                    ).map(([f, label, min, max]) => (
                      <label key={f} className="flex items-center gap-2 text-sm">
                        <span className="w-24 shrink-0">{label}</span>
                        <input type="range" className="min-w-0 flex-1 accent-mare" min={min} max={max} value={s[f]} onChange={(e) => setSticker(i, { [f]: Number(e.target.value) })} />
                      </label>
                    ))}
                  </div>
                </div>
              ))}
              <label className={secondary}>
                <Icon d={ICONS.plus} className="size-4" />
                {t.addImage}
                <input
                  type="file"
                  accept="image/png,image/webp,image/svg+xml"
                  className="sr-only"
                  onChange={(e) => {
                    // PNG: conserva la transparencia
                    readImage(e.target.files?.[0], 800, "image/png", addSticker);
                    e.target.value = "";
                  }}
                />
              </label>
              <ImageSearch onPick={(img) => readImage(img, 800, "image/png", addSticker)} />
            </Group>
            </div>
            </SideCtx>
            </aside>

            <main
              data-scroll="preview"
              className={`${tab === "preview" ? "flex" : "hidden"} flex-1 flex-col gap-5 canvas px-4 pb-6 md:flex md:overflow-auto md:px-6 ${placing ? "cursor-crosshair" : ""}`}
              onPointerDown={(e) => {
                if (!desktop) return;
                const el = e.target as Element;
                const page = placing ? el.closest<HTMLElement>("[data-page]") : null;
                if (page && !el.closest("[data-toolbar]")) {
                  e.preventDefault();
                  const [x0, y0] = [e.clientX, e.clientY];
                  const move = (ev: PointerEvent) => setRub([x0, y0, ev.clientX, ev.clientY]);
                  const up = (ev: PointerEvent) => {
                    removeEventListener("pointermove", move);
                    removeEventListener("pointerup", up);
                    setRub(null);
                    addText(page, [x0, y0, ev.clientX, ev.clientY]);
                  };
                  addEventListener("pointermove", move);
                  addEventListener("pointerup", up);
                } else if (!el.closest("[data-k],[data-toolbar]")) setSel(null);
              }}
            >
              {rub && (
                <div
                  className="pointer-events-none fixed z-50 border border-dashed border-mare bg-mare/10"
                  style={{ left: Math.min(rub[0], rub[2]), top: Math.min(rub[1], rub[3]), width: Math.abs(rub[2] - rub[0]), height: Math.abs(rub[3] - rub[1]) }}
                />
              )}
              {/* Una sola barra fija: formato, zoom y retoque del elemento seleccionado; el resto es hoja */}
              <div data-toolbar className="sticky top-0 z-10 -mx-4 flex min-h-14 flex-wrap items-center gap-x-3 gap-y-2 border-b border-laguna/60 bg-surface px-4 py-2 md:-mx-6 md:px-6">
                <LayoutPicker value={layout} onChange={setLayout} />
                <PaperPicker value={paper} onChange={setPaper} layout={layout} />
                {desktop && (
                  <button
                    className={`${iconBtn} md:size-9 ${placing ? "bg-mare text-white hover:bg-mare" : ""}`}
                    aria-label={t.textTool}
                    title={t.textTool}
                    aria-pressed={placing}
                    onClick={() => setPlacing(!placing)}
                  >
                    <Icon d={ICONS.text} />
                  </button>
                )}
                {desktop && (
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3 border-l border-laguna/60 pl-3">
                  {!sel || (sel.startsWith("img") && !m.stickers[selSticker]) ? (
                    <p className="truncate text-sm text-ink/60">{t.dragHint}</p>
                  ) : (
                    <>
                      <span className="text-xs text-ink/60">{elName(sel)}</span>
                      {selSticker >= 0 ? (
                        <>
                          <p className="truncate text-xs text-ink/50">{t.imageHint}</p>
                          <button className={iconBtn} aria-label={t.remove} title={t.remove} onClick={() => removeSticker(selSticker)}>
                            <Icon d={ICONS.trash} className="size-4" />
                          </button>
                        </>
                      ) : (
                        <div className="flex items-center gap-1 rounded-lg bg-laguna/20 p-0.5">
                          <FontSelect
                            label={t.font}
                            className={`h-8 w-36 rounded-md bg-surface px-2 text-sm ${focus}`}
                            value={selLook.font ?? (/(^|-)(name|subtitle|s\d+)$/.test(sel) ? m.font : m.bodyFont)}
                            onChange={(v) => setLook(sel, { font: v })}
                          />
                          {txtSize && <PtSize key={txt.k} value={txtSize} onChange={setTxtSize} label={t.fontSize} />}
                          {!/(^|-)(logo|table)$/.test(sel) && (
                            <div role="group" aria-label={t.textAlign} className="flex">
                              {(
                                [
                                  ["left", t.left, ICONS.alignLeft],
                                  ["center", t.center, ICONS.alignCenter],
                                  ["right", t.right, ICONS.alignRight],
                                ] as const
                              ).map(([a, label, icon]) => (
                                <button
                                  key={a}
                                  className={`grid size-8 place-items-center rounded-md transition-colors ${focus} ${selAlign === a ? "bg-surface text-ink shadow-sm" : "text-ink/60 hover:text-ink"}`}
                                  aria-label={label}
                                  title={label}
                                  aria-pressed={selAlign === a}
                                  onClick={() => setLook(sel, { align: a })}
                                >
                                  <Icon d={icon} className="size-4" />
                                </button>
                              ))}
                            </div>
                          )}
                          <div role="group" aria-label={t.textStyle} className="flex">
                            {(
                              [
                                ["bold", t.bold, "B", "font-bold"],
                                ["italic", t.italic, "I", "italic"],
                                ["underline", t.underline, "U", "underline"],
                              ] as const
                            ).map(([f, label, ch, cls]) => (
                              <button
                                key={f}
                                className={`grid size-8 place-items-center rounded-md text-sm transition-colors ${cls} ${focus} ${selLook[f] ? "bg-surface text-ink shadow-sm" : "text-ink/60 hover:text-ink"}`}
                                aria-label={label}
                                title={label}
                                aria-pressed={!!selLook[f]}
                                onClick={() => setLook(sel, { [f]: !selLook[f] })}
                              >
                                {ch}
                              </button>
                            ))}
                          </div>
                          <input
                            type="color"
                            aria-label={t.color}
                            title={t.color}
                            className="mx-1 size-6 cursor-pointer appearance-none rounded-full border-0 bg-transparent p-0 ring-1 ring-ink/20 [&::-moz-color-swatch]:rounded-full [&::-moz-color-swatch]:border-0 [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0"
                            value={selLook.color ?? m.ink}
                            onChange={(e) => setLook(sel, { color: e.target.value })}
                          />
                          <button className={`${iconBtn} md:size-8`} aria-label={t.reset} title={t.reset} onClick={() => resetLook(sel)}>
                            <Icon d={ICONS.reset} className="size-4" />
                          </button>
                          <button className={`${iconBtn} md:size-8`} aria-label={t.remove} title={t.remove} onClick={() => removeEl(sel)}>
                            <Icon d={ICONS.trash} className="size-4" />
                          </button>
                        </div>
                      )}
                      <button className={`${iconBtn} ml-auto`} aria-label={t.close} onClick={() => setSel(null)}>
                        <Icon d={ICONS.close} />
                      </button>
                    </>
                  )}
                </div>
                )}
              </div>
              {free ? (
                <div className="flex flex-wrap items-center gap-2 rounded-xl bg-laguna/25 px-4 py-3 text-sm">
                  <p className="min-w-0 flex-1">{t.freeDesign}</p>
                  <Link href="/canvas" className={`rounded-lg bg-surface px-3 py-1.5 font-semibold ring-1 ring-laguna hover:bg-laguna/30 ${focus}`}>{t.openFree}</Link>
                  <button className={`rounded-lg px-3 py-1.5 font-semibold hover:bg-laguna/40 ${focus}`} onClick={async () => (await askConfirm({ message: t.useTemplateAsk, danger: true })) && update({ ...m, free: undefined })}>{t.useTemplate}</button>
                </div>
              ) : (
                overflow && <OverflowWarning />
              )}

              <ZoomControl value={zoom} onChange={setZoom} />
              <EditCtx value={edit}>
                {pages.map((p, i) => (
                  <Preview key={i} layout={layout} paper={paper} scale={zoom}>
                    <Sheet layout={layout} paper={paper} page={p} />
                  </Preview>
                ))}
              </EditCtx>
            </main>
          </div>
        )}

        {/* Barra de pestañas en móvil, como en iOS: zona del pulgar y safe area del iPhone */}
        <nav
          aria-label={t.sections}
          className="fixed inset-x-0 bottom-0 grid grid-cols-4 border-t border-laguna/60 bg-surface/95 px-1 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden"
        >
          {tabs.map((x) => (
            <button
              key={x.id}
              aria-current={tab === x.id ? "page" : undefined}
              className={`flex flex-col items-center gap-0.5 rounded-lg py-1 text-xs ${focus} ${tab === x.id ? "font-semibold" : "text-ink/65"}`}
              onClick={() => go(x.id)}
            >
              <span className={`grid h-7 w-12 place-items-center rounded-full transition-colors ${tab === x.id ? "bg-laguna/50" : ""}`}>
                <Icon d={x.icon} />
              </span>
              {x.label}
            </button>
          ))}
          <button className={`flex flex-col items-center gap-0.5 rounded-lg py-1 text-xs font-semibold ${focus}`} onClick={() => window.print()}>
            <span className="grid h-7 w-12 place-items-center rounded-full bg-brand text-white">
              <Icon d={ICONS.print} />
            </span>
            {t.print}
          </button>
        </nav>
      </div>

      <InstallPrompt />

      <div ref={measure} aria-hidden className="pointer-events-none invisible fixed top-0 left-[-10000px] print:hidden" style={pageSize(layout)}>
        <ContentPage m={m} />
      </div>

      <div className="hidden [print-color-adjust:exact] print:block">
        {pages.map((p, i) => (
          <div key={i} className="break-after-page">
            <Sheet layout={layout} paper={paper} page={p} />
          </div>
        ))}
      </div>
    </LangCtx>
  );
}
