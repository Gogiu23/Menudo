/* Galería de decoraciones (sección «Immagini»): dibujos propios en SVG, listos para cualquier diseño (marcos, separadores,
   hojas, etiquetas…), sin buscar en la web y sin licencias de terceros. Cada uno es una función del color elegido en la
   galería (c) y de uno de acompañamiento (a), así el mismo dibujo sirve en cualquier paleta. Al añadirlo se convierte en
   PNG transparente (como cualquier imagen) a buen tamaño para imprimir. */

export type { Deco, DecoCategory } from "./decos/parts";
import type { Deco, DecoCategory } from "./decos/parts";
import { frames } from "./decos/frames";
import { dividers } from "./decos/dividers";
import { corners } from "./decos/corners";
import { botanic } from "./decos/botanic";
import { blobs } from "./decos/blobs";
import { labels } from "./decos/labels";
import { stars } from "./decos/stars";
import { doodles } from "./decos/doodles";
import { party } from "./decos/party";

export const DECO_CATEGORIES: DecoCategory[] = [frames, dividers, corners, botanic, blobs, labels, stars, doodles, party];

// Paleta de la galería: el primero es el color de partida; el de acompañamiento sale de la misma familia
export const DECO_COLORS: [string, string][] = [
  ["#173033", "#68a7ad"],
  ["#c0392b", "#f2a477"],
  ["#a6812f", "#e5cb9f"],
  ["#4f8a3c", "#a8cf8e"],
  ["#2f6bff", "#9cc0ff"],
  ["#8e44ad", "#e3b3f2"],
  ["#e8783a", "#ffd36b"],
  ["#111111", "#9a9a9a"],
  ["#ffffff", "#e5cb9f"],
];

// El SVG completo, a 4 px por unidad (para que al pasarlo a PNG quede nítido al imprimir)
export function decoSvg(x: Deco, c: string, a: string, scale = 4) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${x.w} ${x.h}" width="${x.w * scale}" height="${x.h * scale}">${x.draw(c, a)}</svg>`;
}
export const decoUrl = (x: Deco, c: string, a: string, scale = 1) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(decoSvg(x, c, a, scale))}`;
