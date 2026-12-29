"use client";
/* Editor en el móvil (menos de 768 px): la hoja está siempre a la vista. Abajo, una barra con las secciones; al tocar una se
   abre un panel desde abajo que tapa solo media pantalla. Con algo seleccionado, la barra pasa a ser la de sus acciones. */
import { useRef, useState, useSyncExternalStore } from "react";
import { focus } from "./ui";

const QUERY = "(max-width: 767.98px)";
const subscribe = (fn: () => void) => {
  const m = window.matchMedia(QUERY);
  m.addEventListener("change", fn);
  return () => m.removeEventListener("change", fn);
};
export const useNarrow = () => useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);

export type BarItem = { id: string; label: string; icon: React.ReactNode; onClick: () => void; on?: boolean; disabled?: boolean; strong?: boolean; danger?: boolean };

// Barra inferior: se desliza de lado cuando no caben todos los botones
export function BottomBar({ label, items, lead }: { label: string; items: BarItem[]; lead?: BarItem }) {
  const btn = (i: BarItem) => (
    <button key={i.id} type="button" aria-pressed={i.on} disabled={i.disabled} onClick={i.onClick}
      className={`flex min-w-[4.25rem] shrink-0 flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] leading-tight whitespace-nowrap disabled:opacity-35 ${focus} ${i.on || i.strong ? "font-semibold" : ""} ${i.danger ? "text-red-600" : i.on || i.strong ? "text-ink" : "text-ink/70"}`}>
      <span className={`grid h-8 w-12 place-items-center rounded-full transition-colors ${i.strong || i.on ? "bg-brand text-white" : ""}`}>{i.icon}</span>
      {i.label}
    </button>
  );
  return (
    <nav aria-label={label} className="fixed inset-x-0 bottom-0 z-40 flex border-t border-laguna/60 bg-surface pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-12px_rgb(14_26_43/0.35)] print:hidden">
      {lead && <div className="shrink-0 border-r border-laguna/50 px-1 py-1">{btn(lead)}</div>}
      <div className="no-scrollbar flex min-w-0 flex-1 overflow-x-auto overscroll-x-contain px-1 py-1">{items.map(btn)}</div>
    </nav>
  );
}

// Panel desde abajo, encima de la barra. Se cierra con la X o deslizando la cabecera hacia abajo
export function BottomSheet({ title, closeLabel, back, onClose, children }: { title: string; closeLabel: string; back?: { label: string; onClick: () => void }; onClose: () => void; children: React.ReactNode }) {
  const [dy, setDy] = useState(0);
  const from = useRef<number | null>(null);
  const end = () => {
    from.current = null;
    if (dy > 70) onClose();
    setDy(0);
  };
  return (
    <section aria-label={title} data-bottom-sheet style={{ transform: dy ? `translateY(${dy}px)` : undefined }}
      className={`fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-30 flex max-h-[50dvh] flex-col rounded-t-2xl border-t border-laguna/60 bg-surface shadow-[0_-16px_40px_-12px_rgb(14_26_43/0.4)] print:hidden ${dy ? "" : "transition-transform duration-200"}`}>
      <header className="relative flex shrink-0 touch-none items-center gap-2 border-b border-laguna/50 pt-3 pr-2 pb-1 pl-5"
        onPointerDown={(e) => {
          if ((e.target as Element).closest("button")) return;
          from.current = e.clientY;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => from.current !== null && setDy(Math.max(0, e.clientY - from.current))}
        onPointerUp={end} onPointerCancel={end}>
        <span aria-hidden className="absolute top-1.5 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full bg-laguna" />
        {back && (
          <button type="button" aria-label={back.label} onClick={back.onClick} className={`-ml-3 grid size-11 place-items-center rounded-lg text-ink/70 ${focus}`}>
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>
          </button>
        )}
        <h2 className="min-w-0 flex-1 truncate font-display text-base font-bold">{title}</h2>
        <button type="button" aria-label={closeLabel} onClick={onClose} className={`grid size-11 place-items-center rounded-lg text-ink/70 ${focus}`}>
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4">{children}</div>
    </section>
  );
}
