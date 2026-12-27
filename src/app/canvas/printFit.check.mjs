// Comprobación del ajuste a los márgenes de la impresora: node src/app/canvas/printFit.check.mjs
import assert from "node:assert/strict";
import { cutOf, fitSheet } from "./printFit.ts";

for (const [w, h, m] of [[210, 297, 5], [297, 210, 5], [148, 100, 4], [210, 297, 20]]) {
  const f = fitSheet({ w, h }, m);
  assert.ok(f.x >= m - 1e-9 && f.y >= m - 1e-9, "dentro de los márgenes");
  assert.ok(Math.abs(f.x * 2 + w * f.k - w) < 1e-9 && Math.abs(f.y * 2 + h * f.k - h) < 1e-9, "centrado");
  assert.ok(Math.abs(Math.min(f.x, f.y) - m) < 1e-9, "lo más grande posible");
}
assert.deepEqual(fitSheet({ w: 210, h: 297 }, 0), { k: 1, x: 0, y: 0 });
assert.ok(fitSheet({ w: 30, h: 30 }, 20).k >= 0.5);
assert.deepEqual(cutOf({ w: 210, h: 297, ox: 0, oy: 0 }, 5), { x: 5, y: 5 });
assert.deepEqual(cutOf({ w: 210, h: 297, ox: 10, oy: 3 }, 5), { x: 0, y: 2 });
console.log("printFit: ok");
