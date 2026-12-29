"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FreeSvg, useFontsTick } from "./FreeSvg";
import type { Tr } from "./i18n";
import { findTemplates, LIBRARY_CATS, makePage, type Template } from "./library/templates";
import { type El, fontFamily, type FontKey, PAPER_WHITE, PAPERS, type Paper } from "./model";
import { focus, Icon, ICONS, input, MoreHead } from "./ui";

let ctx: CanvasRenderingContext2D | null = null;
// Ancho real del texto (se mide a 100 px y se escala)
const measurer = () => {
  const families = new Map<FontKey, string>();
  ctx ??= document.createElement("canvas").getContext("2d")!;
  return (s: string, size: number, font: FontKey, bold?: boolean, italic?: boolean) => {
    if (!families.has(font)) families.set(font, fontFamily(font));
    ctx!.font = `${italic ? "italic " : ""}${bold ? "bold " : ""}100px ${families.get(font)}`;
    return (ctx!.measureText(s).width * size) / 100;
  };
};

// Una miniatura: se compone la primera vez que está a la vista (con todas a la vez, abrir la sección tardaría)
function Thumb({ x, paper, lang, fonts, onPick }: { x: Template; paper: Paper; lang: "it" | "es"; fonts: number; onPick: (page: El[]) => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      setSeen(true);
      io.disconnect();
    }, { rootMargin: "200px" });
    io.observe(ref.current!);
    return () => io.disconnect();
  }, []);
  const page = useMemo(() => {
    void fonts; // al terminar de cargar una letra, se vuelve a componer con sus medidas
    return seen ? makePage(x, paper, lang, measurer()) : null;
  }, [seen, x, paper, lang, fonts]);
  const { w, h } = PAPERS[paper];
  return (
    <button ref={ref} type="button" aria-label={x[lang]} onClick={() => onPick(page ?? makePage(x, paper, lang, measurer()))} className={`group block w-full rounded-lg text-left ${focus}`}>
      <span className="block overflow-hidden rounded-md bg-white shadow-sm ring-1 ring-laguna transition group-hover:shadow-md group-hover:ring-2 group-hover:ring-mare" style={{ aspectRatio: `${w} / ${h}` }}>
        {page && <FreeSvg page={page} paper={paper} bg={PAPER_WHITE} />}
      </span>
      <span className="mt-1 block text-xs leading-tight font-semibold">{x[lang]}</span>
    </button>
  );
}

/* Plantillas listas con buscador. Las miniaturas son la página de verdad, ya compuesta para el papel elegido: lo que se ve es lo
   que se añade. Va sin <form> (la sección ya está dentro de uno). */
export function TemplateLibrary({ paper, lang, tr, cat, onOpen, onPick }: { paper: Paper; lang: "it" | "es"; tr: Tr; cat: string; onOpen: (cat: string) => void; onPick: (page: El[]) => void }) {
  const [q, setQ] = useState("");
  const fonts = useFontsTick();
  const found = findTemplates(q, cat);
  const { w, h } = PAPERS[paper];
  const cols = w > h * 1.2 ? "grid-cols-1" : "grid-cols-2";
  return (
    <div role="search" className="space-y-4">
      <div className="glow glow-soft relative rounded-lg">
        <Icon d={ICONS.search} className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink/50" />
        <input className={`${input} pl-9`} type="search" aria-label={tr("Cerca modelli")} placeholder={tr("Es. wifi, Natale, vini")} value={q}
          onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} />
      </div>
      {!cat && !q.trim() ? LIBRARY_CATS.map((k) => {
        const all = findTemplates("", k.id);
        return (
          <section key={k.id} aria-label={k[lang]} className="space-y-2">
            <MoreHead title={k[lang]} more={`${tr("Vedi tutto")} (${all.length})`} onMore={() => onOpen(k.id)} />
            <ul className={`grid gap-3 ${cols}`}>
              {all.slice(0, 2).map((x) => (
                <li key={x.id}><Thumb x={x} paper={paper} lang={lang} fonts={fonts} onPick={onPick} /></li>
              ))}
            </ul>
          </section>
        );
      }) : (
        <>
        <p className="text-xs text-ink/60" aria-live="polite">{found.length ? `${found.length} ${tr(found.length === 1 ? "modello" : "modelli")}` : tr("Nessun modello trovato. Prova con un'altra parola o crealo con l'IA.")}</p>
        <ul className={`grid gap-3 ${cols}`}>
          {found.map((x) => (
            <li key={x.id}>
              <Thumb x={x} paper={paper} lang={lang} fonts={fonts} onPick={onPick} />
            </li>
          ))}
        </ul>
        </>
      )}
    </div>
  );
}
