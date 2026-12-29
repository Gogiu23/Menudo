"use client";

import { useState } from "react";
import { DECO_CATEGORIES, DECO_COLORS, decoUrl, type Deco } from "./decoLibrary";
import type { Tr } from "./i18n";
import { focus } from "./ui";

export type DecoPick = { src: string; w: number; h: number };
const checker = "bg-[repeating-conic-gradient(#e5eef0_0_25%,#fff_0_50%)] bg-[length:16px_16px]";

// Las categorías, cada una con una muestra: al tocar una se abre
export function DecoCategories({ onOpen, lang }: { onOpen: (id: string) => void; lang: string }) {
  const [c, a] = DECO_COLORS[0];
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {DECO_CATEGORIES.map((k) => (
        <button key={k.id} type="button" onClick={() => onOpen(k.id)} className={`glow glow-soft overflow-hidden rounded-xl bg-surface text-left ring-1 ring-laguna transition hover:ring-2 hover:ring-mare ${focus}`}>
          <span className="flex h-16 items-center justify-center gap-2 bg-[#f1f6f9] px-3 py-2.5">
            {k.items.slice(0, k.items[0].w > k.items[0].h * 2 ? 1 : 2).map((x) => (
              // eslint-disable-next-line @next/next/no-img-element -- SVG propio generado aquí
              <img key={x.id} src={decoUrl(x, c, a)} alt="" className="max-h-full min-w-0 flex-1 object-contain" />
            ))}
          </span>
          <span className="block px-2.5 py-2 text-[13px] leading-tight font-semibold">{lang === "es" ? k.es : k.it}</span>
        </button>
      ))}
    </div>
  );
}

/* Los dibujos de una categoría. Un clic y va a la hoja, en SVG: nítido a cualquier tamaño y con cada color editable. */
// onPreview: el dibujo bajo el ratón (o con el foco), para verlo en la hoja antes de añadirlo; null al salir
export function DecoLibrary({ cat, onPick, onPreview, tr }: { cat: string; onPick: (p: DecoPick) => void; onPreview?: (p: DecoPick | null) => void; tr: Tr }) {
  const [col, setCol] = useState(0);
  const [c, a] = DECO_COLORS[col];
  const items = DECO_CATEGORIES.find((x) => x.id === cat)?.items ?? [];
  const make = (x: Deco): DecoPick => ({ src: decoUrl(x, c, a, 4), w: x.w, h: x.h });
  return (
    <div className="space-y-4">
      <div role="radiogroup" aria-label={tr("Colore")} className="flex flex-wrap gap-2">
        {DECO_COLORS.map(([x, y], i) => (
          <button key={x} type="button" role="radio" aria-checked={col === i} aria-label={`${tr("Colore")} ${i + 1}`} onClick={() => setCol(i)}
            className={`size-7 rounded-full ring-1 ring-ink/20 transition ${focus} ${col === i ? "ring-2 ring-mare ring-offset-2" : "hover:scale-110"}`}
            style={{ background: `linear-gradient(135deg, ${x} 50%, ${y} 50%)` }} />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2" onMouseLeave={() => onPreview?.(null)} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && onPreview?.(null)}>
        {items.map((x) => (
          <button key={x.id} type="button" aria-label={tr("Aggiungi immagine")} onClick={() => { onPreview?.(null); onPick(make(x)); }} onMouseEnter={() => onPreview?.(make(x))} onFocus={() => onPreview?.(make(x))}
            className={`glow glow-soft grid aspect-square place-items-center rounded-lg ${checker} p-2 ring-1 ring-laguna transition hover:ring-2 hover:ring-mare ${focus}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- SVG propio generado aquí */}
            <img src={decoUrl(x, c, a)} alt="" className="max-h-full max-w-full object-contain" />
          </button>
        ))}
      </div>
      <p className="text-xs text-ink/60">{tr("Dopo averlo aggiunto puoi cambiare ogni colore dal pannello del disegno.")}</p>
    </div>
  );
}
