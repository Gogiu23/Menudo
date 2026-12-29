import type { Qr } from "./qr";

/* Modelo del editor libre: papel, elementos y paleta. Todas las medidas están en mm. */

// Formatos, cada uno en su posición natural: de imprenta (A2–A6), minutas (como las del editor simple, a medida exacta y dos por
// folio A4) y digitales (para redes y pantallas, en píxeles; se guardan en mm como el resto, a 96 px por pulgada)
export type BasePaper = "A2" | "A3" | "A4" | "A5" | "A6" | "M27" | "M19" | "IG1" | "IG45" | "IGS" | "TV";
// Girado 90° (vertical ↔ horizontal): la misma clave con «r» al final («A4r» es el A4 apaisado). Así todo lo que lee las
// medidas del papel (exportar, miniaturas, el editor simple, ajustar el diseño) sirve igual para la hoja girada
// Personalizado: ancho × alto en mm («130x100»)
export type Paper = BasePaper | `${BasePaper}r` | `${number}x${number}`;
const PX_MM = 25.4 / 96;
const BASE: Record<BasePaper, { w: number; h: number; px?: [number, number] }> = {
  A2: { w: 420, h: 594 },
  A3: { w: 297, h: 420 },
  A4: { w: 210, h: 297 },
  A5: { w: 148, h: 210 },
  A6: { w: 105, h: 148 },
  M27: { w: 95, h: 270 },
  M19: { w: 100, h: 195 },
  IG1: { w: 1080 * PX_MM, h: 1080 * PX_MM, px: [1080, 1080] }, // post de Instagram/Facebook cuadrado
  IG45: { w: 1080 * PX_MM, h: 1350 * PX_MM, px: [1080, 1350] }, // post vertical 4:5
  IGS: { w: 1080 * PX_MM, h: 1920 * PX_MM, px: [1080, 1920] }, // historia (Instagram, WhatsApp) 9:16
  TV: { w: 1920 * PX_MM, h: 1080 * PX_MM, px: [1920, 1080] }, // pantalla o televisor 16:9 (menú digital)
};
export const BASES = Object.keys(BASE) as BasePaper[];
// Medidas (en mm) de cada papel. Los personalizados no están en la lista: su clave ya dice lo que miden («130x100») y se
// calculan al pedirlos, así PAPERS[p] y «p in PAPERS» sirven igual para todos (Object.keys solo da los fijos)
const CUSTOM = /^(\d+(?:\.\d)?)x(\d+(?:\.\d)?)$/;
export const CUSTOM_MIN = 30;
export const CUSTOM_MAX = 600;
const customSize = (p: string | symbol) => {
  const c = typeof p === "string" ? CUSTOM.exec(p) : null;
  const [w, h] = c ? [Number(c[1]), Number(c[2])] : [0, 0];
  return Math.min(w, h) >= CUSTOM_MIN && Math.max(w, h) <= CUSTOM_MAX ? { w, h } : undefined;
};
export const PAPERS = new Proxy(
  Object.fromEntries(
    BASES.flatMap((b) => [[b, { w: BASE[b].w, h: BASE[b].h }], [`${b}r`, { w: BASE[b].h, h: BASE[b].w }]]),
  ) as Record<Paper, { w: number; h: number }>,
  {
    get: (t, p) => Reflect.get(t, p) ?? customSize(p),
    has: (t, p) => Reflect.has(t, p) || !!customSize(p),
  },
);
export const isCustom = (p: Paper) => CUSTOM.test(p);
// El papel de w × h mm (con un decimal); si es la medida de uno de imprenta, ese (así conserva su nombre). null: fuera de límites
export function paperOf(w: number, h: number): Paper | null {
  const [a, b] = [Math.round(w * 10) / 10, Math.round(h * 10) / 10];
  const known = (Object.keys(PAPERS) as Paper[]).find((p) => !isDigital(p) && !isMinuta(p) && PAPERS[p].w === a && PAPERS[p].h === b);
  const key = `${a}x${b}` as Paper;
  return known ?? (key in PAPERS ? key : null);
}
export const basePaper = (p: Paper) => (p.endsWith("r") ? p.slice(0, -1) : p) as BasePaper;
export const isRotated = (p: Paper) => p.endsWith("r");
export const rotated = (p: Paper): Paper =>
  isCustom(p) ? `${PAPERS[p].h}x${PAPERS[p].w}` : (isRotated(p) ? basePaper(p) : (`${p}r` as Paper));
export const isLandscape = (p: Paper) => PAPERS[p].w > PAPERS[p].h;
export const isSquare = (p: Paper) => Math.abs(PAPERS[p].w - PAPERS[p].h) < 0.01;
export const isMinuta = (p: Paper) => basePaper(p) === "M27" || basePaper(p) === "M19";
export const isDigital = (p: Paper) => !!BASE[basePaper(p)]?.px;
// Píxeles exactos de un formato digital (ya girado si toca); null en los de imprenta
export const pxSize = (p: Paper): [number, number] | null => {
  const px = BASE[basePaper(p)]?.px;
  return px ? (isRotated(p) ? [px[1], px[0]] : px) : null;
};
const NAMES: Partial<Record<BasePaper, string>> = {
  M27: "Minuta 27 × 9,5 cm",
  M19: "Minuta 19,5 × 10 cm",
  IG1: "Post 1:1",
  IG45: "Post 4:5",
  IGS: "Storia 9:16",
  TV: "Schermo 16:9",
};
// Nombre del formato (sin la orientación): «A4», «Minuta 27 × 9,5 cm», «Storia 9:16»…
const cm = (mm: number) => String(Math.round(mm * 10) / 100).replace(".", ",");
export const paperName = (p: Paper) => (isCustom(p) ? `${cm(PAPERS[p].w)} × ${cm(PAPERS[p].h)} cm` : (NAMES[basePaper(p)] ?? basePaper(p)));
// Las minutas se diseñan al 70 % (como en el editor simple): la página «de diseño» es 1/0,7 más grande y luego se encoge, así el
// texto y los márgenes guardan la proporción de una carta normal. Las demás se diseñan en A4 y se escalan al papel.
export const MINUTA_SCALE = 0.7;
// Las demás se diseñan con la superficie de un A4 (mismo tamaño de letra y márgenes que en A4) y la proporción del papel: en A3 o
// A5 sale el A4 de siempre (todas las A tienen la misma proporción); en un A4 apaisado, 297 × 210; en una historia, alta y estrecha
export function designSize(p: Paper) {
  const { w, h } = PAPERS[p];
  if (isMinuta(p)) return { w: w / MINUTA_SCALE, h: h / MINUTA_SCALE };
  const s = Math.sqrt((w * h) / (210 * 297));
  return { w: w / s, h: h / s };
}

// Misma paleta y tipografías que el editor principal (ver globals.css y layout.tsx)
export const INK = "#173033";
// La hoja «blanca» (valor por defecto) se ve blanca también en el modo oscuro: lo que se ve es lo que se imprime.
// LEGACY_WHITE: el blanco roto que se guardó en versiones intermedias; al abrir un diseño vuelve a ser blanco.
export const PAPER_WHITE = "#ffffff";
export const LEGACY_WHITE = "#f9f8f4";
export const PALETTE = [
  { name: "Inchiostro", hex: INK },
  { name: "Mare", hex: "#68A7AD" },
  { name: "Laguna", hex: "#99C4C8" },
  { name: "Sabbia", hex: "#E5CB9F" },
  { name: "Limone", hex: "#EEE4AB" },
  { name: "Bianco", hex: "#FFFFFF" },
];
export const FONTS = [
  { label: "Titillium", key: "sans", cssVar: "--font-titillium", fallback: "system-ui, sans-serif" },
  { label: "Bodoni", key: "display", cssVar: "--font-bodoni", fallback: "Georgia, serif" },
  { label: "Playfair", key: "playfair", cssVar: "--font-playfair", fallback: "Georgia, serif" },
  { label: "Lora", key: "lora", cssVar: "--font-lora", fallback: "Georgia, serif" },
  { label: "Montserrat", key: "montserrat", cssVar: "--font-montserrat", fallback: "system-ui, sans-serif" },
  { label: "Great Vibes", key: "greatvibes", cssVar: "--font-greatvibes", fallback: "cursive" },
  { label: "Dancing Script", key: "dancing", cssVar: "--font-dancing", fallback: "cursive" },
  { label: "Cormorant", key: "cormorant", cssVar: "--font-cormorant", fallback: "Georgia, serif" },
  { label: "EB Garamond", key: "garamond", cssVar: "--font-garamond", fallback: "Georgia, serif" },
  { label: "Baskerville", key: "baskerville", cssVar: "--font-baskerville", fallback: "Georgia, serif" },
  { label: "DM Serif", key: "dmserif", cssVar: "--font-dmserif", fallback: "Georgia, serif" },
  { label: "Abril Fatface", key: "abril", cssVar: "--font-abril", fallback: "Georgia, serif" },
  { label: "Cinzel", key: "cinzel", cssVar: "--font-cinzel", fallback: "Georgia, serif" },
  { label: "Raleway", key: "raleway", cssVar: "--font-raleway", fallback: "system-ui, sans-serif" },
  { label: "Poppins", key: "poppins", cssVar: "--font-poppins", fallback: "system-ui, sans-serif" },
  { label: "Josefin Sans", key: "josefin", cssVar: "--font-josefin", fallback: "system-ui, sans-serif" },
  { label: "Quicksand", key: "quicksand", cssVar: "--font-quicksand", fallback: "system-ui, sans-serif" },
  { label: "Jost", key: "jost", cssVar: "--font-jost", fallback: "system-ui, sans-serif" },
  { label: "Oswald", key: "oswald", cssVar: "--font-oswald", fallback: "system-ui, sans-serif" },
  { label: "Bebas Neue", key: "bebas", cssVar: "--font-bebas", fallback: "system-ui, sans-serif" },
  { label: "Pacifico", key: "pacifico", cssVar: "--font-pacifico", fallback: "cursive" },
  { label: "Satisfy", key: "satisfy", cssVar: "--font-satisfy", fallback: "cursive" },
  { label: "Caveat", key: "caveat", cssVar: "--font-caveat", fallback: "cursive" },
  { label: "Amatic SC", key: "amatic", cssVar: "--font-amatic", fallback: "cursive" },
] as const;
export type FontKey = (typeof FONTS)[number]["key"];

// Canvas no entiende var(): se lee el nombre real de la fuente que next/font define en <html>
export function fontFamily(key: FontKey) {
  const f = FONTS.find((x) => x.key === key)!;
  const v = getComputedStyle(document.documentElement).getPropertyValue(f.cssVar).trim();
  return v ? `${v}, ${f.fallback}` : f.fallback;
}

// Degradado lineal del color del elemento (`fill`) hasta `to`; angle en grados: 0 = de izquierda a derecha, 90 = de arriba abajo
export type Grad = { to: string; angle: number; from?: number }; // from: dónde empieza el degradado (0-0,95 del recorrido); antes, color liso
// hollow: formas huecas (solo borde, del color del elemento y de grosor borderW en mm); inner: color de dentro (sin él, vacío:
// se ve y se puede pulsar lo que hay debajo)
export type Base = { hollow?: boolean; borderW?: number; inner?: string; grad?: Grad; id: string; x: number; y: number; width: number; height: number; rotation: number; opacity: number; visible: boolean; locked: boolean; group?: string };
// Enlace con un dato de la carta del editor normal (ver menuLink.ts). s/i: sección y plato; v: último valor sincronizado
export type Link = { f: "name" | "subtitle" | "address" | "phone" | "email" | "web" | "totalLabel" | "totalPrice" | "totalNote" | "sec" | "item" | "desc" | "price"; s?: number; i?: number; v: string };
// Estilo propio de un fragmento del texto (richText.ts): solo lo que cambia respecto a la caja; a, b: caracteres [a, b)
export type MarkStyle = { bold?: boolean; italic?: boolean; underline?: boolean; fill?: string; fontSize?: number; fontFamily?: FontKey };
export type Mark = MarkStyle & { a: number; b: number };
export type TextEl = Base & {
  type: "text";
  text: string;
  fontSize: number;
  fill: string;
  fontFamily: FontKey;
  bold: boolean;
  italic: boolean;
  underline?: boolean;
  link?: Link;
  align: "left" | "center" | "right";
  lineHeight?: number;
  marks?: Mark[]; // partes del texto con otro estilo (negrita, color, tamaño, letra…)
  // Número de mesa: al exportar, su texto se sustituye por el de cada copia (o queda vacío); en pantalla es solo un aviso
  table?: boolean;
};
export type RectEl = Base & { type: "rect"; fill: string; radius: number; stroke?: string; strokeW?: number };
// Degradado a transparente de una imagen: hacia dónde se desvanece y dónde empieza (0-0,9 del recorrido; antes, opaca).
// "radial": opaca en el centro y transparente hacia los bordes
export type FadeDir = "down" | "up" | "right" | "left" | "radial";
export type Fade = { dir: FadeDir; from: number };
// Color puesto a una foto o un PNG: «tone» conserva luces y sombras; «solid», solo la silueta
export type Tint = { mode: "tone" | "solid"; color: string };
export type ImageEl = Base & { type: "image"; src: string; radius?: number; fade?: Fade; qr?: Qr; tint?: Tint }; // radius: esquinas redondeadas, en mm
// Recta del degradado lineal en una caja w × h: de (x1, y1), opaco, a (x2, y2), transparente
export function fadeLine(f: Fade, w: number, h: number): [number, number, number, number] {
  const k = f.from;
  if (f.dir === "up") return [0, h * (1 - k), 0, 0];
  if (f.dir === "right") return [w * k, 0, w, 0];
  if (f.dir === "left") return [w * (1 - k), 0, 0, 0];
  return [0, h * k, 0, h];
}
// Baldosa de mayólica del editor principal: `fill` es el color, `k` el tamaño de la baldosa
export type TilesEl = Base & { type: "tiles"; fill: string; k: number };
// Línea horizontal de `width` mm; `fill` es su color. Con dash sale punteada (guías de precio)
export type LineEl = Base & { type: "line"; fill: string; thickness: number; dash: boolean };
// Formas y objetos vectoriales. Las rellenas usan una caja de 100×100; los objetos (stroke) son iconos de línea en una de 24×24.
// El color del elemento (`fill`) es el relleno o el trazo.
export type ShapeKind = "triangle" | "diamond" | "hexagon" | "star" | "heart" | "arrow" | "bubble" | "cross" | "ring" | "coffee" | "wine" | "utensils" | "leaf" | "flame" | "wifi" | "cup" | "gym" | "phone";
export const SHAPES: Record<ShapeKind, { label: string; hint: string; d: string; vb: number; stroke: boolean }> = {
  triangle: { label: "Triangolo", hint: "Punta verso l'alto", vb: 100, stroke: false, d: "M50 8 L94 88 H6 Z" },
  diamond: { label: "Rombo", hint: "Per separatori e decorazioni", vb: 100, stroke: false, d: "M50 4 L96 50 L50 96 L4 50 Z" },
  hexagon: { label: "Esagono", hint: "Per etichette e prezzi", vb: 100, stroke: false, d: "M27 8 H73 L97 50 L73 92 H27 L3 50 Z" },
  star: { label: "Stella", hint: "Per i piatti consigliati", vb: 100, stroke: false, d: "M50 5 L61.8 36.8 L95.6 38.2 L69 59.2 L78.2 91.8 L50 73 L21.8 91.8 L31 59.2 L4.4 38.2 L38.2 36.8 Z" },
  heart: { label: "Cuore", hint: "I preferiti della casa", vb: 100, stroke: false, d: "M50 90 C10 58 4 36 4 26 C4 12 15 4 27 4 C37 4 45 9 50 18 C55 9 63 4 73 4 C85 4 96 12 96 26 C96 36 90 58 50 90 Z" },
  arrow: { label: "Freccia", hint: "Indica una sezione", vb: 100, stroke: false, d: "M4 38 H58 V14 L96 50 L58 86 V62 H4 Z" },
  bubble: { label: "Nuvoletta", hint: "Per note e avvisi", vb: 100, stroke: false, d: "M12 8 H88 A8 8 0 0 1 96 16 V62 A8 8 0 0 1 88 70 H44 L22 92 V70 H12 A8 8 0 0 1 4 62 V16 A8 8 0 0 1 12 8 Z" },
  cross: { label: "Croce", hint: "Un segno più", vb: 100, stroke: false, d: "M36 4 H64 V36 H96 V64 H64 V96 H36 V64 H4 V36 H36 Z" },
  ring: { label: "Anello", hint: "Un cerchio vuoto", vb: 100, stroke: false, d: "M50 4 A46 46 0 1 1 49.99 4 Z M50 26 A24 24 0 1 0 50.01 26 Z" },
  coffee: { label: "Caffè", hint: "Tazza fumante", vb: 24, stroke: true, d: "M10 2v2 M14 2v2 M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1 M6 2v2" },
  wine: { label: "Vino", hint: "Calice", vb: 24, stroke: true, d: "M8 22h8 M7 10h10 M12 15v7 M12 15a5 5 0 0 0 5-5c0-2-.5-4-2-8H9c-1.5 4-2 6-2 8a5 5 0 0 0 5 5Z" },
  utensils: { label: "Posate", hint: "Forchetta e coltello", vb: 24, stroke: true, d: "M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2 M7 2v20 M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" },
  leaf: { label: "Foglia", hint: "Piatti vegetariani", vb: 24, stroke: true, d: "M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" },
  flame: { label: "Piccante", hint: "Fiamma", vb: 24, stroke: true, d: "M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" },
  wifi: { label: "Wi-Fi", hint: "Rete e password", vb: 24, stroke: true, d: "M2 8.8a15 15 0 0 1 20 0 M5.2 12.6a10.2 10.2 0 0 1 13.6 0 M8.6 16.3a5.2 5.2 0 0 1 6.8 0 M12 19.5a.4.4 0 1 0 .01 0Z M12 19.9h.01" },
  cup: { label: "Colazione", hint: "Tazza con manico", vb: 24, stroke: true, d: "M8 2.5V5 M12 2.5V5 M5 8.5h10a1 1 0 0 1 1 1V16a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V9.5a1 1 0 0 1 1-1Z M16 10.5h1.8a2.7 2.7 0 0 1 0 5.4H16" },
  gym: { label: "Palestra", hint: "Manubrio", vb: 24, stroke: true, d: "M2.5 9.5v5 M6.5 6v12 M17.5 6v12 M21.5 9.5v5 M6.5 12h11" },
  phone: { label: "Telefono", hint: "Cornetta", vb: 24, stroke: true, d: "M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92Z" },
};
export type ShapeEl = Base & { type: "shape"; kind: ShapeKind; fill: string };
export type El = TextEl | RectEl | ImageEl | TilesEl | LineEl | ShapeEl;
// Diseño del editor libre guardado dentro de la carta del editor normal (Menu.free): este lo dibuja tal cual (FreeSvg).
// docId: qué documento del lienzo es (el lienzo solo lo actualiza si es el suyo); at: cuándo se guardó
export type FreeDoc = { docId: string; paper: Paper; pages: El[][]; bg: string; bgGrad?: Grad; at: number };

// Puntos de inicio y fin de un degradado lineal que cubre una caja w×h con ese ángulo
export function gradPoints(w: number, h: number, angle: number) {
  const a = (angle * Math.PI) / 180;
  const [dx, dy] = [Math.cos(a), Math.sin(a)];
  const half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
  const [cx, cy] = [w / 2, h / 2];
  return { start: { x: cx - dx * half, y: cy - dy * half }, end: { x: cx + dx * half, y: cy + dy * half } };
}
// Final del degradado: un color, o TRANSPARENT («transparente»), que es el color inicial con alfa 0 (así no pasa por gris)
export const TRANSPARENT = "transparent";
export const gradEnd = (from: string, to: string) => (to !== TRANSPARENT ? to : /^#[0-9a-f]{6}$/i.test(from) ? `${from}00` : "rgba(0,0,0,0)");
// Propiedades de relleno de Konva: color liso o degradado
export function fillGrad(fill: string, g: Grad | undefined, w: number, h: number) {
  if (!g) return { fill };
  const { start, end } = gradPoints(w, h, g.angle);
  return { fillLinearGradientStartPoint: start, fillLinearGradientEndPoint: end, fillLinearGradientColorStops: [g.from ?? 0, fill, 1, gradEnd(fill, g.to)] };
}
// oy: la línea se dibuja centrada en y=0, así que la caja del degradado empieza en -grosor/2
export function strokeGrad(stroke: string, g: Grad | undefined, w: number, h: number, oy = 0) {
  if (!g) return { stroke };
  const { start, end } = gradPoints(w, h, g.angle);
  return { strokeLinearGradientStartPoint: { x: start.x, y: start.y + oy }, strokeLinearGradientEndPoint: { x: end.x, y: end.y + oy }, strokeLinearGradientColorStops: [g.from ?? 0, stroke, 1, gradEnd(stroke, g.to)] };
}

export const uid = () => Math.random().toString(36).slice(2, 9);
export const common = { rotation: 0, opacity: 1, visible: true, locked: false };

export const newText = (o: Partial<TextEl> = {}): El => ({
  id: uid(), type: "text", x: 20, y: 40, width: 100, height: 10, ...common,
  text: "Testo", fontSize: 8, fill: INK, fontFamily: "sans", bold: false, italic: false, align: "left", ...o,
});

export const fontStyleOf = (e: { bold: boolean; italic: boolean }) => `${e.italic ? "italic " : ""}${e.bold ? "bold" : "normal"}`;

// Tamaño de la baldosa SVG original: 38 px CSS por unidad, 1 px CSS = 1/3.7795 mm
const TILE_UNIT = 38;
const TILE_RES = 4; // píxeles de canvas por unidad: nitidez al exportar a 300 ppp
export const MM_PER_TILE_PX = 1 / 3.7795;

const patterns = new Map<string, HTMLCanvasElement>();
export function tilePattern(color: string) {
  let c = patterns.get(color);
  if (c) return c;
  c = document.createElement("canvas");
  c.width = c.height = TILE_UNIT * TILE_RES;
  const g = c.getContext("2d")!;
  g.scale(TILE_RES, TILE_RES);
  const white = color.toLowerCase() === "#ffffff";
  const corners = [[0, 0], [TILE_UNIT, 0], [0, TILE_UNIT], [TILE_UNIT, TILE_UNIT]];
  g.fillStyle = color;
  g.fillRect(0, 0, TILE_UNIT, TILE_UNIT);
  g.fillStyle = white ? "rgba(23,48,51,0.12)" : "#fff";
  for (const [x, y] of corners) {
    g.beginPath();
    g.arc(x, y, 9, 0, Math.PI * 2);
    g.fill();
  }
  for (const [cx, cy, rx, ry] of [[19, 10, 3.6, 6.5], [19, 28, 3.6, 6.5], [10, 19, 6.5, 3.6], [28, 19, 6.5, 3.6]]) {
    g.beginPath();
    g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = INK;
  g.beginPath();
  g.arc(19, 19, 2.6, 0, Math.PI * 2);
  g.fill();
  for (const [x, y] of corners) {
    g.beginPath();
    g.arc(x, y, 2.2, 0, Math.PI * 2);
    g.fill();
  }
  patterns.set(color, c);
  return c;
}
export const tileScale = (k: number) => (TILE_UNIT * k * MM_PER_TILE_PX) / (TILE_UNIT * TILE_RES);

/* Copias por hoja: la carta (papel P) se repite en un folio mayor que las contiene exactas, sin escalar.
   2 copias → folio un tamaño mayor en horizontal (2 × A4 = A3); 4 copias → dos tamaños mayor (4 × A5 = A3). */
export type Copies = 1 | 2 | 4;
export const COPIES: Copies[] = [1, 2, 4];
const SIZES: BasePaper[] = ["A6", "A5", "A4", "A3", "A2"];

// El folio que se imprime: dónde va cada copia (ox, oy: dónde empieza la primera, en mm). name: el papel del folio
export function sheetFor(paper: Paper, copies: Copies) {
  const { w, h } = PAPERS[paper];
  const land = isLandscape(paper);
  // Digitales: una imagen, sin copias
  if (isDigital(paper)) return copies === 1 ? { name: paper, landscape: land, w, h, cols: 1, rows: 1, ox: 0, oy: 0 } : null;
  // Minutas: sobre un A4 con 1 o 2 juntas y centradas; de pie, una al lado de otra; tumbadas, una encima de otra
  if (isMinuta(paper)) {
    if (copies === 4) return null;
    const name: Paper = land ? "A4r" : "A4";
    const a4 = PAPERS[name];
    const [cols, rows] = land ? [1, copies] : [copies, 1];
    return { name, landscape: land, w: a4.w, h: a4.h, cols, rows, ox: (a4.w - cols * w) / 2, oy: (a4.h - rows * h) / 2 };
  }
  // Personalizado: una copia, en su propia medida; varias, juntas y centradas en un A4 (de pie o tumbado) si caben
  if (isCustom(paper)) {
    if (copies === 1) return { name: paper, landscape: land, w, h, cols: 1, rows: 1, ox: 0, oy: 0 };
    for (const [cols, rows] of copies === 2 ? [[1, 2], [2, 1]] : [[2, 2]])
      for (const name of ["A4", "A4r"] as const) {
        const a4 = PAPERS[name];
        const [ox, oy] = [(a4.w - cols * w) / 2, (a4.h - rows * h) / 2];
        if (ox >= 0 && oy >= 0) return { name, landscape: name === "A4r", w: a4.w, h: a4.h, cols, rows, ox, oy };
      }
    return null;
  }
  // A: 2 copias en el folio del tamaño siguiente, girado (de pie → tumbado y al revés); 4, dos tamaños más y como la página
  const j = SIZES.indexOf(basePaper(paper)) + (copies === 1 ? 0 : copies === 2 ? 1 : 2);
  if (j >= SIZES.length) return null; // no existe un folio mayor (A1…) en la lista
  const sheetLand = copies === 2 ? !land : land;
  const name = (sheetLand ? `${SIZES[j]}r` : SIZES[j]) as Paper;
  const [cols, rows] = copies === 1 ? [1, 1] : copies === 4 ? [2, 2] : land ? [1, 2] : [2, 1];
  return { name, landscape: sheetLand, w: PAPERS[name].w, h: PAPERS[name].h, cols, rows, ox: 0, oy: 0 };
}

// Posición de cada copia en el folio, en el orden en que se rellenan (como en el editor principal)
export const COPY_NAMES: Record<Copies, string[]> = {
  1: ["Tavolo"],
  2: ["A sinistra", "A destra"],
  4: ["In alto a sinistra", "In alto a destra", "In basso a sinistra", "In basso a destra"],
};
