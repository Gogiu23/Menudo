"use client";

/* Página principal: acceso, archivo de proyectos del editor avanzado (/canvas) y, mientras queden, los menús hechos con el
   editor anterior (ya retirado), que se pueden pasar al editor avanzado. */
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { askConfirm } from "./confirmDialog";
import { FreeSvg } from "./canvas/FreeSvg";
import { designs, type Design } from "./canvas/archive";
import { PAPERS as FREE_PAPERS, type El, type Grad, type Paper as FreePaper } from "./canvas/model";
import { LangCtx, T, useT, type Lang } from "./i18n";

const LANG_KEY = "menudo:lang";
const THEME_KEY = "menudo:theme";
const MENU_KEY = "menudo:menu"; // carta del editor anterior (la lee el editor avanzado al importarla)
const CURRENT_KEY = "menudo:current";

function loadLang(): Lang {
  try {
    const l = localStorage.getItem(LANG_KEY);
    if (l === "it" || l === "es") return l;
  } catch {}
  return navigator.language.startsWith("es") ? "es" : "it";
}

// Campo de formulario con su etiqueta
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold">{label}</span>
      {children}
    </label>
  );
}


/* ---------- Menús del editor anterior: su archivo (IndexedDB «menudo»), que caduca solo a los 30 días ---------- */

type LegacyMenu = Record<string, unknown> & { name?: string; subtitle?: string; sections?: { title?: string }[] };
type Saved = { id: string; savedAt: number; menu: LegacyMenu };
const TTL = 30 * 24 * 60 * 60 * 1000;

function idb<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("menudo", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("archive", { keyPath: "id" });
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const req = fn(open.result.transaction("archive", mode).objectStore("archive"));
      req.onsuccess = () => resolve(req.result as T);
      req.onerror = () => reject(req.error);
    };
  });
}
const legacy = {
  // Los de los últimos 30 días (más recientes primero); los caducados se borran
  async list(): Promise<Saved[]> {
    const all = await idb<Saved[]>("readonly", (s) => s.getAll());
    const expired = all.filter((a) => Date.now() - a.savedAt > TTL);
    await Promise.all(expired.map((a) => idb("readwrite", (s) => s.delete(a.id))));
    return all.filter((a) => !expired.includes(a) && a.menu && typeof a.menu === "object").sort((a, b) => b.savedAt - a.savedAt);
  },
  remove: (id: string) => idb("readwrite", (s) => s.delete(id)),
};

const fmtDate = (t: number, locale: string) => new Date(t).toLocaleDateString(locale, { day: "numeric", month: "long" });
const fmtTime = (t: number, locale: string) => new Date(t).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });


// Documento en curso del editor libre (su guardado automático), para la página principal
const CANVAS_KEY = "menudo:canvas:v1";
type CanvasDoc = { paper: FreePaper; pages: El[][]; bg?: string; bgGrad?: Grad; title?: string }; // title: el que se pone en la cabecera del editor avanzado
function readCanvasDoc(): CanvasDoc | null {
  try {
    const d = JSON.parse(localStorage.getItem(CANVAS_KEY) ?? "null");
    return d && d.paper in FREE_PAPERS && Array.isArray(d.pages) && d.pages.length && d.pages.every(Array.isArray) ? d : null;
  } catch {
    return null;
  }
}

// Proyectos de un editor: desplegable (abierto al empezar) con la vista previa de los 5 primeros y «Ver todos»
const PREVIEW = 5;
const SHADOW = "shadow-[0_2px_6px_rgb(14_26_43/0.1),0_22px_48px_-12px_rgb(14_26_43/0.38)] ring-1 ring-laguna/50";
function ProjectGroup({ id, title, intro, action, items, empty }: { id: string; title: string; intro: string; action: React.ReactNode; items: React.ReactNode[]; empty: string }) {
  const t = useT();
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, PREVIEW);
  return (
    <details open className={`group overflow-hidden rounded-2xl bg-surface ${SHADOW}`}>
      <summary className={`flex cursor-pointer list-none items-center justify-between gap-3 bg-brand px-4 pt-4 pb-3.5 text-white [&::-webkit-details-marker]:hidden ${focus}`}>
        <span>
          <h2 id={id} className="font-display text-xl leading-tight font-bold">
            {title} <span className="ml-1 rounded-full bg-white/20 px-2 py-0.5 align-middle text-xs font-semibold tabular-nums">{items.length}</span>
          </h2>
          <span className="mt-1 block text-xs text-white/85">{intro}</span>
        </span>
        <Icon d="M6 9l6 6 6-6" className="size-5 shrink-0 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" />
      </summary>
      <div className="space-y-3 p-3 md:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {action}
          {items.length > PREVIEW && (
            <button type="button" className={`rounded-lg px-3 py-2 text-sm font-semibold text-mare hover:bg-laguna/25 ${focus}`} onClick={() => setAll((a) => !a)}>
              {all ? t.showLess : t.seeAll(items.length)}
            </button>
          )}
        </div>
        {items.length ? <ul aria-labelledby={id} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{shown}</ul> : <p className="rounded-lg p-4 text-ink/70">{empty}</p>}
      </div>
    </details>
  );
}

// Tarjeta de un diseño del editor libre: la tarjeta entera abre el diseño en el lienzo
function FreeCard({ doc, title, note, href, label, badge, onDelete, deleteLabel }: { doc: CanvasDoc; title: string; note: string; href: string; label: string; badge?: string; onDelete?: () => void; deleteLabel?: string }) {
  const t = useT();
  return (
    <li className="lift relative flex gap-4 rounded-lg bg-surface p-3 shadow-sm ring-1 ring-laguna/60 hover:ring-mare/60 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-ink">
      <Link href={href} aria-label={label} className="shrink-0 rounded-sm outline-none before:absolute before:inset-0 before:rounded-lg">
        <span className="block overflow-hidden rounded-sm bg-white shadow ring-1 ring-ink/10" style={{ width: "25.2mm", aspectRatio: `${FREE_PAPERS[doc.paper].w} / ${FREE_PAPERS[doc.paper].h}` }}>
          <FreeSvg page={doc.pages[0]} paper={doc.paper} bg={doc.bg ?? "#ffffff"} bgGrad={doc.bgGrad} />
        </span>
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        {badge && <span className="mb-1 w-fit rounded-full bg-mare/25 px-2 text-xs font-semibold">{badge}</span>}
        <p className="truncate font-display text-lg leading-tight font-semibold">{title}</p>
        <p className="mt-2 text-sm text-ink/70">{note}</p>
        <p className="text-sm text-ink/70">{t.freePages(doc.pages.length)}</p>
        {onDelete && (
          // relative z-10: por encima del enlace que cubre toda la tarjeta
          <div className="relative z-10 mt-auto flex items-center gap-1 self-start pt-3">
            <button className={iconBtn} aria-label={deleteLabel} title={deleteLabel} onClick={onDelete}>
              <Icon d={ICONS.trash} />
            </button>
          </div>
        )}
      </div>
    </li>
  );
}
/* ---------- Interfaz del editor ---------- */

const ICONS = {
  up: "M6 15l6-6 6 6",
  down: "M6 9l6 6 6-6",
  text: "M5 7V4h14v3M12 4v16M9 20h6",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  print: "M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z",
  image: "M4 5h16v14H4zM4 15l4-4 4 4 3-3 5 5M15 9.5a.5.5 0 1 0 0-1",
  edit: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  archive: "M3 4h18v4H3zM5 8v12h14V8M10 12h4",
  canvas: "M3 4h18v16H3zM3 9h18M9 9v11",
  paper: "M6 3h9l4 4v14H6zM14 3v5h5",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5",
  share: "M12 3v12M8 7l4-4 4 4M7 11H5v10h14V11h-2",
  close: "M6 6l12 12M18 6L6 18",
  pin: "M12 17v5M9 3h6l-1 7 4 4H6l4-4-1-7z",
  sun: "M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  moon: "M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z",
  logout: "M9 4H5v16h4M14 8l4 4-4 4M18 12H8",
  reset: "M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4",
  zoomIn: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5M8 11h6M11 8v6",
  zoomOut: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5M8 11h6",
  alignLeft: "M4 6h16M4 10h10M4 14h16M4 18h10",
  alignCenter: "M4 6h16M7 10h10M4 14h16M7 18h10",
  alignRight: "M4 6h16M10 10h10M4 14h16M10 18h10",
  // Secciones del panel lateral
  venue: "M3 10l2-6h14l2 6M4 10v10h16V10M3 10h18M9 20v-6h6v6",
  cover: "M6 3h12v18H6zM9 8h6",
  dishes: "M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 2-2 6 0 8v10",
  contacts: "M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2",
  table: "M5 9h14M5 15h14M10 4L8 20M16 4l-2 16",
  design: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  style: "M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.5 0-1.2-1-1.5-1-2.5s.8-1.5 2-1.5H17a4 4 0 0 0 4-4c0-4.7-4-8.5-9-8.5zM7.5 11.5h.01M10 7.5h.01M15 7.5h.01",
};

function Icon({ d, className = "size-5" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";
const input = `w-full rounded-lg border border-laguna bg-surface px-3 py-2.5 text-base placeholder:text-ink/40 md:py-2 md:text-[0.95em] focus:border-mare focus:outline-2 focus:outline-offset-0 focus:outline-mare/40`;
const primary = `inline-flex items-center justify-center gap-2 rounded-lg bg-brand px-5 py-2.5 font-semibold text-white lift hover:brightness-110 ${focus}`;
// relative: contiene el input sr-only (absolute) del botón de subir imagen
const secondary = `relative inline-flex cursor-pointer items-center gap-2 rounded-lg border border-mare bg-surface px-3 py-2 text-sm font-semibold lift hover:bg-laguna/25 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink`;
const iconBtn = `grid size-11 shrink-0 place-items-center rounded-lg text-ink/70 lift hover:bg-laguna/30 hover:text-ink disabled:pointer-events-none disabled:opacity-25 md:size-9 ${focus}`;

/* ---------- Acceso (modo desarrollador) ---------- */
// ponytail: cuentas solo en este navegador y el código de verificación se muestra en pantalla en vez de enviarse por email.
// Para producción: cuentas en servidor (base de datos + envío de email) y sesión con cookie.
type Account = { hash: string; code: string | null }; // code null = email verificado
const USERS_KEY = "menudo:users";
const SESSION_KEY = "menudo:session";

function loadAccounts(): Record<string, Account> {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY) ?? "{}");
  } catch {
    return {};
  }
}

function loadSession() {
  try {
    return localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

async function hashPassword(email: string, pw: string) {
  // crypto.subtle no existe en http (p. ej. iPhone en la red local): en ese caso, sin hash (solo desarrollo)
  if (!crypto.subtle) return pw;
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${email}\n${pw}`));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

// «Contactar»: <dialog> nativo (foco atrapado, Esc, fondo inerte) que entra y sale animado (.dialog en globals.css).
// El correo lo envía /api/contact: el destinatario no aparece en la página
function ContactDialog({ open, onClose, email }: { open: boolean; onClose: () => void; email: string }) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error" | "limit">("idle");
  useEffect(() => {
    const d = ref.current!;
    if (open && !d.open) {
      setState("idle");
      d.showModal();
    } else if (!open && d.open) d.close();
  }, [open]);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setState("sending");
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const r = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      setState(r.ok ? "sent" : r.status === 429 ? "limit" : "error");
    } catch {
      setState("error");
    }
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby="contact-title"
      onClose={onClose}
      // Clic en el fondo oscuro (fuera de la tarjeta): cerrar
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="dialog m-auto w-[min(28rem,calc(100%-2rem))] rounded-xl bg-surface p-0 text-ink shadow-[0_24px_60px_-12px_rgb(14_26_43/0.5)] ring-1 ring-laguna/60"
    >
      <div className="p-6">
        <div className="flex items-start gap-3">
          <h2 id="contact-title" className="flex-1 text-[20px] leading-tight font-semibold">
            {t.contactTitle}
          </h2>
          <button className={`${iconBtn} -mt-2 -mr-2`} aria-label={t.close} onClick={onClose}>
            <Icon d={ICONS.close} />
          </button>
        </div>
        {state === "sent" ? (
          <div className="mt-4 space-y-5">
            <p className="text-ink/80">{t.contactSent}</p>
            <button className={`${primary} w-full`} onClick={onClose}>
              {t.close}
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-2 space-y-4">
            <p className="text-sm text-ink/65">{t.contactIntro}</p>
            <Field label={t.contactName}>
              <input className={input} name="name" autoComplete="name" maxLength={100} />
            </Field>
            <Field label={t.email}>
              <input className={input} name="email" type="email" required autoComplete="email" defaultValue={email} maxLength={200} />
            </Field>
            <Field label={t.contactMessage}>
              <textarea className={`${input} min-h-32 resize-y`} name="message" required minLength={5} maxLength={5000} />
            </Field>
            {/* Trampa para bots: fuera de la vista y del teclado */}
            <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="pointer-events-none absolute size-px opacity-0" />
            {(state === "error" || state === "limit") && (
              <p role="alert" className="rounded-lg bg-sabbia px-3 py-2 text-sm font-semibold">
                {state === "limit" ? t.contactLimit : t.contactError}
              </p>
            )}
            <button className={`${primary} w-full`} disabled={state === "sending"}>
              {state === "sending" ? t.contactSending : t.contactSend}
            </button>
          </form>
        )}
      </div>
    </dialog>
  );
}

// Pie del archivo (pantalla de inicio): nombre, textos legales y contacto con el desarrollador
// Icono de usuario de la cabecera: abre un menú con el correo de la cuenta y «Salir»
function UserMenu({ email, onLogout }: { email: string; onLogout: () => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => () => setOpen(false), []); // al ocultarse la página (Activity), se cierra
  return (
    <div className="relative" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)} onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <button className={iconBtn} aria-label={t.account} aria-haspopup="menu" aria-expanded={open} title={email} onClick={() => setOpen((o) => !o)}>
        <Icon d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20a7.5 7.5 0 0 1 15 0" className="size-[18px]" />
      </button>
      {open && (
        <div role="menu" className="absolute top-full right-0 z-30 mt-2 w-60 rounded-xl bg-surface p-2 shadow-[0_18px_40px_-12px_rgb(14_26_43/0.45)] ring-1 ring-laguna/60">
          <p className="truncate px-3 py-2 text-sm text-ink/70">{email}</p>
          <button role="menuitem" className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold hover:bg-laguna/30 ${focus}`} onClick={onLogout}>
            <Icon d={ICONS.logout} className="size-4" />
            {t.logout}
          </button>
        </div>
      )}
    </div>
  );
}

function SiteFooter({ email, compact }: { email: string; compact?: boolean }) {
  const t = useT();
  const [contact, setContact] = useState(false);
  const link = `rounded text-ink/70 underline-offset-4 hover:text-ink hover:underline ${focus}`;
  return (
    <footer className={`mx-auto mt-auto w-full rounded-2xl bg-surface text-sm shadow-[0_2px_6px_rgb(14_26_43/0.1),0_22px_48px_-12px_rgb(14_26_43/0.38)] ring-1 ring-laguna/50 ${compact ? "max-w-6xl px-6 py-5" : "max-w-5xl p-6"}`}>
      <div className={`flex flex-wrap justify-between gap-x-8 ${compact ? "items-center gap-y-2" : "items-start gap-y-4"}`}>
        <div className={compact ? "flex items-center gap-3" : ""}>
          <Brand />
          <p className={compact ? "text-xs text-ink/60" : "mt-2 text-ink/60"}>{t.tagline}</p>
        </div>
        <nav aria-label={t.legal} className="flex flex-wrap gap-x-6 gap-y-2">
          <a className={link} href="/privacy">
            {t.privacy}
          </a>
          <a className={link} href="/terms">
            {t.terms}
          </a>
          <button className={link} onClick={() => setContact(true)}>
            {t.contact}
          </button>
        </nav>
        <ContactDialog open={contact} onClose={() => setContact(false)} email={email} />
      </div>
      <p className={compact ? "mt-1 text-xs text-ink/50" : "mt-6 text-xs text-ink/50"}>{t.rights(new Date().getFullYear())}</p>
    </footer>
  );
}

// Marca de la app: el icono (src/app/icon.svg) y el nombre
function Brand() {
  return (
    <p className="flex shrink-0 items-center gap-2 text-[17px] leading-none font-semibold tracking-tight">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/squema.svg" alt="Squema" className="size-7" />
      Menudo
    </p>
  );
}

function LangToggle({ lang, onChange }: { lang: Lang; onChange: (l: Lang) => void }) {
  const t = T[lang];
  return (
    <div role="group" aria-label={t.lang} className="flex shrink-0 gap-0.5 rounded-lg bg-laguna/30 p-0.5 text-xs">
      {(["it", "es"] as const).map((l) => (
        <button
          key={l}
          aria-pressed={lang === l}
          className={`rounded-md px-2 py-1 uppercase ${focus} ${lang === l ? "bg-surface font-semibold shadow-sm" : "text-ink/70"}`}
          onClick={() => onChange(l)}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

function Login({ onLogin, lang, onLang }: { onLogin: (email: string) => void; lang: Lang; onLang: (l: Lang) => void }) {
  const t = T[lang];
  const [mode, setMode] = useState<"login" | "signup" | "verify">("login");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<"" | "badLogin" | "accountExists" | "badCode">("");

  const save = (accounts: Record<string, Account>) => localStorage.setItem(USERS_KEY, JSON.stringify(accounts));
  const enter = (e: string) => {
    localStorage.setItem(SESSION_KEY, e);
    onLogin(e);
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError("");
    const e = email.trim().toLowerCase();
    const accounts = loadAccounts();
    if (mode === "verify") {
      if (code.trim() !== accounts[e]?.code) return setError("badCode");
      save({ ...accounts, [e]: { ...accounts[e], code: null } });
      return enter(e);
    }
    const hash = await hashPassword(e, pw);
    if (mode === "signup") {
      if (accounts[e]) return setError("accountExists");
      save({ ...accounts, [e]: { hash, code: String(100000 + Math.floor(Math.random() * 900000)) } });
      return setMode("verify");
    }
    if (accounts[e]?.hash !== hash) return setError("badLogin");
    if (accounts[e].code) return setMode("verify");
    enter(e);
  };

  const devCode = mode === "verify" ? loadAccounts()[email.trim().toLowerCase()]?.code : null;
  const title = { login: t.login, signup: t.signup, verify: t.verifyTitle }[mode];

  return (
    <LangCtx value={lang}>
      <div className="flex min-h-dvh flex-col canvas">
        <header className="bg-surface pt-[env(safe-area-inset-top)]">
          <div className="flex items-center justify-between border-b border-laguna/60 px-5 py-3">
            <Brand />
            <LangToggle lang={lang} onChange={onLang} />
          </div>
        </header>
        <main className="grid flex-1 place-items-center px-4 py-8">
          <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-xl bg-surface p-6 shadow-sm ring-1 ring-laguna/60">
            <h1 className="font-display text-[28px] leading-tight font-semibold">{title}</h1>
            {mode === "verify" ? (
              <>
                <p className="text-ink/70">{t.verifyIntro(email.trim())}</p>
                <p role="status" className="rounded-lg bg-sabbia px-3 py-2 text-sm font-semibold">
                  {t.devCode(devCode ?? "")}
                </p>
                <Field label={t.code}>
                  <input className={input} required inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" value={code} onChange={(e) => setCode(e.target.value)} />
                </Field>
              </>
            ) : (
              <>
                <Field label={t.email}>
                  <input className={input} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                </Field>
                <Field label={t.password}>
                  <input
                    className={input}
                    type="password"
                    required
                    minLength={mode === "signup" ? 8 : undefined}
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    value={pw}
                    onChange={(e) => setPw(e.target.value)}
                  />
                </Field>
                {mode === "signup" && <p className="-mt-2 text-sm text-ink/65">{t.passwordHint}</p>}
              </>
            )}
            {error && (
              <p role="alert" className="text-sm font-semibold text-red-700">
                {t[error]}
              </p>
            )}
            <button className={`${primary} w-full`}>{mode === "verify" ? t.verify : title}</button>
            <button
              type="button"
              className={`w-full rounded py-2 text-sm text-ink/70 underline underline-offset-2 hover:text-ink ${focus}`}
              onClick={() => {
                setError("");
                setMode(mode === "login" ? "signup" : "login");
              }}
            >
              {mode === "login" ? t.noAccount : t.haveAccount}
            </button>
          </form>
        </main>
      </div>
      <InstallPrompt />
    </LangCtx>
  );
}

/* ---------- Instalación como app (PWA) ---------- */

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const INSTALL_KEY = "menudo:install-dismissed";

// PWA: el service worker se registra en cuanto carga la app, y beforeinstallprompt (llega una sola vez y pronto,
// a menudo con la pantalla de acceso aún delante) se guarda aquí para que el aviso lo encuentre cuando se monte
let installEvent: InstallEvent | null = (window as Window & { __installEvent?: InstallEvent }).__installEvent ?? null;
const installSubs = new Set<() => void>();
const setInstallEvent = (e: InstallEvent | null) => {
  installEvent = e;
  installSubs.forEach((f) => f());
};
navigator.serviceWorker?.register("/sw.js").catch(() => {});
addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault(); // sustituimos el aviso del navegador por el nuestro
  setInstallEvent(e as InstallEvent);
});
addEventListener("appinstalled", () => setInstallEvent(null));
const onInstallEvent = (f: () => void) => {
  installSubs.add(f);
  return () => installSubs.delete(f);
};

// Cerrar el aviso lo calla 7 días (guarda la hora; el antiguo "1" cuenta como caducado)
function isDismissed() {
  try {
    return Date.now() - Number(localStorage.getItem(INSTALL_KEY)) < 7 * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

// Android/Chrome/Edge: botón que abre el instalador. iPhone: Safari no tiene API de instalación, así que explicamos los pasos.
function InstallPrompt() {
  const t = useT();
  const event = useSyncExternalStore(onInstallEvent, () => installEvent);
  const [hidden, setHidden] = useState(isDismissed);
  // Sin aviso del navegador (iPhone/iPad y Safari en Mac), la tarjeta explica cómo instalar a mano
  const [help, setHelp] = useState<"ios" | "mac" | null>(() => {
    const ua = navigator.userAgent;
    const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    if (standalone || isDismissed()) return null;
    if (/iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "ios";
    if (/Macintosh/.test(ua) && /Version\/(1[7-9]|[2-9]\d)[\d.]* Safari/.test(ua)) return "mac"; // Safari 17+: Añadir al Dock
    return null;
  });

  const dismiss = () => {
    try {
      localStorage.setItem(INSTALL_KEY, String(Date.now()));
    } catch {}
    setHidden(true);
    setHelp(null);
  };

  const install = async () => {
    if (!event) return;
    await event.prompt();
    await event.userChoice;
    setInstallEvent(null); // prompt() solo vale una vez
  };

  if ((!event || hidden) && !help) return null;
  return (
    <aside
      aria-label={t.install}
      className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-20 flex items-start gap-3 rounded-xl bg-surface p-4 shadow-[0_18px_40px_-12px_rgb(14_26_43/0.45)] ring-1 ring-laguna md:inset-x-auto md:right-6 md:bottom-6 md:w-96 print:hidden"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icon-192.png" alt="" className="size-12 shrink-0 rounded-lg" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{t.install}</p>
        {event ? (
          <>
            <p className="text-sm text-ink/70">{t.installHint}</p>
            <button className={`${primary} mt-3 py-2`} onClick={install}>
              {t.installBtn}
            </button>
          </>
        ) : help === "mac" ? (
          <p className="text-sm text-ink/70">{t.macHelp}</p>
        ) : (
          <p className="text-sm text-ink/70">
            {t.iosTap} <Icon d={ICONS.share} className="inline size-4 -translate-y-0.5" /> <b>{t.iosShare}</b>
            {t.iosThen}
          </p>
        )}
      </div>
      <button className={`${iconBtn} -mt-2 -mr-2`} aria-label={t.close} onClick={dismiss}>
        <Icon d={ICONS.close} />
      </button>
    </aside>
  );
}


/* ---------- Página principal ---------- */

export default function Home() {
  const router = useRouter();
  const [lang, setLang] = useState<Lang>(loadLang);
  const t = T[lang];
  const [user, setUser] = useState(loadSession);
  const [query, setQuery] = useState("");
  const [freeDoc, setFreeDoc] = useState(readCanvasDoc);
  const [freeSaved, setFreeSaved] = useState<Design[]>([]);
  const [old, setOld] = useState<Saved[]>([]);
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem(THEME_KEY) === "dark";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  // Next conserva esta página oculta al navegar (Activity) y al volver no se vuelve a montar; los efectos sí se repiten.
  // Así llega lo que cambió en el editor avanzado (su proyecto en curso, el archivo, el tema)
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      try {
        setDark(localStorage.getItem(THEME_KEY) === "dark");
      } catch {}
      setFreeDoc(readCanvasDoc());
      designs.list().then(setFreeSaved, () => {});
      legacy.list().then(setOld, () => {});
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const changeLang = (l: Lang) => {
    setLang(l);
    try {
      localStorage.setItem(LANG_KEY, l);
    } catch {}
  };
  // El tema nuevo se abre en círculo desde el botón (View Transitions); sin soporte o con animaciones reducidas, cambia sin más
  const toggleTheme = (e: React.MouseEvent<HTMLElement>) => {
    const next = !dark;
    try {
      localStorage.setItem(THEME_KEY, next ? "dark" : "light");
    } catch {}
    const apply = () => {
      flushSync(() => setDark(next));
      document.documentElement.dataset.theme = next ? "dark" : "light";
    };
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return apply();
    const b = e.currentTarget.getBoundingClientRect();
    const [x, y] = [b.left + b.width / 2, b.top + b.height / 2];
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(apply).ready.then(() =>
      document.documentElement.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 550, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" },
      ),
    );
  };

  // Proyectos del editor avanzado: el que está en curso (se vacía el lienzo) o uno guardado en su archivo
  const removeFreeCurrent = async () => {
    const name = freeDoc?.title?.trim() || t.inProgress;
    if (!(await askConfirm({ message: t.deleteAsk(name), confirmLabel: t.deleteBtn, danger: true }))) return;
    try {
      localStorage.removeItem(CANVAS_KEY);
    } catch {}
    setFreeDoc(null);
  };
  const removeFreeSaved = async (d: Design) => {
    if (!(await askConfirm({ message: t.deleteAsk(d.name), confirmLabel: t.deleteBtn, danger: true }))) return;
    await designs.remove(d.id).catch(() => {});
    setFreeSaved(await designs.list().catch(() => []));
  };
  // Menú del editor anterior → editor avanzado: se deja como carta (la que importa el editor avanzado) y se abre allí en un
  // proyecto nuevo (lo que había en curso se guarda antes en su archivo)
  const convertOld = (a: Saved) => {
    try {
      localStorage.setItem(MENU_KEY, JSON.stringify(a.menu));
      localStorage.setItem(CURRENT_KEY, a.id);
    } catch {
      return;
    }
    router.push("/canvas?new&import");
  };
  const removeOld = async (a: Saved) => {
    const name = a.menu.name?.trim() || t.untitled;
    if (!(await askConfirm({ message: t.deleteAsk(name), confirmLabel: t.deleteBtn, danger: true }))) return;
    await legacy.remove(a.id).catch(() => {});
    setOld(await legacy.list().catch(() => []));
  };

  if (!user) return <Login onLogin={setUser} lang={lang} onLang={changeLang} />;
  const logout = () => {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {}
    setUser(null);
  };

  const q = query.trim().toLowerCase();
  const oldFound = old.filter((a) => !q || [a.menu.name, a.menu.subtitle, ...(a.menu.sections ?? []).map((s) => s.title)].join(" ").toLowerCase().includes(q));

  return (
    <LangCtx value={lang}>
      <div className="flex min-h-dvh flex-col md:h-dvh">
        <header className="shrink-0 border-b border-laguna/60 bg-surface pt-[env(safe-area-inset-top)]">
          <div className="flex h-12 items-center gap-2 px-3 md:gap-3 md:px-4">
            <Brand />
            <span className="flex-1" />
            <button className={iconBtn} aria-label={dark ? t.lightTheme : t.darkTheme} title={dark ? t.lightTheme : t.darkTheme} onClick={toggleTheme}>
              <Icon d={dark ? ICONS.sun : ICONS.moon} className="size-[18px]" />
            </button>
            <LangToggle lang={lang} onChange={changeLang} />
            <UserMenu email={user} onLogout={logout} />
          </div>
        </header>

        <main data-scroll="archive" className="canvas canvas-drift flex flex-1 flex-col gap-4 px-4 py-4 md:overflow-auto md:px-8 md:py-5"
          // Como el lienzo del editor avanzado: colores suaves que se van alternando bajo los puntos (en oscuro, en tonos profundos)
          style={dark ? { backgroundColor: "#0b1322", backgroundImage: "radial-gradient(#2a3a58 1px, transparent 1px), linear-gradient(135deg, #10203d 0%, #0b1322 18%, #142a52 34%, #0b1322 46%, #2a1f4d 60%, #0b1322 72%, #0f3a36 84%, #3d2418 100%)", backgroundSize: "16px 16px, 400% 400%" } : { backgroundColor: "#ffffff", backgroundImage: "radial-gradient(#c5d3ea 1px, transparent 1px), linear-gradient(135deg, #d3e3ff 0%, #ffffff 18%, #d6e4ff 34%, #ffffff 46%, #e8defc 60%, #ffffff 72%, #d4f2e8 84%, #ffe3d1 100%)", backgroundSize: "16px 16px, 400% 400%" }}>
          <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 md:flex-row md:items-start">
            {/* Lateral suelto: el archivo y su buscador (se queda fijo al desplazar) */}
            <aside className="flex shrink-0 flex-col gap-4 rounded-2xl bg-surface p-5 shadow-[0_2px_6px_rgb(14_26_43/0.1),0_22px_48px_-12px_rgb(14_26_43/0.38)] ring-1 ring-laguna/50 md:sticky md:top-0 md:w-72">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/squema.svg" alt="Squema" className="size-12 rounded-[22%] shadow-md" />
              <div>
                <h1 className="font-display text-[26px] leading-tight font-bold">{t.archive}</h1>
                <p className="mt-1 text-sm text-ink/80">{t.projectsIntro}</p>
              </div>
              <label className="relative block">
                <span className="sr-only">{t.searchLabel}</span>
                <Icon d={ICONS.search} className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-ink/50" />
                <input className={`${input} pl-10`} type="search" placeholder={t.searchPh} value={query} onChange={(e) => setQuery(e.target.value)} />
              </label>
            </aside>

            <div className="flex min-w-0 flex-1 flex-col gap-4">
              <ProjectGroup
                id="free-title" title={t.projects} intro={t.freeIntro} empty={t.freeEmpty}
                action={
                  <div className="flex flex-wrap gap-2">
                    <Link href="/canvas" className={primary}>
                      <Icon d={ICONS.canvas} />
                      {t.openEditor}
                    </Link>
                    {/* /canvas?new: el editor guarda en el archivo lo que había en curso y empieza en blanco */}
                    <Link href="/canvas?new" className={secondary}>
                      <Icon d={ICONS.plus} />
                      {t.newProject}
                    </Link>
                  </div>
                }
                items={[
                  ...(freeDoc && (!q || (freeDoc.title ?? "").toLowerCase().includes(q))
                    ? [(() => {
                        const named = freeDoc.title?.trim();
                        return <FreeCard key="current" doc={freeDoc} title={named || t.inProgress} badge={named ? t.inProgress : undefined} note={t.autosave} href="/canvas" label={t.openEditor}
                          onDelete={removeFreeCurrent} deleteLabel={t.deleteProject(named || t.inProgress)} />;
                      })()]
                    : []),
                  ...freeSaved.filter((d) => !q || d.name.toLowerCase().includes(q)).map((d) => (
                    <FreeCard key={d.id} doc={d.doc} title={d.name} note={t.modified(fmtDate(d.savedAt, t.locale), fmtTime(d.savedAt, t.locale))} href={`/canvas?design=${encodeURIComponent(d.id)}`} label={t.openA(d.name)}
                      onDelete={() => removeFreeSaved(d)} deleteLabel={t.deleteProject(d.name)} />
                  )),
                ]}
              />
              {/* Solo mientras queden menús del editor anterior (caducan a los 30 días sin cambios) */}
              {old.length > 0 && (
                <ProjectGroup
                  id="old-title" title={t.oldTitle} intro={t.oldIntro} empty={t.notFound(query)} action={null}
                  items={oldFound.map((a) => {
                    const name = a.menu.name?.trim() || t.untitled;
                    return (
                      <li key={a.id} className="flex flex-col gap-1 rounded-lg bg-surface p-4 shadow-sm ring-1 ring-laguna/60">
                        <p className="truncate font-display text-lg leading-tight font-semibold">{name}</p>
                        {a.menu.subtitle && <p className="truncate text-sm text-ink/70">{a.menu.subtitle}</p>}
                        <p className="text-sm text-ink/70">{t.modified(fmtDate(a.savedAt, t.locale), fmtTime(a.savedAt, t.locale))}</p>
                        <p className="text-sm text-ink/70">{t.deletesOn(fmtDate(a.savedAt + TTL, t.locale))}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <button className={primary} onClick={() => convertOld(a)}>
                            <Icon d={ICONS.canvas} />
                            {t.toEditor}
                          </button>
                          <button className={iconBtn} aria-label={t.deleteProject(name)} title={t.deleteProject(name)} onClick={() => removeOld(a)}>
                            <Icon d={ICONS.trash} />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                />
              )}
            </div>
          </div>
          <SiteFooter email={user} compact />
        </main>
      </div>
      <InstallPrompt />
    </LangCtx>
  );
}
