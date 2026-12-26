/* Entradas y salidas del negocio. Los datos solo viven en la base de datos, nunca en el repositorio. */
import { responder } from "../../_acceso.js";

const TABLAS = [
  "CREATE TABLE IF NOT EXISTS movimientos (id TEXT PRIMARY KEY, datos TEXT NOT NULL, borrado INTEGER NOT NULL DEFAULT 0, actualizado TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS opciones (clave TEXT PRIMARY KEY, datos TEXT NOT NULL, actualizado TEXT NOT NULL)",
];
let listas = false; // las tablas se crean solas la primera vez
async function preparar(env) { if (!listas) { await env.DB.batch(TABLAS.map(s => env.DB.prepare(s))); listas = true; } }

const texto = (v, n) => String(v ?? "").trim().slice(0, n);
const numero = (v, max) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max ? v : NaN;

function limpiar(d) {
  if (!d || typeof d !== "object") return null;
  const o = {
    tipo: d.tipo, fecha: d.fecha, concepto: texto(d.concepto, 200), categoria: texto(d.categoria, 60), monto: d.monto === null ? null : numero(d.monto, 1e8),
    persona: texto(d.persona, 120), nota: texto(d.nota, 1000), estado: d.estado, orig: null, creado: numero(d.creado, 1e14) || 0,
  };
  if (d.orig) o.orig = { m: numero(d.orig.m, 1e8), mon: d.orig.mon, tc: numero(d.orig.tc, 1e4) };
  const mal = !["entrada", "salida"].includes(o.tipo) || !/^\d{4}-(0\d|1[0-2])-([0-2]\d|3[01])$/.test(o.fecha) || !o.concepto || !o.categoria || Number.isNaN(o.monto)
    || !["listo", "pendiente", "duda", "no"].includes(o.estado) || (o.orig && (Number.isNaN(o.orig.m) || Number.isNaN(o.orig.tc) || !["USD", "EUR"].includes(o.orig.mon)));
  return mal ? null : o;
}

export async function onRequestGet({ env, data }) {
  if (!data.correo) return responder({ error: "Volvé a entrar con tu correo." }, 403);
  await preparar(env);
  const [m, o] = await env.DB.batch([env.DB.prepare("SELECT id, datos FROM movimientos WHERE borrado = 0"), env.DB.prepare("SELECT clave, datos FROM opciones")]);
  return responder({ movimientos: m.results.map(x => ({ ...JSON.parse(x.datos), id: x.id })), opciones: Object.fromEntries(o.results.map(x => [x.clave, JSON.parse(x.datos)])) });
}

/* { cambios: [{ id, datos }], soloNuevos, reporte }. Con datos en null se borra; lo borrado queda marcado, por si hay que recuperarlo.
   Con soloNuevos no se toca nada que ya exista: así un respaldo nunca pisa lo que está guardado. */
export async function onRequestPut({ request, env, data }) {
  if (!data.correo) return responder({ error: "Volvé a entrar con tu correo." }, 403);
  let b; try { b = await request.json(); } catch { return responder({ error: "Datos incompletos." }, 400); }
  const cambios = b?.cambios ?? [];
  if (!Array.isArray(cambios) || cambios.length > 2000) return responder({ error: "Datos incompletos." }, 400);
  await preparar(env);
  const ahora = new Date().toISOString(), malos = [], filas = new Map(), pasos = [];
  for (const c of cambios) {
    const id = String(c?.id ?? ""), d = c?.datos === null ? null : limpiar(c?.datos);
    if (!/^[A-Za-z0-9_-]{4,64}$/.test(id) || (c.datos !== null && !d)) malos.push(id); else filas.set(id, { id, datos: JSON.stringify(d ?? {}), borrado: d ? 0 : 1 });
  }
  // Una sola instrucción para todos: o entran todos o no entra ninguno
  if (filas.size) pasos.push(env.DB.prepare(`INSERT INTO movimientos (id, datos, borrado, actualizado)
    SELECT json_extract(value, '$.id'), json_extract(value, '$.datos'), json_extract(value, '$.borrado'), ?2 FROM json_each(?1) WHERE true
    ON CONFLICT (id) ${b.soloNuevos === true ? "DO NOTHING" : "DO UPDATE SET datos = CASE WHEN excluded.borrado = 1 THEN movimientos.datos ELSE excluded.datos END, borrado = excluded.borrado, actualizado = excluded.actualizado"}`)
    .bind(JSON.stringify([...filas.values()]), ahora));
  const r = b.reporte;
  if (r && typeof r === "object") pasos.push(env.DB.prepare("INSERT INTO opciones (clave, datos, actualizado) VALUES ('reporte', ?1, ?2) ON CONFLICT (clave) DO UPDATE SET datos = ?1, actualizado = ?2")
    .bind(JSON.stringify({ para: texto(r.para, 40), mensaje: texto(r.mensaje, 220), nota: texto(r.nota, 140), meta: texto(r.meta, 110), fotos: r.fotos !== false, cobrar: r.cobrar !== false, lista: ["periodo", "todo"].includes(r.lista) ? r.lista : "", nombres: r.nombres === true }), ahora));
  const hechos = pasos.length ? await env.DB.batch(pasos) : [];
  return responder({ ok: true, malos, guardados: filas.size ? hechos[0].meta?.changes ?? filas.size : 0 });
}
