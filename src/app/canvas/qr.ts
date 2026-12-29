import qrcode from "qrcode-generator";
import { contrast } from "./templateSpec";

/* Códigos QR. Se crean aquí mismo, en el navegador: ni el enlace ni la contraseña del wifi salen a ningún servicio. Los datos se
   guardan en la imagen (ImageEl.qr) para poder modificar el código después. */

export type QrKind = "link" | "wifi" | "phone" | "email" | "text";
export type Qr = { kind: QrKind; value: string; pass?: string; color: string };
export const QR_KINDS: QrKind[] = ["link", "wifi", "phone", "email", "text"];
export const QR_MAX = 600; // más datos dan un código tan denso que cuesta leerlo impreso

const esc = (s: string) => s.replace(/([\\;,:"])/g, "\\$1");
// Lo que se codifica, o "" si falta algún dato o no es válido
export function qrText(q: Qr): string {
  const v = q.value.trim();
  if (!v) return "";
  if (q.kind === "wifi") return q.pass ? `WIFI:T:WPA;S:${esc(q.value)};P:${esc(q.pass)};;` : `WIFI:T:nopass;S:${esc(q.value)};;`;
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
// Los lectores necesitan un código oscuro sobre blanco
export const qrReadable = (color: string) => contrast(color, "#ffffff") >= 4;

// SVG con su margen blanco obligatorio (4 módulos por lado). null: nada que codificar o demasiado largo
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
  let d = "";
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (!code.isDark(y, x)) continue;
      let w = 1;
      while (x + w < n && code.isDark(y, x + w)) w++; // un tramo por fila: menos peso y sin rendijas
      d += `M${x + 4} ${y + 4}h${w}v1h${-w}z`;
      x += w;
    }
  const s = n + 8;
  const px = Math.ceil(1200 / s) * s;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}" width="${px}" height="${px}" shape-rendering="crispEdges"><rect width="${s}" height="${s}" fill="#fff"/><path fill="${q.color}" d="${d}"/></svg>`;
}
export const qrUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

// Lo guardado puede estar estropeado
export function okQr(v: unknown): Qr | undefined {
  const q = v as Partial<Qr> | null | undefined;
  return q && typeof q === "object" && QR_KINDS.includes(q.kind as QrKind) && typeof q.value === "string" && /^#[0-9a-f]{6}$/i.test(q.color ?? "")
    ? { kind: q.kind!, value: q.value, color: q.color!, ...(typeof q.pass === "string" ? { pass: q.pass } : {}) }
    : undefined;
}
