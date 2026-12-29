/* Fotos nuevas de las piezas por aprobar. Viven en la base privada; solo se ven dentro del panel. */
import { responder } from "../../_acceso.js";

const TABLA = "CREATE TABLE IF NOT EXISTS revision_foto (id TEXT NOT NULL, n INTEGER NOT NULL, datos BLOB NOT NULL, puesta TEXT NOT NULL, PRIMARY KEY (id, n))";
const MAX = 900000;

export async function onRequestGet({ request, env, data }) {
  if (!data.correo) return responder({ error: "Vuelva a entrar con su correo." }, 403);
  const q = new URL(request.url).searchParams;
  await env.DB.prepare(TABLA).run();
  const x = await env.DB.prepare("SELECT datos FROM revision_foto WHERE id = ?1 AND n = ?2").bind(q.get("id") || "", Number(q.get("n")) || 0).first();
  return x ? new Response(new Uint8Array(x.datos), { headers: { "Content-Type": "image/webp" } }) : responder({ error: "Esa foto no está." }, 404);
}

export async function onRequestPut({ request, env, data }) {
  if (!data.correo) return responder({ error: "Vuelva a entrar con su correo." }, 403);
  let b; try { b = await request.json(); } catch { return responder({ error: "Datos incompletos." }, 400); }
  const n = Number(b?.n);
  if (typeof b?.id !== "string" || typeof b.datos !== "string" || ![1, 2, 3, 4].includes(n) || b.datos.length > MAX * 1.4) return responder({ error: "Datos incompletos." }, 400);
  let f; try { f = Uint8Array.from(atob(b.datos), c => c.charCodeAt(0)); } catch { return responder({ error: "Esa foto no se pudo leer." }, 400); }
  // Solo WebP de verdad: RIFF....WEBP
  const firma = String.fromCharCode(...f.slice(0, 4), ...f.slice(8, 12));
  if (firma !== "RIFFWEBP" || f.length > MAX) return responder({ error: "La foto debe ser WebP." }, 400);
  await env.DB.prepare(TABLA).run();
  if (!await env.DB.prepare("SELECT 1 FROM revision WHERE id = ?1").bind(b.id).first()) return responder({ error: "Esa pieza no está en la lista." }, 404);
  await env.DB.prepare("INSERT INTO revision_foto (id, n, datos, puesta) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (id, n) DO UPDATE SET datos = ?3, puesta = ?4").bind(b.id, n, f.buffer, new Date().toISOString()).run();
  return responder({ ok: true });
}
