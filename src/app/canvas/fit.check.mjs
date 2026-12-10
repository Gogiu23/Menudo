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
// y se reparte en vertical por la hoja más alta: el centro de la sección (y de 100 a 107 mm) va a la misma altura relativa
const cy = (100 + 107) / 2;
near(m.n.y, cy * (270 / 297) + (100 - cy) * k, "altura de la sección en la minuta");

// Una foto que cubre la hoja la sigue cubriendo, sin deformarse
const photo = { ...base, id: "ph", type: "image", x: 0, y: 0, width: 210, height: 297, src: "data:" };
const [ph] = fitPage([photo], A4, M27);
assert.ok(ph.x <= 0.01 && ph.y <= 0.01 && ph.x + ph.width >= 94.99 && ph.y + ph.height >= 269.99, "la foto cubre la minuta");
near(ph.width / ph.height, 210 / 297, "la foto conserva su proporción");

console.log("fitPage: ok");
