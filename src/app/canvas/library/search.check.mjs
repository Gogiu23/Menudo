// Comprobación del buscador de plantillas: node src/app/canvas/library/search.check.mjs
import assert from "node:assert/strict";
import { searchLibrary } from "./search.ts";

const ix = [
  { name: "Carta de vinos", tags: "vino bodega restaurante" },
  { name: "Menú del día", tags: "restaurante comida" },
  { name: "Piscina", tags: "normas hotel aviso" },
];
assert.deepEqual(searchLibrary("", ix), [0, 1, 2]);
assert.deepEqual(searchLibrary("menu", ix), [1]); // sin acento
assert.deepEqual(searchLibrary("MENÚ DÍA", ix), [1]);
assert.deepEqual(searchLibrary("vino", ix), [0]);
assert.deepEqual(searchLibrary("bodegas", ix), [0]); // plural
assert.deepEqual(searchLibrary("rest", ix), [0, 1]); // a medio escribir
assert.deepEqual(searchLibrary("carta de restaurante", ix), [0]); // todas las palabras; «de» no cuenta
assert.deepEqual(searchLibrary("menu piscina", ix), []);
assert.deepEqual(searchLibrary("de", ix), []);
assert.deepEqual(searchLibrary("xyz", ix), []);
const px = [{ name: "Partido en directo", tags: "futbol" }, { name: "Fiesta", tags: "party noche" }];
assert.deepEqual(searchLibrary("party", px), [1]); // «party» no es «partido»
assert.deepEqual(searchLibrary("part", px), [0, 1]);
console.log("library search: ok");
