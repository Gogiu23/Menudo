"use client";

import { useEffect, useRef, useState } from "react";

/* Aviso de confirmación propio, en lugar del confirm() del sistema: mismo aspecto que el resto de la página (tema claro y
   oscuro, animación del diálogo de contacto), con foco atrapado, Esc y clic fuera para cancelar.

   Uso:  if (!(await askConfirm({ message: "¿Seguro?", confirmLabel: "Eliminar", danger: true }))) return;

   <ConfirmHost /> debe estar montado una sola vez (en layout.tsx); askConfirm solo se llama desde el navegador. */

export type ConfirmOptions = {
  message: string;
  title?: string;
  confirmLabel?: string; // por defecto «Continua» / «Continuar»
  cancelLabel?: string; // por defecto «Annulla» / «Cancelar»
  danger?: boolean; // acción destructiva: botón rojo y el foco empieza en «cancelar»
};
type Request = ConfirmOptions & { resolve: (ok: boolean) => void };

let listener: ((r: Request) => void) | null = null;
const early: Request[] = []; // peticiones llegadas antes de que el Host se montara

export function askConfirm(o: ConfirmOptions | string): Promise<boolean> {
  const opts = typeof o === "string" ? { message: o } : o;
  return new Promise((resolve) => {
    const r = { ...opts, resolve };
    if (listener) listener(r);
    else early.push(r);
  });
}

const focusCls = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";
const btn = `inline-flex items-center justify-center rounded-lg px-5 py-2.5 font-semibold lift ${focusCls}`;

// El idioma es el mismo que usan los dos editores (menudo:lang)
const isEs = () => {
  try {
    return localStorage.getItem("menudo:lang") === "es";
  } catch {
    return false;
  }
};

export function ConfirmHost() {
  const ref = useRef<HTMLDialogElement>(null);
  const [cur, setCur] = useState<Request | null>(null);
  const curRef = useRef<Request | null>(null); // lo mismo que `cur`, legible desde los manejadores sin esperar al render
  const waiting = useRef<Request[]>([]); // si llegan varias a la vez, se muestran una tras otra
  const closing = useRef(false); // el cierre lo provocamos nosotros (no es un «cancelar» del usuario)

  useEffect(() => {
    const show = (r: Request) => {
      if (curRef.current) waiting.current.push(r);
      else {
        curRef.current = r;
        setCur(r);
      }
    };
    listener = show;
    for (const r of early.splice(0)) show(r);
    return () => {
      listener = null;
    };
  }, []);

  // Abre el <dialog> modal cuando hay petición y da el foco al botón que toca
  useEffect(() => {
    const d = ref.current;
    if (!cur || !d) return;
    if (!d.open) d.showModal();
    d.querySelector<HTMLElement>("[data-first]")?.focus();
  }, [cur]);

  const finish = (ok: boolean) => {
    const r = curRef.current;
    if (!r) return;
    r.resolve(ok);
    closing.current = true;
    ref.current?.close();
    const next = waiting.current.shift() ?? null;
    curRef.current = next;
    setCur(next);
  };

  const es = isEs();
  return (
    <dialog
      ref={ref}
      aria-labelledby="confirm-title"
      aria-describedby="confirm-msg"
      // Esc (o cerrarlo de cualquier otra forma) cuenta como cancelar; el cierre que provoca finish() se ignora
      onClose={() => {
        if (closing.current) closing.current = false;
        else finish(false);
      }}
      // Clic en el fondo oscuro (fuera de la tarjeta): cancelar
      onClick={(e) => e.target === e.currentTarget && finish(false)}
      className="dialog m-auto w-[min(26rem,calc(100%-2rem))] rounded-xl bg-surface p-0 text-ink shadow-[0_24px_60px_-12px_rgb(14_26_43/0.5)] ring-1 ring-laguna/60"
    >
      {cur && (
        <div className="p-6">
          <h2 id="confirm-title" className={cur.title ? "mb-2 text-[20px] leading-tight font-semibold" : "sr-only"}>
            {cur.title ?? (es ? "Confirmación" : "Conferma")}
          </h2>
          <p id="confirm-msg" className="whitespace-pre-line text-ink/85">{cur.message}</p>
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <button type="button" data-first={cur.danger ? "" : undefined} className={`${btn} border border-mare bg-surface hover:bg-laguna/25`} onClick={() => finish(false)}>
              {cur.cancelLabel ?? (es ? "Cancelar" : "Annulla")}
            </button>
            <button type="button" data-first={cur.danger ? undefined : ""} className={`${btn} text-white hover:brightness-110 ${cur.danger ? "bg-red-600" : "bg-brand"}`} onClick={() => finish(true)}>
              {cur.confirmLabel ?? (es ? "Continuar" : "Continua")}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
