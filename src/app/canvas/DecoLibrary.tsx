"use client";

import { useState } from "react";
import { DECO_CATEGORIES, DECO_COLORS, decoSvg, decoUrl, type Deco } from "./decoLibrary";
import type { Tr } from "./i18n";
import { focus } from "./ui";

/* Galería de decoraciones: categorías, color y dibujos listos. Un clic y el dibujo va a la hoja como imagen transparente. */
// onPreview: el dibujo bajo el ratón (o con el foco), para verlo en la hoja antes de añadirlo; null al salir
export function DecoLibrary({ onPick, onPreview, tr, lang }: { onPick: (f: File) => void; onPreview?: (p: { src: string; w: number; h: number } | null) => void; tr: Tr; lang: string }) {
  const [cat, setCat] = useState(DECO_CATEGORIES[0].id);
  const [col, setCol] = useState(0);
  const [c, a] = DECO_COLORS[col];
  const items = DECO_CATEGORIES.find((x) => x.id === cat)!.items;
  const pick = (x: Deco) => {
    onPreview?.(null);
    onPick(new File([decoSvg(x, c, a)], `${x.id}.svg`, { type: "image/svg+xml" }));
  };
  const show = (x: Deco) => onPreview?.({ src: decoUrl(x, c, a, 2), w: x.w, h: x.h });
  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label={tr("Categorie")} className="flex flex-wrap gap-1.5">
        {DECO_CATEGORIES.map((k) => (
          <button key={k.id} type="button" role="radio" aria-checked={cat === k.id} onClick={() => setCat(k.id)}
            className={`glow glow-soft rounded-full px-3 py-1 text-sm ring-1 ring-laguna transition ${focus} ${cat === k.id ? "bg-brand font-semibold text-white ring-brand" : "bg-surface hover:bg-laguna/30"}`}>
            {lang === "es" ? k.es : k.it}
          </button>
        ))}
      </div>
      <div role="radiogroup" aria-label={tr("Colore")} className="flex flex-wrap gap-1.5">
        {DECO_COLORS.map(([x, y], i) => (
          <button key={x} type="button" role="radio" aria-checked={col === i} aria-label={`${tr("Colore")} ${i + 1}`} onClick={() => setCol(i)}
            className={`size-7 rounded-full ring-1 ring-ink/20 transition ${focus} ${col === i ? "ring-2 ring-mare ring-offset-2" : "hover:scale-110"}`}
            style={{ background: `linear-gradient(135deg, ${x} 50%, ${y} 50%)` }} />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2" onMouseLeave={() => onPreview?.(null)} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && onPreview?.(null)}>
        {items.map((x) => (
          <button key={x.id} type="button" aria-label={tr("Aggiungi immagine")} onClick={() => pick(x)} onMouseEnter={() => show(x)} onFocus={() => show(x)}
            className={`glow glow-soft grid aspect-square place-items-center rounded-lg bg-[repeating-conic-gradient(#e5eef0_0_25%,#fff_0_50%)] bg-[length:16px_16px] p-2 ring-1 ring-laguna transition hover:ring-2 hover:ring-mare ${focus}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- SVG propio generado aquí */}
            <img src={decoUrl(x, c, a)} alt="" className="max-h-full max-w-full object-contain" />
          </button>
        ))}
      </div>
    </div>
  );
}
