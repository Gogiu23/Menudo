/* Buscador de plantillas: sin acentos ni mayúsculas, por comienzos de palabra y con singular/plural («vinos» encuentra «vino»).
   Tienen que aparecer todas las palabras escritas; las de relleno («de», «para»…) no cuentan. */
const STOP = new Set(["de", "del", "la", "el", "los", "las", "un", "una", "para", "por", "con", "en", "y", "i", "per", "di", "il", "lo", "le", "gli", "da", "con", "e", "a", "al", "plantilla", "plantillas", "modello", "modelli"]);
export const words = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const hits = (q: string, t: string) => t.startsWith(q) || (t.length >= 4 && q.length - t.length <= 2 && q.startsWith(t)) || (q.length >= 5 && /[aeos]$/.test(q) && t.startsWith(q.slice(0, -1)));

// index: por cada plantilla, sus nombres (pesan más) y el resto de palabras. Devuelve las posiciones, de mejor a peor
export function searchLibrary(query: string, index: { name: string; tags: string }[]): number[] {
  const all = words(query);
  const q = all.filter((w) => !STOP.has(w));
  if (!q.length) return all.length ? [] : index.map((_, i) => i);
  return index
    .map((x, i) => {
      const [n, t] = [words(x.name), words(x.tags)];
      let score = 0;
      for (const w of q) {
        const s = n.some((y) => y.startsWith(w)) ? 4 : t.includes(w) ? 3 : n.some((y) => hits(w, y)) ? 2 : t.some((y) => hits(w, y)) ? 1 : 0;
        if (!s) return { i, score: 0 };
        score += s;
      }
      return { i, score };
    })
    .filter((x) => x.score)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map((x) => x.i);
}
