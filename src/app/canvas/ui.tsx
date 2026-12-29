/* Estilo del editor libre: réplica de las piezas de Home.tsx (Icon, ICONS, botones, Group, Brand) para que /canvas
   se vea igual que el resto de la página. Se duplican aquí, y no se importan del editor, para no arrastrar todo su
   código a esta ruta ni tocar un archivo que cambia a menudo: si cambia el estilo del editor, cambia aquí también. */

import { useState } from "react";
import { gradEnd, PALETTE, SHAPES, TRANSPARENT, type Grad, type ShapeKind } from "./model";
import type { Tr } from "./i18n";
import { ColorButton } from "./ColorPicker";

export const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";
export const input = `w-full rounded-lg border border-transparent bg-laguna/20 px-3 py-2.5 text-base transition-[background-color,box-shadow,border-color] placeholder:text-ink/45 hover:bg-laguna/30 focus:border-mare focus:bg-surface focus:shadow-[0_0_0_4px_color-mix(in_oklab,var(--color-mare)_22%,transparent)] focus:outline-none md:py-2 md:text-[0.95em]`;
export const primary = `glow glow-soft inline-flex items-center justify-center gap-2 rounded-lg bg-brand px-5 py-2.5 font-semibold text-white lift hover:brightness-110 ${focus}`;
// relative: contiene el input sr-only (absolute) del botón de subir imagen
export const secondary = `relative inline-flex cursor-pointer items-center gap-2 rounded-lg border border-mare bg-surface px-3 py-2 text-sm font-semibold glow lift hover:bg-laguna/25 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink disabled:pointer-events-none disabled:opacity-40`;
export const iconBtn = `grid size-11 shrink-0 place-items-center rounded-lg text-ink/70 glow lift hover:bg-laguna/30 hover:text-ink disabled:pointer-events-none disabled:opacity-25 md:size-9 ${focus}`;
// Opciones excluyentes (papel, copias): pastilla gris azulada, y con el degradado de la marca cuando está elegida
export const chip = `glow glow-soft inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-laguna/30 px-3 py-1.5 text-sm font-semibold lift hover:bg-laguna/45 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink`;
export const chipOn = `glow glow-soft inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-sm font-semibold text-white lift hover:brightness-110 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink`;

export const ICONS = {
  up: "M6 15l6-6 6 6",
  toFront: "M12 20V9M7 13l5-5 5 5M5 4h14",
  forward: "M12 19V7M7 12l5-5 5 5",
  backward: "M12 5v12M7 12l5 5 5-5",
  toBack: "M12 4v11M7 11l5 5 5-5M5 20h14",
  down: "M6 9l6 6 6-6",
  left: "M15 6l-6 6 6 6",
  right: "M9 6l6 6-6 6",
  text: "M5 7V4h14v3M12 4v16M9 20h6",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  plus: "M12 5v14M5 12h14",
  print: "M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z",
  image: "M4 5h16v14H4zM4 15l4-4 4 4 3-3 5 5M15 9.5a.5.5 0 1 0 0-1",
  edit: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  eyeOff: "M3 3l18 18M10.6 6.1A9.7 9.7 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3.2 3.7M6.6 7.6A17 17 0 0 0 2 12s4 6 10 6c1.4 0 2.700-.3 3.900-.8M9.900 9.900a3 3 0 0 0 4.200 4.200",
  lock: "M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3",
  unlock: "M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 6.800-1.200",
  archive: "M3 4h18v4H3zM5 8v12h14V8M10 12h4",
  close: "M6 6l12 12M18 6L6 18",
  sun: "M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  moon: "M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z",
  reset: "M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4",
  zoomIn: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5M8 11h6M11 8v6",
  zoomOut: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5M8 11h6",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5",
  sparkles: "M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0zM20 3v4M22 5h-4M4 17v2M5 18H3",
  alignLeft: "M4 6h16M4 10h10M4 14h16M4 18h10",
  alignCenter: "M4 6h16M7 10h10M4 14h16M7 18h10",
  alignRight: "M4 6h16M10 10h10M4 14h16M10 18h10",
  design: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  // Propios del editor libre
  undo: "M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3",
  redo: "M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3",
  download: "M12 4v11M7 11l5 5 5-5M5 20h14",
  rect: "M4 6h16v12H4z",
  circle: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z",
  line: "M4 12h16",
  dots: "M4 12h.01M9 12h.01M14 12h.01M19 12h.01",
  pages: "M8 4h11v14H8zM5 7v14h11",
  copy: "M9 9h11v11H9zM5 15V4h11",
  clip: "M9 4h6v3H9zM7 6H5v15h14V6h-2",
  paste: "M9 4h6v3H9zM7 6H5v15h14V6h-2M12 11v6M9 14l3 3 3-3",
  cut: "M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12",
  puzzle: "M5 9h3a2 2 0 1 1 4 0h3v3a2 2 0 1 1 0 4v3H5z",
  layers: "M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17.500l9 5 9-5",
  save: "M5 4h12l3 3v13H5zM8 4v5h8V4M8 20v-6h8v6",
  sheet: "M4 4h16v16H4zM12 4v16M4 12h16",
  canvas: "M3 4h18v16H3zM3 9h18M9 9v11",
  tools: "M4 7h10M18 7h2M4 17h2M10 17h10M14 5v4M8 15v4",
  select: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5",
  group: "M4 4h7v7H4zM13 13h7v7h-7zM11 7.500h2.500a1.500 1.500 0 0 1 1.500 1.500v4",
  ungroup: "M4 4h7v7H4zM13 13h7v7h-7z",
};

export function ShapeIcon({ kind, className = "size-7" }: { kind: ShapeKind; className?: string }) {
  const sh = SHAPES[kind];
  return (
    <svg viewBox={`0 0 ${sh.vb} ${sh.vb}`} aria-hidden className={className} fill={sh.stroke ? "none" : "currentColor"} fillRule="evenodd" stroke={sh.stroke ? "currentColor" : "none"} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={sh.d} />
    </svg>
  );
}

export function Icon({ d, className = "size-5" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

export function Brand() {
  return (
    <p className="flex shrink-0 items-center gap-2 text-[17px] leading-none font-semibold tracking-tight">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/squema.svg" alt="Squema" className="size-7" />
      Menudo
    </p>
  );
}

// Sección plegable del panel, plegable en pantallas estrechas
export function Group({ title, icon, open, children }: { title: string; icon: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details className="group border-b border-laguna/50" open={open}>
      <summary className={`flex min-h-11 cursor-pointer list-none items-center gap-3 px-5 py-3 transition-colors hover:bg-laguna/15 [&::-webkit-details-marker]:hidden ${focus}`}>
        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-laguna/25 text-mare transition-colors group-open:bg-brand group-open:text-white">
          <Icon d={icon} className="size-4" />
        </span>
        <h2 className="flex-1 text-[13px] leading-tight font-semibold">{title}</h2>
        <Icon d={ICONS.down} className="size-4 shrink-0 text-ink/50 transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-4 px-5 pb-5">{children}</div>
    </details>
  );
}

// Bloque con título dentro del panel de propiedades: separa Azioni, Posizione, Testo, Colore y Aspetto
export function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 border-b border-laguna/50 px-5 py-5">
      <h3 className="pb-1 text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

// Muestras de la paleta y un selector libre; `label` da nombre accesible a cada muestra
export function ColorRow({ value, onChange, tr, label, palette = PALETTE }: { value: string; onChange: (hex: string) => void; tr: Tr; label: string; palette?: readonly { name: string; hex: string }[] }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {palette.map((c) => (
        <button key={c.hex} type="button" title={tr(c.name)} aria-label={`${label}: ${tr(c.name)}`} aria-pressed={value.toLowerCase() === c.hex.toLowerCase()}
          className={`glow glow-soft size-7 rounded-full ring-1 ring-laguna ring-offset-2 ring-offset-surface aria-pressed:ring-2 aria-pressed:ring-mare ${focus}`}
          style={{ background: c.hex }} onClick={() => onChange(c.hex)} />
      ))}
      {/* Color libre: aro de arcoíris (indica «otro color») con el color actual dentro; abre el selector propio */}
      <ColorButton value={value} onChange={onChange} tr={tr} label={`${label}: ${tr("Altro colore")}`}
        className={`glow glow-soft size-7 cursor-pointer rounded-full p-[2.5px] ring-offset-2 ring-offset-surface aria-expanded:ring-2 aria-expanded:ring-mare ${focus}`}
        style={{ background: "conic-gradient(#ff5f5f, #ffd24d, #7bd86b, #4dd4e8, #5b8cff, #c26bff, #ff5f5f)" }}>
        <span className="block size-full rounded-full ring-2 ring-surface" style={{ background: value }} />
      </ColorButton>
    </div>
  );
}

// Selector de dos o más opciones (como «Tinta unita / Sfumatura»)
export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; label: string }) {
  const seg = (on: boolean) => `h-8 flex-1 rounded-md px-2 text-[13px] font-semibold ${focus} ${on ? "bg-surface shadow-sm" : "text-ink/70 hover:text-ink"}`;
  return (
    <div role="group" aria-label={label} className="flex rounded-lg bg-laguna/25 p-0.5">
      {options.map(([v, t]) => (
        <button key={v} type="button" aria-pressed={value === v} className={seg(value === v)} onClick={() => onChange(v)}>{t}</button>
      ))}
    </div>
  );
}

// «Tinta unita / Sfumatura»: con sfumatura aparecen el color final y el ángulo. `fill` es el color inicial.
export function GradientControls({ fill, grad, onChange, tr, opaque }: { fill: string; grad?: Grad; onChange: (g: Grad | undefined) => void; tr: Tr; opaque?: boolean }) {
  const seg = (on: boolean) => `h-8 flex-1 rounded-md px-2 text-[13px] font-semibold ${focus} ${on ? "bg-surface shadow-sm" : "text-ink/70 hover:text-ink"}`;
  return (
    <div className="space-y-3">
      <div role="group" aria-label={tr("Tipo di colore")} className="flex rounded-lg bg-laguna/25 p-0.5">
        <button type="button" aria-pressed={!grad} className={seg(!grad)} onClick={() => onChange(undefined)}>{tr("Tinta unita")}</button>
        <button type="button" aria-pressed={!!grad} className={seg(!!grad)}
          onClick={() => onChange(grad ?? { to: fill.toLowerCase() === PALETTE[1].hex.toLowerCase() ? PALETTE[0].hex : PALETTE[1].hex, angle: 90 })}>{tr("Sfumatura")}</button>
      </div>
      {grad && (
        <>
          <div className="h-6 rounded-md ring-1 ring-laguna" style={{ background: `linear-gradient(${grad.angle + 90}deg, ${fill} ${Math.round((grad.from ?? 0) * 100)}%, ${gradEnd(fill, grad.to)}), repeating-conic-gradient(#d9dee3 0 25%, #fff 0 50%) 0 0 / 10px 10px` }} />
          <p className="text-xs font-semibold text-ink/70">{tr("Colore finale")}</p>
          {!opaque && <div role="group" aria-label={tr("Colore finale")} className="flex rounded-lg bg-laguna/25 p-0.5">
            <button type="button" aria-pressed={grad.to !== TRANSPARENT} className={seg(grad.to !== TRANSPARENT)} onClick={() => grad.to === TRANSPARENT && onChange({ ...grad, to: fill.toLowerCase() === PALETTE[1].hex.toLowerCase() ? PALETTE[0].hex : PALETTE[1].hex })}>{tr("Colore")}</button>
            <button type="button" aria-pressed={grad.to === TRANSPARENT} className={seg(grad.to === TRANSPARENT)} onClick={() => onChange({ ...grad, to: TRANSPARENT })}>{tr("Trasparente")}</button>
          </div>}
          {grad.to !== TRANSPARENT && <ColorRow value={grad.to} onChange={(to) => onChange({ ...grad, to })} tr={tr} label={tr("Colore finale")} />}
          <label className="flex items-center gap-2 text-[13px] font-semibold">
            {tr("Inizio")}
            <Range min={0} max={95} step={5} value={Math.round((grad.from ?? 0) * 100)} label={tr("Inizio della sfumatura")} format={(v) => `${v}%`} onChange={(v) => onChange({ ...grad, from: v ? v / 100 : undefined })} />
            <span className="w-10 text-right font-normal tabular-nums">{Math.round((grad.from ?? 0) * 100)}%</span>
          </label>
          <label className="flex items-center gap-2 text-[13px] font-semibold">
            {tr("Angolo")}
            <Range min={0} max={360} step={15} value={grad.angle} label={tr("Angolo")} format={(v) => `${v}°`} onChange={(angle) => onChange({ ...grad, angle })} />
            <span className="w-10 text-right font-normal tabular-nums">{grad.angle}°</span>
          </label>
        </>
      )}
    </div>
  );
}

// Deslizador propio: pista rellena con el degradado de la marca hasta el valor (--pct, ver globals.css) y una burbuja con el valor sobre el pomo
export function Range({ value, min, max, step, label, format = String, onChange }: { value: number; min: number; max: number; step: number; label: string; format?: (v: number) => string; onChange: (v: number) => void }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <span className="group/range relative flex min-w-0 flex-1 items-center">
      <input
        type="range" aria-label={label} className="range min-w-0 flex-1" min={min} max={max} step={step} value={value}
        style={{ "--pct": `${pct}%` } as React.CSSProperties}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span
        aria-hidden style={{ left: `calc(${pct}% + ${(0.5 - pct / 100) * 24}px)` }}
        className="pointer-events-none absolute -top-4 -translate-x-1/2 rounded-md bg-ink px-1.5 py-0.5 text-[11px] leading-none font-semibold text-surface tabular-nums opacity-0 shadow-md transition-opacity group-focus-within/range:opacity-100 group-hover/range:opacity-100"
      >
        {format(value)}
      </span>
    </span>
  );
}

// Interruptor en vez de casilla: el texto a la izquierda y el botón deslizante a la derecha
export function Switch({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="glow glow-soft -mx-2 flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-1 text-sm">
      <span>{children}</span>
      <input type="checkbox" role="switch" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span aria-hidden className="relative h-6 w-10 shrink-0 rounded-full bg-laguna/60 transition-colors after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:shadow-md after:transition-transform peer-checked:bg-brand peer-checked:after:translate-x-4 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink" />
    </label>
  );
}

// Campo numérico con botones − / + (con el teclado sirven las flechas del propio campo)
// Campo numérico que deja borrarlo y escribir otro número: mientras se escribe se muestra lo tecleado (aunque esté vacío o
// a medias, como «1,» o «0,»); cada número válido se aplica al momento y al salir del campo se vuelve al valor real
export function NumInput({ value, min = -Infinity, round = 10, onCommit, ...rest }: { value: number; min?: number; round?: number; onCommit: (v: number) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "min" | "type">) {
  const [draft, setDraft] = useState<{ text: string; for: number } | null>(null); // for: valor al que corresponde lo tecleado
  const shown = draft && draft.for === value ? draft.text : String(Math.round(value * round) / round);
  return (
    <input
      {...rest} type="text" inputMode="decimal" value={shown}
      onChange={(e) => {
        const text = e.target.value;
        const v = Number(text.replace(",", "."));
        const ok = text.trim() !== "" && Number.isFinite(v) && v >= min;
        setDraft({ text, for: ok ? v : value });
        if (ok && v !== value) onCommit(v);
      }}
      onKeyDown={(e) => {
        rest.onKeyDown?.(e);
        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault();
          const step = Number(rest.step) || 1;
          onCommit(Math.max(min, Math.round((value + (e.key === "ArrowUp" ? step : -step)) * 100) / 100));
          setDraft(null);
        }
      }}
      onBlur={(e) => {
        rest.onBlur?.(e);
        setDraft(null);
      }}
    />
  );
}

export function Num({ label, value, min, step = 1, onChange }: { label: string; value: number; min?: number; step?: number; onChange: (v: number) => void }) {
  const bump = (d: number) => onChange(Math.max(min ?? -Infinity, Math.round((value + d) * 100) / 100));
  const btn = "grid size-7 shrink-0 cursor-pointer place-items-center rounded-md text-base leading-none text-ink/70 transition-colors hover:bg-laguna/40 hover:text-ink active:bg-laguna/60";
  return (
    <label className="flex items-center justify-between gap-3 text-[13px] font-semibold">
      {label}
      <span className="glow flex shrink-0 items-center rounded-lg border border-transparent bg-laguna/20 p-0.5 transition-[background-color,box-shadow,border-color] focus-within:border-mare focus-within:bg-surface focus-within:shadow-[0_0_0_4px_color-mix(in_oklab,var(--color-mare)_22%,transparent)] hover:bg-laguna/30">
        <button type="button" tabIndex={-1} aria-hidden className={btn} onClick={() => bump(-step)}>−</button>
        <NumInput
          step={step} min={min} value={value} onCommit={onChange}
          className="w-14 bg-transparent text-center text-sm font-normal tabular-nums outline-none"
        />
        <button type="button" tabIndex={-1} aria-hidden className={btn} onClick={() => bump(step)}>+</button>
      </span>
    </label>
  );
}

// Título de un grupo del panel con su «ver todo»
export function MoreHead({ title, more, onMore }: { title: string; more: string; onMore: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h3 className="text-sm font-bold">{title}</h3>
      <button type="button" aria-label={`${title}: ${more}`} onClick={onMore} className={`glow glow-soft -mr-1.5 shrink-0 rounded-md px-1.5 py-1 text-xs font-semibold text-ink/65 hover:bg-laguna/30 hover:text-ink ${focus}`}>{more} ›</button>
    </div>
  );
}

// Cabecera de un panel: título y, según el caso, volver o cerrar
export function PanelHead({ title, hint, onBack, onClose, tr }: { title: string; hint?: string; onBack?: () => void; onClose?: () => void; tr: Tr }) {
  const b = `glow glow-soft grid size-9 shrink-0 place-items-center rounded-lg text-ink/65 hover:bg-laguna/30 hover:text-ink ${focus}`;
  return (
    <div className="sticky top-0 z-10 flex items-center gap-1.5 border-b border-laguna/50 bg-surface py-3 pr-3 pl-5 has-[[data-back]]:pl-3">
      {onBack && <button type="button" data-back aria-label={tr("Indietro")} title={tr("Indietro")} className={b} onClick={onBack}><Icon d={ICONS.left} className="size-5" /></button>}
      <div className="min-w-0 flex-1 py-0.5">
        <h2 className="truncate font-display text-lg leading-tight font-bold">{title}</h2>
        {hint && <p className="mt-0.5 text-xs leading-snug text-ink/60">{hint}</p>}
      </div>
      {onClose && <button type="button" aria-label={tr("Chiudi")} title={tr("Chiudi")} className={b} onClick={onClose}><Icon d="M6 6l12 12M18 6L6 18" className="size-5" /></button>}
    </div>
  );
}
