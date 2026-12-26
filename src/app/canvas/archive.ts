import type { Copies, El, Grad, Paper } from "./model";
import type { Note } from "./Notes";

/* Archivo de diseños con nombre, en IndexedDB (las imágenes no caben en localStorage). */

export type Doc = { paper: Paper; copies: Copies; pages: El[][]; tables: string[]; bg?: string; bgGrad?: Grad; notes?: Note[] }; // bg: color de la hoja (#rrggbb) y bgGrad su degradado; los diseños antiguos no los traen
export type Design = { id: string; name: string; savedAt: number; doc: Doc };
// Complemento: varias formas (y textos…) juntas, con su esquina superior izquierda en (0, 0); w y h son lo que ocupan en mm
export type Part = { id: string; name: string; savedAt: number; w: number; h: number; els: El[] };

const DB = "menudo-canvas";
const STORE = "designs";
const PARTS = "parts";

function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return new Promise((resolve, reject) => {
    // Versión 2: añade el almacén de complementos; los diseños que ya hubiera siguen donde estaban
    const open = indexedDB.open(DB, 2);
    open.onupgradeneeded = () => {
      for (const name of [STORE, PARTS]) if (!open.result.objectStoreNames.contains(name)) open.result.createObjectStore(name, { keyPath: "id" });
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const req = fn(open.result.transaction(store, mode).objectStore(store));
      req.onsuccess = () => resolve(req.result as T);
      req.onerror = () => reject(req.error);
    };
  });
}

export const designs = {
  // Más recientes primero
  async list(): Promise<Design[]> {
    return (await tx<Design[]>(STORE, "readonly", (s) => s.getAll())).sort((a, b) => b.savedAt - a.savedAt);
  },
  save: (d: Design) => tx(STORE, "readwrite", (s) => s.put(d)),
  remove: (id: string) => tx(STORE, "readwrite", (s) => s.delete(id)),
};

// Biblioteca de complementos: global, sirve para cualquier proyecto
export const parts = {
  async list(): Promise<Part[]> {
    return (await tx<Part[]>(PARTS, "readonly", (s) => s.getAll())).sort((a, b) => b.savedAt - a.savedAt);
  },
  save: (p: Part) => tx(PARTS, "readwrite", (s) => s.put(p)),
  remove: (id: string) => tx(PARTS, "readwrite", (s) => s.delete(id)),
};
