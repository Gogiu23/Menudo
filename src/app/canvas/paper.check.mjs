// Comprobación de las medidas de papel personalizadas: node src/app/canvas/paper.check.mjs
import assert from "node:assert/strict";
import { designSize, isDigital, isLandscape, isMinuta, PAPERS, paperName, paperOf, pxSize, rotated, sheetFor } from "./model.ts";

const p = paperOf(130, 100);
assert.equal(p, "130x100");
assert.ok(p in PAPERS);
assert.deepEqual(PAPERS[p], { w: 130, h: 100 });
assert.equal(rotated(p), "100x130");
assert.equal(paperName(p), "13 × 10 cm");
assert.equal(paperName("85.5x55"), "8,55 × 5,5 cm");
assert.ok(isLandscape(p) && !isMinuta(p) && !isDigital(p) && pxSize(p) === null);
assert.ok(Math.abs(designSize(p).w / designSize(p).h - 1.3) < 1e-9);

// Una medida de imprenta sigue siendo ese papel; fuera de límites o estropeada, ninguna
assert.equal(paperOf(210, 297), "A4");
assert.equal(paperOf(148, 105), "A6r");
for (const [w, h] of [[10, 100], [100, 900], [NaN, 100], [-50, 50]]) assert.equal(paperOf(w, h), null);
for (const k of ["1x1", "130x", "axb", "undefined", "9999x100"]) assert.ok(!(k in PAPERS), k);

// Una copia: la hoja mide lo mismo; varias: centradas en un A4 si caben
assert.deepEqual(sheetFor(p, 1), { name: p, landscape: true, w: 130, h: 100, cols: 1, rows: 1, ox: 0, oy: 0 });
assert.deepEqual(sheetFor(p, 2), { name: "A4", landscape: false, w: 210, h: 297, cols: 1, rows: 2, ox: 40, oy: 48.5 });
assert.deepEqual(sheetFor(p, 4), { name: "A4r", landscape: true, w: 297, h: 210, cols: 2, rows: 2, ox: 18.5, oy: 5 });
assert.equal(sheetFor("250x200", 2), null);
// Los de siempre no cambian
assert.equal(sheetFor("A5", 2).name, "A4r");
console.log("paper: ok");
