/* Panel privado de precios: lista de piezas, ficha con calculadora y ajustes. */
import { cotizar } from "/admin/calculadora.js";

const { esc, norm, palabras, fotos } = window.HC, D = window.HCC, $ = id => document.getElementById(id);
const L = n => "L " + Math.round(n).toLocaleString("en-US");
const VACIA = { precio: null, publico: false, desde: true, unidad: "", costo: null, minimo: null, notas: "", calculo: null };
const nomCat = Object.fromEntries(D.categorias.map(c => [c.id, c.nombre]));
const ITEMS = D.productos.map(p => ({ codigo: p.codigo, nombre: p.nombre, cat: p.cat, asa: !!p.asa, foto: "/" + fotos(p)[0], hay: [...palabras(p, nomCat[p.cat])] }));
const POR = Object.fromEntries(ITEMS.map(p => [p.codigo, p]));
let datos = {}, ajustes = null, filtro = "todas";
const de = codigo => ({ ...VACIA, ...datos[codigo] });
const numero = v => { const t = String(v).replace(/[^\d.]/g, ""); return t && +t > 0 ? +t : null; };
const miles = n => n ? Math.round(n).toLocaleString("en-US") : "";

// ---------- Hablar con la base de datos ----------
async function api(ruta, cuerpo) {
  let r;
  try { r = await fetch("/admin/api/" + ruta, { method: cuerpo ? "PUT" : "GET", redirect: "manual", headers: cuerpo ? { "Content-Type": "application/json" } : {}, body: cuerpo && JSON.stringify(cuerpo) }); }
  catch { throw new Error("Sin conexión: no se guardó. Intente otra vez."); }
  if (r.type === "opaqueredirect" || r.status === 401 || r.status === 403) throw new Error("Su entrada venció. Recargue esta página para volver a entrar.");
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "No se pudo guardar. Intente otra vez.");
  return d;
}
let cola = Promise.resolve();
const guardar = (codigo, cambios) => cola = cola.catch(() => {}).then(async () => {
  const x = { ...de(codigo), ...cambios };
  if (!x.precio) x.publico = false;
  await api("pieza", { codigo, precio: x.precio, publico: x.publico, desde: x.desde, unidad: x.unidad, costo: x.costo, minimo: x.minimo, notas: x.notas, calculo: x.calculo });
  datos[codigo] = x;
  return x;
});
let reloj;
function decir(t, ms = 2200) { const e = $("toast"); e.textContent = t; e.classList.add("si"); clearTimeout(reloj); reloj = setTimeout(() => e.classList.remove("si"), ms); }

// ---------- Lista ----------
const FILTROS = [["todas", "Todas", () => true], ["sin", "Sin precio", x => !x.precio], ["ocultas", "Con precio, ocultas", x => x.precio && !x.publico], ["pagina", "En la página", x => x.publico]];
const costoTxt = x => [x.costo && `Le cuesta ${L(x.costo)}`, x.minimo && `no baje de ${L(x.minimo)}`].filter(Boolean).join(" · ");
const fila = p => {
  const x = de(p.codigo);
  return `<li class="fila" data-c="${p.codigo}"><img src="${esc(p.foto)}" alt="" loading="lazy" decoding="async">
    <div class="txt"><span class="cod">${p.codigo}</span><b>${esc(p.nombre)}</b><span class="costo">${costoTxt(x)}</span></div>
    <label class="monto"><span>L</span><input inputmode="numeric" autocomplete="off" placeholder="Precio" aria-label="Precio de ${esc(p.nombre)}" value="${miles(x.precio)}"></label>
    <label class="sw"><input type="checkbox" role="switch" aria-label="Mostrar en la página el precio de ${esc(p.nombre)}" ${x.publico ? "checked" : ""}><i></i><span>${x.publico ? "En la página" : "Oculto"}</span></label>
    <button class="btn mas" type="button">Detalles</button></li>`;
};
function pintar() {
  const ts = norm($("q").value).split(/[^a-z0-9]+/).filter(Boolean), cat = $("cat").value;
  const base = ITEMS.filter(p => (!cat || p.cat === cat) && ts.every(t => p.hay.some(w => w.startsWith(t))));
  $("filtros").innerHTML = FILTROS.map(([id, n, f]) => `<button class="chip" type="button" data-f="${id}" aria-pressed="${id === filtro}">${n}<small>${base.filter(p => f(de(p.codigo))).length}</small></button>`).join("");
  const ver = base.filter(p => FILTROS.find(f => f[0] === filtro)[2](de(p.codigo)));
  $("lista").innerHTML = ver.map(fila).join(""); $("lista").hidden = !ver.length; $("vacio").hidden = !!ver.length;
  resumen();
}
function resumen() {
  const v = ITEMS.map(p => de(p.codigo));
  $("resumen").textContent = `${v.filter(x => x.precio).length} de ${ITEMS.length} piezas con precio · ${v.filter(x => x.publico).length} en la página`;
}
// Actualiza una sola fila, para no perder el lugar en la lista
function refrescar(codigo) {
  const li = $("lista").querySelector(`[data-c="${codigo}"]`); if (!li) return resumen();
  const x = de(codigo);
  li.querySelector(".monto input").value = miles(x.precio);
  li.querySelector(".sw input").checked = x.publico;
  li.querySelector(".sw span").textContent = x.publico ? "En la página" : "Oculto";
  li.querySelector(".costo").textContent = costoTxt(x);
  resumen();
}
$("lista").addEventListener("change", async e => {
  const codigo = e.target.closest(".fila").dataset.c, antes = de(codigo), esSw = e.target.type === "checkbox";
  if (esSw && e.target.checked && !antes.precio) { e.target.checked = false; e.target.closest(".fila").querySelector(".monto input").focus(); return decir("Primero póngale precio."); }
  const cambios = esSw ? { publico: e.target.checked } : { precio: numero(e.target.value) };
  try {
    const x = await guardar(codigo, cambios);
    decir(esSw ? (x.publico ? "Ya se ve en la página." : "Quedó oculto.") : !x.precio && antes.publico ? "Sin precio: se quitó de la página." : x.publico ? "Guardado. Ya cambió en la página." : "Guardado. Sigue oculto.");
  } catch (err) { decir(err.message, 5000); }
  refrescar(codigo);
});
$("lista").addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches(".monto input")) e.target.blur(); });
$("lista").addEventListener("click", e => { if (e.target.closest(".mas, .fila img, .fila b")) abrir(e.target.closest(".fila").dataset.c); });
$("filtros").addEventListener("click", e => { const b = e.target.closest("[data-f]"); if (b) { filtro = b.dataset.f; pintar(); } });
$("q").addEventListener("input", pintar); $("cat").addEventListener("change", pintar);

// ---------- Ventanas ----------
// Si hay cambios sin guardar, pregunta antes de cerrar
function ventana(dlg, { al_guardar }) {
  let sucio = false, avisado = false;
  const err = dlg.querySelector(".barra p"), ok = dlg.querySelector(".ok");
  const cerrar = () => { if (sucio && !avisado) { avisado = true; err.textContent = "Tiene cambios sin guardar. Toque Cerrar otra vez para salir sin guardarlos."; return; } dlg.close(); };
  dlg.oninput = () => { sucio = true; avisado = false; err.textContent = ""; };
  dlg.querySelectorAll(".cerrar").forEach(b => b.onclick = cerrar);
  dlg.oncancel = e => { e.preventDefault(); cerrar(); };
  ok.onclick = async () => { ok.disabled = true; err.textContent = ""; try { await al_guardar(); dlg.close(); } catch (e) { err.textContent = e.message; } ok.disabled = false; };
  dlg.showModal(); dlg.querySelector(".cuerpo").scrollTop = 0;
}
const BARRA = `<div class="barra"><p role="alert"></p><button class="btn cerrar" type="button">Cerrar</button><button class="btn dark ok" type="button">Guardar</button></div>`;
const opc = (l, v) => l.map(x => `<option ${x === v ? "selected" : ""}>${esc(x)}</option>`).join("");

const CAMPOS = [["cant", "Cantidad", "iguales en el pedido", 1], ["gramos", "Gramos", "de cada una", 0], ["horas", "Horas", "de impresión, cada una", 0], ["minPieza", "Minutos suyos", "por cada pieza", 30], ["minPedido", "Minutos suyos", "por el pedido", 30],
  ["horasDiseno", "Horas de diseño", "si hay que dibujarla", 0], ["archivo", "Archivo, L", "lo que costó", 0], ["pedidos", "Se reparte en", "cuántos pedidos", 1], ["insumos", "Tornillos y empaque, L", "por cada una", 0], ["original", "Precio original, L", "si lo sabe", 0]];

function abrir(codigo) {
  const p = POR[codigo], x = de(codigo), dlg = $("ficha");
  const c = x.calculo || { tipo: /^piezas-/.test(p.cat) ? "Repuesto de carro o moto" : /cortador/i.test(p.nombre) ? "Cortadores" : p.cat === "regalos" ? "Regalo o negocio" : "Hogar y soportes", material: p.asa ? "ASA" : "PLA", ...Object.fromEntries(CAMPOS.map(k => [k[0], k[3]])) };
  dlg.innerHTML = `<header><img src="${esc(p.foto)}" alt=""><div><span class="cod">${p.codigo}</span><h2 id="fTitulo">${esc(p.nombre)}</h2></div></header>
    <div class="cuerpo">
      <section><h3>Lo que ve el cliente</h3><p class="pie">En la página: <span class="vista" id="vista"></span></p>
        <div class="campos">
          <label>Precio<span class="monto"><span>L</span><input name="precio" inputmode="numeric" autocomplete="off" value="${miles(x.precio)}"></span></label>
          <label>Se muestra como<select name="desde"><option value="1">Desde L…</option><option value="0" ${x.desde ? "" : "selected"}>Precio fijo</option></select></label>
          <label class="doble">Aclaración, si hace falta<input name="unidad" maxlength="40" placeholder="el par, el juego de 3…" value="${esc(x.unidad)}"></label>
          <label class="sw todo"><input name="publico" type="checkbox" role="switch" ${x.publico ? "checked" : ""}><i></i><span>Mostrar en la página</span></label>
        </div></section>
      <section><h3>Calcular el precio</h3><p class="pie">Ponga los gramos y las horas que le da el laminador.</p>
        ${ajustes ? `<div class="campos">
          <label class="doble">Tipo de trabajo<select name="tipo">${opc(ajustes.tipos.map(t => t.nombre), c.tipo)}</select></label>
          <label class="doble">Material<select name="material">${opc(ajustes.materiales.map(m => m.nombre), c.material)}</select></label>
          ${CAMPOS.map(([k, n, ay]) => `<label>${n} <small>${ay}</small><input name="${k}" inputmode="decimal" autocomplete="off" value="${c[k] || ""}" placeholder="0"></label>`).join("")}
        </div><div class="calc" id="calc" aria-live="polite"></div>` : `<p>Primero guarde sus costos en <b>Ajustes</b>.</p>`}</section>
      <section><h3>Solo para usted</h3><p class="pie">Esto nunca sale en la página.</p>
        <div class="campos">
          <label>Le cuesta hacerla<span class="monto"><span>L</span><input name="costo" inputmode="numeric" autocomplete="off" value="${miles(x.costo)}"></span></label>
          <label>No baje de<span class="monto"><span>L</span><input name="minimo" inputmode="numeric" autocomplete="off" value="${miles(x.minimo)}"></span></label>
          <label class="todo">Notas<textarea name="notas" maxlength="1000">${esc(x.notas)}</textarea></label>
        </div></section>
    </div>${BARRA}`;
  const f = n => dlg.querySelector(`[name="${n}"]`);
  let tocoCalculo = !!x.calculo;
  const leerCalc = () => ({ tipo: f("tipo").value, material: f("material").value, ...Object.fromEntries(CAMPOS.map(([k]) => [k, numero(f(k).value) || 0])) });
  function vista() {
    const pr = numero(f("precio").value);
    $("vista").textContent = !pr ? "sin precio, se pide por WhatsApp" : !f("publico").checked ? "oculto por ahora" : `${f("desde").value === "1" ? "Desde " : ""}${L(pr)}${f("unidad").value.trim() ? " " + f("unidad").value.trim() : ""}`;
    if (!ajustes) return;
    const r = cotizar(leerCalc(), ajustes);
    $("calc").innerHTML = !r ? `<p>Ponga los gramos y las horas para ver el precio.</p>` : `<p>Precio sugerido</p><p class="grande">${L(r.precio)}</p>
      <dl><dt>Le cuesta hacerla</dt><dd>${L(r.costo)}</dd><dt>No baje de</dt><dd>${L(r.minimo)}</dd><dt>Le queda</dt><dd>${L(r.ganancia)}</dd><dt>Le queda por hora de máquina</dt><dd>${L(r.porHora)}</dd>${r.total !== r.precio ? `<dt>Total del pedido</dt><dd>${L(r.total)}</dd>` : ""}<dt>Anticipo</dt><dd>${L(r.anticipo)}</dd></dl>
      ${r.poca ? `<p class="poca">Ocupa mucho la máquina y deja poco: suba el precio o imprímala de noche.</p>` : ""}
      <details><summary>De qué se compone</summary><dl>${Object.entries(r.partes).filter(z => z[1] > 0).map(z => `<dt>${z[0]}</dt><dd>${L(z[1])}</dd>`).join("")}</dl></details>
      <button class="btn dark usar" type="button">Usar este precio</button>`;
  }
  ventana(dlg, { al_guardar: async () => {
    const precio = numero(f("precio").value), publico = f("publico").checked;
    if (publico && !precio) { f("precio").focus(); throw new Error("Ponga un precio antes de mostrarlo en la página."); }
    await guardar(codigo, { precio, publico, desde: f("desde").value === "1", unidad: f("unidad").value.trim(), costo: numero(f("costo").value), minimo: numero(f("minimo").value), notas: f("notas").value.trim(), calculo: ajustes && tocoCalculo ? leerCalc() : x.calculo });
    refrescar(codigo); decir(publico ? "Guardado. Ya se ve en la página." : "Guardado. Sigue oculto.");
  } });
  const marcar = dlg.oninput;
  dlg.oninput = e => { marcar(); if (e.target.name === "tipo" || e.target.name === "material" || CAMPOS.some(k => k[0] === e.target.name)) tocoCalculo = true; vista(); };
  dlg.onclick = e => {
    if (!e.target.closest(".usar")) return;
    const r = cotizar(leerCalc(), ajustes); tocoCalculo = true; marcar();
    f("precio").value = miles(r.precio); f("costo").value = miles(r.costo); f("minimo").value = miles(r.minimo);
    vista(); f("precio").scrollIntoView({ block: "center" }); decir("Listo. Falta tocar Guardar.");
  };
  vista();
}

// ---------- Ajustes ----------
const GENERALES = [["hora", "Su hora de trabajo, L"], ["pedidoMinimo", "Pedido mínimo, L"], ["gananciaHora", "Ganancia mínima por hora de máquina, L"], ["anticipo", "Anticipo, %"], ["parteOriginal", "Hasta qué parte de la original, %"],
  ["maquinas", "Lo que costaron las máquinas, L"], ["vida", "Horas de vida entre todas"], ["mantenimiento", "Mantenimiento por hora, L"], ["luz", "Luz, L por kWh"]], PCT = ["anticipo", "parteOriginal"];
const pct = n => +(n * 100).toFixed(1);
$("bAjustes").onclick = () => {
  const a = ajustes || { materiales: [], tipos: [] }, dlg = $("ajustes");
  const mat = m => `<div class="m"><input aria-label="Material" value="${esc(m.nombre)}" maxlength="30"><input aria-label="Lempiras por kilo" inputmode="decimal" value="${m.kg}"><input aria-label="Watts" inputmode="decimal" value="${m.watts}"><input aria-label="Porcentaje que falla" inputmode="decimal" value="${m.fallas === "" ? "" : pct(m.fallas)}"></div>`;
  const tip = t => `<div class="t"><input aria-label="Tipo de trabajo" value="${esc(t.nombre)}" maxlength="60"><input aria-label="Porcentaje de ganancia" inputmode="decimal" value="${t.ganancia === "" ? "" : pct(t.ganancia)}"></div>`;
  dlg.innerHTML = `<header><div><h2 id="aTitulo">Ajustes de la calculadora</h2><span class="veh">Son privados. Cambiarlos no mueve los precios que ya guardó.</span></div></header>
    <div class="cuerpo">
      <section><h3>Materiales</h3><p class="pie">Para quitar uno, borre su nombre.</p><div class="tabla" id="tMat"><div class="cab"><span>Material</span><span>L por kg</span><span>Watts</span><span>Falla, %</span></div>${a.materiales.map(mat).join("")}</div><p><button class="btn" type="button" id="masMat">Agregar material</button></p></section>
      <section><h3>Ganancia</h3><p class="pie">Parte del precio que le queda después de pagar todo.</p><div class="tabla dos" id="tTip"><div class="cab"><span>Tipo de trabajo</span><span>Ganancia, %</span></div>${a.tipos.map(tip).join("")}</div><p><button class="btn" type="button" id="masTip">Agregar tipo</button></p></section>
      <section><h3>Máquinas y tiempo</h3><p class="pie"></p><div class="campos">${GENERALES.map(([k, n]) => `<label>${n}<input name="${k}" inputmode="decimal" value="${a[k] === undefined ? "" : PCT.includes(k) ? pct(a[k]) : +(+a[k]).toFixed(2)}"></label>`).join("")}</div></section>
    </div>${BARRA}`;
  $("masMat").onclick = () => { $("tMat").insertAdjacentHTML("beforeend", mat({ nombre: "", kg: "", watts: "", fallas: "" })); $("tMat").lastElementChild.firstElementChild.focus(); };
  $("masTip").onclick = () => { $("tTip").insertAdjacentHTML("beforeend", tip({ nombre: "", ganancia: "" })); $("tTip").lastElementChild.firstElementChild.focus(); };
  ventana(dlg, { al_guardar: async () => {
    const n = e => { const t = e.value.replace(/[^\d.]/g, ""); if (!t || Number.isNaN(+t)) { e.focus(); throw new Error("Falta un número."); } return +t; };
    const nuevo = {
      materiales: [...dlg.querySelectorAll(".m")].filter(r => r.children[0].value.trim()).map(r => ({ nombre: r.children[0].value.trim(), kg: n(r.children[1]), watts: n(r.children[2]), fallas: n(r.children[3]) / 100 })),
      tipos: [...dlg.querySelectorAll(".t")].filter(r => r.children[0].value.trim()).map(r => ({ nombre: r.children[0].value.trim(), ganancia: n(r.children[1]) / 100 })),
      ...Object.fromEntries(GENERALES.map(([k]) => { const v = n(dlg.querySelector(`[name="${k}"]`)); return [k, PCT.includes(k) ? v / 100 : v]; })),
    };
    ajustes = (await api("ajustes", nuevo)).ajustes; decir("Ajustes guardados.");
  } });
};

// ---------- Respaldo ----------
$("bRespaldo").onclick = () => {
  const cel = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const filas = [["Código", "Pieza", "Precio L", "En la página", "Se muestra", "Aclaración", "Costo L", "Mínimo L", "Notas"], ...ITEMS.map(p => { const x = de(p.codigo); return [p.codigo, p.nombre, x.precio, x.publico ? "Sí" : "No", x.desde ? "Desde" : "Fijo", x.unidad, x.costo, x.minimo, x.notas]; })];
  const a = document.createElement("a"), hoy = new Date();
  a.href = URL.createObjectURL(new Blob(["\ufeff" + filas.map(f => f.map(cel).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
  a.download = `Precios HC Customs ${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}.csv`;
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};

// ---------- Inicio ----------
$("cat").innerHTML = `<option value="">Todas las categorías</option>` + D.categorias.filter(c => ITEMS.some(p => p.cat === c.id)).map(c => `<option value="${c.id}">${esc(c.nombre)}</option>`).join("");
try {
  const d = await api("datos");
  datos = d.piezas; ajustes = d.ajustes; pintar(); $("panel").hidden = $("bRespaldo").hidden = false;
} catch (e) { $("resumen").textContent = "No se pudo abrir."; $("aviso").textContent = e.message; $("aviso").hidden = false; $("bAjustes").disabled = true; }
