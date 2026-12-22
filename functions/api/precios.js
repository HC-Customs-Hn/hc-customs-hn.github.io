/* Precios que ve el público: solo los activados, y solo el precio. El costo, el mínimo y las notas no salen de aquí. */
export async function onRequestGet({ env }) {
  let precios = {}, guardar = "public, max-age=60";
  try {
    const { results } = await env.DB.prepare("SELECT codigo, precio, desde, unidad FROM piezas WHERE publico = 1 AND precio > 0").all();
    precios = Object.fromEntries(results.map(x => [x.codigo, { precio: x.precio, desde: !!x.desde, unidad: x.unidad || "" }]));
  } catch { guardar = "no-store"; }
  return new Response(JSON.stringify(precios), { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": guardar, "X-Content-Type-Options": "nosniff" } });
}
