"use client";
/* Notas del proyecto y comentarios para el desarrollador: botón flotante abajo a la derecha (solo sin nada
   seleccionado) que abre un panel con dos pestañas. Las notas se guardan con el proyecto (las pone el editor en
   su estado y en el archivo); los comentarios se envían por correo con /api/contact (el destinatario no llega
   al navegador). */

import { useEffect, useRef, useState } from "react";
import type { Tr } from "./i18n";
import { focus } from "./ui";

export type Note = { id: string; title: string; text: string; at: number };

// Normaliza lo que venga del almacenamiento (proyectos antiguos no traen notas)
export const okNotes = (v: unknown): Note[] =>
  Array.isArray(v)
    ? v.filter((n): n is Note => !!n && typeof n.id === "string" && typeof n.title === "string" && typeof n.text === "string").map((n) => ({ ...n, at: typeof n.at === "number" ? n.at : 0 })).slice(0, 200)
    : [];

const field = `w-full rounded-lg border border-transparent bg-laguna/20 px-3 py-2 text-sm placeholder:text-ink/45 hover:bg-laguna/30 focus:border-mare focus:bg-surface focus:outline-none`;
const btn = `inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold ${focus}`;
const newId = () => Math.random().toString(36).slice(2, 10);

function NoteIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 4h10l4 4v12H5z" /><path d="M15 4v4h4M8.5 12h7M8.5 15.5h5" />
    </svg>
  );
}

export function NotesDock({ notes, onChange, tr, lang, className = "" }: { notes: Note[]; onChange: (n: Note[]) => void; tr: Tr; lang: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"notes" | "dev">("notes");
  const [edit, setEdit] = useState<Note | null>(null); // nota abierta (nueva o existente), aún sin guardar
  const boxRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  // Comentario al desarrollador
  const [msg, setMsg] = useState("");
  const [mail, setMail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error" | "limit">("idle");

  // Esc cierra (primero la nota abierta, luego el panel)
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector("dialog[open]")) return;
      e.stopPropagation();
      setOpen(false);
      btnRef.current?.focus();
    };
    document.addEventListener("keydown", key, true);
    return () => document.removeEventListener("keydown", key, true);
  }, [open]);

  const date = (t: number) => (t ? new Date(t).toLocaleDateString(lang === "es" ? "es-ES" : "it-IT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
  const save = () => {
    if (!edit) return;
    const n = { ...edit, title: edit.title.trim() || tr("Nota senza titolo"), at: Date.now() };
    onChange(notes.some((x) => x.id === n.id) ? notes.map((x) => (x.id === n.id ? n : x)) : [n, ...notes]);
    setEdit(null);
  };
  const remove = (id: string) => {
    onChange(notes.filter((x) => x.id !== id));
    setEdit(null);
  };
  const [code, setCode] = useState(""); // motivo del fallo, para poder decirlo
  const send = async () => {
    if (msg.trim().length < 5) return;
    setState("sending");
    try {
      const r = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: "editor", email: mail.trim(), message: msg.trim(), page: location.pathname }),
      });
      if (r.ok) {
        setState("sent");
        setMsg("");
      } else {
        const d = await r.json().catch(() => null);
        setCode(typeof d?.error === "string" ? d.error : String(r.status));
        setState(r.status === 429 ? "limit" : "error");
      }
    } catch {
      setCode("offline");
      setState("error");
    }
  };
  const mailOk = !mail.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail.trim());

  return (
    <div className={`pointer-events-none fixed z-40 flex flex-col items-end gap-3 ${className}`}>
      {open && (
        <div ref={boxRef} role="dialog" aria-label={tr("Note e commenti")}
          className="pointer-events-auto flex max-h-[min(560px,calc(100dvh-180px))] w-[min(340px,calc(100vw-32px))] flex-col overflow-hidden rounded-2xl border border-laguna/60 bg-surface text-ink shadow-[0_22px_50px_-14px_rgb(14_26_43/0.5)]">
          <div className="flex items-center gap-2 border-b border-laguna/50 p-2">
            <div role="tablist" aria-label={tr("Note e commenti")} className="flex flex-1 rounded-lg bg-laguna/25 p-0.5">
              {([["notes", tr("Note")], ["dev", tr("Allo sviluppatore")]] as const).map(([k, t]) => (
                <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)}
                  className={`h-8 flex-1 rounded-md px-2 text-[13px] font-semibold ${focus} ${tab === k ? "bg-surface shadow-sm" : "text-ink/70 hover:text-ink"}`}>{t}</button>
              ))}
            </div>
            <button type="button" aria-label={tr("Chiudi")} className={`grid size-8 place-items-center rounded-lg text-ink/60 hover:bg-laguna/30 hover:text-ink ${focus}`} onClick={() => setOpen(false)}>
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>

          {tab === "notes" && !edit && (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 overflow-y-auto p-2">
                {notes.length === 0 ? (
                  <p className="px-3 py-8 text-center text-sm text-ink/60">{tr("Nessuna nota. Scrivi idee, cose da fare o promemoria per questo progetto.")}</p>
                ) : (
                  <ul className="space-y-1">
                    {notes.map((n) => (
                      <li key={n.id}>
                        <button type="button" onClick={() => setEdit(n)} className={`w-full rounded-xl px-3 py-2.5 text-left hover:bg-laguna/25 ${focus}`}>
                          <span className="flex items-baseline gap-2">
                            <span className="min-w-0 flex-1 truncate text-sm font-semibold">{n.title}</span>
                            <span className="shrink-0 text-[11px] text-ink/50">{date(n.at)}</span>
                          </span>
                          {n.text && <span className="mt-0.5 line-clamp-2 block text-[13px] text-ink/70">{n.text}</span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="border-t border-laguna/50 p-2">
                <button type="button" className={`${btn} w-full bg-brand text-white hover:brightness-110`} onClick={() => setEdit({ id: newId(), title: "", text: "", at: 0 })}>
                  <span aria-hidden className="text-base leading-none">+</span>{tr("Nuova nota")}
                </button>
              </div>
            </div>
          )}

          {tab === "notes" && edit && (
            <form className="flex min-h-0 flex-1 flex-col gap-2 p-3" onSubmit={(e) => { e.preventDefault(); save(); }}>
              <input autoFocus aria-label={tr("Titolo")} placeholder={tr("Titolo")} maxLength={80} value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} className={`${field} font-semibold`} />
              <textarea aria-label={tr("Nota")} placeholder={tr("Scrivi qui la nota…")} maxLength={5000} value={edit.text} onChange={(e) => setEdit({ ...edit, text: e.target.value })}
                onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); } }}
                className={`${field} min-h-40 flex-1 resize-none leading-relaxed`} />
              <div className="flex items-center gap-2">
                <button type="button" className={`${btn} text-ink/70 hover:bg-laguna/30`} onClick={() => setEdit(null)}>{tr("Indietro")}</button>
                {notes.some((x) => x.id === edit.id) && (
                  <button type="button" className={`${btn} text-red-600 hover:bg-red-500/10`} onClick={() => remove(edit.id)}>{tr("Elimina")}</button>
                )}
                <button type="submit" className={`${btn} ml-auto bg-brand text-white hover:brightness-110`} disabled={!edit.title.trim() && !edit.text.trim()}>{tr("Salva nota")}</button>
              </div>
            </form>
          )}

          {tab === "dev" && (
            <form className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
              <p className="text-[13px] text-ink/70">{tr("Un errore, un'idea, qualcosa che manca? Il messaggio arriva direttamente allo sviluppatore.")}</p>
              <textarea aria-label={tr("Messaggio")} placeholder={tr("Scrivi il tuo commento…")} maxLength={5000} value={msg}
                onChange={(e) => { setMsg(e.target.value); if (state !== "sending") setState("idle"); }}
                className={`${field} min-h-36 resize-none leading-relaxed`} />
              <input type="email" aria-label={tr("La tua email (facoltativa)")} placeholder={tr("La tua email (facoltativa, per risponderti)")} maxLength={200} value={mail}
                onChange={(e) => setMail(e.target.value)} className={field} aria-invalid={!mailOk} />
              {state === "sent" && <p role="status" className="text-[13px] font-semibold text-emerald-600">{tr("Grazie! Messaggio inviato.")}</p>}
              {state === "error" && <p role="alert" className="text-[13px] font-semibold text-red-600">{tr("Non è stato possibile inviarlo. Riprova più tardi.")} <span className="font-normal">({tr("codice")}: {code})</span></p>}
              {state === "limit" && <p role="alert" className="text-[13px] font-semibold text-red-600">{tr("Troppi messaggi in poco tempo: riprova tra un po'.")}</p>}
              <button type="submit" className={`${btn} bg-brand text-white hover:brightness-110 disabled:opacity-50`} disabled={msg.trim().length < 5 || !mailOk || state === "sending"}>
                {state === "sending" ? tr("Invio…") : tr("Invia")}
              </button>
            </form>
          )}
        </div>
      )}
      <button ref={btnRef} type="button" aria-expanded={open} aria-label={tr("Note e commenti")} title={tr("Note e commenti")} onClick={() => setOpen((o) => !o)}
        className={`glow glow-soft pointer-events-auto relative grid size-12 place-items-center rounded-full bg-surface text-ink shadow-[0_10px_28px_-8px_rgb(14_26_43/0.5)] ring-1 ring-laguna/60 lift ${focus} ${open ? "ring-2 ring-mare" : ""}`}>
        <NoteIcon className="size-[22px]" />
        {notes.length > 0 && (
          <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[11px] font-bold text-white">{notes.length}</span>
        )}
      </button>
    </div>
  );
}
