// Comprobación de la remaquetación al cambiar de papel: node src/app/canvas/relayout.check.mjs
import assert from "node:assert/strict";
import { adaptPages, pageKind, relayoutPage } from "./fit.ts";

const A4 = { w: 210, h: 297 };
const M27 = { w: 95, h: 270 };
const b = { rotation: 0, opacity: 1, visible: true, locked: false };
const txt = (id, text, link, o = {}) => ({ ...b, id, type: "text", x: 20, y: 20, width: 170, height: 10, text, fontSize: 7.5, fill: "#173033", fontFamily: "display", bold: false, italic: true, align: "center", link, ...o });

// Página «vieja» (A4) importada de la carta y retocada: título de sección en rojo, «Tavolo n.:» reescrito y una estrella añadida
const old = [
  { ...b, id: "t1", type: "tiles", x: 0, y: 0, width: 210, height: 10, fill: "#68a7ad", k: 1 },
  txt("lab", "Mesa n.:", undefined, { group: "gT", fontSize: 4.6, fontFamily: "sans" }),
  txt("num", "00", undefined, { group: "gT", table: true }),
  txt("sec", "Antipasti", { f: "sec", s: 0, v: "Antipasti" }, { group: "g0", fill: "#c0392b" }),
  { ...b, id: "bar", group: "g0", type: "rect", x: 98, y: 40, width: 14, height: 0.9, fill: "#68a7ad", radius: 0.45 },
  txt("it", "Caprese", { f: "item", s: 0, i: 0, v: "Caprese" }, { group: "g0", fontFamily: "sans", italic: false, bold: true }),
  { ...b, id: "star", type: "shape", kind: "star", x: 150, y: 200, width: 20, height: 20, fill: "#e5cb9f" },
];
assert.equal(pageKind(old), "content");
assert.equal(pageKind([old[0], old[6]]), null);

// Plantilla del papel nuevo (minuta), con otras medidas
const tpl = [
  { ...b, id: "n1", type: "tiles", x: 0, y: 0, width: 135.7, height: 10, fill: "#68a7ad", k: 1 },
  txt("n2", "Tavolo n.:", undefined, { group: "x1", fontSize: 4.6, fontFamily: "sans", x: 60 }),
  txt("n3", "00", undefined, { group: "x1", table: true, x: 90 }),
  txt("n4", "Antipasti", { f: "sec", s: 0, v: "Antipasti" }, { group: "x2", x: 14, width: 67, fontSize: 5.25 }),
  { ...b, id: "n5", group: "x2", type: "rect", x: 40, y: 60, width: 9.8, height: 0.63, fill: "#68a7ad", radius: 0.3 },
  txt("n6", "Caprese", { f: "item", s: 0, i: 0, v: "Caprese" }, { group: "x2", fontFamily: "sans", italic: false, bold: true, x: 14, fontSize: 3.1 }),
  txt("n7", "Tiramisù", { f: "item", s: 1, i: 0, v: "Tiramisù" }, { group: "x3", fontFamily: "sans", italic: false, bold: true, x: 14, fontSize: 3.1 }),
];

const out = Object.fromEntries(relayoutPage(old, tpl, A4, M27).map((e) => [e.id, e]));
// Posición y tamaño: los de la plantilla nueva
assert.equal(out.sec.x, 14);
assert.equal(out.sec.fontSize, 5.25);
assert.equal(out.it.fontSize, 3.1);
// Estilo y textos propios: los del usuario
assert.equal(out.sec.fill, "#c0392b", "el título de sección sigue en rojo");
assert.equal(out.lab.text, "Mesa n.:", "«Tavolo n.:» reescrito se conserva");
// El plato nuevo de la carta aparece; las ids de lo que ya estaba se mantienen
assert.ok(out.n7, "plato nuevo de la carta");
assert.ok(out.t1 && out.bar && out.num, "ids conservadas");
// Lo añadido a mano (la estrella) se queda, dentro de la minuta
assert.ok(out.star && out.star.x >= 0 && out.star.x + out.star.width <= 95.01, "la estrella sigue y cabe");
// Nada sobra ni falta: plantilla (7) + estrella
assert.equal(Object.keys(out).length, 8);

// adaptPages: sin plantillas (no hay carta guardada) se ajusta como siempre
const fitted = adaptPages([old], A4, M27, null)[0];
assert.ok(fitted.every((e) => e.x + e.width <= 95.05), "sin carta: ajuste por bloques");
// Una página dibujada a mano no se toca con la plantilla
const free = [old[6]];
assert.equal(adaptPages([free], A4, M27, { content: tpl })[0].length, 1);

console.log("relayout: ok");
