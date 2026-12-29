"use client";

import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { createPortal, flushSync } from "react-dom";
import { Group, Layer, Line, Rect, Shape as KShape, Stage, Text, Transformer } from "react-konva";
import type Konva from "konva";

/* Fase 1: lienzo con papel A2–A5, elementos básicos y transformador.
   Fase 2: panel de propiedades completo y panel de capas (orden, ocultar, bloquear, duplicar).
   Todas las medidas del modelo están en mm; el Stage se escala para mostrarlas. */

import { common, Copies, COPIES, COPY_NAMES, El, FONTS, FontKey, fontFamily, type FreeDoc, type Link as MenuLink, fontStyleOf, fillGrad, type Fade, type FadeDir, fadeLine, Grad, gradEnd, gradPoints, TRANSPARENT, LEGACY_WHITE, newText, PALETTE, PAPER_WHITE, PAPERS, Paper, type Mark, BASES, basePaper, isCustom, isDigital, isLandscape, isMinuta, paperOf, CUSTOM_MIN, CUSTOM_MAX, isSquare, paperName, pxSize, rotated, SHAPES, ShapeKind, sheetFor, strokeGrad, tilePattern, tileScale, uid } from "./model";
import { designs, parts, type Design, type Part } from "./archive";
import { readClip, writeClip } from "./clipboard";
import { adaptPages, fitPage, pageKind, type MenuTemplates } from "./fit";
import { askConfirm } from "../confirmDialog";
import { menuToPages, readSavedMenu } from "./menuTemplate";
import { Block, Brand, chip, chipOn, focus, ColorRow, GradientControls, Icon, ICONS, iconBtn, input, MoreHead, Num, NumInput, PanelHead, primary, Range, secondary, Seg, ShapeIcon, Switch } from "./ui";
import { ArchiveIcon, FilesIcon, GridFourIcon, ImageIcon, LayoutIcon, NotebookIcon, LineSegmentIcon, PaintBrushIcon, QrCodeIcon, RectangleIcon, ShapesIcon, SparkleIcon, StackIcon, TextTIcon, type Icon as PhosphorIcon } from "@phosphor-icons/react";
import { Tip } from "./Tip";
import { applyLast, loadLast, remember, saveLast, type Last } from "./lastUsed";
import { okQr, type Qr, qrReadable } from "./qr";
import { colorsOf, isVector, okTint, recolor, tinted } from "./imageColor";
import { ImageTint, Swatches } from "./ImageColors";
import { DECO_CATEGORIES } from "./decoLibrary";
import { LIBRARY_CATS } from "./library/templates";
import { QrMaker } from "./QrMaker";
import { TemplateLibrary } from "./TemplateLibrary";
import { buildTemplate, cleanMenu } from "./templateBuild";
import { defaultSpec, parseSpec } from "./templateSpec";
import { useGlow } from "./glow";
import type { Lang } from "../i18n";
import { LANG_KEY, loadLang, makeTr, type Tr } from "./i18n";
import { BottomBar, BottomSheet, useNarrow } from "./Mobile";
import { clampMargin, cutOf, fitSheet, readPrintPrefs, savePrintPrefs, type PrintPrefs } from "./printFit";
import { ImageSearch } from "./ImageSearch";
import { DecoCategories, DecoLibrary, type DecoPick } from "./DecoLibrary";
import { MAX_PAGES, readPdf, type PdfError } from "./pdfLoad";
import { okLink, pullLinks, pushLinks } from "./menuLink";
import { formatPrice } from "../price";
import { FreeSvg } from "./FreeSvg";
import { ColorButton, ColorDocContext } from "./ColorPicker";
import { NotesDock, okNotes, type Note } from "./Notes";
import "./RichTextNode";
import { RichEditor, type RichHandle, type Sel } from "./RichEditor";
import { applyMark, hasMarks, MARK_KEYS, runsOf, scaleMarks, stripMarks, styleAt, type RunStyle } from "./richText";
// Texto con fragmentos de otro estilo (RichTextNode.ts): un Konva.Text con el atributo `runs`
const RichTextC = "RichText" as unknown as React.ComponentType<React.ComponentProps<typeof Text> & { runs?: unknown; fontsTick?: number }>;

/* Dibujar formas arrastrando: cada herramienta sabe construir su elemento a partir de una geometría (caja, o línea con ángulo).
   Geo: x/y = esquina superior izquierda (o inicio de la línea), w/h = caja (o w = largo de la línea), angle en grados (solo líneas). */
type Geo = { x: number; y: number; w: number; h: number; angle: number };
type Drag = { x0: number; y0: number; x1: number; y1: number; shift: boolean };
type DrawTool = { id: string; line?: boolean; square?: boolean; def: [number, number]; make: (g: Geo, id: string) => El };
function drawTool(id: string): DrawTool {
  const at = (g: Geo, i: string) => ({ id: i, x: g.x, y: g.y, ...common });
  if (id === "rect") return { id, def: [60, 30], make: (g, i) => ({ ...at(g, i), type: "rect", width: g.w, height: g.h, fill: PALETTE[2].hex, radius: 0 }) };
  if (id === "circle") return { id, square: true, def: [40, 40], make: (g, i) => ({ ...at(g, i), type: "rect", width: g.w, height: g.h, fill: PALETTE[2].hex, radius: g.w / 2 }) };
  if (id === "line" || id === "dotted") return { id, line: true, def: [80, 0], make: (g, i) => ({ ...at(g, i), rotation: g.angle, type: "line", width: g.w, height: 1, fill: PALETTE[0].hex, thickness: id === "line" ? 0.6 : 0.8, dash: id === "dotted" }) };
  const kind = id as ShapeKind;
  const stroke = SHAPES[kind].stroke; // los objetos (iconos de línea) se dibujan siempre proporcionados
  return { id, square: stroke, def: stroke ? [30, 30] : [40, 40], make: (g, i) => ({ ...at(g, i), type: "shape", kind, width: g.w, height: g.h, fill: stroke ? PALETTE[0].hex : PALETTE[2].hex }) };
}
function geoOf(t: DrawTool, d: Drag): Geo {
  if (t.line) {
    const [dx, dy] = [d.x1 - d.x0, d.y1 - d.y0];
    const a = (Math.atan2(dy, dx) * 180) / Math.PI;
    return { x: d.x0, y: d.y0, w: Math.max(Math.hypot(dx, dy), 0.1), h: 0, angle: d.shift ? Math.round(a / 15) * 15 : a }; // Mayús: ángulos de 15°
  }
  let w = Math.abs(d.x1 - d.x0);
  let h = Math.abs(d.y1 - d.y0);
  if (t.square || d.shift) w = h = Math.max(w, h);
  return { x: d.x1 >= d.x0 ? d.x0 : d.x0 - w, y: d.y1 >= d.y0 ? d.y0 : d.y0 - h, w, h, angle: 0 };
}

const ALL_ANCHORS = ["top-left", "top-center", "top-right", "middle-right", "bottom-right", "bottom-center", "bottom-left", "middle-left"];
// En el móvil, menos tiradores y más pequeños para que no tapen el elemento; la zona que se puede tocar es mayor que el dibujo
const PHONE_ANCHORS = ["top-left", "top-right", "bottom-right", "bottom-left"];
const PHONE_TEXT_ANCHORS = ["top-left", "middle-right", "bottom-left"];
const touchAnchor = (a: Konva.Rect) => {
  a.hitStrokeWidth(22);
};

// Iconos Phosphor del raíl, por sección
const RAIL_ICONS: Record<string, PhosphorIcon> = { templates: NotebookIcon, elements: ShapesIcon, text: TextTIcon, images: ImageIcon, qr: QrCodeIcon, ai: SparkleIcon, pages: FilesIcon, sheet: LayoutIcon, layers: StackIcon, archive: ArchiveIcon };

const label = (e: El, tr: Tr) =>
  e.type === "image" && e.qr ? tr("Codice QR") : e.type === "text" ? e.text.split("\n")[0].slice(0, 24) || tr("Testo") : e.type === "shape" ? tr(SHAPES[e.kind].label) : tr({ rect: "Rettangolo", image: "Immagine", tiles: "Maioliche", line: "Linea" }[e.type]);

function useImage(src: string) {
  const [img, setImg] = useState<HTMLImageElement>();
  useEffect(() => {
    const i = new window.Image();
    i.onload = () => setImg(i);
    i.src = src;
  }, [src]);
  return img;
}

// La imagen con el degradado a transparente ya aplicado, a pw × ph píxeles. Se guarda la última de cada imagen:
// mientras no cambien el tamaño ni el degradado, cada repintado la reutiliza
const fadeCache = new WeakMap<HTMLImageElement | HTMLCanvasElement, { key: string; cv: HTMLCanvasElement }>();
function fadedImage(img: HTMLImageElement | HTMLCanvasElement, pw: number, ph: number, f: Fade) {
  const key = `${pw}x${ph}|${f.dir}|${f.from}`;
  const hit = fadeCache.get(img);
  if (hit?.key === key) return hit.cv;
  const cv = hit?.cv ?? document.createElement("canvas");
  cv.width = pw;
  cv.height = ph;
  const g = cv.getContext("2d")!;
  g.clearRect(0, 0, pw, ph);
  g.drawImage(img, 0, 0, pw, ph);
  g.globalCompositeOperation = "destination-in";
  if (f.dir === "radial") {
    g.translate(pw / 2, ph / 2);
    g.scale(pw / 2, ph / 2); // elipse que llega a los cuatro lados
    const gr = g.createRadialGradient(0, 0, f.from, 0, 0, 1);
    gr.addColorStop(0, "#000");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr;
    g.fillRect(-1, -1, 2, 2);
  } else {
    const gr = g.createLinearGradient(...fadeLine(f, pw, ph));
    gr.addColorStop(0, "#000");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, pw, ph);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "source-over";
  fadeCache.set(img, { key, cv });
  return cv;
}

function ImageNode({ el, ...rest }: { el: Extract<El, { type: "image" }> } & Konva.NodeConfig) {
  const img = useImage(el.src);
  return (
    <KShape
      {...rest}
      fill="#000"
      sceneFunc={(ctx, shape) => {
        if (!img) return;
        const pic = el.tint ? tinted(img, el.tint) : img;
        const c = (ctx as unknown as { _context: CanvasRenderingContext2D })._context;
        const [w, h] = [shape.width(), shape.height()];
        const r = Math.max(0, Math.min(el.radius ?? 0, w / 2, h / 2));
        c.save();
        if (r > 0) {
          c.beginPath();
          c.moveTo(r, 0);
          c.arcTo(w, 0, w, h, r);
          c.arcTo(w, h, 0, h, r);
          c.arcTo(0, h, 0, 0, r);
          c.arcTo(0, 0, w, 0, r);
          c.closePath();
          c.clip();
        }
        if (el.fade) {
          // El degradado se aplica en un lienzo aparte (destination-in sobre la capa borraría lo de debajo),
          // a la resolución a la que se dibuja: la de la pantalla o la de la exportación
          const m = c.getTransform();
          const pw = Math.max(1, Math.min(4096, Math.ceil(w * Math.hypot(m.a, m.b))));
          const ph = Math.max(1, Math.min(4096, Math.ceil(h * Math.hypot(m.c, m.d))));
          c.drawImage(fadedImage(pic, pw, ph, el.fade), 0, 0, w, h);
        } else c.drawImage(pic, 0, 0, w, h);
        c.restore();
      }}
      hitFunc={(ctx, shape) => {
        ctx.beginPath();
        ctx.rect(0, 0, shape.width(), shape.height());
        ctx.closePath();
        ctx.fillStrokeShape(shape);
      }}
    />
  );
}

// Forma vectorial: se dibuja con Path2D escalado a width/height, así el transformador la redimensiona como a cualquier otro elemento
function ShapeNode({ el, ...rest }: { el: Extract<El, { type: "shape" }> } & Konva.NodeConfig) {
  const d = SHAPES[el.kind];
  if (!d) return null;
  return (
    <KShape
      {...rest}
      fill={el.fill}
      sceneFunc={(ctx, shape) => {
        const c = (ctx as unknown as { _context: CanvasRenderingContext2D })._context;
        c.save();
        c.scale(shape.width() / d.vb, shape.height() / d.vb);
        const path = new Path2D(d.d);
        let paint: string | CanvasGradient = el.fill;
        if (el.grad) {
          const { start, end } = gradPoints(d.vb, d.vb, el.grad.angle);
          paint = c.createLinearGradient(start.x, start.y, end.x, end.y);
          paint.addColorStop(el.grad.from ?? 0, el.fill);
          paint.addColorStop(1, gradEnd(el.fill, el.grad.to));
        }
        if (d.stroke) {
          c.strokeStyle = paint;
          c.lineWidth = 1.7;
          c.lineCap = "round";
          c.lineJoin = "round";
          c.stroke(path);
        } else if (el.hollow) {
          // Solo borde: el grosor se da en mm, y el trazado está escalado a la caja: se convierte a unidades del trazado.
          // Con color de dentro, primero se rellena con él
          if (el.inner) {
            c.fillStyle = el.inner;
            c.fill(path, "evenodd");
          }
          c.strokeStyle = paint;
          c.lineWidth = Math.max(0.2, (el.borderW ?? 1) / ((shape.width() + shape.height()) / 2 / d.vb));
          c.lineJoin = "round";
          c.stroke(path);
        } else {
          c.fillStyle = paint;
          c.fill(path, "evenodd");
        }
        c.restore();
      }}
      hitFunc={(ctx, shape) => {
        // Hueca y vacía: solo se pulsa el borde (con margen), para poder elegir lo que hay dentro
        if (el.hollow && !el.inner && !d.stroke) {
          const c = (ctx as unknown as { _context: CanvasRenderingContext2D })._context;
          const unit = d.vb / ((shape.width() + shape.height()) / 2); // unidades del trazado por mm
          c.save();
          c.scale(shape.width() / d.vb, shape.height() / d.vb);
          c.strokeStyle = (shape as unknown as { colorKey: string }).colorKey;
          c.lineWidth = Math.max(el.borderW ?? 1, 3) * unit;
          c.lineJoin = "round";
          c.stroke(new Path2D(d.d));
          c.restore();
          return;
        }
        ctx.beginPath();
        ctx.rect(0, 0, shape.width(), shape.height());
        ctx.closePath();
        ctx.fillStrokeShape(shape);
      }}
    />
  );
}

// Dentro de una forma de solo borde: vacía (se ve y se pulsa lo de debajo) o de un color, distinto del del borde
function InnerFill({ value, onChange, tr }: { value?: string; onChange: (c: string | undefined) => void; tr: Tr }) {
  return (
    <div className="mt-3 space-y-3">
      <Seg label={tr("Dentro del bordo")} value={value ? "color" : "empty"} onChange={(v) => onChange(v === "empty" ? undefined : (value ?? PALETTE[3].hex))}
        options={[["empty", tr("Vuoto")], ["color", tr("Colore")]] as const} />
      {value && <ColorRow value={value} onChange={onChange} tr={tr} label={tr("Colore interno")} />}
    </div>
  );
}

// Botones del orden: lo que hace, nombre, atajo e icono
const ORDER = [
  ["front", "Porta in primo piano", "Ctrl+Maiusc+]", "toFront"],
  ["forward", "Porta avanti", "Ctrl+]", "forward"],
  ["backward", "Porta indietro", "Ctrl+[", "backward"],
  ["back", "Porta in fondo", "Ctrl+Maiusc+[", "toBack"],
] as const;

// Menú del clic derecho, en la posición del puntero (sin salirse de la ventana). Se cierra al elegir, al pulsar fuera, con Esc o al desplazarse
// keepFocus (menú de un campo de texto): no se lleva el foco, para que el texto siga con su selección
function ContextMenu({ at, items, onClose, keepFocus }: { at: { x: number; y: number }; items: ({ label: string; hint?: string; icon: string; onClick: () => void; disabled?: boolean; danger?: boolean } | "sep")[]; onClose: () => void; keepFocus?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState(at);
  useLayoutEffect(() => {
    const r = ref.current!.getBoundingClientRect();
    setPos({ x: Math.max(8, Math.min(at.x, window.innerWidth - r.width - 8)), y: Math.max(8, Math.min(at.y, window.innerHeight - r.height - 8)) });
    if (!keepFocus) ref.current!.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
  }, [at, keepFocus]);
  useEffect(() => {
    const down = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && onClose();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const bs = [...ref.current!.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
        const i = bs.indexOf(document.activeElement as HTMLButtonElement);
        bs[(i + (e.key === "ArrowDown" ? 1 : -1) + bs.length) % bs.length]?.focus();
      }
    };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("keydown", key, true);
    window.addEventListener("scroll", onClose, true);
    window.addEventListener("resize", onClose);
    return () => {
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("scroll", onClose, true);
      window.removeEventListener("resize", onClose);
    };
  }, [onClose]);
  return createPortal(
    <div ref={ref} role="menu" data-text-menu={keepFocus ? "" : undefined} style={{ left: pos.x, top: pos.y }} onContextMenu={(e) => e.preventDefault()}
      onMouseDown={(e) => keepFocus && e.preventDefault()}
      className="fixed z-50 w-64 rounded-xl border border-laguna/60 bg-surface p-1 shadow-[0_10px_30px_-10px_rgb(14_26_43/0.35)]">
      {items.map((it, i) =>
        it === "sep" ? <div key={i} role="separator" className="my-1 h-px bg-laguna/60" /> : (
          <button key={i} type="button" role="menuitem" disabled={it.disabled}
            className={`glow glow-soft flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-sm hover:bg-laguna/30 disabled:pointer-events-none disabled:opacity-40 ${focus} ${it.danger ? "text-red-700 dark:text-red-400" : ""}`}
            onClick={() => { it.onClick(); onClose(); }}>
            <Icon d={it.icon} className="size-4 shrink-0" />
            <span className="flex-1">{it.label}</span>
            {it.hint && <span className="text-xs text-ink/50">{it.hint}</span>}
          </button>
        ),
      )}
    </div>,
    document.body,
  );
}

function TilesNode({ el, ...rest }: { el: Extract<El, { type: "tiles" }> } & Konva.NodeConfig) {
  const sc = tileScale(el.k);
  return <Rect {...rest} fillPatternImage={tilePattern(el.fill) as unknown as HTMLImageElement} fillPatternScale={{ x: sc, y: sc }} fillPatternRepeat="repeat" />;
}

/* Fase 15: archivo de diseños con nombre (IndexedDB): guardar, abrir y borrar.
   Fase 14: números de mesa distintos en cada copia del folio.
   Fase 11: varias páginas (copertina incluida al importar), exportadas en un solo PDF.
   Fase 10: zoom (botones, Ctrl+rueda, pellizco) sobre el ajuste al ancho.
   Fase 9: uso en móvil (pestañas Carta/Strumenti, barra inferior, modo selección múltiple táctil, maniglie grandes).
   Fase 6: guías de alineación con imán (Alt las desactiva) y texto con altura automática.
   Fase 4: exportar a PNG y PDF a resolución de impresión, e imprimir.
   Fase 3: guardado automático en localStorage y deshacer/rehacer */
const STORAGE_KEY = "menudo:canvas:v1";
const ZOOM_KEY = "menudo:canvas:zoom"; // último zoom del usuario: se conserva al cambiar de hoja y entre visitas
const readZoom = () => {
  try {
    const v = Number(localStorage.getItem(ZOOM_KEY));
    return v >= 0.5 && v <= 4 ? v : 1;
  } catch {
    return 1;
  }
};
const okGrad = (v: unknown): Grad | undefined => {
  const g = v as { to?: unknown; angle?: unknown; from?: unknown } | null | undefined;
  return g && typeof g.to === "string" && (/^#[0-9a-f]{6}$/i.test(g.to) || g.to === TRANSPARENT) && typeof g.angle === "number" ? { to: g.to, angle: ((g.angle % 360) + 360) % 360, ...(typeof g.from === "number" && g.from > 0 && g.from <= 0.95 ? { from: g.from } : {}) } : undefined;
};
// Lo guardado puede venir de otra versión o estar estropeado: se descartan las formas desconocidas y se limpian los degradados
const cleanPages = (pages: El[][]): El[][] =>
  pages.map((p) =>
    p
      .filter((e) => e && typeof e === "object" && (e.type !== "shape" || e.kind in SHAPES))
      .map((e) => (e.grad ? { ...e, grad: okGrad(e.grad) } : e))
      .map((e) => (e.inner !== undefined && !/^#[0-9a-f]{6}$/i.test(e.inner) ? { ...e, inner: undefined } : e))
      .map((e) => (e.type === "image" && (e.qr || e.tint) ? { ...e, qr: okQr(e.qr), tint: okTint(e.tint) } : e))
      .map((e) => (e.type === "text" && e.link ? { ...e, link: okLink(e.link) } : e))
      .map((e) => (e.type === "text" && e.marks ? { ...e, marks: okMarks(e.marks) } : e)),
  );
// Partes del texto con otro estilo: se descartan las dañadas (rango inválido) y las letras que ya no existen
const okMarks = (v: unknown): Mark[] | undefined => {
  if (!Array.isArray(v)) return undefined;
  const out = v
    .filter((m) => m && Number.isInteger(m.a) && Number.isInteger(m.b) && m.b > m.a)
    .map((m) => (m.fontFamily && !FONTS.some((f) => f.key === m.fontFamily) ? { ...m, fontFamily: undefined } : m) as Mark);
  return out.length ? out : undefined;
};
// El blanco roto de una versión intermedia vuelve a ser «blanco» (se muestra suavizado solo en modo oscuro)
const okBg = (v: unknown) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? (v.toLowerCase() === LEGACY_WHITE ? PAPER_WHITE : v) : PAPER_WHITE);
const MAX_HISTORY = 100;
const THEME_KEY = "menudo:theme"; // el mismo que el editor principal
type History = { past: El[][][]; pages: El[][]; future: El[][][] }; // cada paso del historial guarda todas las páginas
// El título de arranque ocupa el ancho de la página menos márgenes (170 mm en A4; en una minuta de 95 mm, 75)
const starter = (w = 210, h = 297): El[] => {
  const pad = Math.min(20, w * 0.1);
  return [newText({ x: pad, y: Math.min(20, h * 0.2), width: w - 2 * pad, height: Math.min(20, h * 0.3), text: "Menù", fontSize: Math.min(14, h * 0.2), fontFamily: "display" })];
};
const isStarter = (pages: El[][]) => pages.length === 1 && pages[0].length === 1 && pages[0][0].type === "text" && pages[0][0].text === "Menù";

// Carta del editor normal tal cual está guardada (todos sus campos), para sincronizar los textos enlazados
const MENU_KEY = "menudo:menu";
const readMenuRaw = (): Record<string, unknown> | null => {
  try {
    const m = JSON.parse(localStorage.getItem(MENU_KEY) ?? "null");
    return m && typeof m === "object" && !Array.isArray(m) ? m : null;
  } catch {
    return null;
  }
};

// Al abrir: lo que cambió en el editor normal llega a los textos enlazados
function load() {
  const l = loadSaved();
  // docId: identifica este documento; la carta del editor normal guarda con él el diseño que dibuja (Menu.free)
  let docId = "";
  let title = ""; // título del proyecto: lo pone el usuario en la cabecera; la página principal lo muestra
  let archId: string | null = null; // su entrada en el archivo, si ya se guardó o se abrió desde allí
  let notes: Note[] = []; // notas del proyecto (panel de abajo a la derecha)
  try {
    const r = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (typeof r?.docId === "string") docId = r.docId;
    if (typeof r?.title === "string") title = r.title.slice(0, 80);
    if (typeof r?.archId === "string") archId = r.archId;
    notes = okNotes(r?.notes);
  } catch {}
  return { ...l, docId: docId || uid(), title, archId, notes, pages: pullLinks(l.pages, readMenuRaw(), formatPrice) };
}
const menuFreeOf = (m: Record<string, unknown> | null) => {
  const f = m?.free as FreeDoc | undefined;
  return f && typeof f.docId === "string" && f.paper in PAPERS && Array.isArray(f.pages) && f.pages.every(Array.isArray) ? f : null;
};
function loadSaved(): { paper: Paper; copies: Copies; pages: El[][]; tables: string[]; bg: string; bgGrad?: Grad } {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    const copies = COPIES.includes(raw?.copies) ? raw.copies : 1;
    const bg = okBg(raw?.bg);
    const bgGrad = okGrad(raw?.bgGrad);
    const tables: string[] = Array.isArray(raw?.tables) ? raw.tables.map((x: unknown) => (x == null ? "" : String(x))) : [];
    if (raw && raw.paper in PAPERS) {
      if (Array.isArray(raw.pages) && raw.pages.length && raw.pages.every(Array.isArray)) return { paper: raw.paper, copies, pages: cleanPages(raw.pages), tables, bg, bgGrad };
      if (Array.isArray(raw.els)) return { paper: raw.paper, copies, pages: cleanPages([raw.els]), tables, bg, bgGrad }; // formato de las fases 3-10: una sola página
    }
  } catch {}
  return { paper: "A4", copies: 1, pages: [starter()], tables: [], bg: PAPER_WHITE };
}

// Reduce la foto: las del móvil pesan varios MB y no caben en localStorage
function shrink(src: string, maxPx: number, png: boolean): Promise<{ src: string; w: number; h: number }> {
  return new Promise((done) => {
    const i = new window.Image();
    i.onload = () => {
      const k = Math.min(1, maxPx / Math.max(i.width, i.height));
      const c = document.createElement("canvas");
      c.width = Math.round(i.width * k);
      c.height = Math.round(i.height * k);
      c.getContext("2d")!.drawImage(i, 0, 0, c.width, c.height);
      done({ src: c.toDataURL(png ? "image/png" : "image/jpeg", 0.85), w: i.width, h: i.height });
    };
    i.src = src;
  });
}

const DPI = 300;
// Al imprimir basta con menos: en papel apenas se nota y la impresora recibe la mitad de datos
// (con 300 ppp algunas impresoras PCL 6 se quedaban sin memoria: «PCL XL error · JPEG · MissingData»)
const PRINT_DPI = 200;
// Altura de cada franja en que se parte la hoja al imprimir: la impresora lee varias imágenes pequeñas en vez de una enorme
const PRINT_BAND = 512;
type Band = { src: string; top: number; height: number }; // top y height en fracción de la hoja (0-1)

// Parte la imagen de la hoja en franjas horizontales. Cada una se alarga 1 px por debajo y la
// siguiente la tapa, para que al imprimir no aparezcan rayas blancas entre ellas
async function toBands(url: string): Promise<Band[]> {
  const im = new window.Image();
  im.src = url;
  await im.decode();
  const W = im.naturalWidth, H = im.naturalHeight;
  const out: Band[] = [];
  for (let y = 0; y < H; y += PRINT_BAND) {
    const bh = Math.min(PRINT_BAND + 1, H - y);
    const c = document.createElement("canvas");
    c.width = W;
    c.height = bh;
    c.getContext("2d")!.drawImage(im, 0, y, W, bh, 0, 0, W, bh);
    out.push({ src: c.toDataURL("image/png"), top: y / H, height: bh / H });
  }
  return out;
}
const MAX_PIXELS = 16_000_000; // por encima, iOS Safari y otros navegadores móviles se quedan sin memoria de canvas
const MM_PER_INCH = 25.4;

// Nombre del dato de la carta al que está enlazado un texto
function linkLabel(l: MenuLink, tr: Tr): string {
  const n = (k?: number) => (k ?? 0) + 1;
  switch (l.f) {
    case "sec": return `${tr("Sezione")} ${n(l.s)}`;
    case "item": return `${tr("Sezione")} ${n(l.s)} · ${tr("Piatto")} ${n(l.i)}`;
    case "desc": return `${tr("Sezione")} ${n(l.s)} · ${tr("Piatto")} ${n(l.i)} · ${tr("descrizione")}`;
    case "price": return `${tr("Sezione")} ${n(l.s)} · ${tr("Piatto")} ${n(l.i)} · ${tr("prezzo")}`;
    default: return tr(({ name: "Nome del locale", subtitle: "Sottotitolo", address: "Indirizzo", phone: "Telefono", email: "Email", web: "Sito web", totalLabel: "Etichetta del prezzo", totalPrice: "Prezzo a persona", totalNote: "Nota del prezzo" } as const)[l.f]);
  }
}

// Lista de letras (cada nombre con su letra), para un elemento y para varios
// onPreview: la letra bajo el ratón (o con el foco), para verla en el texto antes de elegirla; null al salir
function FontList({ value, onPick, onPreview, tr }: { value: string; onPick: (k: FontKey) => void; onPreview?: (k: FontKey | null) => void; tr: Tr }) {
  return (
    <div role="radiogroup" aria-label={tr("Carattere")} className="max-h-52 space-y-0.5 overflow-y-auto rounded-lg border border-laguna p-1"
      onMouseLeave={() => onPreview?.(null)} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && onPreview?.(null)}>
      {FONTS.map((f) => (
        <button key={f.key} type="button" role="radio" aria-checked={value === f.key}
          className={`glow glow-soft flex w-full items-center rounded-md px-3 py-1.5 text-left text-lg hover:bg-laguna/30 ${focus} ${value === f.key ? "bg-laguna/40 font-semibold" : ""}`}
          style={{ fontFamily: `var(${f.cssVar}), ${f.fallback}` }} onClick={() => onPick(f.key)}
          onMouseEnter={() => onPreview?.(f.key)} onFocus={() => onPreview?.(f.key)}>
          {f.label}
        </button>
      ))}
    </div>
  );
}

// Dibujo del folio que se imprimirá: la hoja y, dentro, cada copia con su proporción real (así se ve qué minuta sale y cuántas).
// px: lado mayor del dibujo. Toma el color del texto (en la pastilla elegida, blanco)
function SheetIcon({ paper, copies, px = 26 }: { paper: Paper; copies: Copies; px?: number }) {
  const sh = sheetFor(paper, copies) ?? sheetFor(paper, 1)!;
  const n = sheetFor(paper, copies) ? copies : 1;
  const { w, h } = PAPERS[paper];
  const s = px / Math.max(sh.w, sh.h);
  const line = Math.max(sh.w, sh.h) / 34;
  const gap = line * 0.9; // separación entre copias, para que se distingan
  return (
    <svg aria-hidden viewBox={`0 0 ${sh.w} ${sh.h}`} width={sh.w * s} height={sh.h * s} className="shrink-0 overflow-visible">
      <rect x={line / 2} y={line / 2} width={sh.w - line} height={sh.h - line} rx={line * 1.5} fill="none" stroke="currentColor" strokeOpacity={0.55} strokeWidth={line} />
      {Array.from({ length: n }, (_, i) => {
        const [q, r] = [i % sh.cols, Math.floor(i / sh.cols)];
        return <rect key={i} x={sh.ox + q * w + gap} y={sh.oy + r * h + gap} width={w - 2 * gap} height={h - 2 * gap} rx={line} fill="currentColor" fillOpacity={0.45} />;
      })}
    </svg>
  );
}
// Medida libre: se escribe y se aplica con el botón o Intro (no en cada tecla: al teclear «130» pasaría por 1 y 13 mm)
function CustomSize({ paper, onPick, tr }: { paper: Paper; onPick: (p: Paper) => void; tr: Tr }) {
  const [wText, setW] = useState(() => String(Math.round(PAPERS[paper].w * 10) / 10));
  const [hText, setH] = useState(() => String(Math.round(PAPERS[paper].h * 10) / 10));
  const num = (s: string) => (s.trim() ? Number(s.replace(",", ".")) : NaN);
  const next = paperOf(num(wText), num(hText));
  const apply = () => next && onPick(next);
  const field = (label: string, value: string, set: (v: string) => void) => (
    <label className="min-w-0 flex-1 text-[13px] font-semibold">
      {label}
      <input type="text" inputMode="decimal" className={`${input} mt-1 text-center tabular-nums`} value={value} maxLength={6} aria-invalid={!next}
        onChange={(e) => set(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          apply();
        }} />
    </label>
  );
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold">{tr("Misura personalizzata")}</legend>
      <div className="flex items-end gap-2">
        {field(tr("Larghezza (mm)"), wText, setW)}
        <span aria-hidden className="pb-2.5 text-ink/50">×</span>
        {field(tr("Altezza (mm)"), hText, setH)}
      </div>
      <button type="button" className={`${secondary} mt-2 w-full justify-center`} disabled={!next || next === paper} onClick={apply}>{tr("Applica")}</button>
      <p className={`mt-2 text-sm ${next ? "text-ink/65" : "text-red-600"}`}>
        {next ? (isCustom(paper) ? tr("In stampa scegli la stessa misura di carta e la scala 100 %.") : tr("Per cartoncini, biglietti ed etichette: 10 mm = 1 cm.")) : `${tr("Ogni lato, in mm:")} ${CUSTOM_MIN}–${CUSTOM_MAX}.`}
      </p>
    </fieldset>
  );
}
// Tamaño del dibujo de cada papel A en su pastilla: más grande cuanto mayor es el papel
const PAPER_PX: Partial<Record<string, number>> = { A6: 13, A5: 15, A4: 18, A3: 22, A2: 26 };
// Formatos digitales: tamaño del dibujo de su pastilla
const DIGITAL_PX: Partial<Record<string, number>> = { IG1: 18, IG45: 20, IGS: 24, TV: 26 };
// Nombre de cada copia en el folio (para los números de mesa): con 2 copias una encima de otra, arriba y abajo
const copyNames = (copies: Copies, rows: number) => (copies === 2 && rows === 2 ? ["In alto", "In basso"] : COPY_NAMES[copies]);

// Un cambio de estilo para toda la caja de texto (negrita, color, letra…) vale para todo su texto: los fragmentos que
// tenían ese estilo propio lo pierden. El tamaño, en cambio, se reparte en proporción (lo grande sigue más grande)
function merged(x: El, p: Partial<El>): El {
  if (x.type !== "text" || !x.marks || "marks" in p) return { ...x, ...p } as El;
  const keys = MARK_KEYS.filter((k) => k in p && k !== "fontSize");
  const tp = p as Partial<Extract<El, { type: "text" }>>;
  let marks = stripMarks(x.marks, keys);
  if (tp.fontSize !== undefined && tp.fontSize !== x.fontSize) marks = scaleMarks(marks, tp.fontSize / x.fontSize);
  return { ...x, ...p, marks } as El;
}

export default function CanvasEditor() {
  const [init] = useState(load);
  const [lang, setLang] = useState<Lang>(loadLang); // el mismo idioma que el editor principal (menudo:lang)
  const tr = makeTr(lang);
  const changeLang = (l: Lang) => {
    setLang(l);
    try {
      localStorage.setItem(LANG_KEY, l);
    } catch {}
  };
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  // Plantilla con IA: se pide al servidor una especificación y se coloca como página nueva; si la IA no responde, plantilla estándar
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiMsg, setAiMsg] = useState("");
  const createTemplate = async () => {
    const q = aiPrompt.trim();
    if (isMinuta(paper) || isDigital(paper) || isLandscape(paper)) return setAiMsg(tr("I modelli IA sono per i fogli A in verticale: per gli altri formati importa il menù o disegna a mano."));
    if (q.length < 3) return setAiMsg(tr("Scrivi almeno qualche parola."));
    setAiBusy(true);
    setAiMsg("");
    try {
      const menu = cleanMenu(readSavedMenu()); // el menú guardado puede estar dañado: solo se usa lo que tiene la forma esperada
      const fallback = () => defaultSpec(q, menu?.name?.trim() || tr("Menù"), menu?.subtitle.trim() || "");
      let spec = fallback();
      let note = "";
      try {
        const r = await fetch("/api/template", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt: q, lang, context: menu ? { name: menu.name, sections: menu.sections.map((x) => x.title) } : undefined }),
        });
        const d = await r.json().catch(() => ({}));
        if (r.ok && d.spec) spec = parseSpec(d.spec);
        else note = tr(d.error === "nokey" ? "L'IA non è attiva su questo server: ho usato un modello standard." : d.error === "limit" ? "Hai raggiunto il limite di richieste: ho usato un modello standard. Riprova più tardi." : "L'IA non è disponibile ora: ho usato un modello standard.");
      } catch {
        note = tr("L'IA non è disponibile ora: ho usato un modello standard.");
      }
      const at = hist.pages.length;
      setPages((p) => [...p, buildTemplate(spec, paper, menu, lang)]);
      goPage(at);
      setMobile("");
      setAiMsg(note || tr("Modello aggiunto come nuova pagina."));
    } finally {
      setAiBusy(false); // pase lo que pase, el botón vuelve a estar disponible
    }
  };
  // Plantilla de la biblioteca: ocupa la página si está vacía (o recién empezada); si no, va en una página nueva detrás de la actual
  const addLibrary = (tpl: El[]) => {
    const fresh = tpl.map((e) => ({ ...e, id: uid() }));
    const empty = !els.length || isStarter([els]);
    setPages((p) => (empty ? p.map((x, i) => (i === page ? fresh : x)) : [...p.slice(0, page + 1), fresh, ...p.slice(page + 1)]));
    goPage(empty ? page : page + 1);
    setMobile("");
  };
  const rootRef = useRef<HTMLDivElement>(null);
  useGlow(rootRef); // brillo que sigue al ratón en los elementos .glow
  const [paper, setPaper] = useState<Paper>(init.paper);
  const [wanted, setCopies] = useState<Copies>(init.copies);
  const [tables, setTables] = useState<string[]>(init.tables); // número de mesa de cada copia
  const [bg, setBg] = useState(init.bg); // color de la hoja
  const [bgGrad, setBgGrad] = useState<Grad | undefined>(init.bgGrad); // y su degradado, si lo hay
  const [docId, setDocId] = useState(init.docId);
  const [projTitle, setProjTitle] = useState(init.title);
  const [hasMenu, setHasMenu] = useState(() => !!readSavedMenu()); // carta del editor anterior que aún se puede importar
  // Si el papel elegido no admite esas copias (p. ej. 4 × A3), se vuelve a 1
  const copies: Copies = sheetFor(paper, wanted) ? wanted : 1;
  const sheet = sheetFor(paper, copies)!;
  // Márgenes de la impresora: ajustar la hoja al imprimir, o solo ver en el lienzo qué se cortaría
  const [printPrefs, setPrintPrefs] = useState(readPrintPrefs);
  const changePrint = (p: Partial<PrintPrefs>) => {
    const next = { ...printPrefs, ...p };
    setPrintPrefs(next);
    savePrintPrefs(next);
  };
  const fitPrint = !isDigital(paper) && printPrefs.fit[basePaper(sheet.name)] === true;
  const printBox = fitSheet(sheet, fitPrint ? printPrefs.margin : 0);
  const cut = printPrefs.guide && !fitPrint && !isDigital(paper) ? cutOf(sheet, printPrefs.margin) : null;
  const [hist, setHist] = useState<History>({ past: [], pages: init.pages, future: [] });
  const [pageIdx, setPageIdx] = useState(0);
  const page = Math.min(pageIdx, hist.pages.length - 1); // deshacer puede quitar páginas
  const [saveError, setSaveError] = useState(false);
  const els = hist.pages[page];
  const lastKey = useRef("");
  const lastTime = useRef(0);

  // Cambia los elementos guardando el estado anterior para deshacer. Con `key`, los cambios seguidos
  // sobre lo mismo (escribir, mover un deslizador) se funden en un solo paso.
  const setEls = (f: El[] | ((a: El[]) => El[]), key?: string) => {
    // Solo se llama desde manejadores de eventos, nunca durante el render
    // eslint-disable-next-line react-hooks/purity
    const now = Date.now();
    const merge = !!key && key === lastKey.current && now - lastTime.current < 1000;
    lastKey.current = key ?? "";
    lastTime.current = now;
    const pg = page;
    setHist((h) => {
      const cur = h.pages[pg];
      const next = typeof f === "function" ? f(cur) : f;
      if (next === cur) return h;
      const pages = h.pages.map((p, i) => (i === pg ? next : p));
      return { past: merge ? h.past : [...h.past, h.pages].slice(-MAX_HISTORY), pages, future: [] };
    });
  };
  // Cambios que afectan a la lista de páginas (añadir, duplicar, borrar, mover): un paso de historial
  const setPages = (f: (p: El[][]) => El[][]) => {
    lastKey.current = "";
    setHist((h) => ({ past: [...h.past, h.pages].slice(-MAX_HISTORY), pages: f(h.pages), future: [] }));
  };
  const goPage = (i: number) => {
    setEditing(null);
    setPageIdx(i);
    setSels([]);
  };
  const pageWaiter = useRef<{ i: number; ok: () => void } | null>(null);
  useEffect(() => {
    if (pageWaiter.current?.i === page) {
      pageWaiter.current.ok();
      pageWaiter.current = null;
    }
  }, [page]);
  // Cambiar de papel. Con una minuta se parte de 2 copias por folio (lo habitual) y al salir de ella de 1. El diseño se adapta
  // solo (fit.ts): las páginas que salen de la carta se vuelven a maquetar para ese papel, igual que en el editor simple (también
  // las minutas), con el estilo que se les cambió; lo demás se ajusta por bloques. Es un paso del historial: «Annulla» lo deshace.
  // Si se cambia de papel varias veces seguidas sin tocar nada, cada cambio parte del diseño original (fitBase), no del último
  // ajuste: así no se va acumulando y volver al papel de partida lo deja exactamente como estaba
  const fitBase = useRef<{ paper: Paper; pages: El[][]; result: El[][] } | null>(null);
  const changePaper = (p: Paper) => {
    if (p === paper) return;
    setPaper(p);
    if (isMinuta(p)) setCopies(2);
    else if (isMinuta(paper) || isDigital(p)) setCopies(1);
    if (isStarter(hist.pages)) {
      fitBase.current = null;
      return setPages(() => [starter(PAPERS[p].w, PAPERS[p].h)]);
    }
    const base = fitBase.current && fitBase.current.result === hist.pages ? fitBase.current : { paper, pages: hist.pages, result: hist.pages };
    const apply = (next: El[][]) => {
      fitBase.current = { paper: base.paper, pages: base.pages, result: next };
      setPages(() => next);
    };
    const [from, to] = [PAPERS[base.paper], PAPERS[p]];
    if (base.paper === p) return apply(base.pages); // de vuelta al papel de partida: el diseño tal cual
    if (!base.pages.some((pg) => pageKind(pg))) return apply(base.pages.map((pg) => fitPage(pg, from, to)));
    run(async () => {
      const menu = readSavedMenu();
      let templates: MenuTemplates = null;
      if (menu) {
        const t = await menuToPages(menu, p, tr("Tavolo n.:"));
        templates = { content: t[t.length - 1], cover: t.length > 1 ? t[0] : undefined };
      }
      apply(adaptPages(base.pages, from, to, templates));
    });
  };
  const addPage = () => {
    setPages((p) => [...p.slice(0, page + 1), [], ...p.slice(page + 1)]);
    goPage(page + 1);
  };
  const duplicatePage = () => {
    const groups = new Map<string, string>();
    const copy = hist.pages[page].map((e) => {
      if (e.group && !groups.has(e.group)) groups.set(e.group, uid());
      return { ...e, id: uid(), group: e.group && groups.get(e.group) } as El;
    });
    setPages((p) => [...p.slice(0, page + 1), copy, ...p.slice(page + 1)]);
    goPage(page + 1);
  };
  const deletePage = () => {
    if (hist.pages.length < 2) return;
    setPages((p) => p.filter((_, i) => i !== page));
    goPage(Math.max(0, page - 1));
  };
  const movePage = (d: -1 | 1) => {
    const j = page + d;
    if (j < 0 || j >= hist.pages.length) return;
    setPages((p) => {
      const b = [...p];
      [b[page], b[j]] = [b[j], b[page]];
      return b;
    });
    setPageIdx(j);
  };
  const undo = () => {
    setEditing(null);
    lastKey.current = "";
    setHist((h) => (h.past.length ? { past: h.past.slice(0, -1), pages: h.past[h.past.length - 1], future: [h.pages, ...h.future] } : h));
  };
  const redo = () => {
    setEditing(null);
    lastKey.current = "";
    setHist((h) => (h.future.length ? { past: [...h.past, h.pages], pages: h.future[0], future: h.future.slice(1) } : h));
  };
  const [fontsTick, setFontsReady] = useState(0);
  const [sels, setSels] = useState<string[]>([]);
  const sel = sels.length === 1 ? sels[0] : null; // un solo elemento: se muestra el panel de propiedades
  const setSel = (id: string | null) => setSels(id ? [id] : []);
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
  // Next conserva esta página oculta al navegar (Activity) y al volver no se vuelve a montar: los efectos sí se
  // repiten, así que aquí se traen los cambios hechos en el editor normal y su tema (un fotograma después: es
  // sincronizar con localStorage, no estado derivado). No es un paso de historial.
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setHist((h) => {
        const pages = pullLinks(h.pages, readMenuRaw(), formatPrice);
        return pages === h.pages ? h : { ...h, pages };
      });
      setHasMenu(!!readSavedMenu());
      try {
        setDark(localStorage.getItem(THEME_KEY) === "dark");
      } catch {}
    });
    return () => cancelAnimationFrame(id);
  }, []);
  // Mismo cambio de tema que el editor principal: un círculo que se expande desde el botón
  const toggleTheme = (e: React.MouseEvent<HTMLElement>) => {
    const next = !dark;
    try {
      localStorage.setItem(THEME_KEY, next ? "dark" : "light");
    } catch {}
    const apply = () => {
      flushSync(() => setDark(next));
      document.documentElement.dataset.theme = next ? "dark" : "light";
    };
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return apply();
    const b = e.currentTarget.getBoundingClientRect();
    const [x, y] = [b.left + b.width / 2, b.top + b.height / 2];
    const rad = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(apply).ready.then(() =>
      document.documentElement.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${rad}px at ${x}px ${y}px)`] },
        { duration: 550, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" },
      ),
    );
  };
  const freshText = useRef<string | null>(null); // texto recién creado desde el menú: al abrirlo se selecciona entero
  const [editing, setEditing] = useState<string | null>(null); // texto que se está escribiendo directamente sobre la hoja
  // Mientras se escribe: la parte seleccionada (caracteres [a, b)) y cuántas veces se ha repintado la caja tras dar formato
  const [edSel, setEdSel] = useState<Sel | null>(null);
  const [edVer, setEdVer] = useState({ id: "", n: 0 });
  const [edPend, setEdPend] = useState<RunStyle | null>(null); // formato elegido en el cursor para lo que se escriba
  const richRef = useRef<RichHandle>(null);
  const [sub, setSub] = useState(""); // categoría abierta dentro de «Modelli» o «Elementi»; "" = la portada con todas
  const [panel, setPanel] = useState("elements"); // sección abierta junto al carril de iconos (escritorio); "" = ninguna
  const narrow = useNarrow(); // móvil: barra y panel inferiores en vez de los laterales
  const [mobile, setMobile] = useState(""); // panel inferior abierto en el móvil: una sección, "props" (el elemento) o "" (ninguno)
  const [multi, setMulti] = useState(false); // modo táctil: tocar suma elementos a la selección
  const addedOnTouch = useRef(false);
  const [coarse] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  const [marquee, setMarquee] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const marqueeFrom = useRef<{ x: number; y: number; add: boolean } | null>(null);
  const [fit, setFit] = useState(2); // px por mm que hacen caber la hoja en el ancho
  const [mul, setMul] = useState(readZoom); // zoom del usuario sobre ese ajuste (se recuerda)
  const maxMul = Math.min(4, Math.max(1, 5000 / (PAPERS[paper].w * fit))); // la hoja no pasa de ~5000 px de ancho: más pesa y no aporta
  const zoom = fit * Math.min(mul, maxMul);
  const mulRef = useRef({ mul: 1, max: 1, zoom: 1 });
  // Hueco visible para la hoja (px, sin los paneles). Con un zoom distinto del 100 % se deja medio hueco libre alrededor de la
  // hoja: así el punto que está bajo el ratón puede quedarse quieto también cuando la hoja cabe entera o se zumea junto a un borde
  const [view, setView] = useState({ w: 0, h: 0, mx: 0, mb: 0 });
  const slack = Math.min(mul, maxMul) === 1 ? { x: 0, y: 0 } : { x: Math.round(view.w / 2), y: Math.round(view.h / 2) };
  // Punto de la hoja (en mm) que debe quedarse bajo el dedo/cursor mientras cambia el zoom
  const anchor = useRef<{ cx: number; cy: number; ux: number; uy: number } | null>(null);
  const [guides, setGuides] = useState<{ v: number[]; h: number[] }>({ v: [], h: [] });
  const wrap = useRef<HTMLDivElement>(null);
  const trRef = useRef<Konva.Transformer>(null);
  const layerRef = useRef<Konva.Layer>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const sheetRef = useRef<HTMLDivElement>(null); // la hoja (el lienzo es algo mayor)
  const [busy, setBusy] = useState(false);
  const [exportError, setExportError] = useState("");
  const [printSrcs, setPrintSrcs] = useState<Band[][]>([]);
  const [importMsg, setImportMsg] = useState("");
  const [saved, setSaved] = useState<Design[]>([]);
  const [partList, setPartList] = useState<Part[]>([]); // biblioteca de complementos (global: vale para todos los proyectos)
  const [partName, setPartName] = useState("");
  const [partMsg, setPartMsg] = useState("");
  const [hasClip, setHasClip] = useState(() => readClip().length > 0);
  const pasteN = useRef(0); // cuántas veces seguidas se ha pegado lo mismo: cada pegado se desplaza un poco más
  // Entrada del archivo que corresponde a este proyecto (al guardarlo o abrirlo desde el archivo): guardar otra vez la
  // sustituye sin preguntar; otra con el mismo nombre sí pregunta. savedFlash: «Salvato» un momento en el botón
  const [archId, setArchId] = useState<string | null>(init.archId);
  const [notes, setNotes] = useState<Note[]>(init.notes);
  const [savedFlash, setSavedFlash] = useState(false);
  const [archiveMsg, setArchiveMsg] = useState("");
  const { w, h } = PAPERS[paper];
  // El lienzo sobresale de la hoja para que el recuadro de selección y sus tiradores se vean y se usen también fuera de ella.
  // Nunca más que el sitio que hay hasta el borde: si no, aparecerían barras de desplazamiento
  const pad = {
    x: Math.max(0, Math.min(400, Math.floor(Math.max(slack.x, (view.w - w * zoom) / 2) + view.mx) - 1)),
    y: Math.max(0, Math.min(400, Math.floor(Math.max(slack.y + 24, (view.h - (hist.pages.length > 1 ? 48 : 0) - h * zoom) / 2) + view.mb) - 1)),
  };

  // Las fuentes web se descargan al usarse en el DOM: se piden aquí y se repinta el lienzo al llegar
  // Solo las letras que usa el diseño (hay muchas: las demás bajan al abrir la lista, que muestra cada nombre con su letra)
  const usedFonts = [...new Set(hist.pages.flat().flatMap((e) => (e.type === "text" ? [e.fontFamily, ...(e.marks ?? []).flatMap((m) => (m.fontFamily ? [m.fontFamily] : []))] : [])))].sort().join(",");
  useEffect(() => {
    const keys = usedFonts ? (usedFonts.split(",") as FontKey[]) : [];
    Promise.allSettled(keys.flatMap((k) => ["400", "700", "italic 400", "italic 700"].map((w) => document.fonts.load(`${w} 16px ${fontFamily(k)}`)))).then(() => setFontsReady((n) => n + 1));
  }, [usedFonts]);
  // Y cada vez que llega una fuente (p. ej. al elegirla en la lista), se vuelven a medir los textos
  useEffect(() => {
    const bump = () => setFontsReady((n) => n + 1);
    document.fonts.addEventListener("loadingdone", bump);
    return () => document.fonts.removeEventListener("loadingdone", bump);
  }, []);

  // Ajusta el zoom para que la hoja quepa en el ancho disponible
  useEffect(() => {
    const el = wrap.current!;
    // Escritorio: cabe la hoja entera (ancho y alto); móvil: solo el ancho, la hoja se recorre hacia abajo
    const ro = new ResizeObserver(() => {
      // Medida sin contar las barras de desplazamiento: si no, al aparecer cambiarían el ajuste y la hoja daría un salto
      const cs = getComputedStyle(el);
      const px = (v: string) => parseFloat(v) || 0;
      const vw = el.offsetWidth - px(cs.paddingLeft) - px(cs.paddingRight);
      const vh = el.offsetHeight - px(cs.paddingTop) - px(cs.paddingBottom);
      if (vw <= 0 || vh <= 0) return; // oculto (móvil, otra pestaña)
      const [mx, mb] = [Math.min(px(cs.paddingLeft), px(cs.paddingRight)), px(cs.paddingBottom)];
      setView((v) => (v.w === vw && v.h === vh && v.mx === mx && v.mb === mb ? v : { w: vw, h: vh, mx, mb }));
      const byW = (vw - 32) / w;
      const byH = matchMedia("(min-width: 768px)").matches ? (vh - 72 - (hist.pages.length > 1 ? 68 : 0)) / h : Infinity;
      setFit(Math.max(0.3, Math.min(byW, byH)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [w, h, hist.pages.length]);
  useEffect(() => {
    try {
      localStorage.setItem(ZOOM_KEY, String(mul));
    } catch {}
  }, [mul]);

  // Ctrl+rueda (también el pellizco del trackpad) y pellizco táctil con dos dedos
  useEffect(() => {
    mulRef.current = { mul: Math.min(mul, maxMul), max: maxMul, zoom };
  });
  useEffect(() => {
    const el = wrap.current!;
    const clamp = (v: number) => Math.min(mulRef.current.max, Math.max(0.5, v));
    let pinch: { d: number; m: number } | null = null;
    const dist = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    // Se anota qué punto de la hoja hay bajo (cx, cy) y se cambia el zoom. En el límite no cambia nada: no se anota
    const zoomAt = (cx: number, cy: number, to: number) => {
      const next = clamp(to);
      if (!stageRef.current || next === mulRef.current.mul) return;
      const r = sheetRef.current!.getBoundingClientRect();
      const z = mulRef.current.zoom;
      anchor.current = { cx, cy, ux: (cx - r.left) / z, uy: (cy - r.top) / z };
      mulRef.current.mul = next; // varios giros de rueda antes de repintar se van sumando
      setMul(next);
    };
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      zoomAt(e.clientX, e.clientY, mulRef.current.mul * Math.exp(-e.deltaY * 0.004));
    };
    const start = (e: TouchEvent) => {
      pinch = e.touches.length === 2 ? { d: dist(e.touches), m: mulRef.current.mul } : null;
    };
    const move = (e: TouchEvent) => {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault();
      zoomAt((e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2, (pinch.m * dist(e.touches)) / pinch.d);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    return () => {
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("touchstart", start);
      el.removeEventListener("touchmove", move);
    };
  }, []);

  // Tras el cambio de zoom, se desplaza el área para que el punto anotado siga bajo el cursor. Sin punto anotado (al abrir, al
  // cambiar de papel o de ventana, con «ajustar») la hoja se centra; si es más alta que el hueco, se ve desde arriba
  useLayoutEffect(() => {
    const a = anchor.current;
    anchor.current = null;
    const m = wrap.current;
    if (!stageRef.current || !m || !view.w) return;
    const r = sheetRef.current!.getBoundingClientRect();
    if (a) {
      m.scrollLeft += r.left + a.ux * zoom - a.cx;
      m.scrollTop += r.top + a.uy * zoom - a.cy;
      return;
    }
    const b = m.getBoundingClientRect();
    const cs = getComputedStyle(m);
    const top = b.top + parseFloat(cs.paddingTop);
    m.scrollLeft += r.left + r.width / 2 - (b.left + parseFloat(cs.paddingLeft) + view.w / 2);
    m.scrollTop += r.height < view.h ? r.top + r.height / 2 - (top + view.h / 2) : r.top - top - (hist.pages.length > 1 ? 80 : 24); // bajo los números de página
  }, [zoom, view.w, view.h, w, h, hist.pages.length]);

  // Botones +/−: al múltiplo de 5 % siguiente o anterior, centrado en el centro de la vista (el ratón está sobre el botón)
  const zoomStep = (dir: 1 | -1) => {
    const now = Math.min(mul, maxMul) * 20; // en pasos de 5 %
    const next = Math.min(maxMul, Math.max(0.5, (dir > 0 ? Math.floor(now + 1e-6) + 1 : Math.ceil(now - 1e-6) - 1) / 20));
    if (next === mul) return;
    const m = wrap.current!;
    const b = m.getBoundingClientRect();
    const cs = getComputedStyle(m);
    const r = sheetRef.current!.getBoundingClientRect();
    const cx = b.left + parseFloat(cs.paddingLeft) + view.w / 2;
    const cy = b.top + parseFloat(cs.paddingTop) + view.h / 2;
    anchor.current = { cx, cy, ux: (cx - r.left) / zoom, uy: (cy - r.top) / zoom };
    setMul(next);
  };

  // Móvil: al abrir las propiedades, la hoja sube lo justo para que el elemento no quede debajo del panel
  const sheetUp = narrow && !!mobile && (mobile !== "props" || sels.length > 0);
  useEffect(() => {
    if (!sheetUp || mobile !== "props") return;
    const id = requestAnimationFrame(() => {
      const [m, st, sheet] = [wrap.current, stageRef.current, document.querySelector("[data-bottom-sheet]")];
      const rs = sels.flatMap((x) => layerRef.current?.findOne("#" + x)?.getClientRect() ?? []);
      if (!m || !st || !sheet || !rs.length) return;
      const y = st.container().getBoundingClientRect().top;
      const [a, b] = [y + Math.min(...rs.map((r) => r.y)), y + Math.max(...rs.map((r) => r.y + r.height))];
      const [top, bottom] = [m.getBoundingClientRect().top + 64, sheet.getBoundingClientRect().top - 16];
      const by = b > bottom ? Math.min(b - bottom, a - top) : a < top ? a - top : 0;
      if (by) m.scrollBy({ top: by, behavior: "smooth" });
    });
    return () => cancelAnimationFrame(id);
  }, [sheetUp, mobile, sels]);

  // El transformador sigue a los elementos seleccionados (los bloqueados quedan fuera)
  useEffect(() => {
    const nodes = sels.flatMap((id) => {
      const el = els.find((x) => x.id === id);
      const n = el && !el.locked && el.visible && id !== editing ? layerRef.current?.findOne("#" + id) : undefined;
      return n ? [n] : [];
    });
    trRef.current?.nodes(nodes);
    trRef.current?.getLayer()?.batchDraw();
  }, [sels, els, editing]);

  // Guarda sola, un momento después del último cambio
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        // Lo que cambió en los textos enlazados va a la carta del editor normal (y se guarda como ya sincronizado)
        const raw = readMenuRaw();
        const sync = pushLinks(hist.pages, raw);
        const pages = sync ? sync.pages : hist.pages;
        let menu = sync?.menu ?? null;
        // Si la carta dibuja este documento, se le pasa el diseño al día
        if (menuFreeOf(raw)?.docId === docId) menu = { ...(menu ?? raw), free: { docId, paper, pages, bg, bgGrad, at: Date.now() } satisfies FreeDoc };
        if (menu) localStorage.setItem(MENU_KEY, JSON.stringify(menu));
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ paper, copies, pages, tables, bg, bgGrad, docId, title: projTitle, archId, notes }));
        setSaveError(false);
      } catch {
        setSaveError(true); // normalmente: demasiadas imágenes para el límite del navegador
      }
    }, 400);
    return () => clearTimeout(t);
  }, [paper, copies, hist.pages, tables, bg, bgGrad, docId, projTitle, archId, notes]);

  // `merge`: ediciones desde el panel (escribir, deslizadores) que deben deshacerse de una vez
  // Último ajuste de estilo por tipo de elemento (color del texto, de la forma…): se anota al editar y se aplica a los nuevos
  // Estilo completo de un texto copiado (para «Copiar estilo» / «Aplicar estilo»)
  const [styleClip, setStyleClip] = useState<Partial<Extract<El, { type: "text" }>> | null>(null);
  const [fontOpen, setFontOpen] = useState(false);
  const [fontPreview, setFontPreview] = useState<FontKey | null>(null);
  const [ghost, setGhost] = useState<El | null>(null); // vista previa de lo que se añadiría: un estilo de texto, una decorazione o una forma
  const [cursorGhost, setCursorGhost] = useState<El | null>(null);
  const [fontPos, setFontPos] = useState<{ left: number; top: number } | null>(null); // dónde se pinta la lista de letras (coordenadas de la ventana)
  // La lista se cierra al pulsar fuera de ella y de su botón
  useEffect(() => {
    if (!fontOpen) return;
    const close = (e: MouseEvent) => {
      if (!(e.target as Element).closest?.("[data-font-pop],[data-font-btn]")) setFontOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [fontOpen]);
  // Capas: arrastrar una fila (mantener pulsado y mover) la lleva a otro nivel. to = posición en la lista sin la fila arrastrada
  const [layerDrag, setLayerDrag] = useState<{ id: string; to: number; dy: number; h: number } | null>(null); // dy: cuánto se ha movido el puntero; h: alto de fila + hueco
  const layerPress = useRef<{ id: string; y: number; moved: boolean } | null>(null);
  const layerClickBlock = useRef(false); // lista de letras abierta en la barra de texto
  const lastRef = useRef<Last | null>(null);
  const getLast = () => (lastRef.current ??= loadLast());
  const noteLast = (el: El, p: Partial<El>) => {
    const before = getLast();
    const next = remember(before, el, p);
    if (next !== before) {
      lastRef.current = next;
      saveLast(next);
    }
  };
  const patch = (id: string, p: Partial<El>, merge = true) => {
    const el = els.find((x) => x.id === id);
    if (el) noteLast(el, p);
    setEls((a) => a.map((x) => (x.id === id ? merged(x, p) : x)), merge ? `patch:${id}:${Object.keys(p).join()}` : undefined);
  };
  // Cómo y dónde quedaría un elemento nuevo: con el estilo del último parecido y, si ya hay algo justo ahí, 8 mm más abajo
  const placed = (e0: El, a: El[]) => {
    const e = applyLast(getLast(), e0);
    let y = e.y;
    while (a.some((x) => x.x === e.x && x.y === y)) y += 8;
    return { ...e, y } as El;
  };
  // La forma de una herramienta, con su tamaño por defecto y centrada en (cx, cy): lo que crea un clic sin arrastrar
  const toolGhost = (t: DrawTool, cx: number, cy: number): El =>
    ({ ...placed(t.make({ x: cx - t.def[0] / 2, y: cy - t.def[1] / 2, w: t.def[0], h: t.def[1], angle: 0 }, "__ghost"), els), id: "__ghost", locked: true, opacity: 0.55 }) as El;
  const add = (e0: El) => {
    setEls((a) => [...a, placed(e0, a)]); // varios «Aggiungi» seguidos no se apilan
    setSel(e0.id);
    setMobile(""); // en el móvil, a la vista en la hoja
  };
  const cur = els.find((x) => x.id === sel);

  // Dibujar una forma arrastrando sobre la hoja: la herramienta elegida en el panel, la vista previa en vivo y el elemento al soltar
  const [tool, setTool] = useState<DrawTool | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null); // la verdad al soltar (el estado llega tarde y soltar se oye dos veces)
  const pickTool = (id: string) => {
    setGhost(null);
    setCursorGhost(null);
    if (tool?.id === id) return setTool(null); // pulsar la misma otra vez la suelta
    setSels([]);
    setEditing(null);
    setTool(drawTool(id));
    setMobile(""); // en móvil, a la hoja
  };
  const startDraw = (x: number, y: number, shift: boolean) => {
    dragRef.current = { x0: x, y0: y, x1: x, y1: y, shift };
    setDrag(dragRef.current);
  };
  const moveDraw = (x: number, y: number, shift: boolean) => {
    if (!dragRef.current) return;
    dragRef.current = { ...dragRef.current, x1: x, y1: y, shift };
    setDrag(dragRef.current);
  };
  const finishDraw = () => {
    const d = dragRef.current;
    if (!tool || !d) return;
    dragRef.current = null;
    // Un clic sin arrastrar crea la forma con su tamaño por defecto, centrada en el punto
    const g = Math.hypot(d.x1 - d.x0, d.y1 - d.y0) > 2 ? geoOf(tool, d) : { x: d.x0 - tool.def[0] / 2, y: d.y0 - tool.def[1] / 2, w: tool.def[0], h: tool.def[1], angle: 0 };
    add(tool.make(g, uid()));
    setDrag(null);
    setTool(null);
  };
  useEffect(() => {
    if (!drag) return;
    const up = () => finishDraw();
    window.addEventListener("mouseup", up);
    window.addEventListener("touchend", up);
    return () => {
      window.removeEventListener("mouseup", up);
      window.removeEventListener("touchend", up);
    };
  });
  // Solo líneas seleccionadas: se estiran por los lados y se giran; no tienen alto que acotar
  const onlyLines = sels.length > 0 && sels.every((id) => els.find((x) => x.id === id)?.type === "line");
  const draftEl: El | null = tool && drag ? { ...tool.make(geoOf(tool, drag), "draft"), opacity: 0.7 } : null;

  const selEls = els.filter((x) => sels.includes(x.id));

  // Clic en un elemento: se selecciona él y los de su grupo; con Maiusc/Ctrl se suma o se quita
  // Lleva el elemento a la posición `to` de la lista de capas (arriba = delante), contada sin él
  const moveLayer = (id: string, to: number) =>
    setEls((a) => {
      const shown = [...a].reverse();
      const el = shown.find((x) => x.id === id);
      if (!el) return a;
      const rest = shown.filter((x) => x.id !== id);
      rest.splice(Math.max(0, Math.min(rest.length, to)), 0, el);
      const next = rest.reverse();
      return next.every((x, i) => x === a[i]) ? a : next;
    });
  // Se mide con offsetTop (no le afectan los transform de la animación), si no las filas que se apartan cambiarían el destino
  const layerTarget = (ul: HTMLElement, id: string, y: number) => {
    const rel = y - ul.getBoundingClientRect().top + ul.offsetTop;
    return [...ul.querySelectorAll<HTMLElement>("li[data-id]")].filter((li) => li.dataset.id !== id && li.offsetTop + li.offsetHeight / 2 < rel).length;
  };
  const pick = (id: string, additive: boolean) => {
    const g = els.find((x) => x.id === id)?.group;
    const ids = g ? els.filter((x) => x.group === g).map((x) => x.id) : [id];
    setSels((cur) => (additive ? (ids.every((i) => cur.includes(i)) ? cur.filter((i) => !ids.includes(i)) : [...new Set([...cur, ...ids])]) : ids));
  };
  // Un grupo que se queda con un solo elemento (al sacar los demás) deja de ser grupo
  const dissolveSingles = (a: El[]) => {
    const n = new Map<string, number>();
    for (const x of a) if (x.group) n.set(x.group, (n.get(x.group) ?? 0) + 1);
    return a.map((x) => (x.group && n.get(x.group) === 1 ? { ...x, group: undefined } : x));
  };
  // Agrupar: lo seleccionado forma un grupo nuevo (elementos sueltos, grupos enteros o elementos sacados de otros grupos)
  // Los del grupo quedan seguidos en el orden de capas (a la altura del de más arriba), así en «Livelli» van juntos
  const group = () => {
    const g = uid();
    setEls((a) => {
      const all = dissolveSingles(a.map((x) => (sels.includes(x.id) ? { ...x, group: g } : x)));
      const inG = (x: El) => x.group === g;
      const top = all.findLastIndex(inG);
      if (top < 0) return all;
      const rest = all.filter((x) => !inG(x));
      rest.splice(all.slice(0, top).filter((x) => !inG(x)).length, 0, ...all.filter(inG));
      return rest;
    });
  };
  // Separar: solo lo seleccionado sale de su grupo. Con el grupo entero seleccionado se deshace; con un elemento suelto
  // (clic sobre él dentro del grupo), sale él y los demás siguen juntos
  const ungroup = () => setEls((a) => dissolveSingles(a.map((x) => (sels.includes(x.id) && x.group ? { ...x, group: undefined } : x))));
  // Clic (sin arrastrar) dentro del recuadro de la selección, que tapa los elementos: se queda solo el que hay debajo, aunque
  // sea de un grupo. Con Maiusc/Ctrl (o «Multi» en táctil) ese elemento se añade o se quita, él solo
  const trClick = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    if (e.target.hasName("_anchor")) return; // tiradores de tamaño y giro
    const stage = stageRef.current;
    const layer = layerRef.current;
    const pos = stage?.getPointerPosition();
    if (!stage || !layer || !pos) return;
    const hit = [...els].reverse().find((x) => x.visible && !x.locked && (layer.findOne("#" + x.id) as Konva.Shape | undefined)?.intersects(pos));
    if (!hit) return;
    const ev = e.evt as MouseEvent;
    if (ev.shiftKey || ev.ctrlKey || ev.metaKey || multi) setSels((cur) => (cur.includes(hit.id) ? cur.filter((i) => i !== hit.id) : [...cur, hit.id]));
    else if (sels.length > 1 || !sels.includes(hit.id)) setSels([hit.id]);
  };
  // Orden de los elementos (el último de la lista se ve delante): lo seleccionado pasa delante o detrás de todo, o un puesto
  const reorder = (how: "front" | "forward" | "backward" | "back") =>
    setEls((a) => {
      const on = (x: El) => sels.includes(x.id);
      let next = a;
      if (how === "front") next = [...a.filter((x) => !on(x)), ...a.filter(on)];
      else if (how === "back") next = [...a.filter(on), ...a.filter((x) => !on(x))];
      else {
        next = [...a];
        // Cada seleccionado salta por encima (o por debajo) del vecino no seleccionado
        const idx = how === "forward" ? [...next.keys()].reverse().slice(1) : [...next.keys()].slice(1);
        for (const i of idx) {
          const j = how === "forward" ? i + 1 : i - 1;
          if (on(next[i]) && !on(next[j])) [next[i], next[j]] = [next[j], next[i]];
        }
      }
      return next.every((x, i) => x === a[i]) ? a : next;
    });
  // ¿Ya está todo lo seleccionado delante (o detrás) del resto?
  const selIdx = els.flatMap((x, i) => (sels.includes(x.id) ? [i] : []));
  const atFront = selIdx.length > 0 && selIdx.every((i, k) => i === els.length - selIdx.length + k);
  const atBack = selIdx.length > 0 && selIdx.every((i, k) => i === k);
  // Menú del clic derecho sobre la hoja; locked: el elemento bloqueado que había bajo el puntero (los bloqueados no se pueden
  // pulsar, así que se buscan por su caja), para desbloquearlo
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; locked?: string } | null>(null);
  // Sin el menú del navegador en el editor: solo el nuestro. En un campo de texto (o escribiendo en la hoja), uno de
  // cortar, copiar, pegar y seleccionar todo; en el resto, nada (la hoja tiene el suyo)
  const [textMenu, setTextMenu] = useState<{ x: number; y: number; el: HTMLElement; range: Range | null; has: boolean } | null>(null);
  useEffect(() => {
    const ctx = (e: MouseEvent) => {
      e.preventDefault();
      const t = (e.target as HTMLElement).closest?.<HTMLElement>("input, textarea, [contenteditable]");
      const editable = t && (t.isContentEditable || t.tagName === "TEXTAREA" || (t instanceof HTMLInputElement && /^(text|search|email|url|tel|password|number)$/.test(t.type)));
      if (!t || !editable || (t as HTMLInputElement).disabled || (t as HTMLInputElement).readOnly) return setTextMenu(null);
      const s = window.getSelection();
      const range = t.isContentEditable && s?.rangeCount && t.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null;
      const has = t.isContentEditable ? !!range && !range.collapsed : (t as HTMLInputElement).selectionStart !== (t as HTMLInputElement).selectionEnd;
      setTextMenu({ x: e.clientX, y: e.clientY, el: t, range, has });
    };
    document.addEventListener("contextmenu", ctx);
    return () => document.removeEventListener("contextmenu", ctx);
  }, []);
  // Las órdenes, sobre el campo con su selección de antes (el clic en el menú no la ha tocado, pero por si acaso)
  const onText = (m: NonNullable<typeof textMenu>, run: () => void) => {
    m.el.focus({ preventScroll: true });
    if (m.range) {
      const s = window.getSelection()!;
      s.removeAllRanges();
      s.addRange(m.range);
    }
    run();
  };
  const textMenuItems = (m: NonNullable<typeof textMenu>) => [
    { label: tr("Taglia"), hint: "Ctrl+X", icon: ICONS.cut, disabled: !m.has, onClick: () => onText(m, () => document.execCommand("cut")) },
    { label: tr("Copia"), hint: "Ctrl+C", icon: ICONS.clip, disabled: !m.has, onClick: () => onText(m, () => document.execCommand("copy")) },
    { label: tr("Incolla"), hint: "Ctrl+V", icon: ICONS.paste, onClick: () => {
      navigator.clipboard?.readText().then((txt) => txt && onText(m, () => document.execCommand("insertText", false, txt)), () => m.el.focus());
    } },
    "sep" as const,
    { label: tr("Seleziona tutto"), hint: "Ctrl+A", icon: ICONS.select, onClick: () => onText({ ...m, range: null }, () => {
      if (m.el.isContentEditable) window.getSelection()!.selectAllChildren(m.el);
      else (m.el as HTMLInputElement).select();
    }) },
  ];
  // Bloquear: no se mueven ni se pulsan (se desbloquean con el clic derecho encima o en «Livelli»)
  const lockSel = () => {
    setEditing(null);
    setEls((a) => a.map((x) => (sels.includes(x.id) ? { ...x, locked: true } : x)));
    setSels([]);
  };
  const unlock = (ids: string[]) => setEls((a) => a.map((x) => (ids.includes(x.id) ? { ...x, locked: false } : x)));
  const lockedIds = els.filter((x) => x.locked).map((x) => x.id);
  const unlockOne = (id: string) => {
    unlock([id]);
    setSels([id]); // queda elegido, listo para moverlo
  };
  const removeSel = () => {
    setEditing(null);
    setEls((a) => a.filter((x) => !sels.includes(x.id)));
    setSels([]);
  };
  const duplicateSel = () => {
    const groups = new Map<string, string>();
    const copies = selEls.map((e) => {
      if (e.group && !groups.has(e.group)) groups.set(e.group, uid());
      return { ...e, id: uid(), x: e.x + 5, y: e.y + 5, locked: false, group: e.group && groups.get(e.group), ...(e.type === "text" ? { link: undefined } : {}) } as El; // la copia no queda enlazada a la carta
    });
    setEls((a) => [...a, ...copies]);
    setSels(copies.map((c) => c.id));
  };
  // Copiar y pegar, también entre proyectos (el portapapeles va en localStorage)
  const copySel = () => {
    if (!selEls.length) return;
    writeClip(selEls.map((e) => (e.type === "text" ? { ...e, link: undefined } : e) as El)); // lo pegado no queda enlazado a la carta
    pasteN.current = 0;
    setHasClip(true);
  };
  const cutSel = () => {
    if (selEls.some((e) => e.locked)) return; // lo bloqueado no se corta
    copySel();
    removeSel();
  };
  const pasteClip = () => {
    const clip = cleanPages([readClip()])[0];
    if (!clip.length) return;
    pasteN.current += 1;
    const d = 5 * pasteN.current;
    const groups = new Map<string, string>();
    const copies = clip.map((e) => {
      if (e.group && !groups.has(e.group)) groups.set(e.group, uid());
      return { ...e, id: uid(), x: e.x + d, y: e.y + d, locked: false, group: e.group && groups.get(e.group) } as El;
    });
    setEditing(null);
    setEls((a) => [...a, ...copies]);
    setSels(copies.map((c) => c.id));
  };
  // Complementos: varias formas (textos, imágenes…) juntas que se guardan para usarlas en cualquier proyecto
  const savePart = async () => {
    const layer = layerRef.current;
    const boxes = layer ? selEls.flatMap((e) => { const b = layer.findOne("#" + e.id)?.getClientRect({ relativeTo: layer }); return b ? [b] : []; }) : [];
    if (!layer || !boxes.length) return;
    const x0 = Math.min(...boxes.map((b) => b.x));
    const y0 = Math.min(...boxes.map((b) => b.y));
    const x1 = Math.max(...boxes.map((b) => b.x + b.width));
    const y1 = Math.max(...boxes.map((b) => b.y + b.height));
    const g = uid(); // al insertarlo se mueve todo junto; «Separa» lo deshace
    const parts0 = selEls.map((e) => ({ ...e, x: e.x - x0, y: e.y - y0, locked: false, group: g, ...(e.type === "text" ? { link: undefined } : {}) }) as El);
    const name = partName.trim() || `${tr("Complemento")} ${partList.length + 1}`;
    try {
      // Solo se llama desde un manejador de eventos, nunca durante el render
      // eslint-disable-next-line react-hooks/purity
      await parts.save({ id: uid(), name, savedAt: Date.now(), w: Math.round((x1 - x0) * 10) / 10, h: Math.round((y1 - y0) * 10) / 10, els: parts0 });
      setPartName("");
      setPartMsg(`${tr("Salvato")} «${name}».`);
      setPartList(await parts.list());
    } catch {
      setPartMsg(tr("Non sono riuscito a salvare il complemento: forse manca spazio sul dispositivo."));
    }
  };
  const insertPart = (p: Part) => {
    setMobile("");
    const g = uid();
    const base = cleanPages([p.els])[0];
    const [ox, oy] = [Math.max(0, (w - p.w) / 2), Math.max(0, (h - p.h) / 2)]; // en el centro de la página
    const copies = base.map((e) => ({ ...e, id: uid(), x: e.x + ox, y: e.y + oy, locked: false, group: g }) as El);
    setEditing(null);
    setEls((a) => [...a, ...copies]);
    setSels(copies.map((c) => c.id));
  };
  const removePart = async (p: Part) => {
    if (!(await askConfirm({ message: lang === "es" ? `¿Eliminar «${p.name}» de los complementos?` : `Eliminare «${p.name}» dai complementi?`, confirmLabel: tr("Elimina"), danger: true }))) return;
    await parts.remove(p.id).catch(() => setPartMsg(tr("Non sono riuscito a eliminarlo.")));
    setPartList(await parts.list().catch(() => partList));
  };
  // Alinea la selección entre sí (o con la hoja si es un solo elemento)
  const align = (mode: "l" | "c" | "r" | "t" | "m" | "b") => {
    const layer = layerRef.current!;
    const boxes = selEls.flatMap((e) => {
      const b = !e.locked ? layer.findOne("#" + e.id)?.getClientRect({ relativeTo: layer }) : undefined;
      return b ? [{ id: e.id, b }] : [];
    });
    if (!boxes.length) return;
    const x0 = Math.min(...boxes.map((o) => o.b.x));
    const y0 = Math.min(...boxes.map((o) => o.b.y));
    const x1 = Math.max(...boxes.map((o) => o.b.x + o.b.width));
    const y1 = Math.max(...boxes.map((o) => o.b.y + o.b.height));
    const ref = boxes.length > 1 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : { x: 0, y: 0, w, h };
    const delta = (b: { x: number; y: number; width: number; height: number }) => ({
      l: [ref.x - b.x, 0], c: [ref.x + ref.w / 2 - (b.x + b.width / 2), 0], r: [ref.x + ref.w - (b.x + b.width), 0],
      t: [0, ref.y - b.y], m: [0, ref.y + ref.h / 2 - (b.y + b.height / 2)], b: [0, ref.y + ref.h - (b.y + b.height)],
    })[mode];
    setEls((a) => a.map((x) => {
      const o = boxes.find((q) => q.id === x.id);
      if (!o) return x;
      const [dx, dy] = delta(o.b);
      return { ...x, x: x.x + dx, y: x.y + dy };
    }));
  };

  const addImage = (file: File | undefined) => {
    if (!file) return;
    const r = new FileReader();
    r.onload = async () => {
      const img = await shrink(String(r.result), 1600, file.type === "image/png" || file.type === "image/svg+xml"); // con transparencia
      const width = Math.min(100, w - 20);
      add({ id: uid(), type: "image", src: img.src, x: 10, y: 10, width, height: (width * img.h) / img.w, ...common });
    };
    r.readAsDataURL(file);
  };

  // Decoración: en SVG tal cual (nítida, ligera y con sus colores editables)
  const decoEl = (p: DecoPick): El => {
    const width = Math.min(100, w - 20, ((h - 20) * p.w) / p.h);
    return { id: uid(), type: "image", src: p.src, x: 10, y: 10, width, height: (width * p.h) / p.w, ...common };
  };
  const addDeco = (p: DecoPick) => add(decoEl(p));

  // Código QR: el seleccionado se cambia en su sitio (mismo tamaño y posición); si no hay ninguno, se añade en el centro
  // live: un cambio de estilo, que se ve al momento sin cerrar el panel del móvil
  const saveQr = (qr: Qr, src: string, live?: boolean) => {
    if (cur?.type === "image" && cur.qr) {
      patch(cur.id, { src, qr });
      if (!live) setMobile("");
      return;
    }
    const size = Math.min(45, w * 0.4, h * 0.4);
    add({ id: uid(), type: "image", src, qr, x: (w - size) / 2, y: (h - size) / 2, width: size, height: size, ...common });
  };

  // Dibuja la hoja entera a ~300 ppp (menos si superaría el límite de píxeles) sin las maniglie
  const render = (n: number, dpiMax = DPI) => {
    const stage = stageRef.current!;
    const tr = trRef.current!;
    // Formatos digitales: los píxeles exactos del formato (1080 × 1920…), no 300 ppp
    const px = pxSize(paper);
    const targetW = px ? px[0] : (w / MM_PER_INCH) * dpiMax;
    const targetH = px ? px[1] : (h / MM_PER_INCH) * dpiMax;
    const k = px ? 1 : Math.min(1, Math.sqrt(MAX_PIXELS / (targetW * targetH * n))); // n copias = n veces los píxeles
    tr.visible(false);
    try {
      return { url: stage.toDataURL({ x: pad.x, y: pad.y, width: w * zoom, height: h * zoom, pixelRatio: (targetW * k) / (w * zoom), mimeType: "image/png" }), dpi: Math.round(dpiMax * k) };
    } finally {
      tr.visible(true);
    }
  };
  // La hoja lista para imprimir: la carta repetida en el folio (una sola imagen con 1 copia)
  const compose = async (dpiMax = DPI) => {
    const n = sheet.cols * sheet.rows;
    // Con números de mesa, cada copia se dibuja por separado cambiando el texto de esos nodos (y se restaura después)
    const nodes = stageRef.current!.find(".table-number") as Konva.Text[];
    const urls: string[] = [];
    let dpi = 0;
    if (nodes.length) {
      const orig = nodes.map((t) => ({ text: t.text(), opacity: t.opacity() }));
      try {
        for (let c = 0; c < copies; c++) {
          nodes.forEach((t) => {
            t.text(tables[c] ?? "");
            t.opacity(1);
          });
          const r = render(n, dpiMax);
          urls.push(r.url);
          dpi = r.dpi;
        }
      } finally {
        nodes.forEach((t, i) => {
          t.text(orig[i].text);
          t.opacity(orig[i].opacity);
        });
      }
    } else {
      const r = render(n, dpiMax);
      urls.push(r.url);
      dpi = r.dpi;
    }
    const px = pxSize(paper);
    if (copies === 1 && !isMinuta(paper) && !px) return { url: urls[0], dpi };
    const ims = await Promise.all(urls.map(async (u) => {
      const im = new window.Image();
      im.src = u;
      await im.decode();
      return im;
    }));
    if (px) {
      // Digital: la imagen a los píxeles exactos del formato (el lienzo en pantalla puede redondear uno de más o de menos)
      const c = document.createElement("canvas");
      [c.width, c.height] = px;
      c.getContext("2d")!.drawImage(ims[0], 0, 0, px[0], px[1]);
      return { url: c.toDataURL("image/png"), dpi };
    }
    // El folio se dibuja en mm: cada copia va donde le toca y con las minutas queda margen blanco alrededor (ox, oy)
    const k = ims[0].width / w; // píxeles por mm de cada copia
    const c = document.createElement("canvas");
    c.width = Math.round(sheet.w * k);
    c.height = Math.round(sheet.h * k);
    const g = c.getContext("2d")!;
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, c.width, c.height);
    for (let r = 0; r < sheet.rows; r++) for (let q = 0; q < sheet.cols; q++) g.drawImage(ims[(r * sheet.cols + q) % ims.length], Math.round((sheet.ox + q * w) * k), Math.round((sheet.oy + r * h) * k), ims[0].width, ims[0].height);
    return { url: c.toDataURL("image/png"), dpi };
  };
  const download = (href: string, name: string) => {
    const a = document.createElement("a");
    a.href = href;
    a.download = name;
    a.click();
  };
  const run = async (job: () => Promise<void>) => {
    setBusy(true);
    setExportError("");
    try {
      await job();
    } catch (e) {
      console.error(e);
      setExportError(tr("Non sono riuscito a completare l'operazione. Prova con una carta più piccola o meno immagini."));
    } finally {
      setBusy(false);
    }
  };
  // Recorre las páginas mostrándolas una a una (el lienzo solo pinta la actual), espera a que se
  // dibujen y devuelve el resultado de `fn` para cada una. Al terminar vuelve a la página en que estaba.
  // only: solo esa página (null: todas)
  const eachPage = async <T,>(fn: () => Promise<T>, only: number | null = null): Promise<T[]> => {
    const start = page;
    let shown = page;
    const out: T[] = [];
    try {
      for (let i = only ?? 0; i <= (only ?? hist.pages.length - 1); i++) {
        if (hist.pages.length > 1) {
          setSels([]);
          if (shown !== i) {
            // se espera al commit de React (el efecto de `page` avisa), no a un número fijo de fotogramas
            await new Promise<void>((ok) => {
              pageWaiter.current = { i, ok };
              setPageIdx(i);
            });
            shown = i;
          }
          await new Promise((ok) => requestAnimationFrame(ok));
          // las imágenes se cargan de forma asíncrona: se espera (máx. 3 s) a que estén todas
          for (let t = 0; t < 60 && !stageRef.current!.find("Image").every((n) => (n as Konva.Image).image()); t++) await new Promise((ok) => setTimeout(ok, 50));
        }
        out.push(await fn());
      }
    } finally {
      setPageIdx(start);
    }
    return out;
  };
  // Qué se descarga: una página o todas (null). Vale para el documento en que se eligió: al abrir otro, o si esa página ya no
  // existe, vuelve a ser «todas»
  const [exportPick, setExportPick] = useState<{ docId: string; i: number } | null>(null);
  const exportOnly = exportPick && exportPick.docId === docId && hist.pages.length > 1 && exportPick.i < hist.pages.length ? exportPick.i : null;
  const exportName = `menu-${paper}-x${copies}${exportOnly === null ? "" : `-p${exportOnly + 1}`}`;
  const exportPng = () =>
    run(async () => {
      const urls = (await eachPage(compose, exportOnly)).map((c) => c.url);
      for (const [i, url] of urls.entries()) {
        download(url, `${exportName}${urls.length > 1 ? `-p${i + 1}` : ""}.png`);
        if (i < urls.length - 1) await new Promise((ok) => setTimeout(ok, 300)); // los navegadores descartan descargas simultáneas
      }
    });
  const exportPdf = () =>
    run(async () => {
      const { PDFDocument } = await import("pdf-lib");
      const urls = (await eachPage(compose, exportOnly)).map((c) => c.url);
      const doc = await PDFDocument.create();
      const pt = (mm: number) => (mm / MM_PER_INCH) * 72;
      for (const url of urls) {
        const png = await fetch(url).then((r) => r.arrayBuffer());
        const pg = doc.addPage([pt(sheet.w), pt(sheet.h)]);
        pg.drawImage(await doc.embedPng(png), { x: 0, y: 0, width: pt(sheet.w), height: pt(sheet.h) });
      }
      const bytes = await doc.save();
      const href = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
      download(href, `${exportName}.pdf`);
      setTimeout(() => URL.revokeObjectURL(href), 10_000);
    });
  // Imán al arrastrar: los bordes y el centro del elemento se pegan a los de la hoja y a los de los demás
  const snap = (e: Konva.KonvaEventObject<DragEvent>, id: string) => {
    const node = e.target;
    if (e.evt.altKey) return setGuides({ v: [], h: [] });
    const layer = layerRef.current!;
    const tol = 4 / zoom; // 4 px de pantalla
    const xs = [0, w / 2, w];
    const ys = [0, h / 2, h];
    for (const o of els) {
      const n = o.id !== id && o.visible ? layer.findOne("#" + o.id) : undefined;
      if (!n) continue;
      const b = n.getClientRect({ relativeTo: layer });
      xs.push(b.x, b.x + b.width / 2, b.x + b.width);
      ys.push(b.y, b.y + b.height / 2, b.y + b.height);
    }
    const best = (mine: number[], targets: number[]) => {
      let r: { d: number; t: number } | null = null;
      for (const m of mine) for (const t of targets) if (Math.abs(t - m) <= tol && (!r || Math.abs(t - m) < Math.abs(r.d))) r = { d: t - m, t };
      return r;
    };
    const box = node.getClientRect({ relativeTo: layer });
    const bx = best([box.x, box.x + box.width / 2, box.x + box.width], xs);
    const by = best([box.y, box.y + box.height / 2, box.y + box.height], ys);
    if (bx) node.x(node.x() + bx.d);
    if (by) node.y(node.y() + by.d);
    setGuides({ v: bx ? [bx.t] : [], h: by ? [by.t] : [] });
  };

  // Archivo de diseños
  useEffect(() => {
    designs.list().then(setSaved, () => setArchiveMsg(tr("L'archivio non è disponibile su questo browser.")));
    parts.list().then(setPartList, () => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al abrir el editor
  }, []);
  const refreshSaved = () => designs.list().then(setSaved);
  // Guardar en el archivo con el título del proyecto (botón de la barra de arriba o Ctrl+S)
  const saveDesign = async () => {
    const name = projTitle.trim() || tr("Senza nome");
    try {
      const same = saved.find((d) => d.name.toLowerCase() === name.toLowerCase());
      if (same && same.id !== archId && !(await askConfirm({ message: lang === "es" ? `Ya existe «${same.name}». ¿Quieres reemplazarlo?` : `Esiste già «${same.name}». Sostituirlo?`, confirmLabel: tr("Sostituisci"), danger: true }))) return;
      const id = same?.id ?? uid();
      // Solo desde manejadores de eventos (botón, Ctrl+S), nunca durante el render
      // eslint-disable-next-line react-hooks/purity
      const savedAt = Date.now();
      await designs.save({ id, name, savedAt, doc: { paper, copies, pages: hist.pages, tables, bg, bgGrad, notes } });
      setArchId(id);
      if (!projTitle.trim()) setProjTitle(name);
      setArchiveMsg(lang === "es" ? `Guardado «${name}».` : `Salvato «${name}».`);
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 1800);
      await refreshSaved();
    } catch {
      setArchiveMsg(tr("Non sono riuscito a salvare: forse manca spazio sul dispositivo."));
    }
  };
  const openDesign = async (d: Design) => {
    if (!(await askConfirm({ message: lang === "es" ? `¿Abrir «${d.name}»? El trabajo actual sin guardar se perderá.` : `Aprire «${d.name}»? Il lavoro attuale non salvato andrà perso.`, confirmLabel: tr("Apri"), danger: true }))) return;
    setPaper(d.doc.paper);
    setCopies(COPIES.includes(d.doc.copies) ? d.doc.copies : 1);
    setTables(d.doc.tables ?? []);
    setBg(okBg(d.doc.bg));
    setBgGrad(okGrad(d.doc.bgGrad));
    setPages(() => cleanPages(d.doc.pages));
    setDocId(uid());
    setArchId(d.id);
    setNotes(okNotes(d.doc.notes));
    setProjTitle(d.name);
    goPage(0);
    setArchiveMsg(lang === "es" ? `Abierto «${d.name}».` : `Aperto «${d.name}».`);
  };
  // Rehace el lienzo a partir de la carta del editor anterior (en el papel dado); Annulla lo deshace
  const importMenu = (p: Paper = paper, fresh = false) =>
    run(async () => {
      setImportMsg("");
      const menu = readSavedMenu();
      if (!menu) return setImportMsg(tr("Nessun menù da importare."));
      const pages = await menuToPages(menu, p, tr("Tavolo n.:"));
      setPages(() => pages);
      if ((fresh || !projTitle.trim()) && menu.name.trim()) setProjTitle(menu.name.trim().slice(0, 80)); // sin título: el nombre del local
      // Documento nuevo, enlazado a la carta: el editor normal dibujará este diseño
      const id = uid();
      const free: FreeDoc = fresh ? { docId: id, paper: p, pages, bg: PAPER_WHITE, at: Date.now() } : { docId: id, paper: p, pages, bg, bgGrad, at: Date.now() };
      try {
        localStorage.setItem(MENU_KEY, JSON.stringify({ ...(readMenuRaw() ?? {}), free }));
      } catch {}
      setDocId(id);
      setTables(menu.tableNumbers.map(String).slice(0, 4));
      goPage(pages.length - 1); // la página del menú; la copertina es la anterior
      setImportMsg(pages.length > 1 ? tr("Menù importato, con la copertina.") : tr("Menù importato."));
    });
  // Desde la página principal: /canvas?new empieza un proyecto en blanco. Lo que había en curso se guarda antes en el archivo
  // (con el nombre de su texto más grande) para no perderlo, salvo que esté vacío o ya esté guardado tal cual
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if (!q.has("new")) return;
    const andImport = q.has("import"); // un menú del editor anterior, que la página principal dejó como carta
    history.replaceState(null, "", location.pathname); // fuera de la URL ya: así un recargo no vuelve a vaciarlo
    const blank = hist.pages.length === 1 && hist.pages[0].every((e) => e.type === "text" && e.text === "Menù");
    const start = (saved: boolean) => {
      setPaper("A4");
      setCopies(1);
      setTables([]);
      setBg(PAPER_WHITE);
      setBgGrad(undefined);
      setPages(() => [starter()]);
      setDocId(uid());
      setProjTitle("");
      setArchId(null);
      setNotes([]);
      goPage(0);
      setArchiveMsg(saved ? tr("Il design precedente è nell'archivio.") : tr("Nuovo progetto in bianco."));
      if (andImport) importMenu("A4", true);
    };
    if (blank) return start(false);
    (async () => {
      let saved = false;
      try {
        const now = JSON.stringify(hist.pages);
        const all = await designs.list();
        if (!all.some((d) => JSON.stringify(d.doc.pages) === now)) {
          // Nombre: el texto más grande (normalmente el título); a igual tamaño, el primero
          const title = hist.pages.flat().reduce<Extract<El, { type: "text" }> | null>((best, e) => (e.type === "text" && e.text.trim() && (!best || e.fontSize > best.fontSize) ? e : best), null);
          const name = (projTitle.trim() || title?.text.trim().split("\n")[0] || tr("Senza nome")).slice(0, 40);
          await designs.save({ id: uid(), name, savedAt: Date.now(), doc: { paper, copies, pages: hist.pages, tables, bg, bgGrad, notes } });
          saved = true;
        } else saved = true; // ya estaba guardado
        await refreshSaved();
      } catch {
        // Sin archivo (modo privado, sin espacio…): no se empieza en blanco, porque el autoguardado sobrescribiría el trabajo en curso
        setArchiveMsg(tr("Non sono riuscito a salvare: forse manca spazio sul dispositivo."));
        return;
      }
      start(saved);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al llegar con ?new (las funciones cambian en cada render)
  }, []);

  // Desde la página principal: /canvas?design=<id> abre ese diseño guardado (y se quita de la URL para no repetirlo)
  useEffect(() => {
    const id = new URLSearchParams(location.search).get("design");
    if (!id) return;
    history.replaceState(null, "", location.pathname);
    designs.list().then((all) => {
      const d = all.find((x) => x.id === id);
      if (d) openDesign(d);
    }, () => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al llegar con ?design= (openDesign cambia en cada render)
  }, []);
  const removeDesign = async (d: Design) => {
    if (!(await askConfirm({ message: lang === "es" ? `¿Eliminar «${d.name}» del archivo?` : `Eliminare «${d.name}» dall'archivio?`, confirmLabel: tr("Elimina"), danger: true }))) return;
    await designs.remove(d.id).catch(() => setArchiveMsg(tr("Non sono riuscito a eliminarlo.")));
    await refreshSaved();
  };

  // PDF ya hecho → páginas nuevas con fondo fiel y textos editables. Si el documento está vacío, lo sustituye y toma su papel.
  const [pdfBusy, setPdfBusy] = useState(false);
  const importPdf = (file: File | undefined) => {
    if (!file) return;
    setPdfBusy(true);
    setImportMsg("");
    run(async () => {
      try {
        const blank = hist.pages.length === 1 && hist.pages[0].every((e) => e.type === "text" && e.text === "Menù");
        let r;
        try {
          r = await readPdf(file, blank ? null : paper);
        } catch (e) {
          console.error(e);
          const code = (e as { code?: PdfError }).code ?? "invalid";
          return setImportMsg(tr({ big: "Il PDF supera i 15 MB: riducilo e riprova.", password: "Il PDF è protetto da password: toglila e riprova.", invalid: "Non riesco a leggere questo PDF: forse è danneggiato." }[code]));
        }
        if (blank) {
          setPaper(r.paper);
          setDocId(uid());
          setPages(() => r.pages);
          goPage(0);
        } else {
          const at = hist.pages.length;
          setPages((p) => [...p, ...r.pages]);
          goPage(at);
        }
        setMobile("");
        const n = r.pages.length;
        const msg = [lang === "es" ? `PDF importado: ${n === 1 ? "1 página" : `${n} páginas`}.` : `PDF importato: ${n === 1 ? "1 pagina" : `${n} pagine`}.`];
        if (r.total > MAX_PAGES) msg.push(lang === "es" ? `Tenía ${r.total} páginas: solo he importado las ${MAX_PAGES} primeras.` : `Aveva ${r.total} pagine: ho importato solo le prime ${MAX_PAGES}.`);
        msg.push(tr(r.textless ? "Non ci sono testi modificabili (forse è una scansione): l'ho importato come immagine." : "Fai doppio clic su un testo per modificarlo."));
        setImportMsg(msg.join(" "));
      } finally {
        setPdfBusy(false); // pase lo que pase, el botón vuelve a estar disponible
      }
    });
  };
  const print = () =>
    run(async () => {
      const urls = (await eachPage(() => compose(PRINT_DPI))).map((c) => c.url);
      const pages = await Promise.all(urls.map(toBands));
      await Promise.all(pages.flat().map(async (b) => {
        const im = new window.Image();
        im.src = b.src;
        await im.decode();
      }));
      setPrintSrcs(pages);
      await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
      window.print();
    });

  // Suprimir borra el elemento (salvo si se está escribiendo en un campo)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) return; // con un aviso abierto (askConfirm) los atajos del editor no actúan: Esc solo lo cancela
      const t = e.target as HTMLElement;
      // Escribiendo en un campo o en la caja de texto de la hoja (contentEditable): las teclas son para escribir
      const typing = /INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable;
      // Esc: deja de seleccionar, aunque el foco esté en un campo del panel (se le quita el foco). Escribiendo sobre la hoja, Esc solo cierra la caja
      if (e.key === "Escape" && tool) {
        dragRef.current = null;
        setDrag(null);
        setTool(null);
        return;
      }
      if (e.key === "Escape" && !t.isContentEditable) {
        if (typing) t.blur();
        // Primero se quita la selección; sin nada seleccionado, Esc cierra la sección abierta del panel izquierdo
        if (sels.length) setSels([]);
        else if (sub) setSub("");
        else setPanel("");
        return;
      }
      // Ctrl+S: al archivo con el título (también escribiendo), en vez de guardar la página del navegador
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveDesign();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && !typing) {
        const k = e.key.toLowerCase();
        if (k === "z") {
          e.preventDefault();
          if (e.shiftKey) redo();
          else undo();
        }
        if (k === "y") { e.preventDefault(); redo(); }
        if (k === "a") { e.preventDefault(); setSels(els.filter((x) => x.visible && !x.locked).map((x) => x.id)); }
        if (k === "g" && sels.length) { e.preventDefault(); if (e.shiftKey) ungroup(); else if (sels.length > 1) group(); }
        if (k === "d" && sels.length) { e.preventDefault(); duplicateSel(); }
        if (k === "c" && sels.length) { e.preventDefault(); copySel(); }
        if (k === "x" && sels.length) { e.preventDefault(); cutSel(); }
        if (k === "v") { e.preventDefault(); pasteClip(); }
        // Ctrl+] / Ctrl+[: un puesto delante o detrás; con Maiusc, delante o detrás de todo
        if ((e.code === "BracketRight" || e.code === "BracketLeft") && sels.length) {
          e.preventDefault();
          reorder(e.code === "BracketRight" ? (e.shiftKey ? "front" : "forward") : e.shiftKey ? "back" : "backward");
        }
        return;
      }
      if (typing) return;
      if (!sels.length) return;
      if (e.key === "Delete" || e.key === "Backspace") removeSel();
      const step = e.shiftKey ? 5 : 1;
      const d: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      if (d[e.key]) {
        e.preventDefault();
        setEls((a) => a.map((x) => (sels.includes(x.id) && !x.locked ? { ...x, x: x.x + d[e.key][0], y: x.y + d[e.key][1] } : x)), "nudge:" + sels.join());
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Tras mover o transformar, guarda todos los elementos seleccionados y pasa la escala a width/height
  // para no acumularla. Es idempotente: si Konva avisa varias veces (una por nodo) no añade pasos de historial.
  // Texto en vivo: al arrastrar un tirador no se estira, se re-ajusta al instante. Tiradores de los lados: cambia el ancho y el texto
  // salta de línea; arriba/abajo: cambia el cuerpo de la letra; esquinas: ancho y cuerpo a la vez (se amplía o reduce entero)
  const textLive = (e: Konva.KonvaEventObject<Event>) => {
    const n = e.target as Konva.Text;
    const a = trRef.current?.getActiveAnchor() ?? "";
    const next = a.startsWith("middle")
      ? { width: Math.max(5, n.width() * n.scaleX()) }
      : a === "top-center" || a === "bottom-center"
        ? { fontSize: Math.max(2, n.fontSize() * n.scaleY()) }
        : { width: Math.max(5, n.width() * n.scaleX()), fontSize: Math.max(2, n.fontSize() * n.scaleX()) };
    // Con fragmentos de otro tamaño, también ellos crecen o encogen en la misma proporción
    const runs = n.getAttr("runs") as { fontSize: number }[] | undefined;
    const k = "fontSize" in next && next.fontSize ? next.fontSize / n.fontSize() : 1;
    n.setAttrs({ ...next, scaleX: 1, scaleY: 1, ...(runs && k !== 1 ? { runs: runs.map((r) => ({ ...r, fontSize: r.fontSize * k })) } : {}) });
  };
  // Doble clic en un tirador: la caja de cada texto seleccionado se ajusta a su texto (el renglón más largo, sin saltos automáticos)
  const fitTexts = () => {
    const layer = layerRef.current;
    if (!layer) return;
    const upd = new Map<string, { x: number; width: number }>();
    for (const el of els) {
      const n = el.type === "text" && !el.locked && sels.includes(el.id) ? (layer.findOne("#" + el.id) as Konva.Text | undefined) : undefined;
      if (!n || el.type !== "text") continue;
      const c = n.clone({ width: "auto" }) as Konva.Text;
      const w = Math.max(5, c.width());
      c.destroy();
      const dw = el.width - w;
      // el texto centrado o a la derecha mantiene su centro o su borde derecho (si está girado se deja la esquina)
      const dx = el.rotation % 360 !== 0 ? 0 : el.align === "center" ? dw / 2 : el.align === "right" ? dw : 0;
      upd.set(el.id, { x: el.x + dx, width: w });
    }
    if (upd.size) setEls((a) => a.map((x) => (upd.has(x.id) ? ({ ...x, ...upd.get(x.id) } as El) : x)));
  };
  // Doble clic sobre la caja del transformador (que queda encima del elemento seleccionado, ver shouldOverdrawWholeArea):
  // en un tirador ajusta los textos a su contenido; dentro de la caja, si es un solo texto, se edita
  const trDblClick = (t: Konva.Node) => {
    if (t.hasName("_anchor")) return fitTexts();
    const el = sel ? els.find((x) => x.id === sel) : undefined;
    if (el?.type === "text" && !el.locked) setEditing(el.id);
  };
  const commit = () => {
    const layer = layerRef.current!;
    const upd = new Map<string, Partial<El>>();
    for (const el of els) {
      const n = sels.includes(el.id) ? layer.findOne("#" + el.id) : undefined;
      if (!n) continue;
      const sx = n.scaleX();
      const sy = n.scaleY();
      n.scaleX(1);
      n.scaleY(1);
      const u: Partial<El> = { x: n.x(), y: n.y(), rotation: n.rotation() };
      if (el.type === "text") {
        // ya re-ajustado en vivo por textLive: ancho y cuerpo salen del propio nodo
        const fs = Math.max(2, (n as Konva.Text).fontSize());
        (u as Partial<typeof el>).fontSize = fs;
        if (el.marks && fs !== el.fontSize) (u as Partial<typeof el>).marks = scaleMarks(el.marks, fs / el.fontSize);
        u.width = Math.max(1, n.width());
      } else if (sx !== 1 || sy !== 1) {
        u.width = Math.max(1, n.width() * sx);
        if (el.type !== "line") u.height = Math.max(0.1, n.height() * sy);
      }
      upd.set(el.id, u);
    }
    if (!upd.size) return;
    setEls((a) => {
      let changed = false;
      const next = a.map((x) => {
        const u = upd.get(x.id);
        if (!u || (Object.keys(u) as (keyof El)[]).every((k) => x[k] === u[k])) return x;
        changed = true;
        return { ...x, ...u } as El;
      });
      return changed ? next : a;
    });
  };

  // Rectángulo de selección: arrastrar sobre la hoja vacía
  const toMm = (stage: Konva.Stage) => {
    const p = stage.getPointerPosition()!;
    return { x: (p.x - pad.x) / zoom, y: (p.y - pad.y) / zoom };
  };
  const emptyHit = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => e.target === e.target.getStage() || e.target.name() === "paper";
  const endMarquee = () => {
    const from = marqueeFrom.current;
    marqueeFrom.current = null;
    if (!from || !marquee) return setMarquee(null);
    const layer = layerRef.current!;
    const hit = els.filter((el) => {
      const b = el.visible && !el.locked ? layer.findOne("#" + el.id)?.getClientRect({ relativeTo: layer }) : undefined;
      return !!b && b.x < marquee.x + marquee.w && b.x + b.width > marquee.x && b.y < marquee.y + marquee.h && b.y + b.height > marquee.y;
    });
    const groups = new Set(hit.map((e) => e.group).filter(Boolean));
    const ids = els.filter((e) => hit.includes(e) || (e.group && groups.has(e.group))).map((e) => e.id);
    setSels((cur) => (from.add ? [...new Set([...cur, ...ids])] : ids));
    setMarquee(null);
  };

  const ball = `glow glow-soft grid size-11 place-items-center rounded-full bg-surface text-ink shadow-[0_8px_24px_-8px_rgb(14_26_43/0.45)] ring-1 ring-laguna/60 lift hover:text-mare disabled:pointer-events-none disabled:opacity-40 ${focus}`;
  const small = `${secondary} px-3 py-1.5 text-xs`;
  const pillOpt = (on: boolean) => (on ? chipOn : chip);
  const pct = Math.round(Math.min(mul, maxMul) * 100);
  const hasTable = hist.pages.some((pg) => pg.some((e) => e.type === "text" && e.table));

  // Panel «Elemento»: columna derecha en escritorio y pestaña «Strumenti» en móvil (mismo JSX en los dos sitios)
  // Esquinas de la imagen seleccionada: cuatro formas rápidas (fracción del lado menor) y los mm exactos
  const imageCorners =
    cur?.type === "image" ? (
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-1.5">
          {([["Retti", 0], ["Morbidi", 0.12], ["Arrotondati", 0.3], ["Cerchio", 0.5]] as const).map(([name, f]) => {
            const m = Math.min(cur.width, cur.height);
            const on = Math.abs((cur.radius ?? 0) / m - f) < 0.02;
            return (
              <button key={name} type="button" aria-pressed={on} className={`${small} justify-center ${on ? "bg-mare/15" : ""}`} onClick={() => patch(cur.id, { radius: f * m })}>
                {tr(name)}
              </button>
            );
          })}
        </div>
        <Num label={tr("Angoli (mm)")} value={cur.radius ?? 0} min={0} onChange={(v) => patch(cur.id, { radius: v })} />
      </div>
    ) : null;
  // Degradado a transparente de la imagen seleccionada: dirección y dónde empieza
  const imageFade =
    cur?.type === "image" ? (
      <div className="space-y-3">
        <Seg<FadeDir | "none">
          label={tr("Dissolvenza")}
          value={cur.fade?.dir ?? "none"}
          options={[["none", tr("No")], ["down", "↓"], ["up", "↑"], ["right", "→"], ["left", "←"], ["radial", "◎"]]}
          onChange={(v) => patch(cur.id, { fade: v === "none" ? undefined : { dir: v, from: cur.fade?.from ?? 0.4 } })}
        />
        {cur.fade && (
          <label className="flex items-center gap-2 text-[13px] font-semibold">
            {tr("Inizio")}
            <Range min={0} max={90} step={5} value={Math.round(cur.fade.from * 100)} label={tr("Inizio della sfumatura")} format={(v) => `${v}%`} onChange={(v) => patch(cur.id, { fade: { ...cur.fade!, from: v / 100 } })} />
            <span className="w-10 text-right font-normal tabular-nums">{Math.round(cur.fade.from * 100)}%</span>
          </label>
        )}
      </div>
    ) : null;
  // Edición en conjunto (varios elementos seleccionados): un cambio se aplica a los del tipo al que corresponde
  type TextEl = Extract<El, { type: "text" }>;
  type FillEl = Exclude<El, { type: "image" } | { type: "tiles" }>;
  type ShapeLike = Extract<El, { type: "rect" }> | Extract<El, { type: "shape" }>;
  const isText = (e: El): e is TextEl => e.type === "text";
  const isFill = (e: El): e is FillEl => e.type !== "image" && e.type !== "tiles";
  const isShapeLike = (e: El): e is ShapeLike => e.type === "rect" || (e.type === "shape" && !SHAPES[e.kind].stroke);
  const isImg = (e: El): e is Extract<El, { type: "image" }> => e.type === "image";
  const putSel = (pick: (e: El) => boolean, p: Partial<El>) => {
    const hit = selEls.filter((x) => !x.locked && pick(x));
    if (!hit.length) return;
    noteLast(hit[0], p);
    setEls((a) => a.map((x) => (sels.includes(x.id) && !x.locked && pick(x) ? merged(x, p) : x)), `multi:${Object.keys(p).join()}`);
  };
  const mTexts = selEls.filter(isText);
  const mFill = selEls.filter(isFill);
  const mShapes = selEls.filter(isShapeLike);
  const isRaster = (e: El) => e.type === "image" && !e.qr && !isVector(e);
  const mRaster = selEls.filter(isImg).filter(isRaster);
  // Los colores de lo seleccionado, sin repetir; al cambiar uno, cambia allí donde aparezca
  const colorsIn = (a: El[]) => [...new Set(a.filter((x) => sels.includes(x.id) && !x.locked).flatMap(colorsOf))].slice(0, 16);
  const selColors = sels.length ? colorsIn(els) : [];
  const recolorSel = (i: number, hex: string) => {
    setEls((a) => {
      const from = colorsIn(a)[i];
      return from && from !== hex.toLowerCase() ? a.map((x) => (sels.includes(x.id) && !x.locked ? recolor(x, from, hex.toLowerCase()) : x)) : a;
    }, `recolor:${i}`);
  };
  const mImgs = selEls.filter(isImg);
  // Cajas de los seleccionados en mm (las que usa también «alinear»)
  const boxesOfSel = () => {
    const layer = layerRef.current!;
    return selEls.flatMap((e) => {
      const b = !e.locked ? layer.findOne("#" + e.id)?.getClientRect({ relativeTo: layer }) : undefined;
      return b ? [{ id: e.id, b }] : [];
    });
  };
  // Distribuir: el mismo espacio entre elementos (el primero y el último no se mueven)
  const distribute = (axis: "x" | "y") => {
    const boxes = boxesOfSel();
    if (boxes.length < 3) return;
    const [pos, size] = axis === "x" ? (["x", "width"] as const) : (["y", "height"] as const);
    boxes.sort((p, q) => p.b[pos] - q.b[pos]);
    const first = boxes[0].b[pos];
    const lastBox = boxes[boxes.length - 1].b;
    const gap = (lastBox[pos] + lastBox[size] - first - boxes.reduce((a, o) => a + o.b[size], 0)) / (boxes.length - 1);
    const delta = new Map<string, number>();
    let at = first;
    for (const o of boxes) {
      delta.set(o.id, at - o.b[pos]);
      at += o.b[size] + gap;
    }
    setEls((a) => a.map((x) => (delta.has(x.id) ? (axis === "x" ? { ...x, x: x.x + delta.get(x.id)! } : { ...x, y: x.y + delta.get(x.id)! }) : x)));
  };
  // Misma anchura o altura que el primer elemento seleccionado (el alto de textos y líneas no se toca)
  const sameSize = (dim: "width" | "height") => {
    const ref = els.find((x) => x.id === sels[0]);
    if (!ref) return;
    setEls((a) => a.map((x) => (sels.includes(x.id) && !x.locked && (dim === "width" || (x.type !== "text" && x.type !== "line")) ? ({ ...x, [dim]: ref[dim] } as El) : x)));
  };
  // Barra de texto (como en Canva): en la cabecera, en lugar del aviso, cuando la selección tiene algún texto. Cambia todos los textos seleccionados
  const tx0 = mTexts[0];
  // Escribiendo con una parte del texto seleccionada (no todo): el formato es solo para esa parte, y la barra muestra el suyo
  const edEl = editing ? mTexts.find((x) => x.id === editing) : undefined;
  const part = edEl && edSel && edSel.b > edSel.a && !(edSel.a === 0 && edSel.b >= edEl.text.length) ? edSel : null;
  // Con el cursor (sin selección) dentro del texto: lo que se escriba ahí; la barra muestra el formato de ese punto
  // (el del carácter anterior, como el cursor) o el que se acaba de elegir para escribir
  const caret = edEl && edSel && edSel.a === edSel.b && edEl.text.length > 0 ? edSel.a : null;
  const tx = tx0 && edEl && part ? { ...edEl, ...styleAt(edEl, part.a) } : tx0 && edEl && caret !== null ? { ...edEl, ...(edPend ?? styleAt(edEl, Math.max(0, caret - 1))) } : tx0;
  const styleText = (p: Partial<TextEl>, at = part) => {
    if (edEl && at) patch(edEl.id, { marks: applyMark(edEl, at.a, at.b, p) }, false);
    else if (caret !== null && richRef.current) {
      const own = Object.fromEntries(MARK_KEYS.flatMap((k) => (p[k] !== undefined ? [[k, p[k]]] : [])));
      if (Object.keys(own).length) richRef.current.pend(own);
      const rest = Object.fromEntries(Object.entries(p).filter(([k]) => !(MARK_KEYS as readonly string[]).includes(k)));
      if (Object.keys(rest).length) putSel(isText, rest); // alineación, interlineado…: de toda la caja
      return;
    } else putSel(isText, p);
    if (edEl) setEdVer((v) => ({ id: edEl.id, n: (v.id === edEl.id ? v.n : 0) + 1 })); // la caja se repinta con el nuevo formato
  };
  // Vista previa de una letra de la lista (sin tocar el historial): lo que haría styleText, solo para dibujarlo
  const previewOf = (p: Partial<TextEl>): El[] | null => {
    if (edEl && part) return els.map((x) => (x.id === edEl.id ? { ...edEl, marks: applyMark(edEl, part.a, part.b, p) } : x));
    if (caret !== null) return null; // con el cursor solo cambia lo que se escriba después
    return els.map((x) => (sels.includes(x.id) && !x.locked && isText(x) ? merged(x, p) : x));
  };
  const fontView = (fontOpen && fontPreview && previewOf({ fontFamily: fontPreview })) || els;
  // Con una forma elegida, la que crearía un clic sigue al puntero sobre la hoja (hasta empezar a arrastrar)
  const shownGhost = ghost ?? (tool && !drag ? cursorGhost : null);
  const viewEls = shownGhost ? [...fontView, shownGhost] : fontView;
  const barBtn = `glow grid size-9 shrink-0 place-items-center rounded-lg text-ink/80 hover:bg-laguna/30 ${focus}`;
  const barOn = "bg-laguna/40 text-ink";
  const stepSize = (k: number) => tx && styleText({ fontSize: Math.max(2, Math.round((tx.fontSize + k) * 10) / 10) });
  // También mientras se escribe sobre la hoja (con todo el texto seleccionado al añadirlo): los botones no le quitan el
  // foco a la caja de texto (mousedown sin efecto por defecto), así que se puede seguir escribiendo después de dar formato
  const textTools = tx && (
    <>
        <button type="button" data-font-btn aria-haspopup="true" aria-expanded={fontOpen} title={tr("Carattere")} className={`glow flex h-9 w-36 shrink-0 items-center justify-between gap-1 rounded-lg border border-laguna px-2.5 text-[15px] hover:bg-laguna/30 ${focus}`}
          style={{ fontFamily: (() => { const f = FONTS.find((x) => x.key === tx.fontFamily); return f ? `var(${f.cssVar}), ${f.fallback}` : undefined; })() }} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setFontPos({ left: r.left, top: r.bottom + 8 }); setFontPreview(null); setFontOpen((o) => !o); }}>
          <span className="truncate">{FONTS.find((x) => x.key === tx.fontFamily)?.label ?? tx.fontFamily}</span>
          <span aria-hidden className="text-xs text-ink/60">▾</span>
        </button>
        <div className="glow flex h-9 shrink-0 items-center rounded-lg border border-laguna">
          <button type="button" className={`${barBtn} size-8`} aria-label={tr("Riduci dimensione")} onClick={() => stepSize(-0.5)}>−</button>
          <NumInput aria-label={tr("Dimensione (mm)")} title={tr("Dimensione (mm)")} min={2} step={0.5} value={tx.fontSize} onCommit={(v) => styleText({ fontSize: v })}
            className="w-12 bg-transparent text-center text-sm tabular-nums outline-none" />
          <button type="button" className={`${barBtn} size-8`} aria-label={tr("Aumenta dimensione")} onClick={() => stepSize(0.5)}>+</button>
        </div>
        <ColorButton value={tx.fill} onChange={(hex) => styleText({ fill: hex })} tr={tr} label={tr("Colore")} className={`${barBtn} relative cursor-pointer aria-expanded:bg-mare/15`}>
          <span aria-hidden className="text-[17px] font-bold leading-none">A</span>
          <span aria-hidden className="absolute bottom-1.5 left-2 right-2 h-1 rounded-full ring-1 ring-ink/20" style={{ background: tx.fill }} />
        </ColorButton>
        <span aria-hidden className="mx-0.5 h-6 w-px shrink-0 bg-laguna" />
        <Tip label={tr("Grassetto")}><button type="button" aria-pressed={tx.bold} aria-label={tr("Grassetto")} className={`${barBtn} font-bold ${tx.bold ? barOn : ""}`} onClick={() => styleText({ bold: !tx.bold })}>B</button></Tip>
        <Tip label={tr("Corsivo")}><button type="button" aria-pressed={tx.italic} aria-label={tr("Corsivo")} className={`${barBtn} font-serif italic ${tx.italic ? barOn : ""}`} onClick={() => styleText({ italic: !tx.italic })}>I</button></Tip>
        <Tip label={tr("Sottolineato")}><button type="button" aria-pressed={!!tx.underline} aria-label={tr("Sottolineato")} className={`${barBtn} underline underline-offset-2 ${tx.underline ? barOn : ""}`} onClick={() => styleText({ underline: !tx.underline })}>U</button></Tip>
        {(["left", "center", "right"] as const).map((al) => {
          const t = tr(`Allinea testo ${al === "left" ? "a sinistra" : al === "center" ? "al centro" : "a destra"}`);
          return (
            <Tip key={al} label={t}>
              <button type="button" aria-pressed={tx.align === al} aria-label={t} className={`${barBtn} ${tx.align === al ? barOn : ""}`} onClick={() => putSel(isText, { align: al })}>
                <Icon d={al === "left" ? ICONS.alignLeft : al === "center" ? ICONS.alignCenter : ICONS.alignRight} className="size-[18px]" />
              </button>
            </Tip>
          );
        })}
        <span aria-hidden className="mx-0.5 h-6 w-px shrink-0 bg-laguna" />
        <label title={tr("Interlinea")} className="glow flex h-9 shrink-0 items-center gap-1 rounded-lg border border-laguna pl-2 text-xs text-ink/70">
          <span aria-hidden>↕</span>
          <NumInput aria-label={tr("Interlinea")} min={0.5} step={0.1} round={100} value={tx.lineHeight ?? 1.2} onCommit={(v) => putSel(isText, { lineHeight: v })}
            className="w-9 bg-transparent text-center text-sm text-ink tabular-nums outline-none" />
          <span className="flex h-full w-7 shrink-0 flex-col border-l border-laguna">
            {([["up", 0.1, "Aumenta interlinea"], ["down", -0.1, "Riduci interlinea"]] as const).map(([d, by, name]) => (
              <button key={d} type="button" aria-label={tr(name)} title={tr(name)} disabled={by < 0 && (tx.lineHeight ?? 1.2) <= 0.5}
                className={`grid min-h-0 flex-1 cursor-pointer place-items-center text-ink/70 transition-colors hover:bg-laguna/40 hover:text-ink active:bg-laguna/60 disabled:pointer-events-none disabled:opacity-30 ${d === "up" ? "rounded-tr-[7px]" : "rounded-br-[7px]"} ${focus}`}
                onClick={() => putSel(isText, { lineHeight: Math.max(0.5, Math.round(((tx.lineHeight ?? 1.2) + by) * 100) / 100) })}>
                <Icon d={ICONS[d]} className="size-3.5" />
              </button>
            ))}
          </span>
        </label>
        <Tip label={tr("Copia stile")}><button type="button" aria-label={tr("Copia stile")} className={barBtn} onClick={() => setStyleClip({ fontFamily: tx.fontFamily, fontSize: tx.fontSize, bold: tx.bold, italic: tx.italic, underline: tx.underline, align: tx.align, fill: tx.fill, grad: tx.grad, lineHeight: tx.lineHeight, opacity: tx.opacity })}><Icon d={ICONS.copy} className="size-[18px]" /></button></Tip>
        <Tip label={tr("Applica stile")}><button type="button" aria-label={tr("Applica stile")} disabled={!styleClip} className={`${barBtn} disabled:text-ink/30`} onClick={() => styleClip && styleText(styleClip)}><PaintBrushIcon size={18} weight="fill" aria-hidden /></button></Tip>
    </>
  );
  const fontPop = tx && (
    <>
      {/* Fuera de la cabecera (portal): la cabecera lleva overflow-hidden y recortaba la lista, que se despliega por debajo de ella */}
      {fontOpen && fontPos && createPortal(
        <div data-font-pop style={{ left: fontPos.left, top: fontPos.top }} className="fixed z-50 w-60 rounded-xl border border-laguna/60 bg-surface p-1 shadow-[0_10px_30px_-10px_rgb(14_26_43/0.35)]"
          onMouseDown={(e) => { if ((e.target as Element).closest("button")) e.preventDefault(); }}>
          <FontList value={tx.fontFamily} tr={tr} onPreview={setFontPreview} onPick={(k) => { setFontPreview(null); styleText({ fontFamily: k }); setFontOpen(false); }} />
        </div>,
        document.body,
      )}
    </>
  );
  const textBar = !narrow && tx && (
    <div data-text-bar className="relative flex min-w-0 flex-1 items-end justify-center self-stretch"
      onMouseDown={(e) => { if ((e.target as Element).closest("button")) e.preventDefault(); }}>
      {/* Pestaña: borde degradado arriba y a los lados; abajo se funde con la línea degradada de la cabecera */}
      <div role="toolbar" aria-label={tr("Testo")} className="ring-grad ring-grad-open relative flex items-center gap-1.5 rounded-t-2xl px-4 pt-2.5 pb-3"
        onKeyDown={(e) => e.key === "Escape" && fontOpen && (e.stopPropagation(), setFontOpen(false))}>
        {/* Curvas hacia fuera en las esquinas de abajo: los lados de la pestaña se funden con la línea de la cabecera */}
        <svg aria-hidden viewBox="0 0 14 13" className="pointer-events-none absolute bottom-0 -left-3 h-[13px] w-[14px] overflow-visible"><path d="M13 0 A12 12 0 0 1 1 12" fill="none" stroke="#13398f" strokeWidth="2" /></svg>
        <svg aria-hidden viewBox="0 0 14 13" className="pointer-events-none absolute -right-3 bottom-0 h-[13px] w-[14px] overflow-visible"><path d="M1 0 A12 12 0 0 0 13 12" fill="none" stroke="#56c2ff" strokeWidth="2" /></svg>
        {textTools}
      </div>
      {fontPop}
    </div>
  );
  // Fondo del lienzo. Modo claro: degradado del color de la hoja (aclarado) a blanco, con los puntos encima; con la hoja
  // blanca, azul claro. Si la hoja lleva degradado, se toma su segundo color. Modo oscuro: blanco.
  const tint = (() => {
    const c = bgGrad && bgGrad.to !== TRANSPARENT ? bgGrad.to : bg;
    return /^#f{6}$/i.test(c) || c.toLowerCase() === PAPER_WHITE ? "#d3e3ff" : `color-mix(in oklab, ${c} 35%, white)`;
  })();
  // Varios colores claros que se van alternando (canvas-drift, globals.css); el primero, el de la hoja. Igual en modo oscuro:
  // la mesa del editor libre es clara en los dos temas, ahora también con el color en movimiento
  const canvasBg = { backgroundColor: "#ffffff", "--canvas-dot": "#d3dae6", backgroundImage: `radial-gradient(#c5d3ea 1px, transparent 1px), linear-gradient(135deg, ${tint} 0%, #ffffff 18%, #d6e4ff 34%, #ffffff 46%, #e8defc 60%, #ffffff 72%, #d4f2e8 84%, #ffe3d1 100%)`, backgroundSize: "16px 16px, 400% 400%" } as React.CSSProperties;
  const properties = sels.length > 0 && (
    <div>
      {!narrow && <PanelHead title={cur ? label(cur, tr) : `${sels.length} ${tr("elementi")}`} hint={cur ? tr("Elemento selezionato") : tr("Selezione multipla")} onClose={() => { setEditing(null); setSels([]); }} tr={tr} />}
      {cur?.type === "image" && cur.qr && (
        <Block title={tr("Codice QR")}>
          <p className="text-sm break-words text-ink/70">{cur.qr.value}</p>
          <button type="button" className={`${secondary} w-full justify-center`} onClick={() => { setSub(""); setPanel("qr"); setMobile("qr"); }}>
            <Icon d={ICONS.edit} className="size-4" />
            {tr("Modifica il codice")}
          </button>
        </Block>
      )}
      {cur?.type === "text" && (
        <Block title={tr("Testo")}>
          <button className={`${secondary} w-full justify-center`} onClick={() => { setMobile(""); setEditing(cur.id); }}>
            <Icon d={ICONS.edit} className="size-4" />
            {tr("Modifica testo")}
          </button>
          <p className="text-xs text-ink/70">{tr("Oppure doppio clic sul testo, sulla carta.")}</p>
          {cur.link && (
            <div className="flex items-center gap-2 rounded-lg bg-laguna/25 px-3 py-2 text-xs">
              <span className="min-w-0 flex-1">
                {tr("Collegato al menù importato")}: <b>{linkLabel(cur.link, tr)}</b>
              </span>
              <button type="button" className={`glow glow-soft rounded-md px-2 py-1 font-semibold hover:bg-laguna/40 ${focus}`} title={tr("Il testo non si aggiornerà più con il menù importato")} onClick={() => patch(cur.id, { link: undefined })}>{tr("Scollega")}</button>
            </div>
          )}
          <Switch checked={!!cur.table} onChange={(v) => patch(cur.id, { table: v })}>{tr("Numero di tavolo (diverso per ogni copia)")}</Switch>
        </Block>
      )}
      {cur && cur.type !== "image" && (
        <Block title={tr("Colore")}>
          <ColorRow value={cur.fill} onChange={(hex) => patch(cur.id, { fill: hex })} tr={tr} label={cur.grad ? tr("Colore iniziale") : tr("Colore")} />
          {cur.type !== "tiles" && <GradientControls fill={cur.fill} grad={cur.grad} onChange={(g) => patch(cur.id, { grad: g })} tr={tr} />}
        </Block>
      )}
      {cur && (cur.type === "rect" || (cur.type === "shape" && !SHAPES[cur.kind].stroke)) && (
        <Block title={tr("Riempimento")}>
          <Seg label={tr("Riempimento")} value={cur.hollow ? "line" : "fill"} onChange={(v) => patch(cur.id, { hollow: v === "line" })} options={[["fill", tr("Pieno")], ["line", tr("Solo bordo")]] as const} />
          {cur.hollow && <Num label={tr("Spessore bordo (mm)")} value={cur.borderW ?? 1} min={0.1} step={0.1} onChange={(v) => patch(cur.id, { borderW: v })} />}
          {cur.hollow && <InnerFill value={cur.inner} onChange={(c) => patch(cur.id, { inner: c })} tr={tr} />}
        </Block>
      )}
      {cur?.type === "image" && (
        <Block title={tr(cur.qr || isVector(cur) ? "Colore" : "Colore dell'immagine")}>
          {!cur.qr && !isVector(cur) ? <ImageTint key={cur.id} src={cur.src} value={cur.tint} onChange={(tint) => patch(cur.id, { tint })} tr={tr} />
            : selColors.length === 1 ? <ColorRow value={selColors[0]} onChange={(hex) => recolorSel(0, hex)} tr={tr} label={tr("Colore")} />
            : <><Swatches colors={selColors} onChange={recolorSel} tr={tr} /><p className="text-xs text-ink/60">{tr("Tocca un colore per cambiarlo.")}</p></>}
          {cur.qr && !qrReadable(cur.qr) && <p role="alert" className="text-sm text-red-600">{tr("Poco contrasto: i telefoni potrebbero non leggerlo. Usa colori scuri su uno sfondo chiaro.")}</p>}
        </Block>
      )}
      {sels.length > 1 && selColors.length > 0 && (
        <Block title={tr("Colori della selezione")}>
          <Swatches colors={selColors} onChange={recolorSel} tr={tr} />
          <p className="text-xs text-ink/60">{tr("Tocca un colore per cambiarlo ovunque nella selezione.")}</p>
        </Block>
      )}
      <Block title={tr("Azioni")}>
        <div className="flex flex-wrap gap-1.5">
          <Tip label={tr("Duplica")} hint="Ctrl+D"><button className={iconBtn} aria-label={tr("Duplica")} onClick={duplicateSel}><Icon d={ICONS.copy} className="size-[18px]" /></button></Tip>
          <Tip label={tr("Copia")} hint="Ctrl+C"><button className={iconBtn} aria-label={tr("Copia")} onClick={copySel}><Icon d={ICONS.clip} className="size-[18px]" /></button></Tip>
          <Tip label={tr("Incolla")} hint="Ctrl+V"><button className={iconBtn} aria-label={tr("Incolla")} disabled={!hasClip} onClick={pasteClip}><Icon d={ICONS.paste} className="size-[18px]" /></button></Tip>
          <Tip label={tr("Salva come complemento")} hint={tr("Lo ritrovi in ogni progetto")}><button className={iconBtn} aria-label={tr("Salva come complemento")} onClick={() => { setSub("parts"); setPanel("elements"); setMobile("elements"); }}><Icon d={ICONS.puzzle} className="size-[18px]" /></button></Tip>
          {sels.length > 1 && <Tip label={tr("Raggruppa")} hint={tr("Ctrl+G: si spostano insieme")}><button className={iconBtn} aria-label={tr("Raggruppa")} onClick={group}><Icon d={ICONS.group} className="size-[18px]" /></button></Tip>}
          {selEls.some((x) => x.group) && <Tip label={tr(sels.length === 1 ? "Togli dal gruppo" : "Separa")} hint={sels.length === 1 ? tr("Gli altri restano uniti") : tr("Ctrl+Maiusc+G")}><button className={iconBtn} aria-label={tr(sels.length === 1 ? "Togli dal gruppo" : "Separa")} onClick={ungroup}><Icon d={ICONS.ungroup} className="size-[18px]" /></button></Tip>}
          <Tip label={tr("Blocca")} hint={tr("Non si sposta né si seleziona")}><button className={iconBtn} aria-label={tr("Blocca")} onClick={lockSel}><Icon d={ICONS.lock} className="size-[18px]" /></button></Tip>
          <Tip label={tr("Elimina")} hint={tr("Canc")}><button className={iconBtn} aria-label={tr("Elimina")} onClick={removeSel}><Icon d={ICONS.trash} className="size-[18px]" /></button></Tip>
        </div>
      </Block>
      <Block title={tr("Ordine")}>
        <div className="flex flex-wrap gap-1.5">
          {ORDER.map(([how, t, hint, icon]) => (
            <Tip key={how} label={tr(t)} hint={tr(hint)}>
              <button className={`${iconBtn} disabled:opacity-35`} aria-label={tr(t)} disabled={how === "front" || how === "forward" ? atFront : atBack} onClick={() => reorder(how)}><Icon d={ICONS[icon]} className="size-[18px]" /></button>
            </Tip>
          ))}
        </div>
      </Block>
      <Block title={tr("Allineamento")}>
        <div className="grid grid-cols-3 gap-1.5">
          {([["l", tr("Sinistra"), "a sinistra"], ["c", tr("Centro"), "al centro"], ["r", tr("Destra"), "a destra"], ["t", tr("Alto"), "in alto"], ["m", tr("Mezzo"), "al centro in verticale"], ["b", tr("Basso"), "in basso"]] as const).map(([m, t, d]) => (
            <button key={m} title={tr(`Allinea ${d}`)} aria-label={tr(`Allinea ${d}`)} className={`${small} justify-center`} onClick={() => align(m)}>{t}</button>
          ))}
        </div>
      </Block>
      {sels.length > 1 && (
        <>
          <Block title={tr("Disposizione")}>
            <div className="grid grid-cols-2 gap-1.5">
              <button type="button" title={tr("Distribuisci in orizzontale")} disabled={selEls.length < 3} className={`${small} justify-center`} onClick={() => distribute("x")}>{tr("Orizzontale")}</button>
              <button type="button" title={tr("Distribuisci in verticale")} disabled={selEls.length < 3} className={`${small} justify-center`} onClick={() => distribute("y")}>{tr("Verticale")}</button>
              <button type="button" title={tr("Stessa larghezza")} className={`${small} justify-center`} onClick={() => sameSize("width")}>{tr("Larghezza")}</button>
              <button type="button" title={tr("Stessa altezza")} className={`${small} justify-center`} onClick={() => sameSize("height")}>{tr("Altezza")}</button>
            </div>
          </Block>
          {mShapes.length > 0 && (
            <Block title={tr("Riempimento")}>
              <Seg label={tr("Riempimento")} value={mShapes[0].hollow ? "line" : "fill"} onChange={(v) => putSel(isShapeLike, { hollow: v === "line" })} options={[["fill", tr("Pieno")], ["line", tr("Solo bordo")]] as const} />
              {mShapes[0].hollow && <Num label={tr("Spessore bordo (mm)")} value={mShapes[0].borderW ?? 1} min={0.1} step={0.1} onChange={(v) => putSel(isShapeLike, { borderW: v })} />}
              {mShapes[0].hollow && <InnerFill value={mShapes[0].inner} onChange={(c) => putSel(isShapeLike, { inner: c })} tr={tr} />}
            </Block>
          )}
          {mFill.length > 0 && (
            <Block title={tr("Tutto dello stesso colore")}>
              <ColorRow value={mFill[0].fill} onChange={(hex) => putSel(isFill, { fill: hex })} tr={tr} label={mFill[0].grad ? tr("Colore iniziale") : tr("Colore")} />
              <GradientControls fill={mFill[0].fill} grad={mFill[0].grad} onChange={(g) => putSel(isFill, { grad: g })} tr={tr} />
            </Block>
          )}
          {mRaster.length > 0 && (
            <Block title={tr("Colore dell'immagine")}>
              <ImageTint key={mRaster[0].id} src={mRaster[0].src} value={mRaster[0].tint} onChange={(tint) => putSel(isRaster, { tint })} tr={tr} />
            </Block>
          )}
          {mImgs.length > 0 && (
            <Block title={tr("Bordi dell'immagine")}>
              <Num label={tr("Angoli (mm)")} value={mImgs[0].radius ?? 0} min={0} onChange={(v) => putSel(isImg, { radius: v })} />
            </Block>
          )}
          <Block title={tr("Aspetto")}>
            <label className="flex items-center gap-2 text-[13px] font-semibold">
              {tr("Opacità")}
              <Range min={0} max={1} step={0.05} value={selEls[0]?.opacity ?? 1} label={tr("Opacità")} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => putSel(() => true, { opacity: v })} />
              <span className="w-10 text-right font-normal tabular-nums">{Math.round((selEls[0]?.opacity ?? 1) * 100)}%</span>
            </label>
          </Block>
        </>
      )}
      {cur && (
        <Block title={tr("Posizione e misure")}>
          <div className="space-y-3">
            <Num label="X (mm)" value={cur.x} onChange={(v) => patch(cur.id, { x: v })} />
            <Num label="Y (mm)" value={cur.y} onChange={(v) => patch(cur.id, { y: v })} />
            <Num label={tr("Larghezza (mm)")} value={cur.width} min={1} onChange={(v) => patch(cur.id, { width: v })} />
            {cur.type !== "text" && <Num label={tr("Altezza (mm)")} value={cur.height} min={1} onChange={(v) => patch(cur.id, { height: v })} />}
            <Num label={tr("Rotazione (°)")} value={cur.rotation} onChange={(v) => patch(cur.id, { rotation: v })} />
          </div>
        </Block>
      )}
      {imageCorners && <Block title={tr("Bordi dell'immagine")}>{imageCorners}</Block>}
      {imageFade && <Block title={tr("Dissolvenza")}>{imageFade}</Block>}
      {cur && (
        <Block title={tr("Aspetto")}>
          <label className="flex items-center gap-2 text-[13px] font-semibold">
            {tr("Opacità")}
            <Range min={0} max={1} step={0.05} value={cur.opacity} label={tr("Opacità")} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => patch(cur.id, { opacity: v })} />
            <span className="w-10 text-right font-normal tabular-nums">{Math.round(cur.opacity * 100)}%</span>
          </label>
          {cur.type === "rect" && <Num label={tr("Angoli (mm)")} value={cur.radius} min={0} onChange={(v) => patch(cur.id, { radius: v })} />}
          {cur.type === "tiles" && <Num label={tr("Dimensione maiolica")} value={cur.k} min={0.1} step={0.1} onChange={(v) => patch(cur.id, { k: v })} />}
          {cur.type === "line" && (
            <>
              <Num label={tr("Spessore (mm)")} value={cur.thickness} min={0.1} step={0.1} onChange={(v) => patch(cur.id, { thickness: v })} />
              <Switch checked={cur.dash} onChange={(v) => patch(cur.id, { dash: v })}>{tr("Punteggiata")}</Switch>
            </>
          )}
        </Block>
      )}
    </div>
  );
  const hint = tr("Seleziona un elemento per modificarlo, oppure trascina sulla carta per selezionarne di più (Maiusc per aggiungere). Frecce per spostare (Maiusc = 5 mm).");

  // Plantillas de texto y formas de las secciones «Testo» y «Forme»
  const textPresets: { name: string; hint: string; cls: string; o: Partial<Extract<El, { type: "text" }>> }[] = [
    { name: tr("Titolo"), hint: tr("Per il nome del locale o le sezioni"), cls: "text-xl font-bold", o: { fontSize: 16, bold: true, fontFamily: "display", width: 170 } },
    { name: tr("Sottotitolo"), hint: tr("Per le categorie del menù"), cls: "text-base font-semibold", o: { fontSize: 10, bold: true, width: 170 } },
    { name: tr("Corpo"), hint: tr("Per piatti, ingredienti e prezzi"), cls: "text-sm", o: { fontSize: 6, width: 170 } },
  ];
  // Al pasar por una forma u objeto del panel (o con el foco): se ve en el centro de la hoja, translúcida, con su tamaño por defecto
  const previewTool = (id: string) => {
    const show = () => setGhost(toolGhost(drawTool(id), w / 2, h / 2));
    return { onMouseEnter: show, onFocus: show, onMouseLeave: () => setGhost(null), onBlur: () => setGhost(null) };
  };
  const kinds = (stroke: boolean) => (Object.keys(SHAPES) as ShapeKind[]).filter((k) => SHAPES[k].stroke === stroke);
  const on = (id: string) => (tool?.id === id ? " ring-2 ring-mare bg-mare/15" : ""); // la herramienta activa
  const tile = `flex flex-col items-center gap-1.5 rounded-lg bg-laguna/20 px-2 py-3 text-center glow lift hover:bg-laguna/35 ${focus}`;
  const shapes = [
    { id: "rect", name: tr("Rettangolo"), hint: tr("Un riquadro pieno, utile come sfondo"), icon: ICONS.rect },
    { id: "circle", name: tr("Cerchio"), hint: tr("Un cerchio pieno, anche per le icone"), icon: ICONS.circle },
    { id: "line", name: tr("Linea"), hint: tr("Separa le sezioni del menù"), icon: ICONS.line },
    { id: "dotted", name: tr("Punteggiata"), hint: tr("Per guidare l'occhio fino al prezzo"), icon: ICONS.dots },
  ];

  const quick = `glow lift grid aspect-square place-items-center rounded-lg bg-laguna/20 hover:bg-laguna/35 ${focus}`;
  const decoCat = DECO_CATEGORIES.find((k) => k.id === sub);
  const shapesBody = (
      <>
        <p className="text-sm text-ink/70">{tr("Scegli una forma e trascina sulla carta per disegnarla. Maiusc la mantiene proporzionata.")}</p>
        <div className="grid grid-cols-2 gap-2">
          {shapes.map((s) => (
            <button key={s.id} title={s.hint} aria-pressed={tool?.id === s.id} className={`flex flex-col items-center gap-1.5 rounded-lg bg-laguna/20 px-2 py-3 text-center glow lift hover:bg-laguna/35 ${focus}${on(s.id)}`} onClick={() => pickTool(s.id)} {...previewTool(s.id)}>
              <Icon d={s.icon} className="size-7 text-mare" />
              <span className="text-[13px] font-semibold">{s.name}</span>
              <span className="text-xs leading-tight text-ink/70">{s.hint}</span>
            </button>
          ))}
          {kinds(false).map((k) => (
            <button key={k} title={tr(SHAPES[k].hint)} aria-pressed={tool?.id === k} className={`${tile}${on(k)}`} onClick={() => pickTool(k)} {...previewTool(k)}>
              <ShapeIcon kind={k} className="size-7 text-mare" />
              <span className="text-[13px] font-semibold">{tr(SHAPES[k].label)}</span>
              <span className="text-xs leading-tight text-ink/70">{tr(SHAPES[k].hint)}</span>
            </button>
          ))}
        </div>
      </>
  );
  const objectsBody = (
      <>
        <p className="text-sm text-ink/70">{tr("Icone semplici: scegline una e trascina sulla carta per disegnarla. Poi cambia colore e misura.")}</p>
        <div className="grid grid-cols-2 gap-2">
          {kinds(true).map((k) => (
            <button key={k} title={tr(SHAPES[k].hint)} aria-pressed={tool?.id === k} className={`${tile}${on(k)}`} onClick={() => pickTool(k)} {...previewTool(k)}>
              <ShapeIcon kind={k} className="size-7 text-mare" />
              <span className="text-[13px] font-semibold">{tr(SHAPES[k].label)}</span>
              <span className="text-xs leading-tight text-ink/70">{tr(SHAPES[k].hint)}</span>
            </button>
          ))}
        </div>
      </>
  );
  const partsBody = (
      <>
        <p className="text-sm text-ink/70">{tr("Disegna alcune forme, selezionale insieme e salvale qui come complemento: le ritrovi in ogni progetto.")}</p>
        <div className="space-y-2 rounded-lg bg-laguna/20 p-3">
          <p className="text-[13px] font-semibold">
            {sels.length === 0 ? tr("Nessun elemento selezionato") : sels.length === 1 ? tr("1 elemento selezionato") : `${sels.length} ${tr("elementi selezionati")}`}
          </p>
          <input className={input} maxLength={40} aria-label={tr("Nome del complemento")} placeholder={tr("Nome del complemento")} value={partName}
            onChange={(e) => setPartName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && sels.length && savePart()} />
          <button className={`${primary} w-full`} disabled={!sels.length} onClick={savePart}>
            <Icon d={ICONS.save} className="size-[18px]" />
            {tr("Salva la selezione")}
          </button>
          {partMsg && <p role="status" className="text-xs text-ink/70">{partMsg}</p>}
        </div>
        {partList.length === 0 ? (
          <p className="text-sm text-ink/70">{tr("Ancora nessun complemento salvato.")}</p>
        ) : (
          <ul className="grid grid-cols-2 gap-2">
            {partList.map((p) => (
              <li key={p.id} className="lift relative flex flex-col gap-1 rounded-lg bg-surface p-2 ring-1 ring-laguna/60 hover:ring-mare/60">
                <button type="button" title={`${tr("Inserisci")} «${p.name}»`} aria-label={`${tr("Inserisci")} «${p.name}»`} className={`glow flex h-20 w-full items-center justify-center rounded-md bg-white p-1.5 ${focus}`} onClick={() => insertPart(p)}>
                  <FreeSvg page={p.els} paper="A4" bg="#ffffff" view={{ x: -1, y: -1, w: Math.max(p.w, 4) + 2, h: Math.max(p.h, 4) + 2 }} />
                </button>
                <div className="flex items-center gap-1">
                  <span className="min-w-0 flex-1 truncate text-[13px] font-semibold" title={p.name}>{p.name}</span>
                  <button type="button" aria-label={`${tr("Elimina")} «${p.name}»`} title={tr("Elimina")} className="grid size-7 shrink-0 place-items-center rounded-md text-ink/60 hover:bg-laguna/30 hover:text-ink" onClick={() => removePart(p)}>
                    <Icon d={ICONS.trash} className="size-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </>
  );
  // Secciones del editor: carril de iconos en escritorio; en móvil se apilan todas en la pestaña «Strumenti»
  const sections = [
    { id: "templates", label: tr("Modelli"), hint: tr("Design pronti da cambiare a piacere"), icon: ICONS.pages, body: (
      <>
        <TemplateLibrary key={sub} paper={paper} lang={lang} tr={tr} cat={sub} onOpen={setSub} onPick={addLibrary} />
      </>
    ) },
    { id: "elements", label: tr("Elementi"), hint: tr("Forme, icone e decorazioni"), icon: ICONS.rect, body: sub === "shapes" ? shapesBody : sub === "objects" ? objectsBody : sub === "parts" ? partsBody : decoCat ? (
      <DecoLibrary key={sub} cat={sub} onPick={addDeco} tr={tr} onPreview={(p) => setGhost(p ? { ...placed(decoEl(p), els), id: "__ghost", locked: true, opacity: 0.55 } : null)} />
    ) : (
      <>
        <section aria-label={tr("Forme")} className="space-y-2">
          <MoreHead title={tr("Forme")} more={tr("Vedi tutto")} onMore={() => setSub("shapes")} />
          <div className="grid grid-cols-4 gap-2">
            {shapes.slice(0, 4).map((x) => (
              <button key={x.id} type="button" title={x.name} aria-label={x.name} aria-pressed={tool?.id === x.id} className={`${quick}${on(x.id)}`} onClick={() => pickTool(x.id)} {...previewTool(x.id)}><Icon d={x.icon} className="size-7 text-mare" /></button>
            ))}
          </div>
        </section>
        <section aria-label={tr("Icone")} className="space-y-2">
          <MoreHead title={tr("Icone")} more={tr("Vedi tutto")} onMore={() => setSub("objects")} />
          <div className="grid grid-cols-4 gap-2">
            {kinds(true).slice(0, 4).map((k) => (
              <button key={k} type="button" title={tr(SHAPES[k].label)} aria-label={tr(SHAPES[k].label)} aria-pressed={tool?.id === k} className={`${quick}${on(k)}`} onClick={() => pickTool(k)} {...previewTool(k)}><ShapeIcon kind={k} className="size-7 text-mare" /></button>
            ))}
          </div>
        </section>
        <section aria-label={tr("Decorazioni")} className="space-y-2">
          <h3 className="text-sm font-bold">{tr("Decorazioni")}</h3>
          <DecoCategories onOpen={setSub} lang={lang} />
        </section>
        <section aria-label={tr("Complementi")} className="space-y-2">
          <MoreHead title={tr("Complementi")} more={partList.length ? `${tr("Vedi tutto")} (${partList.length})` : tr("Apri")} onMore={() => setSub("parts")} />
          <p className="text-xs text-ink/60">{tr("Forme unite da riusare nei prossimi progetti")}</p>
        </section>
      </>
    ) },
    { id: "text", label: tr("Testo"), hint: tr("Titoli e paragrafi da scrivere sulla carta"), icon: ICONS.text, body: (
      <>
        <p className="text-sm text-ink/70">{tr("Scegli uno stile, poi scrivi direttamente sulla carta.")}</p>
        {textPresets.map((p) => {
          const make = () => newText({ ...p.o, text: tr("Testo"), width: Math.min(p.o.width ?? 100, w - 40) });
          // Al pasar por encima (o con el foco), el texto aparece ya en la hoja, translúcido, donde se añadiría
          const show = () => setGhost({ ...placed(make(), els), id: "__ghost", locked: true, opacity: 0.55 });
          return (
          <button key={p.name} className={`flex w-full flex-col items-start gap-0.5 rounded-lg border border-laguna bg-surface px-3 py-3 text-left glow lift hover:border-mare hover:bg-laguna/15 ${focus}`}
            onMouseEnter={show} onFocus={show} onMouseLeave={() => setGhost(null)} onBlur={() => setGhost(null)}
            onClick={() => { setGhost(null); const t = make(); add(t); freshText.current = t.id; setMobile(""); setEditing(t.id); }}>
            <span className={p.cls}>{p.name}</span>
            <span className="text-xs text-ink/70">{p.hint}</span>
          </button>
          );
        })}
      </>
    ) },
    { id: "images", label: tr("Immagini"), hint: tr("Foto e loghi"), icon: ICONS.image, body: (
      <>
        <p className="text-sm text-ink/70">{tr("Carica una foto o un logo, oppure cercane una sul web. Le immagini grandi vengono ridotte per entrare nel salvataggio.")}</p>
        <label className={`${primary} relative w-full cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink`}>
          <Icon d={ICONS.image} className="size-[18px]" />
          {tr("Carica un'immagine")}
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => { addImage(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        <hr className="border-laguna/50" />
        <h3 className="text-[13px] font-semibold">{tr("Cerca sul web")}</h3>
        <ImageSearch onPick={addImage} tr={tr} lang={lang} />
      </>
    ) },
    { id: "qr", label: tr("Codice QR"), hint: tr("Link, Wi-Fi, telefono… da leggere con il telefono"), icon: ICONS.image, body: (
      <QrMaker key={cur?.type === "image" && cur.qr ? cur.id : "new"} initial={cur?.type === "image" ? cur.qr : undefined} tr={tr} onSave={saveQr} onNew={() => setSels([])} />
    ) },
    { id: "ai", label: tr("IA"), hint: tr("Crea un modello con l'intelligenza artificiale"), icon: ICONS.sparkles, body: (
      <>
        <p className="text-sm text-ink/70">{tr("Descrivi il tuo locale e lo stile che vuoi: creo un modello come nuova pagina.")}</p>
        <div>
          <span className="glow glow-soft block rounded-lg">
            <textarea
              className={`${input} block h-28 resize-none`} maxLength={500} aria-label={tr("Descrizione del modello")} placeholder={tr("Es. pizzeria elegante, toni caldi")}
              value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)}
            />
          </span>
          <p className="mt-1 text-right text-xs text-ink/60 tabular-nums">{aiPrompt.length}/500</p>
        </div>
        <button type="button" className={`${primary} w-full`} disabled={aiBusy} onClick={() => createTemplate()}>
          <Icon d={ICONS.sparkles} className="size-[18px]" />
          {aiBusy ? tr("Sto creando…") : tr("Crea modello")}
        </button>
        {aiMsg && <p role="status" className="text-sm text-ink/70">{aiMsg}</p>}
        <p className="text-xs text-ink/60">{tr("Senza un menù importato uso piatti di esempio.")}</p>
      </>
    ) },
    { id: "pages", label: tr("Pagine"), hint: tr("Aggiungi, duplica e ordina le pagine"), icon: ICONS.pages, body: (
      <>
          <p className="text-sm font-semibold">{tr("Pagina")} {page + 1} {tr("di")} {hist.pages.length}</p>
          <div className="flex flex-wrap gap-1">
            <button className={iconBtn} aria-label={tr("Nuova pagina")} title={tr("Nuova pagina")} onClick={addPage}><Icon d={ICONS.plus} /></button>
            <button className={iconBtn} aria-label={tr("Duplica pagina")} title={tr("Duplica pagina")} onClick={duplicatePage}><Icon d={ICONS.copy} /></button>
            <button className={iconBtn} aria-label={tr("Sposta indietro")} title={tr("Sposta indietro")} disabled={page === 0} onClick={() => movePage(-1)}><Icon d={ICONS.up} /></button>
            <button className={iconBtn} aria-label={tr("Sposta avanti")} title={tr("Sposta avanti")} disabled={page === hist.pages.length - 1} onClick={() => movePage(1)}><Icon d={ICONS.down} /></button>
            <button className={iconBtn} aria-label={tr("Elimina pagina")} title={tr("Elimina pagina")} disabled={hist.pages.length < 2} onClick={deletePage}><Icon d={ICONS.trash} /></button>
          </div>
          {/* Vista previa de la página que se está viendo, con flechas para ir a la anterior y a la siguiente */}
          <figure className="space-y-1.5">
            <span className="block overflow-hidden rounded-md bg-white shadow-sm ring-1 ring-laguna" style={{ aspectRatio: `${w} / ${h}` }}>
              <FreeSvg page={els} paper={paper} bg={bg} bgGrad={bgGrad} />
            </span>
            <figcaption className="flex items-center justify-between gap-2">
              <button type="button" className={iconBtn} aria-label={tr("Pagina precedente")} title={tr("Pagina precedente")} disabled={page === 0} onClick={() => goPage(page - 1)}><Icon d={ICONS.left} /></button>
              <span className="text-sm font-semibold tabular-nums">{tr("Pagina")} {page + 1} {tr("di")} {hist.pages.length}</span>
              <button type="button" className={iconBtn} aria-label={tr("Pagina successiva")} title={tr("Pagina successiva")} disabled={page === hist.pages.length - 1} onClick={() => goPage(page + 1)}><Icon d={ICONS.right} /></button>
            </figcaption>
          </figure>
      </>
    ) },
    { id: "layers", label: tr("Livelli"), hint: tr("Ordine, visibilità e blocco degli elementi"), icon: ICONS.layers, body: (
      <>
          {sels.length === 0 && <p className="text-sm text-ink/70 lg:hidden">{hint}</p>}
          {(() => {
            // La hoja agrupa todos los elementos: al elegirla se seleccionan todos (los no bloqueados) y se mueven juntos sobre el papel
            const free = els.filter((x) => !x.locked && x.visible).map((x) => x.id);
            const on = free.length > 0 && free.every((i) => sels.includes(i));
            return (
              <button type="button" disabled={!free.length} aria-pressed={on} title={tr("Seleziona tutti gli elementi del foglio per spostarli insieme")}
                className={`glow -mx-2 mb-1.5 flex w-[calc(100%+1rem)] items-center gap-2 rounded-lg px-2 py-2 text-left text-sm font-semibold disabled:opacity-50 ${focus} ${on ? "bg-laguna/40" : ""}`}
                onClick={() => { setEditing(null); setSels(on ? [] : free); }}>
                <Icon d={ICONS.pages} className="size-4 shrink-0" />
                <span className="flex-1 truncate">{tr("Foglio")} {paper}</span>
                <span className="text-xs font-normal text-ink/55">{els.length}</span>
              </button>
            );
          })()}
          <ul className="-mx-2 ml-1 space-y-1.5 border-l border-laguna/70 pl-2">
            {(() => {
              const shown = [...els].reverse();
              const others = layerDrag ? shown.filter((x) => x.id !== layerDrag.id) : shown;
              // Grupos: número por orden de aparición; los del mismo grupo seguidos van en un bloque con cabecera y sangría
              const gNum = new Map<string, number>();
              for (const x of shown) if (x.group && !gNum.has(x.group)) gNum.set(x.group, gNum.size + 1);
              return shown.map((e, j) => {
                const held = layerDrag?.id === e.id;
                const g = e.group;
                const first = !!g && shown[j - 1]?.group !== g;
                const last = !!g && shown[j + 1]?.group !== g;
                const runIds = first ? shown.slice(j).filter((x, k, arr) => arr.slice(0, k + 1).every((y) => y.group === g)).map((x) => x.id) : [];
                const gOn = first && runIds.every((i) => sels.includes(i));
                // Las demás filas se apartan con suavidad para dejar hueco donde caerá la arrastrada; esta sigue al puntero
                const i = others.indexOf(e);
                const shift = layerDrag && !held ? (i + (i >= layerDrag.to ? 1 : 0) - j) * layerDrag.h : 0;
                return (
              <Fragment key={e.id}>
              {first && (
                // Cabecera del grupo: separa el bloque del resto y, al pulsarla, selecciona el grupo entero
                <li aria-hidden={!!layerDrag} className={`${j && !shown[j - 1].group ? "!mt-2.5 border-t border-laguna/80 pt-2" : j ? "!mt-2.5" : ""} ${layerDrag ? "opacity-40" : ""}`}>
                  <button type="button" aria-pressed={gOn} title={tr("Seleziona il gruppo")}
                    className={`glow flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left text-xs font-semibold tracking-wide text-mare uppercase ${focus} ${gOn ? "bg-laguna/40" : ""}`}
                    onClick={(ev) => pick(e.id, ev.shiftKey || ev.ctrlKey || ev.metaKey)}>
                    <Icon d={ICONS.group} className="size-4 shrink-0" />
                    <span className="flex-1">{tr("Gruppo")} {gNum.get(g!)}</span>
                    <span className="font-normal normal-case text-ink/55">{runIds.length} {tr("elementi")}</span>
                  </button>
                </li>
              )}
              <li data-id={e.id}
                style={held ? { transform: `translateY(${layerDrag.dy}px) scale(1.03)` } : shift ? { transform: `translateY(${shift}px)` } : undefined}
                className={`glow flex items-center gap-0.5 rounded-lg px-2 py-0.5 ${g ? "ml-2.5 rounded-l-none border-l-2 border-mare/60" : ""} ${sels.includes(e.id) || held ? "bg-laguna/40" : ""} ${held ? "relative z-10 bg-surface shadow-[0_12px_28px_-10px_rgb(14_26_43/0.45)] ring-1 ring-mare/60" : "motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out"}`}>
                <button title={tr("Trascina per cambiare livello")} className={`min-w-0 flex-1 cursor-grab truncate rounded-md py-1.5 text-left text-sm active:cursor-grabbing ${focus} ${e.visible ? "" : "text-ink/40 line-through"}`}
                  onPointerDown={(ev) => {
                    if (ev.button !== 0) return;
                    layerPress.current = { id: e.id, y: ev.clientY, moved: false };
                    ev.currentTarget.setPointerCapture(ev.pointerId);
                    const li = ev.currentTarget.closest("li");
                    // al pulsar, la fila ya se levanta (se ve que está cogida) aunque aún no se mueva
                    setLayerDrag({ id: e.id, to: j, dy: 0, h: (li?.offsetHeight ?? 40) + 6 });
                  }}
                  onPointerMove={(ev) => {
                    const p = layerPress.current;
                    if (!p || (!p.moved && Math.abs(ev.clientY - p.y) < 5)) return;
                    p.moved = true;
                    const ul = ev.currentTarget.closest("ul");
                    if (ul) setLayerDrag((d) => d && { ...d, to: layerTarget(ul, p.id, ev.clientY), dy: ev.clientY - p.y });
                  }}
                  onPointerUp={() => {
                    const p = layerPress.current;
                    layerPress.current = null;
                    if (p?.moved && layerDrag) { moveLayer(p.id, layerDrag.to); layerClickBlock.current = true; }
                    setLayerDrag(null);
                  }}
                  onPointerCancel={() => { layerPress.current = null; setLayerDrag(null); }}
                  onClick={(ev) => { if (layerClickBlock.current) { layerClickBlock.current = false; return; } const add = ev.shiftKey || ev.ctrlKey || ev.metaKey; if (!add && sels.length > 1 && sels.includes(e.id)) setSels([e.id]); else pick(e.id, add); }}>
                  <span aria-hidden className="mr-2 inline-grid size-5 place-items-center align-[-5px] text-ink/60">
                    {e.type === "text" ? <TextTIcon size={16} weight="bold" />
                      : e.type === "image" ? <ImageIcon size={16} weight="fill" />
                      : e.type === "line" ? <LineSegmentIcon size={16} weight="bold" />
                      : e.type === "tiles" ? <GridFourIcon size={16} weight="fill" />
                      : e.type === "shape" ? <ShapeIcon kind={e.kind} className="size-4" />
                      : <RectangleIcon size={16} weight="fill" />}
                  </span>
                  {label(e, tr)}
                </button>
                <button title={tr("Mostra o nascondi")} aria-label={tr("Mostra o nascondi")} aria-pressed={!e.visible} className="glow glow-soft grid size-8 place-items-center rounded-md text-ink/60 hover:bg-laguna/30 hover:text-ink" onClick={() => patch(e.id, { visible: !e.visible })}><Icon d={e.visible ? ICONS.eye : ICONS.eyeOff} className="size-4" /></button>
                <button title={tr("Blocca o sblocca")} aria-label={tr("Blocca o sblocca")} aria-pressed={e.locked} className="glow glow-soft grid size-8 place-items-center rounded-md text-ink/60 hover:bg-laguna/30 hover:text-ink" onClick={() => patch(e.id, { locked: !e.locked })}><Icon d={e.locked ? ICONS.lock : ICONS.unlock} className="size-4" /></button>
              </li>
              {last && shown[j + 1] && <li aria-hidden className="!mt-2.5 h-px bg-laguna/80" />}
              </Fragment>
                );
              });
            })()}
          </ul>
      </>
    ) },
    { id: "sheet", label: tr("Foglio"), hint: tr("Carta, copie e numeri di tavolo"), icon: ICONS.sheet, body: (
      <>
          <fieldset className="space-y-3">
            <legend className="mb-1.5 text-sm font-semibold">{tr("Colore della carta")}</legend>
            <ColorRow value={bg} onChange={setBg} tr={tr} label={bgGrad ? tr("Colore iniziale") : tr("Colore della carta")} />
            <GradientControls fill={bg} grad={bgGrad} onChange={setBgGrad} tr={tr} />
          </fieldset>
          {!isSquare(paper) && (
            <Seg label={tr("Orientamento")} value={isLandscape(paper) ? "h" : "v"} onChange={(v) => v !== (isLandscape(paper) ? "h" : "v") && changePaper(rotated(paper))} options={[["v", tr("Verticale")], ["h", tr("Orizzontale")]] as const} />
          )}
          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold">{tr("Carta")}</legend>
            <div className="flex flex-wrap gap-2">
              {BASES.filter((b) => !isMinuta(b) && !isDigital(b)).map((b) => {
                const p = (isLandscape(paper) ? `${b}r` : b) as Paper; // se mantiene la orientación elegida
                return (
                  <label key={b} className={pillOpt(paper === p)}>
                    <input type="radio" name="paper" className="sr-only" checked={paper === p} onChange={() => changePaper(p)} />
                    <SheetIcon paper={p} copies={1} px={PAPER_PX[b]} />
                    {b} <span className="font-normal opacity-80">({PAPERS[p].w} × {PAPERS[p].h} mm)</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
          <CustomSize key={paper} paper={paper} onPick={changePaper} tr={tr} />
          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold">{tr("Minute")}</legend>
            <div className="flex flex-wrap gap-2">
              {BASES.filter(isMinuta).map((b) => {
                const p = (isLandscape(paper) ? `${b}r` : b) as Paper;
                return (
                  <label key={b} className={pillOpt(paper === p)}>
                    <input type="radio" name="paper" className="sr-only" checked={paper === p} onChange={() => changePaper(p)} />
                    <SheetIcon paper={p} copies={2} px={30} />
                    <span className="flex flex-col leading-tight">
                      {tr(paperName(p))}
                      <span className="text-xs font-normal opacity-80">{PAPERS[p].w} × {PAPERS[p].h} mm · {tr("2 per foglio A4")}</span>
                    </span>
                  </label>
                );
              })}
            </div>
            {isMinuta(paper) && <p className="mt-2 text-sm text-ink/65">{tr("Le minute si stampano a misura esatta, due per foglio A4.")}</p>}
          </fieldset>
          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold">{tr("Digitale")}</legend>
            <div className="flex flex-wrap gap-2">
              {BASES.filter(isDigital).map((b) => {
                // Cada formato digital con su orientación natural (la Storia en vertical, lo Schermo en horizontal); si ya es este, se respeta la elegida
                const p = basePaper(paper) === b ? paper : b;
                const [pw, ph] = pxSize(p)!;
                return (
                  <label key={b} className={pillOpt(paper === p)}>
                    <input type="radio" name="paper" className="sr-only" checked={paper === p} onChange={() => changePaper(p)} />
                    <SheetIcon paper={p} copies={1} px={DIGITAL_PX[b]} />
                    <span className="flex flex-col leading-tight">
                      {tr(paperName(p))}
                      <span className="text-xs font-normal opacity-80">{pw} × {ph} px</span>
                    </span>
                  </label>
                );
              })}
            </div>
            {isDigital(paper) && <p className="mt-2 text-sm text-ink/65">{tr("Per i social e gli schermi: il PNG esce alla misura esatta in pixel.")}</p>}
          </fieldset>
          {!isDigital(paper) && <fieldset>
            <legend className="mb-1.5 text-sm font-semibold">{tr("Copie per foglio")}</legend>
            <div className="flex flex-wrap gap-2">
              {COPIES.map((n) => {
                const sh = sheetFor(paper, n);
                return (
                  <label key={n} className={`${pillOpt(copies === n)} ${sh ? "" : "pointer-events-none opacity-40"}`}>
                    <input type="radio" name="copies" className="sr-only" disabled={!sh} checked={copies === n} onChange={() => setCopies(n)} />
                    <SheetIcon paper={paper} copies={n} px={22} />
                    {n === 1 ? tr("1 copia") : `${n} ${tr("copie")}`}
                  </label>
                );
              })}
            </div>
            <div className="mt-3 flex items-center gap-3 rounded-lg bg-laguna/20 p-2.5 text-ink/80">
              <SheetIcon paper={paper} copies={copies} px={48} />
              <p className="text-sm">
                {tr("Foglio:")} {paperName(sheet.name)} {tr(sheet.landscape ? "orizzontale" : "verticale")} ({sheet.w} × {sheet.h} mm)
                <br />
                <span className="font-semibold">{copies} × {tr(paperName(paper))}{isLandscape(paper) && !isMinuta(paper) && !isCustom(paper) ? ` ${tr("orizzontale")}` : ""}</span>
              </p>
            </div>
          </fieldset>}
          {!isDigital(paper) && (
            <fieldset className="space-y-2">
              <legend className="mb-1.5 text-sm font-semibold">{tr("Margini della stampante")}</legend>
              <Switch checked={fitPrint} onChange={(v) => changePrint({ fit: { ...printPrefs.fit, [basePaper(sheet.name)]: v } })}>{tr("Adatta ai margini quando stampo")}</Switch>
              {!fitPrint && <Switch checked={printPrefs.guide} onChange={(guide) => changePrint({ guide })}>{tr("Mostra cosa taglia la stampante")}</Switch>}
              {(fitPrint || printPrefs.guide) && <Num label={tr("Margine (mm)")} value={printPrefs.margin} min={0} onChange={(v) => changePrint({ margin: clampMargin(v) })} />}
              <p className="text-sm text-ink/65">
                {fitPrint
                  ? `${tr("Si stampa centrato, con un bordo bianco e senza tagli, al")} ${String(Math.round(printBox.k * 1000) / 10).replace(".", ",")} %. ${tr("PDF e PNG restano a misura esatta.")}`
                  : tr("Quasi tutte le stampanti lasciano circa 5 mm bianchi per lato e tagliano ciò che c'è sotto.")}
              </p>
            </fieldset>
          )}
          {hasTable && (
            <fieldset className="space-y-3">
              <legend className="mb-1.5 text-sm font-semibold">{tr("Numeri di tavolo")}</legend>
              {copyNames(copies, sheet.rows).map((where, c) => (
                <label key={c} className="flex items-center justify-between gap-2 text-sm">
                  {tr(where)}
                  <span className="glow glow-soft block w-24 shrink-0 rounded-lg">
                    <input
                      className={`${input} text-center`} maxLength={4} inputMode="numeric" placeholder={tr("a penna")}
                      value={tables[c] ?? ""}
                      onChange={(e) => setTables((t) => Object.assign([...t], { [c]: e.target.value }))}
                    />
                  </span>
                </label>
              ))}
              <p className="text-sm text-ink/65">{tr("Lascia vuoto per scriverlo a penna. Sullo schermo il numero è solo un segnaposto.")}</p>
            </fieldset>
          )}
      </>
    ) },
    { id: "archive", label: tr("File"), hint: tr("Importa, esporta e salva i design"), icon: ICONS.archive, body: (
      <>
          {hasMenu && <button className={`${primary} w-full`} disabled={busy} onClick={() => importMenu()}>
            <Icon d={ICONS.edit} className="size-[18px]" />
            {tr("Importa il menù attuale")}
          </button>}
          <label className={`${secondary} w-full justify-center has-[:disabled]:pointer-events-none has-[:disabled]:opacity-40`}>
            <input type="file" accept="application/pdf" className="sr-only" disabled={busy} onChange={(e) => { importPdf(e.target.files?.[0]); e.target.value = ""; }} />
            <Icon d={ICONS.pages} className="size-[18px]" />
            {pdfBusy ? tr("Leggo il PDF…") : tr("Importa PDF")}
          </label>
          {importMsg && <p role="status" className="text-sm text-ink/65">{importMsg}</p>}
          {hist.pages.length > 1 && (
            <label className="block text-sm font-semibold">
              {tr("Pagine da scaricare (PDF e PNG)")}
              <span className="glow glow-soft mt-1.5 block rounded-lg">
                <select className={input} disabled={busy} value={exportOnly ?? "all"} onChange={(e) => setExportPick(e.target.value === "all" ? null : { docId, i: Number(e.target.value) })}>
                  <option value="all">{`${tr("Tutte le pagine")} (${hist.pages.length})`}</option>
                  {hist.pages.map((_, i) => <option key={i} value={i}>{`${tr("Pagina")} ${i + 1}${i === page ? ` · ${tr("quella aperta")}` : ""}`}</option>)}
                </select>
              </span>
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            <button className={secondary} disabled={busy} onClick={exportPdf}><Icon d={ICONS.download} className="size-4" />PDF</button>
            <button className={secondary} disabled={busy} onClick={exportPng}><Icon d={ICONS.download} className="size-4" />PNG</button>
            <button className={secondary} disabled={busy} onClick={print}><Icon d={ICONS.print} className="size-4" />{tr("Stampa")}</button>
            <button className={secondary} onClick={async () => { if (await askConfirm({ message: tr("Cancellare tutto e ricominciare?"), confirmLabel: tr("Cancella tutto"), danger: true })) { setPages(() => [starter(w, h)]); setProjTitle(""); setArchId(null); setNotes([]); setBg(PAPER_WHITE); setBgGrad(undefined); setDocId(uid()); goPage(0); } }}><Icon d={ICONS.reset} className="size-4" />{tr("Nuovo")}</button>
          </div>
          {exportError && <p role="alert" className="rounded-lg bg-sabbia px-3 py-2 text-sm font-semibold">{exportError}</p>}
          {saveError && <p role="alert" className="rounded-lg bg-sabbia px-3 py-2 text-sm font-semibold">{tr("Non c'è spazio per salvare: ci sono troppe immagini. Il lavoro non verrà ripristinato se ricarichi.")}</p>}
        <hr className="border-laguna/50" />
          {archiveMsg && <p role="status" className="text-sm text-ink/65">{archiveMsg}</p>}
          <ul className="space-y-2">
            {saved.map((d) => (
              <li key={d.id} className="glow flex items-center gap-2 rounded-lg bg-surface px-3 py-2 ring-1 ring-laguna/60">
                <button className={`glow glow-soft min-w-0 flex-1 rounded-md text-left ${focus}`} onClick={() => openDesign(d)} title={`${tr("Apri")} «${d.name}»`}>
                  <p className="truncate text-sm font-semibold">{d.name}</p>
                  <p className="text-xs text-ink/55">
                    {paperName(d.doc.paper)} · {d.doc.pages.length} {tr(d.doc.pages.length === 1 ? "pagina" : "pagine")} · {new Date(d.savedAt).toLocaleDateString(lang === "es" ? "es-ES" : "it-IT", { day: "numeric", month: "short" })}
                  </p>
                </button>
                <button aria-label={`${tr("Elimina")} ${d.name}`} title={tr("Elimina")} className={iconBtn} onClick={() => removeDesign(d)}><Icon d={ICONS.trash} className="size-4" /></button>
              </li>
            ))}
          </ul>
      </>
    ) },
  ];
  const active = sections.find((s) => s.id === panel) ?? sections[0];
  const subTitle = ({ shapes: tr("Forme"), objects: tr("Icone"), parts: tr("Complementi") } as Record<string, string>)[sub] ?? decoCat?.[lang] ?? LIBRARY_CATS.find((k) => k.id === sub)?.[lang] ?? "";
  const section = sections.find((s) => s.id === mobile); // la del panel inferior del móvil
  const editEl = els.find((x): x is Extract<El, { type: "text" }> => x.id === editing && x.type === "text");
  // Colores del diseño (todas las páginas y la hoja) para el selector de color: el más usado primero
  const docColors = (() => {
    const n = new Map<string, number>();
    const add = (c?: string) => {
      if (c && /^#[0-9a-f]{6}$/i.test(c)) n.set(c.toLowerCase(), (n.get(c.toLowerCase()) ?? 0) + 1);
    };
    add(bg);
    add(bgGrad?.to);
    for (const pg of hist.pages)
      for (const e of pg) colorsOf(e).forEach(add);
    return [...n].sort((a, b) => b[1] - a[1]).map(([c]) => c);
  })();

  return (
    <ColorDocContext.Provider value={docColors}>
    {/* Medidas explícitas: los nombres A2 y A1 no son tamaños de página válidos en CSS */}
    <style>{`@page { size: ${sheet.w}mm ${sheet.h}mm; margin: 0; }`}</style>
    {/* overflow-hidden: los paneles ocultos (desplazados fuera de la ventana para animarlos) no deben crear scroll */}
    <div ref={rootRef} className="flex h-dvh flex-col overflow-hidden bg-app text-ink md:gap-3 md:p-3 print:hidden">
      <header className="relative z-10 shrink-0 overflow-hidden bg-app pt-[env(safe-area-inset-top)] md:rounded-2xl md:bg-surface md:shadow-[0_2px_6px_rgb(14_26_43/0.1),0_22px_48px_-12px_rgb(14_26_43/0.38)] md:ring-1 md:ring-laguna/50">
        {/* Borde inferior: gris; con la barra de texto abierta, la línea degradada en la que se apoya */}
        <div aria-hidden className={`pointer-events-none absolute inset-x-0 bottom-0 ${textBar ? "h-0.5 bg-brand" : "h-px bg-laguna/60"}`} />
        <div className="flex h-14 items-center gap-0.5 px-1.5 md:h-20 md:pt-2 md:gap-3 md:px-4">
          <Tip label={tr("Home")} hint={tr("Esci dall'editor avanzato. Le modifiche sono già salvate.")}>
            <Link href="/?home" aria-label={tr("Home")} className={iconBtn}>
              <Icon d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10" className="size-[18px]" />
            </Link>
          </Tip>
          <Link href="/" aria-label="Menudo" className={`glow glow-soft hidden shrink-0 rounded-md sm:block ${focus}`}>
            <Brand />
          </Link>
          {textBar || (
            <div className="flex min-w-0 flex-1 items-center gap-1 md:gap-3">
              {/* Título del proyecto: se guarda con el diseño, sale en la página principal y es el nombre al archivarlo */}
              <input
                aria-label={tr("Titolo del progetto")} placeholder={tr("Titolo del progetto")} maxLength={80} value={projTitle}
                onChange={(e) => setProjTitle(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                className={`glow glow-soft md:field-sizing-content min-w-0 max-w-72 truncate rounded-lg max-md:w-full md:min-w-36 border border-transparent bg-transparent px-2 py-1.5 font-display text-[15px] font-semibold placeholder:font-normal placeholder:text-ink/45 hover:border-laguna focus:border-mare focus:outline-2 focus:outline-mare/40 ${focus}`}
              />
              {/* Guardar en el archivo con ese título (lo encuentras en «File» y en la página principal) */}
              <Tip label={tr("Salva nell'archivio")} hint={tr("Ctrl+S · con il titolo del progetto")}>
                <button type="button" aria-label={tr("Salva nell'archivio")} onClick={saveDesign}
                  className={`glow glow-soft inline-flex shrink-0 items-center gap-1.5 rounded-lg text-sm font-semibold hover:bg-laguna/30 max-md:size-10 max-md:justify-center md:h-9 md:border md:border-laguna md:px-3 ${focus} ${savedFlash ? "border-mare bg-mare/15" : ""}`}>
                  <Icon d={savedFlash ? "M5 12l5 5L20 7" : ICONS.save} className="size-[18px]" />
                  <span className="hidden sm:inline">{savedFlash ? tr("Salvato") : tr("Salva")}</span>
                </button>
              </Tip>
              <p className="hidden min-w-0 truncate text-xs text-ink/70 lg:block" aria-live="polite">
                {tr("Editor avanzato · Le modifiche si salvano da sole")}
              </p>
            </div>
          )}
          <Tip label={tr("Annulla")} hint="Ctrl+Z">
            <button className={iconBtn} aria-label={tr("Annulla")} disabled={!hist.past.length} onClick={undo}>
              <Icon d={ICONS.undo} className="size-[18px]" />
            </button>
          </Tip>
          <Tip label={tr("Ripeti")} hint={tr("Ctrl+Maiusc+Z")}>
            <button className={iconBtn} aria-label={tr("Ripeti")} disabled={!hist.future.length} onClick={redo}>
              <Icon d={ICONS.redo} className="size-[18px]" />
            </button>
          </Tip>
          <div role="group" aria-label={tr("Lingua")} className="hidden shrink-0 md:flex rounded-lg bg-laguna/25 p-0.5">
            {(["it", "es"] as const).map((l) => (
              <button key={l} lang={l} aria-label={l === "it" ? "Italiano" : "Español"} aria-pressed={lang === l} title={l === "it" ? "Italiano" : "Español"} onClick={() => changeLang(l)}
                className={`glow glow-soft h-10 min-w-9 rounded-md px-2 text-xs font-semibold md:h-8 ${focus} ${lang === l ? "bg-surface shadow-sm" : "text-ink/70 hover:text-ink"}`}>
                {l.toUpperCase()}
              </button>
            ))}
          </div>
          {!narrow && <Tip label={dark ? tr("Tema chiaro") : tr("Tema scuro")} hint={tr("Cambia l'aspetto dell'editor")}>
            <button className={iconBtn} aria-label={dark ? tr("Tema chiaro") : tr("Tema scuro")} onClick={toggleTheme}>
              <Icon d={dark ? ICONS.sun : ICONS.moon} className="size-[18px]" />
            </button>
          </Tip>}
          <button
            className={`glow glow-soft inline-flex shrink-0 items-center gap-2 rounded-lg bg-brand text-sm font-semibold text-white lift hover:brightness-110 disabled:opacity-50 max-md:mx-1 max-md:size-10 max-md:justify-center md:h-9 md:px-4 ${focus}`}
            title={tr("Stampa")} aria-label={tr("Stampa")} disabled={busy} onClick={print}
          >
            <Icon d={ICONS.print} className="size-[18px]" />
            {!textBar && <span className="max-md:hidden">{tr("Stampa")}</span>}
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 md:pointer-events-none md:gap-3">
      {/* Escritorio: carril de iconos y una sección cada vez, como en Canva */}
      {!narrow && <div className={`pointer-events-auto relative z-10 flex self-stretch overflow-hidden md:rounded-2xl md:bg-surface md:shadow-[0_2px_6px_rgb(14_26_43/0.1),0_22px_48px_-12px_rgb(14_26_43/0.38)] md:ring-1 md:ring-laguna/50`}>
        <nav aria-label={tr("Sezioni")} className="no-scrollbar flex w-20 shrink-0 flex-col overflow-y-auto px-1.5 py-2.5">
          {/* my-auto: centrados en la barra y, si no caben, se pueden desplazar desde el primero */}
          <div className="my-auto flex flex-col items-center gap-0.5">
          {sections.map((s) => {
            const R = RAIL_ICONS[s.id];
            const isOn = panel === s.id;
            return (
              <Fragment key={s.id}>
                {s.id === "pages" && <hr className="my-1.5 w-9 shrink-0 border-laguna/60" />}
                <button type="button" title={s.hint} aria-pressed={isOn} onClick={() => { setSub(""); setPanel(isOn ? "" : s.id); }}
                  className={`glow glow-soft group flex w-full shrink-0 flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] leading-tight transition-colors ${focus} ${isOn ? "font-bold text-ink" : "font-medium text-ink/65 hover:text-ink"}`}>
                  <span className={`grid h-8 w-12 place-items-center rounded-full transition-colors ${isOn ? "bg-brand text-white shadow-md" : "group-hover:bg-laguna/35"}`}><R size={22} weight="fill" aria-hidden /></span>
                  {s.label}
                </button>
              </Fragment>
            );
          })}
          </div>
        </nav>
        {/* Pegado al carril; con Esc, la X o el icono activo se pliega */}
        <aside aria-label={active.label} inert={!panel} className={`shrink-0 overflow-hidden border-laguna/50 transition-[width] duration-300 ease-out motion-reduce:transition-none ${panel ? "border-l md:w-[260px] lg:w-[276px] xl:w-[316px]" : "w-0"}`}>
          <div key={panel + sub} className="no-scrollbar h-full overflow-y-auto md:w-[260px] lg:w-[276px] xl:w-[316px]">
            <PanelHead title={subTitle || active.label} hint={subTitle ? undefined : active.hint} onBack={subTitle ? () => setSub("") : undefined} onClose={() => setPanel("")} tr={tr} />
            <form className="space-y-5 px-5 py-5" onSubmit={(e) => e.preventDefault()}>{active.body}</form>
            <div className="border-t border-laguna/50 lg:hidden">{properties}</div>
          </div>
        </aside>
      </div>}
      {sels.length === 0 && !editing && !(narrow && (mobile || tool)) && (
        // Notas y comentarios: solo con nada seleccionado (entonces no hay panel derecho), abajo a la derecha
        <NotesDock notes={notes} onChange={setNotes} tr={tr} lang={lang} className="right-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:right-8 md:bottom-6" />
      )}
      <main ref={wrap} style={canvasBg} className={`canvas-drift canvas min-w-0 flex-1 overflow-auto px-4 pt-13 pb-32 md:pointer-events-auto md:fixed md:inset-0 md:z-0 md:block md:pt-[116px] md:pr-6 md:pb-6 md:pl-[376px] lg:pr-[316px] lg:pl-[392px] xl:pl-[432px]`}>
        {/* Tan ancho como lo que se desplaza: así lo «sticky» se queda en su sitio también al moverse en horizontal */}
        <div className="w-max min-w-full">
        {/* sticky dentro de la zona que se desplaza (no fixed): las bolas quedan dentro de su caja, como en el editor principal */}
        <div className="pointer-events-none sticky top-1/2 left-0 z-20 -mb-5 h-0" style={{ width: view.w || undefined }}>
          <div role="group" aria-label={`Zoom ${pct}%`} className="pointer-events-auto absolute right-0 flex -translate-y-1/2 flex-col gap-2">
            <button className={`${ball} max-md:hidden`} aria-label={tr("Ingrandisci")} title={`${tr("Ingrandisci")} · ${pct}%`} disabled={mul >= maxMul} onClick={() => zoomStep(1)}><Icon d={ICONS.zoomIn} /></button>
            <button className={`${ball} text-xs font-semibold tabular-nums ${pct === 100 ? "max-md:hidden" : ""}`} aria-label={tr("Adatta alla pagina")} title={tr("Adatta alla pagina")} onClick={() => setMul(1)}>{pct}%</button>
            <button className={`${ball} max-md:hidden`} aria-label={tr("Riduci")} title={`${tr("Riduci")} · ${pct}%`} disabled={mul <= 0.5} onClick={() => zoomStep(-1)}><Icon d={ICONS.zoomOut} /></button>
          </div>
        </div>
        {hist.pages.length > 1 && (
                      <div role="tablist" aria-label={tr("Pagine")} style={{ width: view.w || undefined }} className="pointer-events-none sticky top-0 left-0 z-10 flex flex-wrap justify-center gap-1.5 pt-3 md:mt-5 *:pointer-events-auto">
              {hist.pages.map((_, i) => (
                <button key={i} role="tab" aria-selected={i === page} className={`glow glow-soft grid size-9 place-items-center rounded-full text-sm font-semibold shadow-[0_8px_24px_-8px_rgb(14_26_43/0.45)] ring-1 ring-laguna/60 lift ${focus} ${i === page ? "bg-brand text-white" : "bg-surface"}`} onClick={() => goPage(i)}>{i + 1}</button>
              ))}
            </div>
        )}
        {tool && (
          <div className="pointer-events-none sticky top-3 left-0 z-30 flex h-0 justify-center" style={{ width: view.w || undefined }}>
            <span className="rounded-full bg-ink px-3 py-1.5 text-xs font-semibold text-surface shadow-lg">{tr("Trascina sulla carta per disegnare · Esc annulla")}</span>
          </div>
        )}
        {/* m-auto centra la hoja cuando cabe y deja desplazarse cuando es mayor que el área (justify-center la cortaría) */}
        <div className="flex" style={{ minHeight: view.h - (hist.pages.length > 1 ? 48 : 0), padding: `${slack.y + 24}px ${slack.x}px` }}>
        <div ref={sheetRef} className="relative m-auto shrink-0 shadow-[var(--sheet-shadow)]" style={{ width: w * zoom, height: h * zoom, ...(tool ? { cursor: "crosshair", touchAction: "none" } : {}) }}>
          <Stage
            ref={stageRef}
            style={{ position: "absolute", left: -pad.x, top: -pad.y }}
            x={pad.x}
            y={pad.y}
            width={w * zoom + 2 * pad.x}
            height={h * zoom + 2 * pad.y}
            scaleX={zoom}
            scaleY={zoom}
            onMouseDown={(e) => {
              if (tool) {
                if (e.evt.button === 0) startDraw(...Object.values(toMm(e.target.getStage()!)) as [number, number], e.evt.shiftKey);
                return;
              }
              if (!emptyHit(e)) return;
              const add = e.evt.shiftKey || e.evt.ctrlKey || e.evt.metaKey;
              const p = toMm(e.target.getStage()!);
              marqueeFrom.current = { ...p, add };
              setMarquee({ ...p, w: 0, h: 0 });
              if (!add) setSels([]);
            }}
            onMouseMove={(e) => {
              if (tool) {
                const p = toMm(e.target.getStage()!);
                if (!dragRef.current) setCursorGhost(toolGhost(tool, p.x, p.y));
                moveDraw(p.x, p.y, e.evt.shiftKey);
                return;
              }
              const from = marqueeFrom.current;
              if (!from) return;
              const p = toMm(e.target.getStage()!);
              setMarquee({ x: Math.min(from.x, p.x), y: Math.min(from.y, p.y), w: Math.abs(p.x - from.x), h: Math.abs(p.y - from.y) });
            }}
            onMouseUp={endMarquee}
            onMouseLeave={() => { endMarquee(); setCursorGhost(null); }}
            onContextMenu={(e) => {
              // Clic derecho: menú propio con lo seleccionado (el elemento pulsado ya se eligió al pulsar)
              e.evt.preventDefault();
              if (tool) return setCtxMenu(null);
              const at = { x: e.evt.clientX, y: e.evt.clientY };
              if (!emptyHit(e)) return setCtxMenu(sels.length ? at : null);
              // En un hueco: ¿hay debajo un elemento bloqueado? (el de más arriba)
              const p = toMm(e.target.getStage()!);
              const layer = layerRef.current!;
              const under = [...els].reverse().find((x) => {
                if (!x.locked || !x.visible) return false;
                const b = layer.findOne("#" + x.id)?.getClientRect({ relativeTo: layer });
                return !!b && p.x >= b.x && p.x <= b.x + b.width && p.y >= b.y && p.y <= b.y + b.height;
              });
              setCtxMenu(under || lockedIds.length || hasClip ? { ...at, locked: under?.id } : null);
            }}
            onTouchStart={(e) => {
              if (mobile && mobile !== "props") setMobile(""); // tocar la hoja cierra la sección abierta
              if (tool) {
                const p = toMm(e.target.getStage()!);
                startDraw(p.x, p.y, false);
                return;
              }
              if (emptyHit(e) && !multi) setSels([]);
            }}
            onTouchMove={(e) => {
              if (!tool) return;
              const p = toMm(e.target.getStage()!);
              moveDraw(p.x, p.y, false);
            }}
          >
            <Layer ref={layerRef}>
              <Rect name="paper" width={w} height={h} {...fillGrad(bg, bgGrad, w, h)} />
              {/* Los elementos solo se ven dentro de la hoja; el recuadro de selección (abajo), también fuera */}
              <Group clipX={0} clipY={0} clipWidth={w} clipHeight={h}>
              {(draftEl ? [...viewEls, draftEl] : viewEls).map((el) => {
                const props = {
                  id: el.id,
                  x: el.x,
                  y: el.y,
                  width: el.width,
                  height: el.height,
                  rotation: el.rotation,
                  opacity: el.opacity,
                  visible: el.visible,
                  draggable: !el.locked && !tool,
                  listening: !el.locked && !tool,
                  // Se selecciona al pulsar (no al soltar) para poder arrastrar directamente
                  onMouseDown: (e: Konva.KonvaEventObject<MouseEvent>) => {
                    const add = e.evt.shiftKey || e.evt.ctrlKey || e.evt.metaKey;
                    if (add || !sels.includes(el.id)) pick(el.id, add);
                  },
                  // Táctil: con «Multi» activo, tocar suma al conjunto; tocar uno ya elegido (sin arrastrar) lo quita
                  onTouchStart: () => {
                    addedOnTouch.current = false;
                    if (!sels.includes(el.id)) {
                      pick(el.id, multi);
                      addedOnTouch.current = true;
                    }
                  },
                  onTap: () => {
                    if (multi && !addedOnTouch.current && sels.includes(el.id) && sels.length > 1) pick(el.id, true);
                  },
                  onDragMove: (e: Konva.KonvaEventObject<DragEvent>) => {
                    if (sels.length <= 1) snap(e, el.id); // con varios, el transformador mueve el resto por su cuenta
                  },
                  onDragEnd: () => {
                    setGuides({ v: [], h: [] });
                    commit();
                  },
                  onTransformEnd: commit,
                };
                if (el.type === "text")
                  return (
                    <RichTextC key={el.id} {...props} runs={!el.table && hasMarks(el) ? runsOf(el).map(({ fontFamily: f, ...r }) => ({ ...r, family: fontFamily(f) })) : undefined} fontsTick={fontsTick} onTransform={textLive} visible={el.visible && editing !== el.id} onDblClick={() => setEditing(el.id)} onDblTap={() => setEditing(el.id)} name={el.table ? "table-number" : undefined} height={undefined} text={el.text} fontSize={el.fontSize} {...fillGrad(el.fill, el.grad, el.width, el.fontSize * (el.lineHeight ?? 1.2) * Math.max(1, el.text.split("\n").length))} fontFamily={fontFamily(el.fontFamily)} align={el.align}
                      fontStyle={fontStyleOf(el)} textDecoration={el.underline ? "underline" : ""} lineHeight={el.lineHeight ?? 1.2} />
                  );
                if (el.type === "rect") return <Rect key={el.id} {...props} {...(el.hollow ? { fill: el.inner, fillEnabled: !!el.inner, ...strokeGrad(el.fill, el.grad, el.width, el.height), strokeWidth: el.borderW ?? 1, hitStrokeWidth: Math.max(el.borderW ?? 1, 3) } : { ...fillGrad(el.fill, el.grad, el.width, el.height), stroke: el.stroke, strokeWidth: el.strokeW })} cornerRadius={el.radius} />;
                if (el.type === "tiles") return <TilesNode key={el.id} el={el} {...props} />;
                if (el.type === "line")
                  return <Line key={el.id} {...props} points={[0, 0, el.width, 0]} {...strokeGrad(el.fill, el.grad, el.width, el.thickness, -el.thickness / 2)} strokeWidth={el.thickness} lineCap="round" dash={el.dash ? [0.01, el.thickness * 2] : undefined} hitStrokeWidth={4} />;
                if (el.type === "shape") return <ShapeNode key={el.id} el={el} {...props} />;
                return <ImageNode key={el.id} el={el} {...props} />;
              })}
              </Group>
              {guides.v.map((x) => <Line key={"v" + x} points={[x, 0, x, h]} stroke={PALETTE[1].hex} strokeWidth={1.2 / zoom} dash={[4 / zoom, 3 / zoom]} listening={false} />)}
              {guides.h.map((y) => <Line key={"h" + y} points={[0, y, w, y]} stroke={PALETTE[1].hex} strokeWidth={1.2 / zoom} dash={[4 / zoom, 3 / zoom]} listening={false} />)}
              {marquee && <Rect x={marquee.x} y={marquee.y} width={marquee.w} height={marquee.h} fill={PALETTE[1].hex} opacity={0.18} stroke={PALETTE[1].hex} strokeWidth={1 / zoom} listening={false} />}
              <Transformer ref={trRef} onClick={trClick} onTap={trClick} onDblClick={(e) => trDblClick(e.target)} onDblTap={(e) => trDblClick(e.target)} shouldOverdrawWholeArea borderStroke={PALETTE[1].hex} anchorStroke={PALETTE[1].hex} anchorFill="#fff" anchorSize={narrow ? 14 : coarse ? 26 : 10} anchorCornerRadius={narrow ? 7 : coarse ? 13 : 0} rotateAnchorOffset={coarse ? 40 : 50} anchorStyleFunc={narrow ? touchAnchor : undefined} rotateEnabled keepRatio={false} enabledAnchors={onlyLines ? ["middle-left", "middle-right"] : !narrow ? ALL_ANCHORS : cur?.type === "text" ? PHONE_TEXT_ANCHORS : PHONE_ANCHORS} boundBoxFunc={(o, n) => (n.width < 5 || (!onlyLines && n.height < 5) ? o : n)} />
            </Layer>
          </Stage>
          {/* Fuera del lienzo, para que nunca salga al exportar ni al imprimir */}
          {cut && (cut.x > 0 || cut.y > 0) && (
            <div aria-hidden data-print-guide className="pointer-events-none absolute inset-0 border-red-500/50" style={{ borderStyle: "solid", borderWidth: `${cut.y * zoom}px ${cut.x * zoom}px` }}>
              <div className="size-full outline-2 outline-dashed outline-white/90" />
            </div>
          )}
          {editEl && (
            <RichEditor
              ref={richRef} preview={fontView === els ? null : (fontView.find((x) => x.id === editEl.id) as TextEl | undefined) ?? null} key={editEl.id} el={editEl} zoom={zoom} label={tr("Testo")} onPend={setEdPend}
              version={edVer.id === editEl.id ? edVer.n : 0} sel={edSel} selectAll={() => freshText.current === editEl.id}
              onSel={setEdSel}
              onChange={(p) => patch(editEl.id, p)}
              onKey={(e, s) => {
                // Atajos de formato, con la selección de ese momento (la de React puede llegar un instante tarde)
                const k = (e.ctrlKey || e.metaKey) && !e.altKey ? e.key.toLowerCase() : "";
                if (k !== "b" && k !== "i" && k !== "u") return false;
                const at = s.b > s.a && !(s.a === 0 && s.b >= editEl.text.length) ? s : null;
                if (s.a === s.b && editEl.text.length && richRef.current) {
                  // Sin selección: para lo que se escriba a continuación
                  richRef.current.pend((c) => (k === "b" ? { bold: !c.bold } : k === "i" ? { italic: !c.italic } : { underline: !c.underline }));
                  return true;
                }
                const cur = at ? styleAt(editEl, at.a) : { bold: editEl.bold, italic: editEl.italic, underline: !!editEl.underline };
                setEdSel(s);
                styleText(k === "b" ? { bold: !cur.bold } : k === "i" ? { italic: !cur.italic } : { underline: !cur.underline }, at);
                return true;
              }}
              onDone={() => {
                if (!editEl.text.trim()) { setEls((a) => a.filter((x) => x.id !== editEl.id)); setSels([]); } // un testo vuoto non resta sulla carta
                freshText.current = null;
                setEdSel(null);
                setEdPend(null);
                setEditing(null);
              }}
            />
          )}
        </div>
        </div>
          {/* Con el panel inferior abierto, sitio para subir la hoja y ver lo que queda debajo de él */}
          {sheetUp && <div aria-hidden className="h-[50dvh]" />}
        </div>
      </main>
      {/* Solo con algo seleccionado: entra deslizándose desde la derecha; oculto no se puede pulsar ni enfocar (inert) */}
      {!narrow && <aside aria-label={tr("Proprietà")} inert={!sels.length}
        className={`no-scrollbar hidden w-[280px] shrink-0 overflow-y-auto transition-[translate,opacity] duration-300 ease-out motion-reduce:transition-none md:relative md:z-10 md:ml-auto lg:block md:rounded-2xl md:bg-surface md:shadow-[0_2px_6px_rgb(14_26_43/0.1),0_22px_48px_-12px_rgb(14_26_43/0.38)] md:ring-1 md:ring-laguna/50 ${sels.length ? "md:pointer-events-auto" : "translate-x-[calc(100%+24px)] opacity-0"}`}>
        {properties}
      </aside>}
      </div>

      {textMenu && <ContextMenu keepFocus at={textMenu} onClose={() => setTextMenu(null)} items={textMenuItems(textMenu)} />}
      {ctxMenu && (ctxMenu.locked || !sels.length) && (
        <ContextMenu at={ctxMenu} onClose={() => setCtxMenu(null)} items={[
          ...(ctxMenu.locked ? [{ label: tr("Sblocca"), icon: ICONS.unlock, onClick: () => unlockOne(ctxMenu.locked!) }] : []),
          ...(lockedIds.length > (ctxMenu.locked ? 1 : 0) ? [{ label: `${tr("Sblocca tutto")} (${lockedIds.length})`, icon: ICONS.unlock, onClick: () => unlock(lockedIds) }] : []),
          ...(hasClip && (ctxMenu.locked || lockedIds.length) ? ["sep" as const] : []),
          ...(hasClip ? [{ label: tr("Incolla"), hint: "Ctrl+V", icon: ICONS.paste, onClick: pasteClip }] : []),
        ]} />
      )}
      {ctxMenu && !ctxMenu.locked && sels.length > 0 && (
        <ContextMenu at={ctxMenu} onClose={() => setCtxMenu(null)} items={[
          ...ORDER.map(([how, t, hint, icon]) => ({ label: tr(t), hint: tr(hint), icon: ICONS[icon], onClick: () => reorder(how), disabled: how === "front" || how === "forward" ? atFront : atBack })),
          "sep" as const,
          { label: tr("Duplica"), hint: "Ctrl+D", icon: ICONS.copy, onClick: duplicateSel },
          { label: tr("Copia"), hint: "Ctrl+C", icon: ICONS.clip, onClick: copySel },
          { label: tr("Incolla"), hint: "Ctrl+V", icon: ICONS.paste, onClick: pasteClip, disabled: !hasClip },
          { label: tr("Blocca"), hint: tr("Non si sposta né si seleziona"), icon: ICONS.lock, onClick: lockSel },
          "sep" as const,
          { label: tr("Elimina"), hint: tr("Canc"), icon: ICONS.trash, onClick: removeSel, danger: true },
        ]} />
      )}
      {narrow && textTools && (
        <div data-text-bar role="toolbar" aria-label={tr("Testo")} onMouseDown={(e) => { if ((e.target as Element).closest("button")) e.preventDefault(); }}
          className="no-scrollbar fixed inset-x-0 top-[calc(3.5rem+env(safe-area-inset-top))] z-20 flex items-center gap-1.5 overflow-x-auto overscroll-x-contain border-b border-laguna/60 bg-surface px-2 py-1.5 shadow-md">
          {textTools}
        </div>
      )}
      {narrow && fontPop}
      {narrow && sheetUp && (
        <BottomSheet key={mobile + sub} back={section && subTitle ? { label: tr("Indietro"), onClick: () => setSub("") } : undefined} title={section ? subTitle || section.label : cur ? label(cur, tr) : `${sels.length} ${tr("elementi")}`} closeLabel={tr("Chiudi")} onClose={() => setMobile("")}>
          {section ? (
            <form className="space-y-5 px-5 py-4" onSubmit={(e) => e.preventDefault()}>
              {section.body}
              {section.id === "archive" && (
                <div className="space-y-3 border-t border-laguna/50 pt-4">
                  <Seg label={tr("Lingua")} value={lang} onChange={changeLang} options={[["it", "Italiano"], ["es", "Español"]] as const} />
                  <button type="button" className={`${secondary} w-full justify-center`} onClick={toggleTheme}><Icon d={dark ? ICONS.sun : ICONS.moon} className="size-4" />{dark ? tr("Tema chiaro") : tr("Tema scuro")}</button>
                </div>
              )}
            </form>
          ) : properties}
        </BottomSheet>
      )}
      {narrow && (sels.length > 0 || multi ? (
        <BottomBar key="sel" label={tr("Azioni")}
          lead={{ id: "done", label: tr("Fatto"), strong: true, icon: <Icon d="M5 12l5 5L20 7" className="size-5" />, onClick: () => { setMulti(false); setMobile(""); setEditing(null); setSels([]); } }}
          items={[
            ...(cur?.type === "text" && !editing ? [{ id: "edit", label: tr("Modifica"), icon: <Icon d={ICONS.edit} className="size-5" />, onClick: () => { setMobile(""); setEditing(cur.id); } }] : []),
            { id: "props", label: tr("Proprietà"), icon: <Icon d={ICONS.tools} className="size-5" />, on: mobile === "props", disabled: !sels.length, onClick: () => { setEditing(null); setMobile((m) => (m === "props" ? "" : "props")); } },
            { id: "multi", label: tr("Multi"), icon: <Icon d={ICONS.select} className="size-5" />, on: multi, onClick: () => { setEditing(null); setMulti((v) => !v); } },
            { id: "dup", label: tr("Duplica"), icon: <Icon d={ICONS.copy} className="size-5" />, disabled: !sels.length, onClick: duplicateSel },
            { id: "del", label: tr("Elimina"), icon: <Icon d={ICONS.trash} className="size-5" />, disabled: !sels.length, danger: true, onClick: removeSel },
            ...(sels.length > 1 ? [{ id: "group", label: tr("Raggruppa"), icon: <Icon d={ICONS.group} className="size-5" />, onClick: group }] : []),
            ...(selEls.some((x) => x.group) ? [{ id: "ungroup", label: tr("Separa"), icon: <Icon d={ICONS.ungroup} className="size-5" />, onClick: ungroup }] : []),
            { id: "fwd", label: tr("Avanti", "ordine"), icon: <Icon d={ICONS.forward} className="size-5" />, disabled: !sels.length || atFront, onClick: () => reorder("forward") },
            { id: "back", label: tr("Dietro", "ordine"), icon: <Icon d={ICONS.backward} className="size-5" />, disabled: !sels.length || atBack, onClick: () => reorder("backward") },
            { id: "lock", label: tr("Blocca"), icon: <Icon d={ICONS.lock} className="size-5" />, disabled: !sels.length, onClick: lockSel },
          ]} />
      ) : (
        <BottomBar key="sections" label={tr("Sezioni")} items={sections.map((x) => {
          const R = RAIL_ICONS[x.id];
          return { id: x.id, label: x.label, icon: <R size={22} weight="fill" aria-hidden />, on: mobile === x.id, onClick: () => { setTool(null); setSub(""); setMobile((m) => (m === x.id ? "" : x.id)); } };
        })} />
      ))}
    </div>
    {/* Solo al imprimir: la hoja renderizada a alta resolución, a tamaño real */}
    <div className="hidden print:block">
      {printSrcs.map((bands, i) => (
        <div key={i} className={`relative overflow-hidden ${i < printSrcs.length - 1 ? "break-after-page" : ""}`} style={{ width: `${sheet.w}mm`, height: `${sheet.h}mm` }}>
          {bands.map((b, j) => (
            // eslint-disable-next-line @next/next/no-img-element -- data URL local, no hay nada que optimizar
            <img key={j} src={b.src} alt="" className="absolute block max-w-none" style={{ left: `${printBox.x}mm`, width: `${sheet.w * printBox.k}mm`, top: `${printBox.y + b.top * sheet.h * printBox.k}mm`, height: `${b.height * sheet.h * printBox.k}mm` }} />
          ))}
        </div>
      ))}
    </div>
    </ColorDocContext.Provider>
  );
}
