/* Todo lo que está en /admin pasa por aquí antes de responder. */
import { quienEntra, responder } from "../_acceso.js";

const CERRADO = `<!doctype html><html lang="es-HN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Entrada privada</title>
<body style="font:17px/1.5 'Segoe UI',Arial,sans-serif;margin:15vh auto;max-width:26em;padding:0 20px"><h1 style="font-size:24px">Entrada privada</h1><p>Esta parte es solo para HC Customs. Entra desde <a href="https://hccustomshn.com/admin/">hccustomshn.com/admin</a>.</p><p><a href="/">Ver el catálogo</a></p></body></html>`;

export async function onRequest(ctx) {
  const { request, env } = ctx, url = new URL(request.url), esApi = url.pathname.startsWith("/admin/api/");
  const correo = await quienEntra(request, env);
  let r;
  if (!correo) r = esApi ? responder({ error: "Vuelva a entrar con su correo." }, 403) : new Response(CERRADO, { status: 403, headers: { "Content-Type": "text/html; charset=utf-8" } });
  // Los cambios solo se aceptan si salen del propio panel
  else if (!["GET", "HEAD"].includes(request.method) && (request.headers.get("Origin") !== url.origin || !(request.headers.get("Content-Type") || "").startsWith("application/json"))) r = responder({ error: "Solicitud no permitida." }, 403);
  else {
    ctx.data.correo = correo;
    try { r = await ctx.next(); } catch (e) { console.error(e); r = responder({ error: "No se pudo completar. Intente otra vez." }, 500); }
  }
  r = new Response(r.body, r);
  r.headers.set("Cache-Control", "no-store");
  r.headers.set("X-Robots-Tag", "noindex, nofollow");
  r.headers.set("X-Content-Type-Options", "nosniff");
  r.headers.set("Referrer-Policy", "same-origin");
  r.headers.set("Content-Security-Policy", `default-src 'none'; script-src 'self'; style-src ${correo ? "'self' https://fonts.googleapis.com" : "'unsafe-inline'"}; font-src https://fonts.gstatic.com; img-src 'self' https://images.cults3d.com https://makerworld.bblmw.com; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`);
  return r;
}
