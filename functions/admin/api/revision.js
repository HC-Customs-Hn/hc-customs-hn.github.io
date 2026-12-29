/* Piezas por aprobar: candidatas que solo se ven en el panel. Viven en la base privada, nunca en el repositorio. */
import { responder } from "../../_acceso.js";

const ESTADOS = ["", "si", "foto", "no"];
const texto = (v, n) => String(v ?? "").trim().slice(0, n);
const TABLA = "CREATE TABLE IF NOT EXISTS revision (id TEXT PRIMARY KEY, datos TEXT NOT NULL, orden INTEGER NOT NULL DEFAULT 0, estado TEXT NOT NULL DEFAULT '', nota TEXT NOT NULL DEFAULT '', agregada TEXT NOT NULL, revisada TEXT)";
const FOTOS = "CREATE TABLE IF NOT EXISTS revision_foto (id TEXT NOT NULL, n INTEGER NOT NULL, datos BLOB NOT NULL, puesta TEXT NOT NULL, PRIMARY KEY (id, n))";
const esId = v => /^[a-z0-9][a-z0-9_-]{2,200}$/i.test(v || "");
const enlace = (v, sitios) => { try { const u = new URL(v); return u.protocol === "https:" && sitios.some(s => u.hostname === s || u.hostname.endsWith("." + s)) ? u.href : ""; } catch { return ""; } };

export async function onRequestGet({ env, data }) {
  if (!data.correo) return responder({ error: "Vuelva a entrar con su correo." }, 403);
  await env.DB.prepare(TABLA).run();
  const { results } = await env.DB.prepare("SELECT id, datos, estado, nota FROM revision ORDER BY orden, id").all();
  await env.DB.prepare(FOTOS).run();
  const nuevas = {};
  for (const f of (await env.DB.prepare("SELECT id, n, puesta FROM revision_foto ORDER BY id, n").all()).results) (nuevas[f.id] ||= []).push(`/admin/api/revision-foto?id=${encodeURIComponent(f.id)}&n=${f.n}&v=${Date.parse(f.puesta)}`);
  return responder({ piezas: results.map(x => ({ ...JSON.parse(x.datos), id: x.id, estado: x.estado, nota: x.nota, nuevas: nuevas[x.id] || [] })) });
}

export async function onRequestPut({ request, env, data }) {
  if (!data.correo) return responder({ error: "Vuelva a entrar con su correo." }, 403);
  let b; try { b = await request.json(); } catch { return responder({ error: "Datos incompletos." }, 400); }
  await env.DB.prepare(TABLA).run();
  const ahora = new Date().toISOString();

  // Cargar una lista: agrega o corrige los datos y respeta lo que ya se marcó
  if (Array.isArray(b?.agregar)) {
    if (!b.agregar.length || b.agregar.length > 50) return responder({ error: "La lista va en grupos de 50 como máximo." }, 400);
    const filas = [];
    for (const p of b.agregar) {
      const link = enlace(p?.link, ["cults3d.com", "makerworld.com"]);
      if (!p || !esId(p.id) || !texto(p.nombre, 160) || !link) return responder({ error: `Revise la pieza ${texto(p?.id, 60) || "sin código"}.` }, 400);
      const datos = { nombre: texto(p.nombre, 160), vehiculo: texto(p.vehiculo, 160), marca: texto(p.marca, 40), modelo: texto(p.modelo, 60), tipo: texto(p.tipo, 40), clase: p.clase === "moto" ? "moto" : "", desc: texto(p.desc, 400), autor: texto(p.autor, 80), archivo: Number.isFinite(+p.archivo) ? +p.archivo : 0, descargas: Math.max(0, Math.round(+p.descargas || 0)), link, foto: enlace(p.foto, ["cults3d.com", "bblmw.com"]) };
      filas.push(env.DB.prepare("INSERT INTO revision (id, datos, orden, agregada, estado) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT (id) DO UPDATE SET datos = ?2, orden = ?3").bind(p.id, JSON.stringify(datos), Math.round(+p.orden || 0), ahora, p.estado === "foto" ? "foto" : ""));
    }
    await env.DB.batch(filas);
    return responder({ ok: true, agregadas: filas.length });
  }

  // Marcar una pieza
  if (!esId(b?.id) || !ESTADOS.includes(b.estado)) return responder({ error: "Datos incompletos." }, 400);
  const r = await env.DB.prepare("UPDATE revision SET estado = ?2, nota = ?3, revisada = ?4 WHERE id = ?1").bind(b.id, b.estado, texto(b.nota, 300), ahora).run();
  return r.meta.changes ? responder({ ok: true }) : responder({ error: "Esa pieza ya no está en la lista." }, 404);
}
