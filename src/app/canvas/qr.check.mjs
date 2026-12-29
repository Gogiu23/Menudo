// Comprobación de lo que se codifica en los QR: node src/app/canvas/qr.check.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import { stripTypeScriptTypes } from "node:module";

// Solo qrText y okQr: el resto del archivo importa módulos sin extensión
const src = stripTypeScriptTypes(fs.readFileSync(new URL("./qr.ts", import.meta.url), "utf8")).replace(/^import .*$/gm, "");
const { qrText, okQr, dotsPath } = await import(`data:text/javascript,${encodeURIComponent(src)}`);
const t = (kind, value, pass) => qrText({ kind, value, pass, color: "#000000" });

assert.equal(t("link", " www.esempio.com/menu "), "https://www.esempio.com/menu");
assert.equal(t("link", "http://a.es"), "http://a.es");
assert.equal(t("link", "a.es:8080/x"), "https://a.es:8080/x");
for (const bad of ["", "hola", "hola mundo.com", "https://"]) assert.equal(t("link", bad), "", bad);
assert.equal(t("wifi", "Hotel", "clave123"), "WIFI:T:WPA;S:Hotel;P:clave123;;");
assert.equal(t("wifi", "Bar; \"Sol\"", "a:b,c\\d"), "WIFI:T:WPA;S:Bar\\; \\\"Sol\\\";P:a\\:b\\,c\\\\d;;");
assert.equal(t("wifi", "Abierta"), "WIFI:T:nopass;S:Abierta;;");
const w = (o) => qrText({ kind: "wifi", value: " Hotel ", color: "#000000", ...o });
assert.equal(w({ pass: " clave123 " }), "WIFI:T:WPA;S:Hotel;P:clave123;;");
assert.equal(w({ pass: "clave123", sec: "open" }), "WIFI:T:nopass;S:Hotel;;");
assert.equal(w({ pass: "clave", sec: "wep", hidden: true }), "WIFI:T:WEP;S:Hotel;P:clave;H:true;;");
assert.equal(dotsPath((x) => x < 2, 3, 0).split("M").length - 1, 3); // un tramo por fila
assert.equal(okQr({ kind: "link", value: "a", color: "#000000", dots: "x", grad: { to: "transparent", angle: 0 }, bg: "#FFEEDD" }).bg, "#FFEEDD");
assert.deepEqual(Object.keys(okQr({ kind: "link", value: "a", color: "#000000", dots: "x", grad: { to: "transparent", angle: 0 } })), ["kind", "value", "color"]);
assert.equal(t("phone", "+34 600-00 00.00"), "tel:+34600000000");
assert.equal(t("phone", "abc"), "");
assert.equal(t("email", "a@b.es"), "mailto:a@b.es");
assert.equal(t("email", "a@b"), "");
assert.equal(okQr({ kind: "x", value: "a", color: "#000000" }), undefined);
assert.equal(okQr({ kind: "link", value: "a", color: "red" }), undefined);
assert.deepEqual(okQr({ kind: "wifi", value: "a", pass: "b", color: "#000000", z: 1 }), { kind: "wifi", value: "a", pass: "b", color: "#000000" });
console.log("qr: ok");
