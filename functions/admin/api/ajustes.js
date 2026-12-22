/* Guarda los costos y porcentajes de la calculadora. Son privados: solo viven en la base de datos. */
import { responder } from "../../_acceso.js";

const num = (v, max = 1e6) => Number.isFinite(+v) && +v >= 0 && +v <= max ? +v : NaN;
const GENERALES = ["maquinas", "vida", "mantenimiento", "luz", "hora", "gananciaHora", "pedidoMinimo", "anticipo", "parteOriginal"];

export async function onRequestPut({ request, env, data }) {
  if (!data.correo) return responder({ error: "Vuelva a entrar con su correo." }, 403);
  let b; try { b = await request.json(); } catch { return responder({ error: "Datos incompletos." }, 400); }
  if (!Array.isArray(b?.materiales) || !Array.isArray(b?.tipos) || !b.materiales.length || !b.tipos.length || b.materiales.length > 30 || b.tipos.length > 30) return responder({ error: "Datos incompletos." }, 400);
  const o = {
    materiales: b.materiales.map(m => ({ nombre: String(m.nombre || "").trim().slice(0, 30), kg: num(m.kg), watts: num(m.watts), fallas: num(m.fallas, .9) })),
    tipos: b.tipos.map(t => ({ nombre: String(t.nombre || "").trim().slice(0, 60), ganancia: num(t.ganancia, .9) })),
  };
  for (const k of GENERALES) o[k] = num(b[k], ["anticipo", "parteOriginal"].includes(k) ? 1 : 1e7);
  const mal = [...o.materiales, ...o.tipos].some(x => !x.nombre || Object.values(x).some(Number.isNaN)) || GENERALES.some(k => Number.isNaN(o[k])) || !(o.vida > 0);
  if (mal) return responder({ error: "Revise los números de los ajustes." }, 400);
  await env.DB.prepare("INSERT INTO ajustes (id, datos, actualizado) VALUES (1, ?1, ?2) ON CONFLICT (id) DO UPDATE SET datos = ?1, actualizado = ?2").bind(JSON.stringify(o), new Date().toISOString()).run();
  return responder({ ok: true, ajustes: o });
}
