/* Todo lo que el panel necesita al abrir. */
import { responder } from "../../_acceso.js";

export async function onRequestGet({ env, data }) {
  if (!data.correo) return responder({ error: "Vuelva a entrar con su correo." }, 403);
  const [p, a] = await env.DB.batch([env.DB.prepare("SELECT * FROM piezas"), env.DB.prepare("SELECT datos FROM ajustes WHERE id = 1")]);
  const piezas = Object.fromEntries(p.results.map(x => [x.codigo, { ...x, publico: !!x.publico, desde: !!x.desde, calculo: x.calculo ? JSON.parse(x.calculo) : null }]));
  return responder({ correo: data.correo, piezas, ajustes: a.results[0] ? JSON.parse(a.results[0].datos) : null });
}
