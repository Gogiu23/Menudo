"use client";
/* Selector de color propio (sustituye al del sistema): un panel flotante junto al botón con el cuadro de saturación y
   brillo, la barra de tono, el código HEX, el cuentagotas, tonos del color actual, los colores del diseño, los recientes
   y unas paletas preparadas. Los colores del diseño llegan por ColorDocContext (los pone el editor). */

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Tr } from "./i18n";

// Colores que ya se usan en el diseño abierto (sin repetir, el más usado primero)
export const ColorDocContext = createContext<string[]>([]);

const RECENT_KEY = "menudo:colors:recent";
const MAX_RECENT = 12;
const readRecent = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((c) => typeof c === "string" && HEX.test(c)).slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
};
const pushRecent = (hex: string) => {
  try {
    const list = [hex, ...readRecent().filter((c) => c !== hex)].slice(0, MAX_RECENT);
    localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {}
};

// Paletas preparadas para cartas y carteles (nombre en italiano, como el resto de claves de tr)
const PALETTES: { name: string; colors: string[] }[] = [
  { name: "Trattoria", colors: ["#7a1f1f", "#c0392b", "#e8b04b", "#f5ecd7", "#3d5a3a", "#2b2118"] },
  { name: "Mediterraneo", colors: ["#173b57", "#2f6f9f", "#68a7ad", "#f2e6c9", "#e07a3f", "#ffffff"] },
  { name: "Bistrot", colors: ["#111111", "#3b3b3b", "#a6812f", "#e5cb9f", "#f7f3ea", "#8c2f39"] },
  { name: "Pastello", colors: ["#f6c6c7", "#f9e1b5", "#cfe8c6", "#bfdcef", "#d9c8ef", "#fffaf2"] },
  { name: "Natura", colors: ["#2d4a2b", "#4f8a3c", "#a8cf8e", "#e9dfc4", "#9c6b3f", "#5a3e2b"] },
  { name: "Notte", colors: ["#0f1626", "#1f2b44", "#c9a227", "#e8d8a8", "#7f8ca3", "#f4f1ea"] },
];

const HEX = /^#[0-9a-f]{6}$/i;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const normHex = (s: string): string | null => {
  let t = s.trim().replace(/^#?/, "#").toLowerCase();
  if (/^#[0-9a-f]{3}$/.test(t)) t = "#" + [...t.slice(1)].map((ch) => ch + ch).join("");
  return HEX.test(t) ? t : null;
};
type HSV = { h: number; s: number; v: number };
function hexToHsv(hex: string): HSV {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: mx ? d / mx : 0, v: mx };
}
function hsvToHex({ h, s, v }: HSV): string {
  const f = (k: number) => {
    const x = (k + h / 60) % 6;
    return Math.round((v - v * s * Math.max(0, Math.min(x, 4 - x, 1))) * 255);
  };
  return "#" + [f(5), f(3), f(1)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
// Más claro (k > 0, hacia blanco) o más oscuro (k < 0, hacia negro)
function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = [n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.round(k > 0 ? c + (255 - c) * k : c * (1 + k)));
  return "#" + ch.map((c) => c.toString(16).padStart(2, "0")).join("");
}
// Contraste para el aro del color elegido (claro sobre oscuro y al revés)
const isLight = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 170;
};

type EyeDropperCtor = new () => { open: () => Promise<{ sRGBHex: string }> };

function Swatch({ hex, on, onPick, title }: { hex: string; on?: boolean; onPick: (h: string) => void; title?: string }) {
  return (
    <button type="button" title={title ?? hex} aria-label={title ?? hex} aria-pressed={on}
      className="size-6 rounded-md ring-1 ring-ink/15 transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink aria-pressed:ring-2 aria-pressed:ring-mare aria-pressed:ring-offset-1 aria-pressed:ring-offset-surface"
      style={{ background: hex }} onClick={() => onPick(hex)} />
  );
}

// Arrastre con el puntero sobre una zona: devuelve la posición relativa (0-1) en cada movimiento
function useDrag(onMove: (x: number, y: number) => void) {
  const ref = useRef<HTMLDivElement>(null);
  const move = useRef(onMove);
  useEffect(() => {
    move.current = onMove;
  });
  const at = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    move.current(clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height));
  };
  return {
    ref,
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      ref.current!.setPointerCapture(e.pointerId);
      at(e);
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (ref.current!.hasPointerCapture(e.pointerId)) at(e);
    },
  };
}

export function ColorPop({ anchor, value, onChange, onClose, tr, title }: { anchor: HTMLElement; value: string; onChange: (hex: string) => void; onClose: () => void; tr: Tr; title?: string }) {
  const doc = useContext(ColorDocContext);
  const start = normHex(value) ?? "#000000";
  const [hsv, setHsv] = useState<HSV>(() => hexToHsv(start));
  const [hexText, setHexText] = useState(start);
  const [recent] = useState(readRecent);
  const [hex, setHex] = useState(start); // color actual del panel
  const last = useRef(start); // el mismo, para guardarlo en «Recenti» al cerrar
  const changed = useRef(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  // Si el color cambia desde fuera (deshacer, otro elemento…), el panel lo sigue
  const [seen, setSeen] = useState(start);
  if (start !== seen) {
    setSeen(start);
    if (start !== hex) {
      setHex(start);
      setHsv(hexToHsv(start));
      setHexText(start);
    }
  }

  const emit = (h: string, next?: HSV) => {
    last.current = h;
    changed.current = true;
    setHex(h);
    setHexText(h);
    setHsv(next ?? hexToHsv(h));
    onChange(h);
  };
  const fromHsv = (n: HSV) => emit(hsvToHex(n), n);

  // Al cerrar, el color elegido pasa a «Recenti»
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => () => {
    if (changed.current) pushRecent(last.current);
  }, []);

  // Junto al botón: debajo si cabe, si no encima; nunca fuera de la ventana
  useLayoutEffect(() => {
    const place = () => {
      const a = anchor.getBoundingClientRect(), b = boxRef.current!.getBoundingClientRect();
      const left = clamp(a.left, 8, window.innerWidth - b.width - 8);
      let top = a.bottom + 8;
      if (top + b.height > window.innerHeight - 8) top = a.top - b.height - 8;
      setPos({ left, top: clamp(top, 8, Math.max(8, window.innerHeight - b.height - 8)) });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [anchor]);

  // Se cierra con Esc o pulsando fuera (el botón que lo abre se encarga de su propio clic)
  useEffect(() => {
    const down = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!boxRef.current?.contains(t) && !anchor.contains(t)) closeRef.current();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        closeRef.current();
        anchor.focus();
      }
    };
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("keydown", key, true);
    };
  }, [anchor]);

  const sv = useDrag((x, y) => fromHsv({ ...hsv, s: x, v: 1 - y }));
  const hue = useDrag((x) => fromHsv({ ...hsv, h: x * 359.9 }));
  const hueHex = hsvToHex({ h: hsv.h, s: 1, v: 1 });
  const ED = typeof window !== "undefined" ? (window as unknown as { EyeDropper?: EyeDropperCtor }).EyeDropper : undefined;
  const tints = [0.75, 0.5, 0.25, 0, -0.25, -0.5, -0.7].map((k) => shade(hex, k));
  const docCols = doc.filter((c) => HEX.test(c)).slice(0, 14);
  const keyNudge = (e: React.KeyboardEvent, dx: number, dy: number, f: (dx: number, dy: number) => void) => {
    e.preventDefault();
    f(dx, dy);
  };

  return createPortal(
    <div ref={boxRef} data-color-pop role="dialog" aria-label={title ?? tr("Colore")}
      style={{ left: pos?.left ?? -9999, top: pos?.top ?? -9999 }}
      className="fixed z-[60] w-[272px] space-y-3 rounded-2xl border border-laguna/60 bg-surface p-3 text-ink shadow-[0_18px_40px_-12px_rgb(14_26_43/0.45)]">
      {/* Saturación (horizontal) y brillo (vertical) */}
      <div {...sv} role="slider" tabIndex={0} aria-label={tr("Saturazione e luminosità")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(hsv.s * 100)} aria-valuetext={hex}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 0.1 : 0.02;
          const go = (dx: number, dy: number) => fromHsv({ ...hsv, s: clamp(hsv.s + dx), v: clamp(hsv.v - dy) });
          if (e.key === "ArrowLeft") keyNudge(e, -step, 0, go);
          else if (e.key === "ArrowRight") keyNudge(e, step, 0, go);
          else if (e.key === "ArrowUp") keyNudge(e, 0, -step, go);
          else if (e.key === "ArrowDown") keyNudge(e, 0, step, go);
        }}
        className="relative h-40 cursor-crosshair touch-none rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, ${hueHex})` }}>
        <span aria-hidden className="pointer-events-none absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] shadow-[0_1px_4px_rgb(0_0_0/0.4)]"
          style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: hex, borderColor: isLight(hex) ? "#1d2733" : "#ffffff" }} />
      </div>
      {/* Tono */}
      <div {...hue} role="slider" tabIndex={0} aria-label={tr("Tonalità")} aria-valuemin={0} aria-valuemax={360} aria-valuenow={Math.round(hsv.h)}
        onKeyDown={(e) => {
          const go = (dx: number) => fromHsv({ ...hsv, h: (hsv.h + dx * 360 + 360) % 360 });
          if (e.key === "ArrowLeft" || e.key === "ArrowDown") keyNudge(e, e.shiftKey ? -0.05 : -0.01, 0, go);
          else if (e.key === "ArrowRight" || e.key === "ArrowUp") keyNudge(e, e.shiftKey ? 0.05 : 0.01, 0, go);
        }}
        className="relative h-3.5 cursor-pointer touch-none rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        style={{ background: "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)" }}>
        <span aria-hidden className="pointer-events-none absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white shadow-[0_1px_4px_rgb(0_0_0/0.4)]"
          style={{ left: `${(hsv.h / 360) * 100}%`, background: hueHex }} />
      </div>
      {/* Muestra, código y cuentagotas */}
      <div className="flex items-center gap-2">
        <span aria-hidden className="size-9 shrink-0 rounded-lg ring-1 ring-ink/15" style={{ background: hex }} />
        <label className="flex min-w-0 flex-1 items-center rounded-lg bg-laguna/20 px-2 focus-within:bg-surface focus-within:ring-2 focus-within:ring-mare">
          <span className="text-sm text-ink/50">HEX</span>
          <input aria-label={tr("Codice colore")} spellCheck={false} value={hexText.replace(/^#/, "").toUpperCase()} maxLength={7}
            onChange={(e) => {
              setHexText(e.target.value);
              const h = normHex(e.target.value);
              if (h && h.length === 7 && e.target.value.replace(/^#/, "").length === 6) emit(h);
            }}
            onBlur={() => setHexText(hex)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                const h = normHex(hexText);
                if (h) emit(h);
                else setHexText(hex);
              }
            }}
            className="h-9 w-full min-w-0 bg-transparent pl-2 font-mono text-sm uppercase tracking-wide outline-none" />
        </label>
        {ED && (
          <button type="button" title={tr("Contagocce")} aria-label={tr("Contagocce")}
            className="grid size-9 shrink-0 place-items-center rounded-lg bg-laguna/20 hover:bg-laguna/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            onClick={async () => {
              try {
                const r = await new ED().open();
                const h = normHex(r.sRGBHex);
                if (h) emit(h);
              } catch {} // cancelado
            }}>
            <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M14.5 4.5l5 5M17 2.5a2.1 2.1 0 013 3l-2.5 2.5-3-3zM14.5 5.5L5 15l-1 5 5-1 9.5-9.5" />
            </svg>
          </button>
        )}
      </div>
      {/* Tonos del color actual: de más claro a más oscuro */}
      <div>
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink/55">{tr("Sfumature")}</p>
        <div className="flex overflow-hidden rounded-lg ring-1 ring-ink/10">
          {tints.map((t, i) => (
            <button key={i} type="button" title={t} aria-label={t} className="h-6 flex-1 transition-[flex] hover:flex-[1.6] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink"
              style={{ background: t }} onClick={() => emit(t)} />
          ))}
        </div>
      </div>
      {docCols.length > 0 && (
        <div>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink/55">{tr("Nel design")}</p>
          <div className="flex flex-wrap gap-1.5">{docCols.map((c) => <Swatch key={c} hex={c} on={c === hex} onPick={emit} />)}</div>
        </div>
      )}
      {recent.length > 0 && (
        <div>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink/55">{tr("Recenti")}</p>
          <div className="flex flex-wrap gap-1.5">{recent.map((c) => <Swatch key={c} hex={c} on={c === hex} onPick={emit} />)}</div>
        </div>
      )}
      <div>
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink/55">{tr("Palette")}</p>
        <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
          {PALETTES.map((p) => (
            <div key={p.name} className="flex items-center gap-2">
              <span className="w-[86px] shrink-0 truncate text-xs text-ink/70">{p.name}</span>
              <div className="flex flex-1 overflow-hidden rounded-md ring-1 ring-ink/10">
                {p.colors.map((c) => (
                  <button key={c} type="button" title={c} aria-label={`${p.name} ${c}`} aria-pressed={c === hex}
                    className="h-6 flex-1 transition-[flex] hover:flex-[1.6] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink aria-pressed:shadow-[inset_0_0_0_2px_var(--color-mare)]"
                    style={{ background: c }} onClick={() => emit(c)} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}

// Botón que abre el panel: `children` es lo que se dibuja dentro (la muestra, la «A» del texto…)
export function ColorButton({ value, onChange, tr, label, className, style, children }: { value: string; onChange: (hex: string) => void; tr: Tr; label: string; className?: string; style?: React.CSSProperties; children?: React.ReactNode }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <>
      <button type="button" title={label} aria-label={label} aria-haspopup="dialog" aria-expanded={!!anchor} className={className} style={style}
        onClick={(e) => {
          const el = e.currentTarget;
          setAnchor((a) => (a ? null : el));
        }}>
        {children}
      </button>
      {anchor && <ColorPop anchor={anchor} value={value} onChange={onChange} onClose={() => setAnchor(null)} tr={tr} title={label} />}
    </>
  );
}
