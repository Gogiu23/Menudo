"use client";

import { useState } from "react";
import { ColorButton } from "./ColorPicker";
import type { Tr } from "./i18n";
import { INK } from "./model";
import { type Qr, QR_KINDS, QR_MAX, type QrKind, qrReadable, qrSvg, qrText, qrUrl } from "./qr";
import { chip, chipOn, Icon, ICONS, input, primary, secondary } from "./ui";

/* Generador de códigos QR con vista previa. Con un QR seleccionado (initial) se modifica ese; si no, se añade uno nuevo.
   Va sin <form>: la sección ya está dentro de uno. */
const FIELDS: Record<QrKind, { name: string; label: string; ph: string; type: string; bad: string }> = {
  link: { name: "Link", label: "Indirizzo web", ph: "www.esempio.com", type: "url", bad: "Controlla l'indirizzo: per esempio www.esempio.com" },
  wifi: { name: "Wi-Fi", label: "Nome della rete", ph: "", type: "text", bad: "" },
  phone: { name: "Telefono", label: "Numero di telefono", ph: "+34 600 000 000", type: "tel", bad: "Controlla il numero di telefono." },
  email: { name: "E-mail", label: "Indirizzo e-mail", ph: "ciao@esempio.com", type: "email", bad: "Controlla l'indirizzo e-mail." },
  text: { name: "Testo", label: "Testo", ph: "", type: "text", bad: "" },
};

export function QrMaker({ initial, tr, onSave, onNew }: { initial?: Qr; tr: Tr; onSave: (q: Qr, src: string) => void; onNew: () => void }) {
  const [kind, setKind] = useState<QrKind>(initial?.kind ?? "link");
  const [values, setValues] = useState<Partial<Record<QrKind, string>>>(initial ? { [initial.kind]: initial.value } : {});
  const [pass, setPass] = useState(initial?.pass ?? "");
  const [color, setColor] = useState(initial?.color ?? INK);
  const [left, setLeft] = useState(false); // ya se salió del campo: antes no se avisa de un dato a medio escribir
  const f = FIELDS[kind];
  const value = values[kind] ?? "";
  const q: Qr = { kind, value, color, ...(kind === "wifi" && pass ? { pass } : {}) };
  const svg = qrSvg(q);
  const weak = kind === "wifi" && pass.length > 0 && pass.length < 8;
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
        <label className="block space-y-1 text-sm font-semibold">
          <span>{tr("Password")}</span>
          <input className={`${input} font-normal`} type="text" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" value={pass} onChange={(e) => setPass(e.target.value)} onKeyDown={enter} />
          <span className="block text-xs font-normal text-ink/60">{tr("Uguale a quella del router, maiuscole comprese. Vuota se la rete è aperta.")}</span>
        </label>
      )}
      {error && <p role="alert" className="text-sm text-red-600">{tr(error)}</p>}
      {weak && <p role="status" className="text-sm text-ink/70">{tr("Le password Wi-Fi hanno almeno 8 caratteri: controlla che sia completa.")}</p>}
      <div className="flex items-center justify-between gap-3 text-sm font-semibold">
        <span>{tr("Colore")}</span>
        <ColorButton value={color} onChange={setColor} tr={tr} label={tr("Colore")} className="glow h-9 w-14 rounded-lg ring-1 ring-ink/20" style={{ background: color }} />
      </div>
      {!qrReadable(color) && <p role="alert" className="text-sm text-red-600">{tr("Colore troppo chiaro: i telefoni potrebbero non leggerlo. Scegline uno più scuro.")}</p>}
      <div className="mx-auto grid aspect-square w-40 place-items-center overflow-hidden rounded-lg bg-white ring-1 ring-laguna">
        {svg
          // eslint-disable-next-line @next/next/no-img-element -- SVG propio generado aquí
          ? <img src={qrUrl(svg)} alt={tr("Anteprima del codice QR")} className="size-full" />
          : <p className="px-4 text-center text-xs text-[#5b6b75]">{tr("Qui vedrai il codice")}</p>}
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
