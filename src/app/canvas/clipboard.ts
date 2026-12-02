import type { El } from "./model";

/* Portapapeles del editor avanzado: Ctrl+C / Ctrl+X guardan los elementos y Ctrl+V los pega. Va en localStorage, así se puede
   copiar en un proyecto y pegar en otro (o en otra pestaña). Si no cabe, queda en memoria hasta cerrar la pestaña. */

const KEY = "menudo:canvas:clip";
let mem: El[] = [];

export function writeClip(els: El[]) {
  mem = els;
  try {
    localStorage.setItem(KEY, JSON.stringify(els));
  } catch {
    // demasiado grande (imágenes): solo en memoria
  }
}

// Devuelve lo copiado tal cual; quien lo use debe limpiarlo (cleanPages) porque localStorage puede tener cualquier cosa
export function readClip(): El[] {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (Array.isArray(r) && r.length) return r as El[];
  } catch {}
  return mem;
}
