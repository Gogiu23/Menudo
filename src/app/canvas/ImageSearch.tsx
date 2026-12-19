"use client";

import { useEffect, useRef, useState } from "react";
import { IMAGE_CATEGORIES } from "./imageCategories";
import type { Tr } from "./i18n";
import { focus, Icon, ICONS, input, primary } from "./ui";

/* Busca PNG transparentes en Pixabay (vía /api/images, la misma ruta del editor principal) y entrega el elegido como archivo.
   Va sin <form> porque las secciones del carril ya están dentro de uno. */
type Hit = { id: number; thumb: string; src: string };
const MSG = {
  searching: "Cerco…",
  noResults: "Nessun risultato. Prova con un'altra parola.",
  searchError: "Ricerca non riuscita. Riprova tra poco.",
  addError: "Non sono riuscito ad aggiungere l'immagine.",
  nokey: "La ricerca di immagini non è attiva: manca la chiave PIXABAY_KEY nel server.",
  loading: "Carico le immagini…",
  loadError: "Non sono riuscito a caricare le immagini. Riprova tra poco.",
};

// Elegir una imagen: se copia a nuestro origen (el lienzo no puede leer imágenes de otro dominio) y se entrega como archivo
function useAdd(onPick: (f: File) => void, onError: () => void) {
  const [adding, setAdding] = useState<number | null>(null);
  const pick = async (h: Hit) => {
    setAdding(h.id);
    try {
      const r = await fetch(`/api/images?img=${encodeURIComponent(h.src)}`);
      if (!r.ok) throw new Error();
      const blob = await r.blob();
      onPick(new File([blob], "immagine", { type: blob.type }));
    } catch {
      onError();
    }
    setAdding(null);
  };
  return { adding, pick };
}

// Miniaturas en cuadrícula (sobre damero, se ven transparentes) y el origen, que Pixabay pide indicar junto a ellas
function Grid({ hits, adding, pick, tr }: { hits: Hit[]; adding: number | null; pick: (h: Hit) => void; tr: Tr }) {
  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        {hits.map((h) => (
          <button
            key={h.id} type="button" aria-label={tr("Aggiungi immagine")} disabled={adding !== null} onClick={() => pick(h)}
            className={`glow glow-soft aspect-square rounded-lg bg-[repeating-conic-gradient(#e5eef0_0_25%,#fff_0_50%)] bg-[length:16px_16px] p-1 ring-1 ring-laguna transition hover:ring-2 hover:ring-mare disabled:opacity-40 ${focus} ${adding === h.id ? "animate-pulse" : ""}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- miniatura de Pixabay, no hay nada que optimizar */}
            <img src={h.thumb} alt="" loading="lazy" className="h-full w-full object-contain" />
          </button>
        ))}
      </div>
      <a href="https://pixabay.com/" target="_blank" rel="noreferrer" className="text-sm text-ink/70 underline underline-offset-2">{tr("Immagini da Pixabay")}</a>
    </>
  );
}

// Cada categoría (por idioma) se pide una sola vez: lo ya cargado, o lo que está en camino, se reutiliza al volver a ella
const loaded = new Map<string, Hit[]>();
const pending = new Map<string, Promise<{ hits: Hit[]; error?: string }>>();
const fetchCat = (lang: string, cat: string) => {
  const key = `${lang}:${cat}`;
  let p = pending.get(key);
  if (!p) {
    p = fetch(`/api/images?lang=${lang}&cat=${cat}`)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) return { hits: [], error: data.error === "nokey" ? "nokey" : "loadError" };
        loaded.set(key, data);
        return { hits: data as Hit[] };
      })
      .catch(() => ({ hits: [], error: "loadError" }))
      .finally(() => pending.delete(key));
    pending.set(key, p);
  }
  return p;
};

/* Galería: imágenes ya listas por categoría, para diseñar sin tener que buscar. Se abre con la primera categoría. */
export function ImageLibrary({ onPick, tr, lang }: { onPick: (f: File) => void; tr: Tr; lang: string }) {
  const [cat, setCat] = useState(IMAGE_CATEGORIES[0].id);
  const [hits, setHits] = useState<Hit[]>(() => loaded.get(`${lang}:${IMAGE_CATEGORIES[0].id}`) ?? []);
  const [status, setStatus] = useState<keyof typeof MSG | "">("");
  const { adding, pick } = useAdd(onPick, () => setStatus("addError"));
  useEffect(() => {
    const key = `${lang}:${cat}`;
    let gone = false;
    const done = (h: Hit[], st: keyof typeof MSG | "") => {
      if (gone) return;
      setHits(h);
      setStatus(st);
    };
    const have = loaded.get(key);
    if (have) {
      queueMicrotask(() => done(have, ""));
      return () => { gone = true; };
    }
    queueMicrotask(() => !gone && setStatus("loading"));
    fetchCat(lang, cat).then(({ hits: h, error }) => done(h, (error as keyof typeof MSG | undefined) ?? (h.length ? "" : "noResults")));
    return () => { gone = true; };
  }, [cat, lang]);
  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label={tr("Categorie")} className="flex flex-wrap gap-1.5">
        {IMAGE_CATEGORIES.map((c) => (
          <button key={c.id} type="button" role="radio" aria-checked={cat === c.id} onClick={() => setCat(c.id)}
            className={`glow glow-soft rounded-full px-3 py-1 text-sm ring-1 ring-laguna transition ${focus} ${cat === c.id ? "bg-brand font-semibold text-white ring-brand" : "bg-surface hover:bg-laguna/30"}`}>
            {lang === "es" ? c.es : c.it}
          </button>
        ))}
      </div>
      <p className="text-sm text-ink/70" aria-live="polite">{status && tr(MSG[status])}</p>
      {hits.length > 0 && <Grid hits={hits} adding={adding} pick={pick} tr={tr} />}
    </div>
  );
}

export function ImageSearch({ onPick, tr, lang }: { onPick: (f: File) => void; tr: Tr; lang: string }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [status, setStatus] = useState<keyof typeof MSG | "">("");
  const { adding, pick } = useAdd(onPick, () => setStatus("addError"));

  const last = useRef(0); // número de la última búsqueda: una respuesta atrasada no pisa a la nueva
  const search = async () => {
    if (!q.trim() || status === "searching") return;
    const n = ++last.current;
    setStatus("searching");
    try {
      const r = await fetch(`/api/images?lang=${lang}&q=${encodeURIComponent(q)}`);
      const data = await r.json();
      if (n !== last.current) return;
      if (!r.ok) return setStatus(data.error === "nokey" ? "nokey" : "searchError");
      setHits(data);
      setStatus(data.length ? "" : "noResults");
    } catch {
      if (n === last.current) setStatus("searchError");
    }
  };

  return (
    <div role="search" className="space-y-3">
      <div className="flex gap-2">
        <div className="glow glow-soft min-w-0 flex-1 rounded-lg">
          <Icon d={ICONS.search} className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink/50" />
        <input
          className={`${input} pl-9`} type="search" aria-label={tr("Cerca immagini")} placeholder={tr("Es. pizza")} value={q}
          onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); search(); } }}
        />
        </div>
        <button type="button" className={`${primary} px-3`} disabled={status === "searching"} onClick={search}>{tr("Cerca")}</button>
      </div>
      <p className="text-sm text-ink/70" aria-live="polite">{status && tr(MSG[status])}</p>
      {hits.length > 0 && <Grid hits={hits} adding={adding} pick={pick} tr={tr} />}
    </div>
  );
}
