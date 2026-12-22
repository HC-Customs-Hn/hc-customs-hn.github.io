/* Guarda el precio y los datos privados de una pieza. */
import { responder } from "../../_acceso.js";

const NUMS = ["cant", "gramos", "horas", "minPieza", "minPedido", "horasDiseno", "archivo", "pedidos", "insumos", "original"];
const dinero = v => v === null || v === undefined || v === "" ? null : Number.isFinite(+v) && +v > 0 && +v <= 1e6 ? Math.round(+v) : NaN;
const texto = (v, n) => String(v ?? "").trim().slice(0, n);

function limpiarCalculo(c) {
  if (!c || typeof c !== "object") return null;
  const o = { tipo: texto(c.tipo, 60), material: texto(c.material, 30) };
  for (const k of NUMS) { const n = +c[k]; o[k] = Number.isFinite(n) && n >= 0 && n <= 1e6 ? n : 0; }
  return JSON.stringify(o);
}

export async function onRequestPut({ request, env, data }) {
  if (!data.correo) return responder({ error: "Vuelva a entrar con su correo." }, 403);
  let b; try { b = await request.json(); } catch { return responder({ error: "Datos incompletos." }, 400); }
  if (!b || !/^[A-Z]{2,12}-\d{3,5}$/.test(b.codigo || "")) return responder({ error: "Código de pieza no válido." }, 400);
  const precio = dinero(b.precio), costo = dinero(b.costo), minimo = dinero(b.minimo);
  if ([precio, costo, minimo].some(Number.isNaN)) return responder({ error: "Revise los números: deben ser mayores que cero." }, 400);
  const publico = b.publico === true ? 1 : 0;
  if (publico && !precio) return responder({ error: "Ponga un precio antes de mostrarlo en la página." }, 400);
  const fila = [b.codigo, precio, publico, b.desde === false ? 0 : 1, texto(b.unidad, 40), costo, minimo, texto(b.notas, 1000), limpiarCalculo(b.calculo), new Date().toISOString()];
  await env.DB.batch([
    // Deja registro de cada cambio de precio o de visibilidad
    env.DB.prepare(`INSERT INTO cambios (codigo, precio_antes, precio, publico, cuando)
      SELECT ?1, (SELECT precio FROM piezas WHERE codigo = ?1), ?2, ?3, ?4
      WHERE NOT EXISTS (SELECT 1 FROM piezas WHERE codigo = ?1 AND precio IS ?2 AND publico = ?3)`).bind(b.codigo, precio, publico, fila[9]),
    env.DB.prepare(`INSERT INTO piezas (codigo, precio, publico, desde, unidad, costo, minimo, notas, calculo, actualizado) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
      ON CONFLICT (codigo) DO UPDATE SET precio = ?2, publico = ?3, desde = ?4, unidad = ?5, costo = ?6, minimo = ?7, notas = ?8, calculo = ?9, actualizado = ?10`).bind(...fila),
  ]);
  return responder({ ok: true, actualizado: fila[9] });
}
