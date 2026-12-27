// Cuerpo del correo de «Contactar» y de los comentarios del editor, con el logo arriba y la firma abajo.
// Tablas y estilos en línea: es lo único que Gmail, Outlook y Apple Mail muestran igual. El logo va en PNG (Gmail no pinta SVG)
const SITE = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "menudoapp.vercel.app";
const LOGO = `https://${SITE}/icon-192.png`;

// Lo que escribe el usuario nunca se interpreta como HTML
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// «Windows · Chrome 159» en vez del user-agent entero
export function deviceOf(ua: string): string {
  const os = /iPhone|iPad/.exec(ua)?.[0] ?? (/Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "");
  const b = /(Edg|OPR|Firefox|FxiOS|CriOS|Chrome)\/(\d+)/;
  const m = /Edg\/(\d+)/.test(ua) ? /(Edg)\/(\d+)/.exec(ua) : /OPR\//.test(ua) ? /(OPR)\/(\d+)/.exec(ua) : b.exec(ua);
  const name: Record<string, string> = { Edg: "Edge", OPR: "Opera", FxiOS: "Firefox", CriOS: "Chrome" };
  const br = m ? `${name[m[1]] ?? m[1]} ${m[2]}` : /Version\/(\d+).*Safari/.exec(ua)?.[1] ? `Safari ${/Version\/(\d+)/.exec(ua)![1]}` : "";
  return [os, br].filter(Boolean).join(" · ");
}
export const dateOf = (d: Date) => d.toLocaleString("es-ES", { timeZone: "Europe/Madrid", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

export type Mail = { title: string; message: string; rows: [string, string][]; canReply: boolean };

export const mailText = ({ message, rows }: Mail) => `${message}\n\n—\n${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nMenudo · https://${SITE}`;

export function mailHtml({ title, message, rows, canReply }: Mail): string {
  const font = "font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#eef3fb">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef3fb"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;${font};color:#0e1a2b">
<tr><td bgcolor="#174bb5" style="padding:20px 24px;border-radius:16px 16px 0 0;background:#174bb5;background-image:linear-gradient(135deg,#0b2a6f,#2f6bff)">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="padding-right:14px"><img src="${LOGO}" width="44" height="44" alt="" style="display:block;border:0;border-radius:10px"></td>
<td style="${font};color:#ffffff"><div style="font-size:19px;line-height:24px;font-weight:700">Menudo</div><div style="font-size:13px;line-height:18px;color:#dbe6ff">${esc(title)}</div></td>
</tr></table></td></tr>
<tr><td style="padding:24px;font-size:16px;line-height:25px;white-space:pre-wrap;word-break:break-word">${esc(message)}</td></tr>
<tr><td style="padding:0 24px 20px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f7fc;border-radius:10px">
${rows.map(([k, v]) => `<tr><td width="84" valign="top" style="padding:7px 0 7px 14px;font-size:13px;line-height:18px;color:#5b6b82">${esc(k)}</td><td style="padding:7px 14px 7px 8px;font-size:13px;line-height:18px;word-break:break-word">${esc(v)}</td></tr>`).join("\n")}
</table></td></tr>
<tr><td style="padding:16px 24px 20px;border-top:1px solid #e3eaf5;font-size:12px;line-height:18px;color:#5b6b82"><strong style="color:#0e1a2b">Menudo</strong> · Diseña e imprime tus cartas<br><a href="https://${SITE}" style="color:#2f6bff;text-decoration:none">${esc(SITE)}</a>${canReply ? "<br>Responde a este correo para escribir a quien lo envió." : ""}</td></tr>
</table></td></tr></table></body></html>`;
}
