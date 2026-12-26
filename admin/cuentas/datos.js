/* Trae y guarda los movimientos. Todo cambio queda primero en este aparato y se sube solo:
   si no hay señal o la entrada venció, espera aquí hasta que se pueda subir. */
{
const API = '/admin/api/cuentas', LLAVE = 'hcc-cuentas-por-subir';
let base = new Map(), opciones = {}, cargado = false, estado = 'cargando', oyente = () => {}, fila = Promise.resolve(), memoria = {}, cuenta = 0, antes = '';

const leer = () => { try { return JSON.parse(localStorage.getItem(LLAVE)) || {}; } catch { return memoria; } };
const escribir = c => { memoria = c; try { Object.keys(c).length ? localStorage.setItem(LLAVE, JSON.stringify(c)) : localStorage.removeItem(LLAVE); } catch {} };
const marca = () => Date.now().toString(36) + '-' + ++cuenta + Math.random().toString(36).slice(2, 7);

async function pedir(cuerpo) {
  let r;
  try { r = await fetch(API, {method: cuerpo ? 'PUT' : 'GET', redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(20000), headers: cuerpo ? {'Content-Type': 'application/json'} : {}, body: cuerpo && JSON.stringify(cuerpo)}); }
  catch { throw 'sinred'; }
  if (r.type === 'opaqueredirect' || r.status === 401 || r.status === 403) throw 'vencida';
  if (!r.ok) throw 'error';
  try { return await r.json(); } catch { throw 'error'; }
}
function avisar(forzar) {
  const c = leer(), v = new Map(base); for (const id in c) c[id].datos ? v.set(id, {...c[id].datos, id}) : v.delete(id);
  const filas = [...v.values()], s = {filas, cargado, estado, faltan: Object.keys(c).length, malos: Object.values(c).filter(x => x.malo).length}, k = JSON.stringify(s);
  if (forzar || k !== antes) { antes = k; oyente(s); }
}
// Una petición a la vez, para que una respuesta vieja nunca tape un cambio nuevo
const turno = f => fila = fila.then(async () => { try { if (await f() !== false) estado = 'ok'; } catch (e) { estado = typeof e === 'string' ? e : 'error'; if (typeof e !== 'string') console.error(e); } avisar(); });
const subir = () => turno(async () => {
  const c = leer(), ids = Object.keys(c).filter(id => !c[id].malo); if (!ids.length) return false;
  const r = await pedir({cambios: ids.map(id => ({id, datos: c[id].datos}))}), ya = leer();
  for (const id of ids) {
    if (r.malos.includes(id)) { if (ya[id]?.n === c[id].n) ya[id].malo = true; continue; }
    c[id].datos ? base.set(id, {...c[id].datos, id}) : base.delete(id);
    if (ya[id]?.n === c[id].n) delete ya[id];
  }
  escribir(ya);
});
const traer = () => turno(async () => { const r = await pedir(); base = new Map(r.movimientos.map(m => [m.id, m])); opciones = r.opciones; cargado = true; });
const alDia = () => { subir(); return traer(); };
function cambiar(id, datos) { const c = leer(); if (datos) { datos = {...datos}; delete datos.id; } c[id] = {datos, n: marca()}; escribir(c); avisar(); return subir(); }

window.Cuentas = {
  abrir(f) { oyente = f; avisar(true); return alDia(); },
  alDia,
  nuevo: datos => cambiar(crypto.randomUUID(), {...datos, creado: Date.now()}),
  guardar: cambiar,
  borrar: id => cambiar(id, null),
  reporte: () => opciones.reporte || null,
  guardarReporte: r => { opciones.reporte = r; return turno(() => pedir({reporte: r})); },
  async traerRespaldo(j) { // solo agrega lo que falta
    if (!Array.isArray(j?.movimientos)) throw new Error('Ese archivo no es un respaldo de cuentas.');
    let r; await turno(async () => { r = await pedir({soloNuevos: true, cambios: j.movimientos.map(({id, ...datos}) => ({id, datos})), ...(j.reporte && !opciones.reporte ? {reporte: j.reporte} : {})}); });
    if (!r) throw new Error('No se pudo subir. Revisá tu conexión y probá otra vez.');
    await traer(); return r;
  },
};
addEventListener('online', alDia);
document.addEventListener('visibilitychange', () => { if (!document.hidden) alDia(); });
setInterval(() => { if (!document.hidden) alDia(); }, 60000);
}
