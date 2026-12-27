import type { NextRequest } from "next/server";
import { dateOf, deviceOf, mailHtml, mailText, type Mail } from "./mail";

// Formulario «Contactar»: el correo sale del servidor con Resend (integración de Vercel, RESEND_API_KEY).
// El destinatario solo vive aquí: nunca llega al navegador
const TO = "dominicigiuliano@bookdeundes.com";
// Remitente: el dominio verificado en Resend (RESEND_EMAIL_DOMAIN) o, si no hay dominio propio, el de pruebas de Resend, que
// solo entrega al correo con el que se abrió la cuenta de Resend: tiene que ser el mismo que TO (si no, responde 403)
const DOMAIN = process.env.RESEND_EMAIL_DOMAIN;
const FROM = DOMAIN ? `Menudo <menudo@${DOMAIN}>` : "Menudo <onboarding@resend.dev>";

// ponytail: límite por IP en memoria de la instancia (Fluid Compute la reutiliza); se reinicia con cada
// instancia nueva. Si llega spam de verdad, pasar a Vercel Firewall (rate limiting) o a un KV
const hits = new Map<string, number[]>();
const LIMIT = 5;
const HOUR = 60 * 60 * 1000;

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(req: NextRequest) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.error("contact: falta RESEND_API_KEY");
    return Response.json({ error: "nokey" }, { status: 503 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "bad" }, { status: 400 });
  }
  // Campo trampa: invisible para las personas, los bots lo rellenan. Se responde «ok» sin enviar nada
  if (clean(body.website, 200)) return Response.json({ ok: true });

  const name = clean(body.name, 100).replace(/[\r\n]+/g, " ");
  const email = clean(body.email, 200);
  const message = clean(body.message, 5000);
  // Comentarios desde el editor («Scrivi allo sviluppatore»): el correo de quien escribe es opcional
  const editor = body.source === "editor";
  const mailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  if ((!mailOk && !(editor && !email)) || message.length < 5) return Response.json({ error: "bad" }, { status: 400 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "?";
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < HOUR);
  if (recent.length >= LIMIT) return Response.json({ error: "limit" }, { status: 429 });

  const device = deviceOf(req.headers.get("user-agent") ?? "");
  const mail: Mail = {
    title: editor ? "Comentario desde el editor" : "Mensaje del formulario de contacto",
    message,
    rows: [
      ["De", [name, email].filter(Boolean).join(" · ") || "Sin correo de respuesta"],
      ["Fecha", dateOf(new Date(now))],
      ...(device ? [["Equipo", device] as [string, string]] : []),
    ],
    canReply: mailOk,
  };
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: FROM,
      to: [TO],
      ...(mailOk ? { reply_to: email } : {}),
      subject: editor ? `Menudo · Comentario desde el editor${email ? ` (${email})` : ""}` : `Menudo · ${name || email}`,
      html: mailHtml(mail),
      text: mailText(mail),
    }),
  }).catch((e: unknown) => {
    console.error("contact: sin respuesta de Resend", e);
    return null;
  });
  if (!r) return Response.json({ error: "network" }, { status: 502 });
  if (!r.ok) {
    // El motivo exacto (clave no válida, dominio sin verificar…) queda en el registro del servidor; al navegador, solo el código
    console.error("contact: Resend", r.status, (await r.text().catch(() => "")).slice(0, 500));
    return Response.json({ error: `resend-${r.status}` }, { status: 502 });
  }
  hits.set(ip, [...recent, now]); // solo cuentan los enviados: un fallo no gasta intentos
  return Response.json({ ok: true });
}
