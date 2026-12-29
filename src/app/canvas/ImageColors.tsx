"use client";

import { useEffect, useState } from "react";
import { ColorButton } from "./ColorPicker";
import type { Tr } from "./i18n";
import { PALETTE, type Tint } from "./model";
import { ColorRow, focus, Seg } from "./ui";

// Una muestra por color: al tocarla se cambia ese color en todo lo seleccionado
export function Swatches({ colors, onChange, tr }: { colors: string[]; onChange: (i: number, hex: string) => void; tr: Tr }) {
  return (
    <div className="flex flex-wrap gap-2.5">
      {colors.map((c, i) => (
        <ColorButton key={i} value={c} onChange={(hex) => onChange(i, hex)} tr={tr} label={`${tr("Cambia il colore")} ${i + 1}`}
          className={`glow glow-soft size-9 cursor-pointer rounded-full ring-1 ring-ink/25 ring-offset-2 ring-offset-surface transition hover:scale-110 aria-expanded:ring-2 aria-expanded:ring-mare ${focus}`} style={{ background: c }} />
      ))}
    </div>
  );
}

// ¿Tiene partes transparentes? Solo entonces tiene sentido dejarla de un solo color (una foto quedaría como un rectángulo liso)
function useCutout(src: string) {
  const [yes, setYes] = useState(false);
  useEffect(() => {
    let live = true;
    const i = new window.Image();
    i.onload = () => {
      const cv = document.createElement("canvas");
      cv.width = cv.height = 48;
      const g = cv.getContext("2d")!;
      g.drawImage(i, 0, 0, 48, 48);
      const p = g.getImageData(0, 0, 48, 48).data;
      let n = 0;
      for (let k = 3; k < p.length; k += 4) if (p[k] < 200) n++;
      if (live) setYes(n > 20);
    };
    i.src = src;
    return () => { live = false; };
  }, [src]);
  return yes;
}

export function ImageTint({ src, value, onChange, tr }: { src: string; value?: Tint; onChange: (t: Tint | undefined) => void; tr: Tr }) {
  const cutout = useCutout(src);
  const color = value?.color ?? PALETTE[1].hex;
  return (
    <div className="space-y-3">
      <Seg<Tint["mode"] | "none"> label={tr("Colore dell'immagine")} value={value?.mode ?? "none"}
        options={[["none", tr("Originale")], ["tone", tr("Tonalità")], ...(cutout || value?.mode === "solid" ? [["solid", tr("Tinta unita")] as const] : [])]}
        onChange={(v) => onChange(v === "none" ? undefined : { mode: v, color })} />
      {value && <ColorRow value={value.color} onChange={(hex) => onChange({ ...value, color: hex })} tr={tr} label={tr("Colore")} />}
      <p className="text-xs text-ink/60">{tr(value?.mode === "solid" ? "Tutta l'immagine di un solo colore." : value ? "Conserva luci e ombre." : "L'originale non si perde: puoi tornare indietro quando vuoi.")}</p>
    </div>
  );
}
