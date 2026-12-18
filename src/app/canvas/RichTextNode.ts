"use client";
// Nodo de Konva para los textos con fragmentos de otro estilo (richText.ts). Es un Konva.Text normal (tiradores, medidas,
// arrastre… igual que siempre) con un atributo más, `runs`: si lo lleva, se maqueta y se dibuja por tramos; si no, es
// exactamente un Konva.Text. Se registra como "RichText" para usarlo desde react-konva.
import Konva from "konva";
import type { SceneContext } from "konva/lib/Context";
import { getDecorationLineWidth } from "konva/lib/shapes/Text";
import { cssFont, layoutRich, type Line, type LRun, type Measure } from "./richText";

let ctx2d: CanvasRenderingContext2D | null = null;
const metricsCache = new Map<string, { asc: number; desc: number }>();
export const measure: Measure = {
  width(font, t) {
    ctx2d ??= document.createElement("canvas").getContext("2d")!;
    ctx2d.font = font;
    return ctx2d.measureText(t).width;
  },
  metrics(font) {
    ctx2d ??= document.createElement("canvas").getContext("2d")!;
    let r = metricsCache.get(font);
    if (!r) {
      ctx2d.font = font;
      const m = ctx2d.measureText("M");
      r = { asc: m.fontBoundingBoxAscent ?? m.actualBoundingBoxAscent, desc: m.fontBoundingBoxDescent ?? m.actualBoundingBoxDescent };
      // Mientras la fuente no ha llegado se mide con la de reserva: no se guarda
      if (document.fonts.check(font)) metricsCache.set(font, r);
    }
    return r;
  },
};

type Lay = { lines: Line[]; w: number; h: number };
type Internal = { _partialText: string; _partialTextX: number; _partialTextY: number; _partialFillStyle?: string };

export class RichText extends Konva.Text {
  private lay?: { key: string; v: Lay };
  constructor(config?: Konva.TextConfig) {
    super(config);
    // Al llegar una fuente (fontsTick cambia) se vuelve a medir también el texto normal: Konva solo mide al cambiar sus atributos
    this.on("fontsTickChange", () => (this as unknown as { _setTextData: () => void })._setTextData());
  }
  rich(): Lay | null {
    const runs = this.getAttr("runs") as LRun[] | undefined;
    if (!runs?.length) return null;
    const auto = this.attrs.width === "auto" || this.attrs.width === undefined;
    const width = auto ? undefined : (this.attrs.width as number);
    const key = JSON.stringify([runs, width, this.lineHeight(), this.align(), this.getAttr("fontsTick")]);
    if (this.lay?.key !== key) this.lay = { key, v: layoutRich(runs, width, this.lineHeight(), this.align() as "left" | "center" | "right", measure, this.fontSize()) };
    return this.lay.v;
  }
  getWidth() {
    const L = this.rich();
    const auto = this.attrs.width === "auto" || this.attrs.width === undefined;
    return L && auto ? L.w : super.getWidth();
  }
  getHeight() {
    const L = this.rich();
    const auto = this.attrs.height === "auto" || this.attrs.height === undefined;
    return L && auto ? L.h : super.getHeight();
  }
  getSelfRect() {
    return this.rich() ? { x: 0, y: 0, width: this.getWidth(), height: this.getHeight() } : super.getSelfRect();
  }
  _getSelfRectForDrawing() {
    const L = this.rich();
    if (!L) return super._getSelfRectForDrawing();
    const pad = Math.max(...L.lines.flatMap((l) => l.pieces.map((p) => p.fontSize)), this.fontSize());
    return { x: -pad, y: -pad, width: Math.max(this.getWidth(), L.w) + pad * 2, height: this.getHeight() + pad * 2 };
  }
  _sceneFunc(context: SceneContext) {
    const L = this.rich();
    if (!L) return super._sceneFunc(context);
    const me = this as unknown as Internal;
    context.setAttr("textBaseline", "alphabetic");
    context.setAttr("textAlign", "left");
    for (const line of L.lines) {
      for (const p of line.pieces) {
        context.setAttr("font", cssFont(p));
        // Con color propio se pinta de ese color; si no, con el de la caja (color o degradado, como un texto normal)
        me._partialFillStyle = p.ownFill ? p.fill : undefined;
        me._partialText = p.t;
        me._partialTextX = p.x;
        me._partialTextY = line.base;
        context.fillStrokeShape(this);
        if (p.underline) {
          const c = (context as unknown as { _context: CanvasRenderingContext2D })._context;
          c.save();
          c.fillStyle = p.fill;
          const th = getDecorationLineWidth(p.fontSize);
          c.fillRect(p.x, line.base + p.fontSize / 4 - th / 2, p.w, th);
          c.restore();
        }
      }
    }
    me._partialFillStyle = undefined;
  }
}

(Konva as unknown as Record<string, unknown>).RichText = RichText;
