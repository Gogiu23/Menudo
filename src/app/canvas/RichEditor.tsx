"use client";
// Caja para escribir sobre la hoja: muestra el texto con sus fragmentos de otro estilo (richText.ts) y permite seleccionar
// una parte para darle formato solo a ella. Es un contentEditable de solo texto: cada tramo es un <span> que lleva en
// data-m su estilo propio; al escribir, lo nuevo queda dentro del tramo en que cae y se lee de vuelta del DOM.
// No lo controla React (se perdería el cursor): el contenido se pinta al abrir y cada vez que cambia `version`.
// Formato con el cursor sin selección (pend): lo escrito a continuación lo lleva. Se pone en el cursor un tramo «pendiente»
// con ese estilo y un carácter invisible (ZW) para que el cursor ya tenga su tamaño; ZW no cuenta como texto.
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, type Ref } from "react";
import { FONTS, type El, type MarkStyle } from "./model";
import { baseOf, compress, MARK_KEYS, runsOf, styleAt, type RunStyle } from "./richText";

type TextEl = Extract<El, { type: "text" }>;
export type Sel = { a: number; b: number };

const css = (key: string) => {
  const f = FONTS.find((x) => x.key === key);
  return f ? `var(${f.cssVar}), ${f.fallback}` : undefined;
};
const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const ZW = "\u200b";
const vis = (t: string) => t.split(ZW).join("");

// Lo propio de un tramo (lo que cambia respecto a la caja) y su estilo CSS
function spanStyle(r: RunStyle, base: MarkStyle, zoom: number) {
  const own: MarkStyle = {};
  for (const k of MARK_KEYS) if (r[k] !== base[k] && !(k === "fill" && !r.ownFill)) (own as Record<string, unknown>)[k] = r[k];
  const css1 = [
    `font-family:${css(r.fontFamily)}`, `font-size:${r.fontSize * zoom}px`, `font-weight:${r.bold ? 700 : 400}`,
    `font-style:${r.italic ? "italic" : "normal"}`, `text-decoration:${r.underline ? "underline" : "none"}`, r.ownFill ? `color:${r.fill}` : "",
  ].filter(Boolean).join(";");
  return { own, css: css1 };
}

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
const len = (n: Text | HTMLBRElement) => (n.nodeType === Node.TEXT_NODE ? vis((n as Text).data).length : 1);
// Posición dentro de un nodo de texto: del DOM al texto (sin ZW) y al revés
const visOff = (t: Text, off: number) => vis(t.data.slice(0, off)).length;
const domOff = (t: Text, n: number) => {
  let i = 0;
  for (let seen = 0; i < t.data.length && seen < n; i++) if (t.data[i] !== ZW) seen++;
  return i;
};

function offsetOf(root: HTMLElement, node: Node, off: number) {
  const r = document.createRange();
  r.setStart(root, 0);
  r.setEnd(node, off);
  let n = 0;
  for (const a of atoms(root)) {
    if (a === node) return n + (a.nodeType === Node.TEXT_NODE ? visOff(a as Text, off) : off);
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
      if (n <= acc + len(a)) return [a, domOff(a as Text, n - acc)];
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
    const t = a.nodeType === Node.TEXT_NODE ? vis((a as Text).data) : "\n";
    const span = (a.parentNode as Element).closest?.("[data-m]");
    const m = span ? (JSON.parse(span.getAttribute("data-m") || "{}") as MarkStyle) : {};
    text += t;
    for (let i = 0; i < t.length; i++) chars.push(m);
  }
  return { text, marks: compress(chars, baseOf(el)) };
}

// El cursor, dentro del tramo pendiente (tras el ZW); sin él, solo el foco
function caretInto(root: HTMLElement) {
  root.focus({ preventScroll: true });
  const sp = root.querySelector("[data-pend]");
  const s = window.getSelection();
  if (!sp?.firstChild || !s) return;
  const r = document.createRange();
  r.setStart(sp.firstChild, Math.min(1, sp.firstChild.textContent!.length));
  s.removeAllRanges();
  s.addRange(r);
}

export type RichHandle = {
  // Formato para lo que se escriba en el cursor (p puede depender del estilo que hay ahí, para los interruptores B/I/U)
  pend: (p: MarkStyle | ((cur: RunStyle) => MarkStyle)) => void;
};

export function RichEditor({ ref: handle, preview = null, el, zoom, version, sel, selectAll, label, onChange, onSel, onPend, onDone, onKey }: {
  ref?: Ref<RichHandle>;
  preview?: TextEl | null; // cómo quedaría con el formato que se está mirando (sin aplicarlo todavía)
  el: TextEl; zoom: number; version: number; sel: Sel | null; selectAll: () => boolean; label: string;
  onPend?: (s: RunStyle | null) => void; // estilo pendiente en el cursor (null: ninguno)
  onChange: (p: { text: string; marks: TextEl["marks"] }) => void;
  onSel: (s: Sel) => void;
  onDone: () => void;
  onKey?: (e: React.KeyboardEvent, sel: Sel) => boolean; // atajos (Ctrl+B…) con la selección actual; true si lo ha usado
}) {
  const ref = useRef<HTMLDivElement>(null);
  const elRef = useRef(el);
  const zoomRef = useRef(zoom);
  const lastSel = useRef<Sel | null>(null);
  useEffect(() => {
    elRef.current = el;
    zoomRef.current = zoom;
  });
  const pending = () => ref.current?.querySelector<HTMLElement>("[data-pend]") ?? null;
  // Fuera el tramo pendiente si no se ha escrito nada en él; si sí, queda como uno más (sin el ZW)
  const settle = (keepCaret: boolean) => {
    const root = ref.current;
    const sp = pending();
    if (!root || !sp) return;
    const at = keepCaret ? current(root) : null;
    if (vis(sp.textContent ?? "")) {
      sp.removeAttribute("data-pend");
      sp.removeAttribute("data-full");
      for (const n of Array.from(sp.childNodes)) if (n.nodeType === Node.TEXT_NODE) (n as Text).data = vis((n as Text).data);
    } else sp.remove();
    if (at) {
      const r = document.createRange();
      r.setStart(...locate(root, at.a));
      r.setEnd(...locate(root, at.b));
      const s = window.getSelection()!;
      s.removeAllRanges();
      s.addRange(r);
    }
    onPend?.(null);
  };
  const caretToPending = () => ref.current && caretInto(ref.current);
  // Intro en un campo de la barra (el tamaño): de vuelta a escribir, con el formato elegido
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as Element;
      if (e.key !== "Enter" || t.tagName !== "INPUT" || !t.closest("[data-text-bar]")) return;
      e.preventDefault();
      if (ref.current) caretInto(ref.current);
    };
    document.addEventListener("keydown", key, true);
    return () => document.removeEventListener("keydown", key, true);
  }, []);
  const settleRef = useRef(settle);
  useEffect(() => {
    settleRef.current = settle;
  });
  useImperativeHandle(handle, () => ({
    pend: (p) => {
      const root = ref.current;
      const s = window.getSelection();
      if (!root || !s) return;
      // Si se está escribiendo en la barra (el tamaño), el foco se queda allí: el cursor vuelve con Intro o al volver a la caja
      const inBar = document.activeElement !== root && !!document.activeElement?.closest("[data-text-bar]") && document.activeElement?.tagName === "INPUT";
      const live = current(root);
      const at = live ?? lastSel.current;
      if (!at) return;
      const r = document.createRange();
      if (live) r.setStart(s.getRangeAt(0).startContainer, s.getRangeAt(0).startOffset);
      else r.setStart(...locate(root, at.a));
      const e = elRef.current;
      const base = baseOf(e);
      let sp = pending();
      const cur: RunStyle = sp ? JSON.parse(sp.dataset.full!) : styleAt(e, Math.max(0, at.a - 1));
      const ask = typeof p === "function" ? p(cur) : p;
      const next: RunStyle = { ...cur };
      for (const k of MARK_KEYS) if (ask[k] !== undefined) (next as Record<string, unknown>)[k] = ask[k];
      if (ask.fill !== undefined) next.ownFill = true;
      const st = spanStyle(next, base, zoomRef.current);
      if (!sp) {
        // El tramo nuevo va al nivel de los demás: si el cursor está dentro de uno, se parte en dos
        sp = document.createElement("span");
        sp.dataset.pend = "";
        sp.textContent = ZW;
        const host = (r.startContainer.nodeType === Node.TEXT_NODE ? r.startContainer.parentElement : (r.startContainer as Element))?.closest("[data-m]");
        if (host && root.contains(host) && host !== root) {
          const tail = document.createRange();
          tail.setStart(r.startContainer, r.startOffset);
          tail.setEnd(host, host.childNodes.length);
          const rest = host.cloneNode(false) as HTMLElement;
          rest.append(tail.extractContents());
          if (vis(rest.textContent ?? "")) host.after(sp, rest);
          else host.after(sp);
        } else r.insertNode(sp);
      }
      sp.setAttribute("data-m", JSON.stringify(st.own));
      sp.setAttribute("style", st.css);
      sp.dataset.full = JSON.stringify(next);
      if (!inBar) caretToPending();
      onPend?.(next);
    },
  }));
  // Pinta el contenido y vuelve a poner la selección (al abrir: todo seleccionado si es nuevo, si no el cursor al final)
  // Se compara por contenido: el lienzo da un objeto nuevo en cada render
  const pkey = preview ? JSON.stringify(preview) : "";
  const shownPreview = useRef(pkey);
  useLayoutEffect(() => {
    const root = ref.current!;
    const byPreview = shownPreview.current !== pkey; // entra o sale una vista previa: la selección no cambia
    shownPreview.current = pkey;
    const keep = byPreview ? (current(root) ?? lastSel.current) : null;
    const src = preview ?? el;
    const runs = runsOf(src);
    const base = baseOf(src);
    onPend?.(null);
    root.innerHTML = runs.map((r) => {
      const { own, css: st } = spanStyle(r, base, zoom);
      return `<span data-m='${esc(JSON.stringify(own)).replace(/'/g, "&#39;")}' style="${st}">${esc(r.t)}</span>`;
    }).join("") + (src.text.endsWith("\n") || !src.text ? "<br>" : "");
    root.focus({ preventScroll: true });
    const s = window.getSelection();
    if (!s) return;
    const want = keep ? keep : version === 0 ? (selectAll() ? { a: 0, b: el.text.length } : { a: el.text.length, b: el.text.length }) : (sel ?? { a: el.text.length, b: el.text.length });
    const r = document.createRange();
    r.setStart(...locate(root, want.a));
    r.setEnd(...locate(root, want.b));
    s.removeAllRanges();
    s.addRange(r);
    onSel(want);
    // Solo al abrir y al cambiar `version` (formato aplicado desde la barra): mientras se escribe, el DOM manda
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, pkey]);
  // La selección dentro de la caja, para que la barra de texto sepa a qué parte dar formato
  useEffect(() => {
    const onChangeSel = () => {
      const root = ref.current;
      const s = root && current(root);
      if (!s) return; // fuera (p. ej. en la lista de letras): el formato pendiente se mantiene
      lastSel.current = s;
      // El cursor se va del tramo pendiente: deja de estarlo
      const sp = pending();
      const sel = window.getSelection()!;
      if (sp && !(sel.isCollapsed && sp.contains(sel.anchorNode))) settleRef.current(false);
      onSel(s);
    };
    document.addEventListener("selectionchange", onChangeSel);
    return () => document.removeEventListener("selectionchange", onChangeSel);
  }, [onSel]);
  // Se termina al pulsar fuera de la caja (la barra de texto, la lista de letras y el menú del clic derecho no cuentan: se sigue escribiendo)
  useEffect(() => {
    const down = (e: PointerEvent) => {
      const t = e.target as Element;
      if (ref.current?.contains(t) || t.closest?.("[data-text-bar], [data-font-pop], [data-text-menu], [data-color-pop]")) return;
      onDone();
    };
    document.addEventListener("pointerdown", down, true);
    return () => document.removeEventListener("pointerdown", down, true);
  }, [onDone]);
  const view = preview ?? el;
  return (
    <div
      ref={ref} role="textbox" aria-multiline aria-label={label} contentEditable="plaintext-only" suppressContentEditableWarning spellCheck={false}
      onInput={() => {
        if (pending() && vis(pending()!.textContent ?? "")) settle(true); // ya se ha escrito con el formato pendiente
        onChange(read(ref.current!, elRef.current));
      }}
      onBlur={(e) => {
        const to = e.relatedTarget as Element | null;
        if (to && !to.closest("[data-text-bar], [data-font-pop], [data-text-menu], [data-color-pop]")) onDone(); // con el tabulador, a otro sitio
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
        left: view.x * zoom, top: view.y * zoom, width: view.width * zoom, minHeight: view.fontSize * zoom * (view.lineHeight ?? 1.2), fontSize: view.fontSize * zoom, lineHeight: view.lineHeight ?? 1.2,
        fontFamily: css(view.fontFamily), fontWeight: view.bold ? 700 : 400, fontStyle: view.italic ? "italic" : "normal", textDecoration: view.underline ? "underline" : "none",
        textAlign: view.align, color: view.fill, opacity: view.opacity, transform: `rotate(${view.rotation}deg)`, transformOrigin: "0 0", whiteSpace: "pre-wrap", overflowWrap: "break-word",
      }}
      className="absolute z-10 m-0 block cursor-text border-0 bg-transparent p-0 outline-2 outline-offset-2 outline-mare"
    />
  );
}
