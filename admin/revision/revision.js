/* Piezas por aprobar: el dueño dice Sí, Falta foto o No, y queda guardado. */
const { esc, norm } = window.HC, $ = id => document.getElementById(id);
let piezas = [], filtro = "faltan", clase = "";
const CLASES = [["", "Todo"], ["carro", "Carros"], ["moto", "Motos"]], deClase = p => p.clase || "carro";

async function api(cuerpo, ruta = "/admin/api/revision") {
  let r;
  try { r = await fetch(ruta, { method: cuerpo ? "PUT" : "GET", redirect: "manual", headers: cuerpo ? { "Content-Type": "application/json" } : {}, body: cuerpo && JSON.stringify(cuerpo) }); }
  catch { throw new Error("Sin conexión: no se guardó. Intente otra vez."); }
  if (r.type === "opaqueredirect" || r.status === 401 || r.status === 403) throw new Error("Su entrada venció. Recargue esta página para volver a entrar.");
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "No se pudo guardar. Intente otra vez.");
  return d;
}
let reloj;
function decir(t, ms = 2600) { const e = $("toast"); e.textContent = t; e.classList.add("si"); clearTimeout(reloj); reloj = setTimeout(() => e.classList.remove("si"), ms); }

const FILTROS = [["faltan", "Por revisar", ""], ["nuevas", "Fotos nuevas", "foto"], ["si", "Sí", "si"], ["foto", "Falta foto", "foto"], ["no", "No", "no"]];
const cae = (p, f) => p.estado === f[2] && (f[2] !== "foto" || (f[0] === "nuevas") === !!p.nuevas?.length);
const RESP = [["si", "Sí"], ["foto", "Falta foto"], ["no", "No"]];
const carro = p => [p.marca, p.modelo].filter(Boolean).join(" ");
const botones = p => RESP.map(([e, n]) => `<button type="button" data-e="${e}" aria-pressed="${p.estado === e}">${n}</button>`).join("");
const galeria = p => `<div class="fotos">${p.nuevas.map((u, i) => `<a href="${esc(u)}" target="_blank" rel="noopener" aria-label="Ver foto ${i + 1} en grande"><img src="${esc(u)}" alt="${esc(p.nombre)}, foto ${i + 1}" loading="lazy" decoding="async"></a>`).join("")}</div>`;
const tarjeta = p => `<li class="tarjeta" data-id="${esc(p.id)}">
  ${p.nuevas?.length ? galeria(p) : `  <a class="foto" href="${esc(p.link)}" target="_blank" rel="noopener noreferrer" aria-label="Ver ${esc(p.nombre)} en su página">${p.foto ? `<img src="${esc(p.foto)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ""}</a>`}
  <div class="txt"><b>${esc(p.nombre)}</b><span class="carro">${esc(p.vehiculo || carro(p))}</span>${p.desc ? `<p>${esc(p.desc)}</p>` : ""}
  <span class="dato">${esc(p.tipo)} · Archivo ${p.archivo ? "US$ " + p.archivo.toFixed(2) : "gratis"} · <a href="${esc(p.link)}" target="_blank" rel="noopener noreferrer">Ver original</a></span></div>
  <div class="resp" role="group" aria-label="¿La subimos?">${botones(p)}</div></li>`;

function base() {
  const ts = norm($("q").value).split(/[^a-z0-9]+/).filter(Boolean), m = $("modelo").value, t = $("tipo").value;
  return piezas.filter(p => (!clase || deClase(p) === clase) && (!m || p.marca === m || carro(p) === m) && (!t || p.tipo === t) && ts.every(x => norm([p.nombre, p.vehiculo, p.marca, p.modelo, p.tipo].join(" ")).includes(x)));
}
function contar() {
  const b = base();
  $("clases").innerHTML = CLASES.map(([id, n]) => `<button class="chip" type="button" data-c="${id}" aria-pressed="${id === clase}">${n}<small>${piezas.filter(p => !p.estado && (!id || deClase(p) === id)).length}</small></button>`).join("");
  $("filtros").innerHTML = FILTROS.map(f => [f, ...f]).map(([f, id, n]) => `<button class="chip" type="button" data-f="${id}" aria-pressed="${id === filtro}">${n}<small>${b.filter(p => cae(p, f)).length}</small></button>`).join("");
  $("resumen").textContent = piezas.length ? `${piezas.filter(p => p.estado).length} de ${piezas.length} revisadas. Nada de aquí sale en la página.` : "Todavía no hay piezas en la lista.";
}
function pintar() {
  const f = FILTROS.find(f => f[0] === filtro), ver = base().filter(p => cae(p, f));
  $("lista").innerHTML = ver.map(tarjeta).join("");
  $("vacio").hidden = !!ver.length;
  contar();
}
function opciones() {
  const antes = [$("modelo").value, $("tipo").value], orden = (a, b) => a.localeCompare(b, "es");
  const suyas = piezas.filter(p => !clase || deClase(p) === clase), marcas = [...new Set(suyas.map(p => p.marca))].filter(Boolean).sort(orden);
  $("modelo").innerHTML = `<option value="">Todos los modelos</option>` + marcas.map(m => `<optgroup label="${esc(m)}"><option value="${esc(m)}">Todo ${esc(m)}</option>${[...new Set(suyas.filter(p => p.marca === m && p.modelo).map(carro))].sort(orden).map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}</optgroup>`).join("");
  $("tipo").innerHTML = `<option value="">Todos los tipos</option>` + [...new Set(suyas.map(p => p.tipo))].filter(Boolean).sort(orden).map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join("");
  for (const [i, id] of ["modelo", "tipo"].entries()) { $(id).value = antes[i]; if ($(id).selectedIndex < 0) $(id).value = ""; }
}
async function cargar() {
  try { piezas = (await api()).piezas; opciones(); $("panel").hidden = !piezas.length; $("aviso").hidden = true; pintar(); }
  catch (e) { $("aviso").textContent = e.message; $("aviso").hidden = false; $("resumen").textContent = ""; }
}

$("q").addEventListener("input", pintar);
$("modelo").addEventListener("change", pintar);
$("tipo").addEventListener("change", pintar);
$("clases").addEventListener("click", e => { const b = e.target.closest("[data-c]"); if (b) { clase = b.dataset.c; opciones(); pintar(); } });
$("filtros").addEventListener("click", e => { const b = e.target.closest("[data-f]"); if (b) { filtro = b.dataset.f; pintar(); } });
$("lista").addEventListener("click", async e => {
  const b = e.target.closest("[data-e]"); if (!b) return;
  const li = b.closest(".tarjeta"), p = piezas.find(x => x.id === li.dataset.id), antes = p.estado;
  if (li.dataset.guardando) return;
  li.dataset.guardando = "1";
  p.estado = antes === b.dataset.e ? "" : b.dataset.e;   // tocar otra vez la misma respuesta la quita
  li.querySelector(".resp").innerHTML = botones(p);
  try { await api({ id: p.id, estado: p.estado, nota: p.nota }); }
  catch (x) { p.estado = antes; li.querySelector(".resp").innerHTML = botones(p); decir(x.message, 5000); }
  delete li.dataset.guardando;
  contar();   // la tarjeta se queda en su lugar para poder corregir; se va al cambiar de filtro
});
$("archivo").addEventListener("change", async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  try {
    let l; try { l = JSON.parse(await f.text()); } catch { throw new Error("Ese archivo no es una lista de piezas."); }
    if (Array.isArray(l?.fotos)) {
      for (const [i, f] of l.fotos.entries()) { decir(`Subiendo foto ${i + 1} de ${l.fotos.length}…`, 20000); await api(f, "/admin/api/revision-foto"); }
      await cargar(); decir(`Fotos subidas: ${l.fotos.length}.`); return;
    }
    if (!Array.isArray(l) || !l.length) throw new Error("Ese archivo no trae piezas.");
    for (let i = 0; i < l.length; i += 50) { decir(`Cargando ${Math.min(i + 50, l.length)} de ${l.length}…`, 9000); await api({ agregar: l.slice(i, i + 50) }); }
    await cargar(); decir(`Lista cargada: ${l.length} piezas.`);
  } catch (x) { decir(x.message, 6000); }
});
cargar();
