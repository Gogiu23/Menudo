"use client";

import { useEffect, useId, useState } from "react";
import Konva from "konva";
import { hasMarks, layoutRich, runsOf } from "./richText";
import { measure } from "./RichTextNode";
import { El, fadeLine, fontFamily, fontStyleOf, Grad, gradEnd, gradPoints, PAPERS, Paper, SHAPES, tilePattern, tileScale } from "./model";

/* Una página del editor libre dibujada en SVG (en mm), para el editor normal: vista previa, impresión y miniaturas.
   Reproduce lo que pinta Konva en el lienzo: los renglones del texto los calcula el propio Konva (mismo corte de línea)
   y se colocan en su misma línea base. SVG y no un <canvas>: nítido con cualquier zoom y al imprimir. */

// Se vuelve a medir cuando terminan de cargar las fuentes (si no, los renglones se calcularían con la de reserva)
export function useFontsTick() {
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    const bump = () => alive && setN((x) => x + 1);
    document.fonts.ready.then(bump);
    document.fonts.addEventListener("loadingdone", bump);
    return () => {
      alive = false;
      document.fonts.removeEventListener("loadingdone", bump);
    };
  }, []);
  return n;
}

const tileUrls = new Map<string, string>();
const tileUrl = (color: string) => {
  let u = tileUrls.get(color);
  if (!u) tileUrls.set(color, (u = tilePattern(color).toDataURL()));
  return u;
};

// Degradado lineal en coordenadas de la caja (como fillGrad/strokeGrad de model.ts)
function LinearGrad({ id, color, g, w, h, oy = 0 }: { id: string; color: string; g: Grad; w: number; h: number; oy?: number }) {
  const { start, end } = gradPoints(w, h, g.angle);
  return (
    <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={start.x} y1={start.y + oy} x2={end.x} y2={end.y + oy}>
      <stop offset={g.from ?? 0} stopColor={color} />
      <stop offset={1} stopColor={gradEnd(color, g.to)} />
    </linearGradient>
  );
}

type Metrics = { fontBoundingBoxAscent?: number; fontBoundingBoxDescent?: number; actualBoundingBoxAscent: number; actualBoundingBoxDescent: number };

// Texto con fragmentos de otro estilo: la misma maquetación que el lienzo (RichTextNode.ts), un <tspan> por tramo
function RichSvg({ el, uid }: { el: Extract<El, { type: "text" }>; uid: string }) {
  const lh = el.lineHeight ?? 1.2;
  const runs = runsOf(el).map(({ fontFamily: f, ...r }) => ({ ...r, family: fontFamily(f) }));
  const L = layoutRich(runs, el.width, lh, el.align, measure, el.fontSize);
  const gid = `${uid}g`;
  return (
    <>
      {el.grad && <defs><LinearGrad id={gid} color={el.fill} g={el.grad} w={el.width} h={L.h} /></defs>}
      <text xmlSpace="preserve">
        {L.lines.flatMap((l, i) => l.pieces.map((p, j) => (
          <tspan key={`${i}-${j}`} x={p.x} y={l.base} fill={p.ownFill ? p.fill : el.grad ? `url(#${gid})` : el.fill} fontFamily={p.family} fontSize={p.fontSize}
            fontWeight={p.bold ? 700 : 400} fontStyle={p.italic ? "italic" : "normal"} textDecoration={p.underline ? "underline" : undefined}>
            {p.t}
          </tspan>
        )))}
      </text>
    </>
  );
}

function TextSvg({ el, uid, table }: { el: Extract<El, { type: "text" }>; uid: string; table?: string }) {
  const text = el.table && table !== undefined ? table : el.text;
  if (!el.table && hasMarks(el)) return <RichSvg el={el} uid={uid} />;
  const lh = el.lineHeight ?? 1.2;
  const font = fontFamily(el.fontFamily);
  // Konva parte el texto con sus propias medidas: se le pide el resultado
  const k = new Konva.Text({ text, width: el.width, fontSize: el.fontSize, fontFamily: font, fontStyle: fontStyleOf(el), lineHeight: lh, align: el.align });
  const lines = k.textArr;
  const m = (k as unknown as { measureSize: (s: string) => Metrics }).measureSize("M");
  k.destroy();
  const lhPx = lh * el.fontSize;
  const base = ((m.fontBoundingBoxAscent ?? m.actualBoundingBoxAscent) - (m.fontBoundingBoxDescent ?? m.actualBoundingBoxDescent)) / 2 + lhPx / 2;
  const gid = `${uid}g`;
  return (
    <>
      {el.grad && <defs><LinearGrad id={gid} color={el.fill} g={el.grad} w={el.width} h={lhPx * Math.max(1, text.split("\n").length)} /></defs>}
      <text
        fill={el.grad ? `url(#${gid})` : el.fill} fontFamily={font} fontSize={el.fontSize} fontWeight={el.bold ? 700 : 400} fontStyle={el.italic ? "italic" : "normal"}
        textDecoration={el.underline ? "underline" : undefined} xmlSpace="preserve"
      >
        {lines.map((l, i) => (
          <tspan key={i} x={el.align === "right" ? el.width - l.width : el.align === "center" ? (el.width - l.width) / 2 : 0} y={base + i * lhPx}>
            {l.text}
          </tspan>
        ))}
      </text>
    </>
  );
}

function ElSvg({ el, uid, table }: { el: El; uid: string; table?: string }) {
  const gid = `${uid}g`;
  switch (el.type) {
    case "text":
      return <TextSvg el={el} uid={uid} table={table} />;
    case "rect": {
      const paint = el.grad ? `url(#${gid})` : el.fill;
      return (
        <>
          {el.grad && <defs><LinearGrad id={gid} color={el.fill} g={el.grad} w={el.width} h={el.height} /></defs>}
          {el.hollow ? (
            <rect width={el.width} height={el.height} rx={el.radius} fill={el.inner ?? "none"} stroke={paint} strokeWidth={el.borderW ?? 1} />
          ) : (
            <rect width={el.width} height={el.height} rx={el.radius} fill={paint} stroke={el.stroke} strokeWidth={el.stroke ? el.strokeW : undefined} />
          )}
        </>
      );
    }
    case "line":
      return (
        <>
          {el.grad && <defs><LinearGrad id={gid} color={el.fill} g={el.grad} w={el.width} h={el.thickness} oy={-el.thickness / 2} /></defs>}
          <line x1={0} y1={0} x2={el.width} y2={0} stroke={el.grad ? `url(#${gid})` : el.fill} strokeWidth={el.thickness} strokeLinecap="round" strokeDasharray={el.dash ? `0.01 ${el.thickness * 2}` : undefined} />
        </>
      );
    case "shape": {
      const d = SHAPES[el.kind];
      if (!d) return null;
      const paint = el.grad ? `url(#${gid})` : el.fill;
      // mismo grosor que ShapeNode: 1,7 en los iconos de línea; el borde de las huecas, de mm a unidades del trazado
      const sw = d.stroke ? 1.7 : el.hollow ? Math.max(0.2, (el.borderW ?? 1) / ((el.width + el.height) / 2 / d.vb)) : 0;
      return (
        <g transform={`scale(${el.width / d.vb} ${el.height / d.vb})`}>
          {el.grad && <defs><LinearGrad id={gid} color={el.fill} g={el.grad} w={d.vb} h={d.vb} /></defs>}
          <path d={d.d} fillRule="evenodd" fill={d.stroke ? "none" : el.hollow ? (el.inner ?? "none") : paint} stroke={sw ? paint : undefined} strokeWidth={sw || undefined} strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
    }
    case "image": {
      const r = Math.max(0, Math.min(el.radius ?? 0, el.width / 2, el.height / 2));
      const f = el.fade;
      const fl = f && f.dir !== "radial" ? fadeLine(f, el.width, el.height) : null;
      return (
        <>
          {r > 0 && <defs><clipPath id={`${uid}c`}><rect width={el.width} height={el.height} rx={r} /></clipPath></defs>}
          {f && (
            // Degradado a transparente: máscara blanca (se ve) que pasa a negra (no se ve)
            <defs>
              {fl ? (
                <linearGradient id={`${uid}g`} gradientUnits="userSpaceOnUse" x1={fl[0]} y1={fl[1]} x2={fl[2]} y2={fl[3]}>
                  <stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#000" />
                </linearGradient>
              ) : (
                <radialGradient id={`${uid}g`} cx="0.5" cy="0.5" r="0.5">
                  <stop offset={f.from} stopColor="#fff" /><stop offset="1" stopColor="#000" />
                </radialGradient>
              )}
              <mask id={`${uid}m`} maskUnits="userSpaceOnUse" x="0" y="0" width={el.width} height={el.height}><rect width={el.width} height={el.height} fill={`url(#${uid}g)`} /></mask>
            </defs>
          )}
          <g clipPath={r > 0 ? `url(#${uid}c)` : undefined} mask={f ? `url(#${uid}m)` : undefined}>
            {el.tint ? (
              // Teñida (igual que en el lienzo, imageColor.ts): el color con la silueta de la imagen y, encima, blanco según su claridad
              <>
                <defs>
                  <mask id={`${uid}a`} style={{ maskType: "alpha" }} maskUnits="userSpaceOnUse" x="0" y="0" width={el.width} height={el.height}><image href={el.src} width={el.width} height={el.height} preserveAspectRatio="none" /></mask>
                  {el.tint.mode === "tone" && <mask id={`${uid}l`} maskUnits="userSpaceOnUse" x="0" y="0" width={el.width} height={el.height}><image href={el.src} width={el.width} height={el.height} preserveAspectRatio="none" /></mask>}
                </defs>
                <rect width={el.width} height={el.height} fill={el.tint.color} mask={`url(#${uid}a)`} />
                {el.tint.mode === "tone" && <rect width={el.width} height={el.height} fill="#fff" mask={`url(#${uid}l)`} />}
              </>
            ) : <image href={el.src} width={el.width} height={el.height} preserveAspectRatio="none" />}
          </g>
        </>
      );
    }
    case "tiles": {
      const c = tilePattern(el.fill);
      const sc = tileScale(el.k);
      return (
        <>
          <defs>
            <pattern id={`${uid}p`} patternUnits="userSpaceOnUse" width={c.width * sc} height={c.height * sc}>
              <image href={tileUrl(el.fill)} width={c.width * sc} height={c.height * sc} />
            </pattern>
          </defs>
          <rect width={el.width} height={el.height} fill={`url(#${uid}p)`} />
        </>
      );
    }
  }
}

/** Una página del diseño libre. Ocupa todo el ancho y alto de su caja (viewBox en mm del papel).
 *  table: texto de los números de mesa de esta copia (sin él se ve el marcador tenue, como en el lienzo).
 *  view: dibuja solo ese trozo (en mm) y sin color de hoja: miniaturas de complementos.
 */
export function FreeSvg({ page, paper, bg, bgGrad, table, view, className }: { page: El[]; paper: Paper; bg: string; bgGrad?: Grad; table?: string; view?: { x: number; y: number; w: number; h: number }; className?: string }) {
  useFontsTick();
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const { w, h } = PAPERS[paper];
  return (
    <svg viewBox={view ? `${view.x} ${view.y} ${view.w} ${view.h}` : `0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid meet" className={className} style={{ display: "block", width: "100%", height: "100%" }} aria-hidden>
      {!view && bgGrad && <defs><LinearGrad id={`${id}bg`} color={bg} g={bgGrad} w={w} h={h} /></defs>}
      {!view && <rect width={w} height={h} fill={bgGrad ? `url(#${id}bg)` : bg} />}
      {page.map((el, i) =>
        el.visible ? (
          <g key={el.id} transform={`translate(${el.x} ${el.y})${el.rotation ? ` rotate(${el.rotation})` : ""}`} opacity={el.type === "text" && el.table && table !== undefined ? 1 : el.opacity}>
            <ElSvg el={el} uid={`${id}e${i}`} table={table} />
          </g>
        ) : null,
      )}
    </svg>
  );
}
