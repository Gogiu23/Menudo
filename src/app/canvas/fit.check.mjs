// Comprobación del ajuste al papel: node src/app/canvas/fit.check.mjs
import assert from "node:assert/strict";
import { fitPage } from "./fit.ts";

const A4 = { w: 210, h: 297 };
const A3 = { w: 297, h: 420 };
const M27 = { w: 95, h: 270 };
const base = { rotation: 0, opacity: 1, visible: true, locked: false };
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.05, `${msg}: ${a} ≠ ${b}`);

const title = { ...base, id: "t", type: "text", x: 20, y: 20, width: 170, height: 15, text: "Menù", fontSize: 11, fill: "#000", fontFamily: "display", bold: true, italic: false, align: "center" };
const top = { ...base, id: "top", type: "tiles", x: 0, y: 0, width: 210, height: 10, fill: "#68a7ad", k: 1 };
const bottom = { ...base, id: "bot", type: "tiles", x: 0, y: 291, width: 210, height: 6, fill: "#68a7ad", k: 0.6 };
const name = { ...base, id: "n", group: "s1", type: "text", x: 20, y: 100, width: 40, height: 7, text: "Caprese", fontSize: 4.4, fill: "#000", fontFamily: "sans", bold: true, italic: false, align: "left" };
const dots = { ...base, id: "d", group: "s1", type: "line", x: 62, y: 104, width: 100, height: 0, fill: "#000", thickness: 0.6, dash: true };
const price = { ...base, id: "p", group: "s1", type: "text", x: 165, y: 100, width: 25, height: 7, text: "9 €", fontSize: 4.4, fill: "#000", fontFamily: "sans", bold: true, italic: false, align: "right" };
const page = [top, title, name, dots, price, bottom];

// Mismo papel: no cambia nada
assert.equal(fitPage(page, A4, A4), page);

// A4 → A3 (misma proporción): todo a escala √2, en su sitio relativo
const a3 = Object.fromEntries(fitPage(page, A4, A3).map((e) => [e.id, e]));
const s = 297 / 210;
near(a3.t.x, 20 * s, "título x en A3");
near(a3.t.fontSize, 11 * s, "título letra en A3");
near(a3.top.width, 297, "banda de arriba de borde a borde en A3");
near(a3.bot.y + a3.bot.height, 420, "banda de abajo pegada al pie en A3");

// A4 → minuta 27 × 9,5: nada se sale del ancho, las bandas van de borde a borde y siguen en sus bordes
const m = Object.fromEntries(fitPage(page, A4, M27).map((e) => [e.id, e]));
for (const e of Object.values(m)) assert.ok(e.x >= -0.01 && e.x + e.width <= 95.01, `${e.id} dentro del ancho de la minuta`);
near(m.top.x, 0, "banda arriba x");
near(m.top.width, 95, "banda arriba ancho");
near(m.top.y, 0, "banda arriba pegada arriba");
near(m.bot.width, 95, "banda abajo ancho");
near(m.bot.y + m.bot.height, 270, "banda abajo pegada al pie");
// El grupo de la sección se mueve junto: la línea de puntos sigue a la misma distancia del nombre y del precio (a escala)
const k = 95 / 210;
near(m.d.x - (m.n.x + m.n.width), (62 - 60) * k, "hueco nombre → puntos");
near(m.d.y - m.n.y, (104 - 100) * k, "altura de los puntos respecto al nombre");
near(m.p.x - (m.d.x + m.d.width), (165 - 162) * k, "hueco puntos → precio");
// y en vertical sigue entre el título y la banda de abajo, con los huecos estirados para llenar la hoja más alta
assert.ok(m.n.y > m.t.y + m.t.fontSize && m.n.y + 7 * k < m.bot.y, "la sección sigue entre el título y el pie");
assert.ok(m.n.y - (m.t.y + 15 * k) > (100 - 35) * k, "el hueco entre título y sección se estira");

// Una foto que cubre la hoja la sigue cubriendo, sin deformarse
const photo = { ...base, id: "ph", type: "image", x: 0, y: 0, width: 210, height: 297, src: "data:" };
const [ph] = fitPage([photo], A4, M27);
assert.ok(ph.x <= 0.01 && ph.y <= 0.01 && ph.x + ph.width >= 94.99 && ph.y + ph.height >= 269.99, "la foto cubre la minuta");
near(ph.width / ph.height, 210 / 297, "la foto conserva su proporción");

// Entre minutas (27 × 9,5 → 19,5 × 10): casi el mismo ancho y mucho menos alto. El texto no se encoge: sigue al ancho
// (×100/95) y lo que sobra de alto lo pierden los huecos
const M19 = { w: 100, h: 195 };
const mini = fitPage(page, A4, M27); // un diseño ya en minuta 27 × 9,5
const m19 = Object.fromEntries(fitPage(mini, M27, M19).map((e) => [e.id, e]));
const m27 = Object.fromEntries(mini.map((e) => [e.id, e]));
near(m19.t.fontSize, m27.t.fontSize * (100 / 95), "27 → 19,5: el título sigue al ancho, no encoge");
for (const e of Object.values(m19)) assert.ok(e.y >= -0.01 && e.y + (e.type === "line" ? 0 : e.height) <= 195.01, `${e.id} dentro del alto de 19,5 × 10`);
near(m19.bot.y + m19.bot.height, 195, "banda de abajo pegada al pie en 19,5 × 10");
// Ir y volver muchas veces no lo va encogiendo: vuelve igual
let cur = mini;
for (let i = 0; i < 6; i++) cur = fitPage(fitPage(cur, M27, M19), M19, M27);
const back = Object.fromEntries(cur.map((e) => [e.id, e]));
for (const id of Object.keys(m27)) {
  near(back[id].x, m27[id].x, `${id}: x igual tras 6 idas y vueltas`);
  near(back[id].y, m27[id].y, `${id}: y igual tras 6 idas y vueltas`);
  near(back[id].width, m27[id].width, `${id}: ancho igual tras 6 idas y vueltas`);
}
near(back.t.fontSize, m27.t.fontSize, "título igual tras 6 idas y vueltas");

// Si a la escala del ancho no cabe a lo alto (diseño que llena la hoja), se reduce lo justo y nada se sale
const tall = Array.from({ length: 12 }, (_, i) => ({ ...base, id: `r${i}`, type: "text", x: 10, y: 5 + i * 22, width: 75, height: 20, text: "x", fontSize: 8, fill: "#000", fontFamily: "sans", bold: false, italic: false, align: "left" }));
const short = fitPage(tall, M27, M19);
for (const e of short) assert.ok(e.y >= -0.01 && e.y + e.height <= 195.01, `${e.id} cabe en el alto`);
assert.ok(short[0].fontSize < 8 * (100 / 95), "se reduce un poco porque no cabía");

// A4 → A4 girado (horizontal) y → Storia 9:16: todo dentro de la hoja, bandas de borde a borde y en sus bordes
for (const to of [{ w: 297, h: 210 }, { w: 285.75, h: 508 }, { w: 508, h: 285.75 }]) {
  const r = Object.fromEntries(fitPage(page, A4, to).map((e) => [e.id, e]));
  for (const e of Object.values(r)) assert.ok(e.x >= -0.01 && e.x + e.width <= to.w + 0.01 && e.y >= -0.01 && e.y + e.height <= to.h + 0.01, `${e.id} dentro de ${to.w}×${to.h}`);
  near(r.top.width, to.w, `banda arriba de borde a borde en ${to.w}×${to.h}`);
  near(r.bot.y + r.bot.height, to.h, `banda abajo al pie en ${to.w}×${to.h}`);
}

console.log("fitPage: ok");
