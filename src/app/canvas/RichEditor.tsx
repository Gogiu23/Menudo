"use client";
// Caja para escribir sobre la hoja: muestra el texto con sus fragmentos de otro estilo (richText.ts) y permite seleccionar
// una parte para darle formato solo a ella. Es un contentEditable de solo texto: cada tramo es un <span> que lleva en
// data-m su estilo propio; al escribir, lo nuevo queda dentro del tramo en que cae y se lee de vuelta del DOM.
// No lo controla React (se perdería el cursor): el contenido se pinta al abrir y cada vez que cambia `version`.
import { useEffect, useLayoutEffect, useRef } from "react";
import { FONTS, type El, type MarkStyle } from "./model";
import { baseOf, compress, MARK_KEYS, runsOf } from "./richText";

type TextEl = Extract<El, { type: "text" }>;
export type Sel = { a: number; b: number };

const css = (key: string) => {
  const f = FONTS.find((x) => x.key === key);
  return f ? `var(${f.cssVar}), ${f.fallback}` : undefined;
};
const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Piezas que cuentan como caracteres: los nodos de texto y los <br> (salvo el último, que el navegador pone para que se
// vea el renglón vacío del final)
function atoms(root: HTMLElement) {
  const out: (Text | HTMLBRElement)[] = [];
  const walk = (n: Node) => {
    for (const c of Array.from(n.childNodes)) {
      if (c.nodeType === Node.TEXT_NODE) out.push(c as Text);
      else if (c.nodeName === "BR") out.push(c as HTMLBRElement);
      else walk(c);
    }
  };
  walk(root);
  if (out.length && out[out.length - 1].nodeName === "BR") out.pop();
  return out;
}
const len = (n: Text | HTMLBRElement) => (n.nodeType === Node.TEXT_NODE ? (n as Text).length : 1);

function offsetOf(root: HTMLElement, node: Node, off: number) {
  const r = document.createRange();
  r.setStart(root, 0);
  r.setEnd(node, off);
  let n = 0;
  for (const a of atoms(root)) {
    if (a === node) return n + off;
    const p = a.parentNode!;
    const endIn = a.nodeType === Node.TEXT_NODE ? r.comparePoint(a, len(a)) : r.comparePoint(p, Array.prototype.indexOf.call(p.childNodes, a) + 1);
    if (endIn !== 0) break;
    n += len(a);
  }
  return n;
}
function locate(root: HTMLElement, n: number): [Node, number] {
  let acc = 0;
  for (const a of atoms(root)) {
    if (a.nodeType === Node.TEXT_NODE) {
      if (n <= acc + len(a)) return [a, n - acc];
    } else if (n <= acc) return [a.parentNode!, Array.prototype.indexOf.call(a.parentNode!.childNodes, a)];
    acc += len(a);
  }
  return [root, root.childNodes.length];
}

// La selección dentro de la caja (null si está fuera)
function current(root: HTMLElement): Sel | null {
  const s = window.getSelection();
  if (!s || !s.rangeCount || !root.contains(s.anchorNode) || !root.contains(s.focusNode)) return null;
  const r = s.getRangeAt(0);
  return { a: offsetOf(root, r.startContainer, r.startOffset), b: offsetOf(root, r.endContainer, r.endOffset) };
}

// Texto y fragmentos de vuelta, leyendo el DOM
function read(root: HTMLElement, el: TextEl) {
  let text = "";
  const chars: MarkStyle[] = [];
  for (const a of atoms(root)) {
    const t = a.nodeType === Node.TEXT_NODE ? (a as Text).data : "\n";
    const span = (a.parentNode as Element).closest?.("[data-m]");
    const m = span ? (JSON.parse(span.getAttribute("data-m") || "{}") as MarkStyle) : {};
    text += t;
    for (let i = 0; i < t.length; i++) chars.push(m);
  }
  return { text, marks: compress(chars, baseOf(el)) };
}

export function RichEditor({ el, zoom, version, sel, selectAll, label, onChange, onSel, onDone, onKey }: {
  el: TextEl; zoom: number; version: number; sel: Sel | null; selectAll: () => boolean; label: string;
  onChange: (p: { text: string; marks: TextEl["marks"] }) => void;
  onSel: (s: Sel) => void;
  onDone: () => void;
  onKey?: (e: React.KeyboardEvent, sel: Sel) => boolean; // atajos (Ctrl+B…) con la selección actual; true si lo ha usado
}) {
  const ref = useRef<HTMLDivElement>(null);
  const elRef = useRef(el);
  useEffect(() => {
    elRef.current = el;
  });
  // Pinta el contenido y vuelve a poner la selección (al abrir: todo seleccionado si es nuevo, si no el cursor al final)
  useLayoutEffect(() => {
    const root = ref.current!;
    const runs = runsOf(el);
    const base = baseOf(el);
    root.innerHTML = runs.map((r) => {
      const own: MarkStyle = {};
      for (const k of MARK_KEYS) if (r[k] !== base[k] && !(k === "fill" && !r.ownFill)) (own as Record<string, unknown>)[k] = r[k];
      const st = [
        `font-family:${css(r.fontFamily)}`, `font-size:${r.fontSize * zoom}px`, `font-weight:${r.bold ? 700 : 400}`,
        `font-style:${r.italic ? "italic" : "normal"}`, `text-decoration:${r.underline ? "underline" : "none"}`, r.ownFill ? `color:${r.fill}` : "",
      ].filter(Boolean).join(";");
      return `<span data-m='${esc(JSON.stringify(own)).replace(/'/g, "&#39;")}' style="${st}">${esc(r.t)}</span>`;
    }).join("") + (el.text.endsWith("\n") || !el.text ? "<br>" : "");
    root.focus({ preventScroll: true });
    const s = window.getSelection();
    if (!s) return;
    const want = version === 0 ? (selectAll() ? { a: 0, b: el.text.length } : { a: el.text.length, b: el.text.length }) : (sel ?? { a: el.text.length, b: el.text.length });
    const r = document.createRange();
    r.setStart(...locate(root, want.a));
    r.setEnd(...locate(root, want.b));
    s.removeAllRanges();
    s.addRange(r);
    onSel(want);
    // Solo al abrir y al cambiar `version` (formato aplicado desde la barra): mientras se escribe, el DOM manda
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);
  // La selección dentro de la caja, para que la barra de texto sepa a qué parte dar formato
  useEffect(() => {
    const onChangeSel = () => {
      const s = ref.current && current(ref.current);
      if (s) onSel(s);
    };
    document.addEventListener("selectionchange", onChangeSel);
    return () => document.removeEventListener("selectionchange", onChangeSel);
  }, [onSel]);
  // Se termina al pulsar fuera de la caja (la barra de texto y la lista de letras no cuentan: se sigue escribiendo)
  useEffect(() => {
    const down = (e: PointerEvent) => {
      const t = e.target as Element;
      if (ref.current?.contains(t) || t.closest?.("[data-text-bar], [data-font-pop]")) return;
      onDone();
    };
    document.addEventListener("pointerdown", down, true);
    return () => document.removeEventListener("pointerdown", down, true);
  }, [onDone]);
  return (
    <div
      ref={ref} role="textbox" aria-multiline aria-label={label} contentEditable="plaintext-only" suppressContentEditableWarning spellCheck={false}
      onInput={() => onChange(read(ref.current!, elRef.current))}
      onBlur={(e) => {
        const to = e.relatedTarget as Element | null;
        if (to && !to.closest("[data-text-bar], [data-font-pop]")) onDone(); // con el tabulador, a otro sitio
      }}
      onKeyDown={(e) => {
        if (onKey?.(e, current(ref.current!) ?? { a: 0, b: 0 })) return e.preventDefault();
        if (e.key === "Escape" || (e.key === "Enter" && (e.ctrlKey || e.metaKey))) {
          e.preventDefault();
          onDone();
        }
      }}
      onPaste={(e) => {
        e.preventDefault();
        document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
      }}
      style={{
        left: el.x * zoom, top: el.y * zoom, width: el.width * zoom, minHeight: el.fontSize * zoom * (el.lineHeight ?? 1.2), fontSize: el.fontSize * zoom, lineHeight: el.lineHeight ?? 1.2,
        fontFamily: css(el.fontFamily), fontWeight: el.bold ? 700 : 400, fontStyle: el.italic ? "italic" : "normal", textDecoration: el.underline ? "underline" : "none",
        textAlign: el.align, color: el.fill, opacity: el.opacity, transform: `rotate(${el.rotation}deg)`, transformOrigin: "0 0", whiteSpace: "pre-wrap", overflowWrap: "break-word",
      }}
      className="absolute z-10 m-0 block cursor-text border-0 bg-transparent p-0 outline-2 outline-offset-2 outline-mare"
    />
  );
}
