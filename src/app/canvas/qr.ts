import qrcode from "qrcode-generator";
import { type Grad, gradPoints } from "./model";
import { contrast } from "./templateSpec";

/* Códigos QR. Se crean aquí mismo, en el navegador: ni el enlace ni la contraseña del wifi salen a ningún servicio. Los datos se
   guardan en la imagen (ImageEl.qr) para poder modificar el código después. */

export type QrKind = "link" | "wifi" | "phone" | "email" | "text";
export type QrDots = "square" | "rounded" | "dots" | "lines";
export type QrEyes = "square" | "rounded" | "circle";
export type QrSec = "wpa" | "wep" | "open";
// Aspecto: puntos, esquinas (los tres cuadros grandes; sin color propio, el de los puntos) y fondo, cada uno con su degradado
export type QrStyle = { color: string; grad?: Grad; dots?: QrDots; eyes?: QrEyes; eye?: string; eyeGrad?: Grad; bg?: string; bgGrad?: Grad };
export type Qr = QrStyle & { kind: QrKind; value: string; pass?: string; sec?: QrSec; hidden?: boolean }; // sec sin poner: según haya contraseña
export const QR_KINDS: QrKind[] = ["link", "wifi", "phone", "email", "text"];
export const QR_MAX = 600; // más datos dan un código tan denso que cuesta leerlo impreso

const esc = (s: string) => s.replace(/([\\;,:"])/g, "\\$1");
// Lo que se codifica, o "" si falta algún dato o no es válido
export function qrText(q: Qr): string {
  const v = q.value.trim();
  if (!v) return "";
  if (q.kind === "wifi") {
    const pass = q.sec === "open" ? "" : (q.pass ?? "").trim();
    // «WPA» vale para WPA, WPA2 y WPA3: el móvil elige la que use la red
    return `WIFI:T:${!pass ? "nopass" : q.sec === "wep" ? "WEP" : "WPA"};S:${esc(v)};${pass ? `P:${esc(pass)};` : ""}${q.hidden ? "H:true;" : ""};`;
  }
  if (q.kind === "phone") return /^\+?[\d\s().-]{3,}$/.test(v) ? `tel:${v.replace(/[^\d+]/g, "")}` : "";
  if (q.kind === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? `mailto:${v}` : "";
  if (q.kind === "link") {
    const url = /^[a-z][a-z\d+.-]*:/i.test(v) && !/^[^/]*:\d/.test(v) ? v : `https://${v}`;
    try {
      const u = new URL(url);
      return /\s/.test(v) || (/^https?:$/.test(u.protocol) && !u.hostname.includes(".")) ? "" : url;
    } catch {
      return "";
    }
  }
  return v;
}
// Todos los colores del código, sin repetir
export const qrColors = (q: QrStyle) => [...new Set([q.color, q.grad?.to, q.eye, q.eye && q.eyeGrad?.to, q.bg ?? "#ffffff", q.bgGrad?.to].flatMap((c) => (c ? [c.toLowerCase()] : [])))];
// Muchos lectores solo entienden un código oscuro sobre un fondo claro: se mira cada color contra cada color del fondo
export const qrReadable = (q: QrStyle) => {
  const ink = [q.color, q.grad?.to, q.eye, q.eye && q.eyeGrad?.to].filter((c): c is string => !!c);
  const back = [q.bg ?? "#ffffff", q.bgGrad?.to].filter((c): c is string => !!c);
  return ink.every((i) => back.every((b) => contrast(i, b) >= 4 && contrast(i, "#000000") < contrast(b, "#000000")));
};

const n2 = (v: number) => +v.toFixed(2);
// Cuadrado de lado s con las esquinas redondeadas (r = s/2: círculo)
const box = (x: number, y: number, s: number, r: number) =>
  r ? `M${n2(x + r)} ${y}h${n2(s - 2 * r)}a${r} ${r} 0 0 1 ${r} ${r}v${n2(s - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${r}h${n2(2 * r - s)}a${r} ${r} 0 0 1 ${-r} ${-r}v${n2(2 * r - s)}a${r} ${r} 0 0 1 ${r} ${-r}z` : `M${x} ${y}h${s}v${s}h${-s}z`;
export const eyePath = (x: number, y: number, e: QrEyes = "square") => {
  const [a, b, c] = e === "circle" ? [3.5, 2.5, 1.5] : e === "rounded" ? [2.2, 1.4, 0.9] : [0, 0, 0];
  return box(x, y, 7, a) + box(x + 1, y + 1, 5, b) + box(x + 2, y + 2, 3, c); // con evenodd: marco hueco y centro
};
// Cuadro de alineación (5 × 5, hueco). El hueco va en sentido contrario, así no hace falta evenodd
const markPath = (x: number, y: number, d: QrDots = "square") => box(x, y, 5, d === "square" ? 0 : 1) + `M${x + 1} ${y + 1}v3h3v-3z` + box(x + 2, y + 2, 1, d === "square" ? 0 : 0.5);
// Los puntos de una cuadrícula de n × n, desplazados `o`
export function dotsPath(dark: (x: number, y: number) => boolean, n: number, o: number, style: QrDots = "square") {
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < n && y < n && dark(x, y);
  let d = "";
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (!on(x, y)) continue;
      const [X, Y] = [x + o, y + o];
      if (style === "dots") {
        d += `M${X} ${Y + 0.5}a.5 .5 0 1 1 1 0a.5 .5 0 1 1 -1 0z`; // se tocan: con hueco entre ellos, algunos lectores fallan
      } else if (style === "rounded") {
        // Solo se redondean las esquinas libres: los puntos vecinos quedan unidos
        const [l, r, u, w] = [on(x - 1, y), on(x + 1, y), on(x, y - 1), on(x, y + 1)];
        const c = (free: boolean, dx: number, dy: number) => (free ? `a.5 .5 0 0 1 ${dx} ${dy}` : dx * dy > 0 ? `h${dx}v${dy}` : `v${dy}h${dx}`);
        const [ne, se, sw, nw] = [c(!u && !r, 0.5, 0.5), c(!w && !r, -0.5, 0.5), c(!w && !l, -0.5, -0.5), c(!u && !l, 0.5, -0.5)];
        d += `M${X + 0.5} ${Y}${ne}${se}${sw}${nw}z`;
      } else {
        let k = 1;
        while (on(x + k, y)) k++; // un tramo por fila: menos peso y sin rendijas
        d += style === "lines" ? `M${n2(X + 0.45)} ${n2(Y + 0.05)}h${n2(k - 0.9)}a.45 .45 0 0 1 0 .9h${n2(0.9 - k)}a.45 .45 0 0 1 0 -.9z` : `M${X} ${Y}h${k}v1h${-k}z`;
        x += k;
      }
    }
  return d;
}

// SVG con su margen obligatorio (4 módulos por lado). null: nada que codificar o demasiado largo
export function qrSvg(q: Qr): string | null {
  const text = qrText(q);
  if (!text || text.length > QR_MAX) return null;
  qrcode.stringToBytes = (t) => [...new TextEncoder().encode(t)]; // en UTF-8: acentos y «ñ»
  const code = qrcode(0, "M");
  try {
    code.addData(text, "Byte");
    code.make();
  } catch {
    return null;
  }
  const n = code.getModuleCount();
  const inEye = (x: number, y: number) => (y < 7 && (x < 7 || x >= n - 7)) || (y >= n - 7 && x < 7);
  // Los cuadros pequeños de alineación (desde la versión 2, cada código tiene al menos uno) van enteros: hechos de puntos sueltos,
  // muchos lectores no los encuentran
  const ver = (n - 17) / 4;
  const k = ver > 1 ? Math.floor(ver / 7) + 2 : 0;
  const step = k > 2 ? Math.ceil((n - 13) / (k - 1) / 2) * 2 : 0;
  const at = k ? [6, ...Array.from({ length: k - 1 }, (_, i) => n - 7 - (k - 2 - i) * step)] : [];
  const marks = at.flatMap((y) => at.filter((x) => !inEye(x, y)).map((x) => [x, y]));
  const inMark = (x: number, y: number) => marks.some(([a, b]) => Math.abs(a - x) < 3 && Math.abs(b - y) < 3);
  const dots = dotsPath((x, y) => !inEye(x, y) && !inMark(x, y) && code.isDark(y, x), n, 4, q.dots) + marks.map(([x, y]) => markPath(x + 2, y + 2, q.dots)).join("");
  const eyes = eyePath(4, 4, q.eyes) + eyePath(n - 3, 4, q.eyes) + eyePath(4, n - 3, q.eyes);
  const s = n + 8;
  const px = Math.ceil(1200 / s) * s;
  let defs = "";
  const paint = (id: string, color: string, g?: Grad) => {
    if (!g) return color;
    const { start: a, end: b } = gradPoints(s, s, g.angle);
    defs += `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${n2(a.x)}" y1="${n2(a.y)}" x2="${n2(b.x)}" y2="${n2(b.y)}"><stop offset="${g.from ?? 0}" stop-color="${color}"/><stop offset="1" stop-color="${g.to}"/></linearGradient>`;
    return `url(#${id})`;
  };
  const [bg, ink, eye] = [paint("b", q.bg ?? "#ffffff", q.bgGrad), paint("d", q.color, q.grad), q.eye ? paint("e", q.eye, q.eyeGrad) : ""];
  const crisp = (on: boolean) => (on ? ' shape-rendering="crispEdges"' : "");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}" width="${px}" height="${px}">${defs && `<defs>${defs}</defs>`}<rect width="${s}" height="${s}" fill="${bg}"/><path fill="${ink}"${crisp((q.dots ?? "square") === "square")} d="${dots}"/><path fill="${eye || ink}" fill-rule="evenodd"${crisp((q.eyes ?? "square") === "square")} d="${eyes}"/></svg>`;
}
export const qrUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

// Lo guardado puede estar estropeado
const HEX = /^#[0-9a-f]{6}$/i;
const okG = (v: unknown): Grad | undefined => {
  const g = v as Partial<Grad> | null | undefined;
  return g && typeof g.to === "string" && HEX.test(g.to) && typeof g.angle === "number" && Number.isFinite(g.angle) ? { to: g.to, angle: g.angle, ...(typeof g.from === "number" && g.from > 0 && g.from <= 0.95 ? { from: g.from } : {}) } : undefined;
};
export function okQr(v: unknown): Qr | undefined {
  const q = v as Partial<Qr> | null | undefined;
  if (!q || typeof q !== "object" || !QR_KINDS.includes(q.kind as QrKind) || typeof q.value !== "string" || !HEX.test(q.color ?? "")) return undefined;
  const one = <T extends string>(x: unknown, l: readonly T[]) => (l.includes(x as T) ? (x as T) : undefined);
  const hex = (x: unknown) => (typeof x === "string" && HEX.test(x) ? x : undefined);
  const all: Qr = {
    kind: q.kind!, value: q.value, color: q.color!, pass: typeof q.pass === "string" ? q.pass : undefined, sec: one(q.sec, ["wpa", "wep", "open"]), hidden: q.hidden === true || undefined,
    dots: one(q.dots, ["square", "rounded", "dots", "lines"]), eyes: one(q.eyes, ["square", "rounded", "circle"]), grad: okG(q.grad), eye: hex(q.eye), eyeGrad: okG(q.eyeGrad), bg: hex(q.bg), bgGrad: okG(q.bgGrad),
  };
  return Object.fromEntries(Object.entries(all).filter(([, x]) => x !== undefined)) as Qr;
}
