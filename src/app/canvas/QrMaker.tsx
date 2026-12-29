"use client";

import { useState } from "react";
import type { Tr } from "./i18n";
import { type Grad, INK } from "./model";
import { dotsPath, eyePath, type Qr, QR_KINDS, QR_MAX, type QrDots, type QrEyes, type QrKind, type QrSec, type QrStyle, qrReadable, qrSvg, qrText, qrUrl } from "./qr";
import { chip, chipOn, ColorRow, focus, GradientControls, Icon, ICONS, input, primary, secondary, Seg, Switch } from "./ui";

/* Generador de códigos QR con vista previa. Con un QR seleccionado (initial) se modifica ese; si no, se añade uno nuevo.
   Va sin <form>: la sección ya está dentro de uno. */
const FIELDS: Record<QrKind, { name: string; label: string; ph: string; type: string; bad: string }> = {
  link: { name: "Link", label: "Indirizzo web", ph: "www.esempio.com", type: "url", bad: "Controlla l'indirizzo: per esempio www.esempio.com" },
  wifi: { name: "Wi-Fi", label: "Nome della rete", ph: "", type: "text", bad: "" },
  phone: { name: "Telefono", label: "Numero di telefono", ph: "+34 600 000 000", type: "tel", bad: "Controlla il numero di telefono." },
  email: { name: "E-mail", label: "Indirizzo e-mail", ph: "ciao@esempio.com", type: "email", bad: "Controlla l'indirizzo e-mail." },
  text: { name: "Testo", label: "Testo", ph: "", type: "text", bad: "" },
};

const DOTS: [QrDots, string][] = [["square", "Quadrati"], ["rounded", "Smussati"], ["dots", "Punti"], ["lines", "Linee"]];
const EYES: [QrEyes, string][] = [["square", "Quadrati"], ["rounded", "Smussati"], ["circle", "Cerchi"]];
const SAMPLE = ["1101", "1011", "0110", "1101"];
const styleOf = ({ color, grad, dots, eyes, eye, eyeGrad, bg, bgGrad }: QrStyle): QrStyle => ({ color, grad, dots, eyes, eye, eyeGrad, bg, bgGrad });

// Al activar un degradado se propone un color final con el que el código se sigue leyendo
const start = (before: Grad | undefined, g: Grad | undefined, from: string, [a, b]: [string, string]) => (g && !before ? { ...g, to: from.toLowerCase() === a ? b : a } : g);

function Shapes<T extends string>({ label, options, value, onChange, draw, tr }: { label: string; options: [T, string][]; value: T; onChange: (v: T) => void; draw: (v: T) => React.ReactNode; tr: Tr }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-4 gap-2">
      {options.map(([v, name]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} aria-label={tr(name)} title={tr(name)} onClick={() => onChange(v)}
          className={`glow glow-soft grid aspect-square place-items-center rounded-lg ring-1 transition ${focus} ${value === v ? "bg-mare/15 ring-2 ring-mare" : "ring-laguna hover:bg-laguna/25"}`}>
          {draw(v)}
        </button>
      ))}
    </div>
  );
}

export function QrMaker({ initial, tr, onSave, onNew }: { initial?: Qr; tr: Tr; onSave: (q: Qr, src: string, live?: boolean) => void; onNew: () => void }) {
  const [kind, setKind] = useState<QrKind>(initial?.kind ?? "link");
  const [values, setValues] = useState<Partial<Record<QrKind, string>>>(initial ? { [initial.kind]: initial.value } : {});
  const [pass, setPass] = useState(initial?.pass ?? "");
  const [sec, setSec] = useState<QrSec>(initial?.kind === "wifi" ? (initial.sec ?? (initial.pass ? "wpa" : "open")) : "wpa");
  const [hidden, setHidden] = useState(!!initial?.hidden);
  const [draft, setDraft] = useState<QrStyle>({ color: INK });
  const [part, setPart] = useState<"dots" | "eyes" | "bg">("dots");
  const look = initial ? styleOf(initial) : draft; // con un código elegido, el estilo es el suyo y se cambia al momento
  const [left, setLeft] = useState(false); // ya se salió del campo: antes no se avisa de un dato a medio escribir
  const f = FIELDS[kind];
  const value = values[kind] ?? "";
  const q: Qr = { ...look, kind, value, ...(kind === "wifi" ? { sec, ...(sec !== "open" ? { pass } : {}), ...(hidden ? { hidden } : {}) } : {}) };
  const noPass = kind === "wifi" && sec !== "open" && !pass.trim();
  const svg = noPass ? null : qrSvg(q);
  const restyle = (p: Partial<QrStyle>) => {
    if (!initial) return setDraft({ ...draft, ...p });
    const next = { ...initial, ...p }; // solo el estilo: lo que se esté escribiendo espera a «Aggiorna»
    const s = qrSvg(next);
    if (s) onSave(next, qrUrl(s), true);
  };
  const weak = kind === "wifi" && sec === "wpa" && pass.length > 0 && pass.length < 8;
  const error = !value.trim() ? "" : qrText(q).length > QR_MAX ? "È troppo lungo per un codice QR facile da leggere." : !svg && left ? f.bad : "";
  const save = () => svg && onSave(q, qrUrl(svg));
  const enter = (e: React.KeyboardEvent) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    save();
  };
  return (
    <div className="space-y-4">
      <div role="radiogroup" aria-label={tr("Tipo di codice")} className="flex flex-wrap gap-1.5">
        {QR_KINDS.map((k) => (
          <button key={k} type="button" role="radio" aria-checked={kind === k} className={kind === k ? chipOn : chip} onClick={() => { setKind(k); setLeft(false); }}>{tr(FIELDS[k].name)}</button>
        ))}
      </div>
      <label className="block space-y-1 text-sm font-semibold">
        <span>{tr(f.label)}</span>
        {kind === "text"
          ? <textarea className={`${input} block h-24 resize-none font-normal`} value={value} maxLength={QR_MAX} onChange={(e) => setValues({ ...values, text: e.target.value })} />
          : <input className={`${input} font-normal`} type={f.type} autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" placeholder={tr(f.ph)} value={value} aria-invalid={!!error}
              onChange={(e) => setValues({ ...values, [kind]: e.target.value })} onBlur={() => setLeft(true)} onKeyDown={enter} />}
      </label>
      {kind === "wifi" && (
        <div className="space-y-1">
          <p className="text-sm font-semibold">{tr("Sicurezza")}</p>
          <Seg<QrSec> label={tr("Sicurezza")} value={sec} onChange={setSec} options={[["wpa", "WPA"], ["wep", "WEP"], ["open", tr("Aperta")]]} />
          <p className="text-xs text-ink/60">{tr("WPA vale anche per WPA2 e WPA3. Se la rete chiede camera, nome o codice in una pagina web, scegli «Aperta»: il telefono si collega e apre quella pagina.")}</p>
        </div>
      )}
      {kind === "wifi" && sec !== "open" && (
        <label className="block space-y-1 text-sm font-semibold">
          <span>{tr("Password")}</span>
          <input className={`${input} font-normal`} type="text" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" value={pass} onChange={(e) => setPass(e.target.value)} onKeyDown={enter} />
          <span className="block text-xs font-normal text-ink/60">{tr("Nome e password devono essere identici a quelli del router, maiuscole e spazi compresi.")}</span>
        </label>
      )}
      {error && <p role="alert" className="text-sm text-red-600">{tr(error)}</p>}
      {weak && <p role="status" className="text-sm text-ink/70">{tr("Le password Wi-Fi hanno almeno 8 caratteri: controlla che sia completa.")}</p>}
      {kind === "wifi" && <Switch checked={hidden} onChange={setHidden}>{tr("Rete nascosta (non appare nell'elenco)")}</Switch>}
      <div className="mx-auto grid aspect-square w-40 place-items-center overflow-hidden rounded-lg bg-white ring-1 ring-laguna">
        {svg
          // eslint-disable-next-line @next/next/no-img-element -- SVG propio generado aquí
          ? <img src={qrUrl(svg)} alt={tr("Anteprima del codice QR")} className="size-full" />
          : <p className="px-4 text-center text-xs text-[#5b6b75]">{tr(noPass && value.trim() ? "Scrivi la password" : "Qui vedrai il codice")}</p>}
      </div>
      <div className="space-y-3">
        <p className="text-sm font-semibold">{tr("Stile")}</p>
        <Seg label={tr("Stile")} value={part} onChange={setPart} options={[["dots", tr("Punti")], ["eyes", tr("Angoli")], ["bg", tr("Sfondo")]] as const} />
        {part === "dots" && (
          <>
            <Shapes label={tr("Forma dei punti")} options={DOTS} value={look.dots ?? "square"} onChange={(dots) => restyle({ dots })} tr={tr}
              draw={(v) => <svg viewBox="0 0 4 4" className="size-8" aria-hidden><path fill="currentColor" d={dotsPath((x, y) => SAMPLE[y][x] === "1", 4, 0, v)} /></svg>} />
            <ColorRow value={look.color} onChange={(color) => restyle({ color })} tr={tr} label={tr("Colore dei punti")} />
            <GradientControls opaque fill={look.color} grad={look.grad} onChange={(g) => restyle({ grad: start(look.grad, g, look.color, ["#13398f", "#8b1a4a"]) })} tr={tr} />
          </>
        )}
        {part === "eyes" && (
          <>
            <Shapes label={tr("Forma degli angoli")} options={EYES} value={look.eyes ?? "square"} onChange={(eyes) => restyle({ eyes })} tr={tr}
              draw={(v) => <svg viewBox="0 0 7 7" className="size-8" aria-hidden><path fill="currentColor" fillRule="evenodd" d={eyePath(0, 0, v)} /></svg>} />
            <Switch checked={!look.eye} onChange={(same) => restyle(same ? { eye: undefined, eyeGrad: undefined } : { eye: look.color, eyeGrad: look.grad })}>{tr("Stesso colore dei punti")}</Switch>
            {look.eye && (
              <>
                <ColorRow value={look.eye} onChange={(eye) => restyle({ eye })} tr={tr} label={tr("Colore degli angoli")} />
                <GradientControls opaque fill={look.eye} grad={look.eyeGrad} onChange={(g) => restyle({ eyeGrad: start(look.eyeGrad, g, look.eye!, ["#13398f", "#8b1a4a"]) })} tr={tr} />
              </>
            )}
          </>
        )}
        {part === "bg" && (
          <>
            <ColorRow value={look.bg ?? "#ffffff"} onChange={(bg) => restyle({ bg })} tr={tr} label={tr("Colore dello sfondo")} />
            <GradientControls opaque fill={look.bg ?? "#ffffff"} grad={look.bgGrad} onChange={(g) => restyle({ bgGrad: start(look.bgGrad, g, look.bg ?? "#ffffff", ["#d6e8ff", "#ffe9cf"]) })} tr={tr} />
          </>
        )}
        {!qrReadable(look) && <p role="alert" className="text-sm text-red-600">{tr("Poco contrasto: i telefoni potrebbero non leggerlo. Usa colori scuri su uno sfondo chiaro.")}</p>}
      </div>
      <button type="button" className={`${primary} w-full disabled:opacity-50`} disabled={!svg} onClick={save}>
        <Icon d={initial ? "M5 12l5 5L20 7" : ICONS.plus} className="size-[18px]" />
        {tr(initial ? "Aggiorna il codice" : "Aggiungi al foglio")}
      </button>
      {initial && <button type="button" className={`${secondary} w-full justify-center`} onClick={onNew}>{tr("Crea un altro codice")}</button>}
      <p className="text-xs text-ink/60">{tr("Stampalo di almeno 2,5 cm e provalo con il telefono prima di stampare tutte le copie.")}</p>
    </div>
  );
}
