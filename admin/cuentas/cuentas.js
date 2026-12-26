{
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const L = n => 'L ' + Math.round(Math.abs(n)).toLocaleString('en-US');
const L2 = n => 'L ' + Math.abs(n).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const corto = n => n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : String(Math.round(n));
const MES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const CAT = {
  entrada: ['Piezas de vehículos', 'Cortadores', 'Otros pedidos', 'Diseño', 'Venta de equipo', 'Préstamos'],
  salida: ['Máquinas', 'Filamento', 'Archivos 3D', 'Fletes e impuestos', 'Repuestos y herramientas', 'Programas y web', 'Cursos', 'Luz', 'Otros gastos', 'Préstamos']
};
const SIMB = {USD: 'US$', EUR: '€'};
const FILTROS = [['todo', 'Todos'], ['entrada', 'Entradas'], ['salida', 'Salidas'], ['completar', 'Por completar'], ['pendiente', 'Pendientes de pago']];

let filas = [], listo = false;
let ver = {t: 'todo', mes: '', q: ''};
let edit = null;          // {id} del que se está editando, id null si es nuevo
let borrado = null, reloj = null, repAbierto = false;

const hoy = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-'); };
const num = t => { const s = String(t).replace(/[^\d.,]/g, '').replace(/,(?=\d{3}(\D|$))/g, '').replace(',', '.'); const n = parseFloat(s); return s && isFinite(n) ? n : null; };
const mesTxt = m => { const [a, b] = m.split('-'); return MES[b - 1] + ' ' + a; };
const dia = f => { const [, m, d] = f.split('-'); return +d + ' ' + MES[m - 1].slice(0, 3); };
const falta = r => r.estado !== 'no' && (r.estado === 'duda' || r.monto == null);
const cuenta = r => r.estado === 'listo' && r.monto != null && r.categoria !== 'Préstamos'; // un préstamo no es venta ni gasto
const suma = a => a.reduce((s, r) => s + r.monto, 0);

function avisar(t, entrar) { $('aviso').hidden = !t; $('avisoT').textContent = t || ''; $('avisoB').hidden = !entrar; }
// La página no permite estilos dentro del HTML, así que los tamaños se ponen aparte
const medir = el => el.querySelectorAll('[data-p]').forEach(i => i.style[i.dataset.e] = i.dataset.p + '%');

function pintar() {
  if (!listo) return;
  const ok = filas.filter(cuenta), en = ok.filter(r => r.tipo === 'entrada'), sa = ok.filter(r => r.tipo === 'salida');
  const E = suma(en), S = suma(sa), neto = E - S;
  const trab = en.filter(r => r.categoria !== 'Venta de equipo'), T = suma(trab);
  const maq = suma(sa.filter(r => r.categoria === 'Máquinas'));
  const pend = filas.filter(r => r.estado === 'pendiente' && r.monto != null);
  const pc = suma(pend.filter(r => r.tipo === 'entrada')), pp = suma(pend.filter(r => r.tipo === 'salida'));

  if (!filas.length) {
    $('t1').textContent = 'Cómo vamos'; $('big').textContent = 'L 0';
    $('lead').textContent = 'Anotá tu primera entrada o salida y aquí vas a ver cuánto llevás.';
  } else {
    const ini = ok.map(r => r.fecha).sort()[0];
    $('t1').textContent = neto < 0 ? 'Falta por recuperar' : 'Ganancia hasta hoy';
    $('big').textContent = L(neto);
    $('lead').innerHTML = `Entró <b class="g">${L(E)}</b> y salió <b>${L(S)}</b>` + (ini ? ` desde el ${+ini.slice(8)} de ${MES[ini.slice(5, 7) - 1]}.` : '.') +
      (pc ? ` Te deben <b>${L(pc)}</b>.` : '') + (pp ? ` Falta pagar <b>${L(pp)}</b>.` : '');
  }

  const meses = [...new Set(filas.map(r => r.fecha.slice(0, 7)))].sort();
  if (meses.length) { // sin huecos entre el primer mes y el actual
    const fin = [hoy().slice(0, 7), meses.at(-1)].sort().at(-1); let [a, m] = meses[0].split('-').map(Number); const lista = [];
    for (let k = 0; k < 240; k++) { const x = a + '-' + String(m).padStart(2, '0'); lista.push(x); if (x >= fin) break; if (++m > 12) { m = 1; a++; } }
    const ult = lista.slice(-6), t = x => [suma(en.filter(r => r.fecha.startsWith(x))), suma(sa.filter(r => r.fecha.startsWith(x)))];
    const v = ult.map(t), tope = Math.max(1, ...v.flat());
    $('ch').innerHTML = ult.map((x, i) => `<button type="button" data-mes="${x}" aria-pressed="${ver.mes === x}" aria-label="${mesTxt(x)}: entró ${L(v[i][0])}, salió ${L(v[i][1])}"><div class="bars">` +
      `<div class="bar g"><span>${corto(v[i][0])}</span><i data-e="height" data-p="${v[i][0] / tope * 84}"></i></div><div class="bar"><span>${corto(v[i][1])}</span><i data-e="height" data-p="${v[i][1] / tope * 84}"></i></div></div><small>${MES[x.slice(5) - 1].slice(0, 3)}</small></button>`).join(''); medir($('ch'));
    const op = '<option value="">Todos los meses</option>' + lista.slice().reverse().map(x => `<option value="${x}">${mesTxt(x)}</option>`).join('');
    if ($('mes').dataset.op !== op) { $('mes').innerHTML = op; $('mes').dataset.op = op; }
  } else { $('ch').innerHTML = ''; $('mes').innerHTML = '<option value="">Todos los meses</option>'; }
  $('mes').value = ver.mes; $('key').hidden = !meses.length;

  $('nums').innerHTML = [
    ['Trabajos cobrados', T, trab.length + (trab.length === 1 ? ' cobro' : ' cobros')],
    ['Equipo vendido', E - T, 'no es venta de trabajo'],
    ['Metido en máquinas', maq, S ? Math.round(maq / S * 100) + ' % de lo que salió' : ''],
    ['Material y gastos', S - maq, 'filamento, archivos, fletes']
  ].map(x => `<div><span>${x[0]}</span><strong>${L(x[1])}</strong><span>${x[2]}</span></div>`).join('');

  const cats = (rs, el) => {
    const g = {}; rs.forEach(r => g[r.categoria] = (g[r.categoria] || 0) + r.monto);
    const o = Object.entries(g).sort((a, b) => b[1] - a[1]), m = o[0]?.[1] || 1;
    el.innerHTML = o.map(([k, v]) => `<div><span>${esc(k)}</span><b>${L(v)}</b><i data-e="width" data-p="${Math.max(1, v / m * 100)}"></i></div>`).join('') || '<p>Todavía nada.</p>'; medir(el);
  };
  cats(sa, $('catS')); cats(en, $('catE')); $('split').hidden = !ok.length;
  const prom = trab.length ? T / trab.length : 0;
  $('pace').innerHTML = prom ? `En promedio cobrás <b>${L(prom)}</b> por trabajo.` + (neto < 0 ? ` A ese ritmo faltan unos <b>${Math.ceil(-neto / prom)} trabajos</b> para salir a mano, sin contar el material de cada uno.` : '') : '';

  const n = filas.filter(falta).length;
  $('todo').hidden = !n;
  $('todoT').textContent = n === 1 ? 'Hay 1 movimiento por completar. No suma hasta que le pongás el monto o lo confirmés.' : `Hay ${n} movimientos por completar. No suman hasta que les pongás el monto o los confirmés.`;
  $('chips').innerHTML = FILTROS.map(([k, t]) => `<button type="button" data-t="${k}" aria-pressed="${ver.t === k}">${t}${k === 'completar' && n ? ' (' + n + ')' : ''}</button>`).join('');
  lista();
}

function lista() {
  const q = ver.q.trim().toLowerCase(), foco = document.activeElement?.dataset?.id;
  const r = filas.filter(r => (!ver.mes || r.fecha.startsWith(ver.mes)) &&
    (ver.t === 'todo' || r.tipo === ver.t || (ver.t === 'completar' && falta(r)) || (ver.t === 'pendiente' && r.estado === 'pendiente')) &&
    (!q || [r.concepto, r.persona, r.nota, r.categoria].join(' ').toLowerCase().includes(q)))
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.creado || 0) - (a.creado || 0));
  let h = '', mes = '';
  for (const x of r) {
    const m = x.fecha.slice(0, 7);
    if (m !== mes) {
      const g = r.filter(y => y.fecha.startsWith(m) && cuenta(y)), e = suma(g.filter(y => y.tipo === 'entrada')), s = suma(g.filter(y => y.tipo === 'salida'));
      h += `<div class="mes"><h3>${mesTxt(m)[0].toUpperCase() + mesTxt(m).slice(1)}</h3><span>Entró ${L(e)}, salió ${L(s)}</span></div>`; mes = m;
    }
    const f = x.estado === 'no' ? 'No se cuenta' : x.monto == null ? 'Falta el monto' : x.estado === 'duda' ? 'Sin confirmar, no suma' : x.estado === 'pendiente' ? (x.tipo === 'entrada' ? 'Falta que te paguen' : 'Falta pagarlo') : x.categoria === 'Préstamos' ? 'No suma como ' + (x.tipo === 'entrada' ? 'venta' : 'gasto') : '';
    const s = [x.categoria, x.persona, x.orig ? (SIMB[x.orig.mon] || x.orig.mon) + ' ' + x.orig.m : ''].filter(Boolean).map(esc).join(', ');
    const mt = x.monto == null ? '<span class="m x">L ?</span>' : `<span class="m ${cuenta(x) ? (x.tipo === 'entrada' ? 'g' : '') : 'x'}">${x.tipo === 'entrada' ? '+' : '−'} ${L(x.monto)}</span>`;
    h += `<div class="row"><button type="button" data-id="${esc(x.id)}"><time datetime="${esc(x.fecha)}">${dia(x.fecha)}</time><span><span class="c">${esc(x.concepto)}</span><br><span class="s">${f ? `<span class="f">${f}</span>. ` : ''}${s}${f && x.nota ? '<br>' + esc(x.nota) : ''}</span></span>${mt}</button>` +
      (x.estado === 'pendiente' ? `<button type="button" class="btn l q" data-pago="${esc(x.id)}">${x.tipo === 'entrada' ? 'Ya me pagaron' : 'Ya lo pagué'}</button>` : x.estado === 'duda' && x.monto != null ? `<button type="button" class="btn l q" data-ok="${esc(x.id)}">Sí cuenta</button>` : '') + '</div>';
  }
  $('lista').innerHTML = h || `<p class="vacio"><b>${filas.length ? 'Nada con ese filtro' : 'Aquí van a salir tus movimientos'}</b>${filas.length ? 'Probá con otro mes o borrá la búsqueda.' : 'Cada venta y cada compra que anotés queda en esta lista, ordenada por mes.'}</p>`;
  if (foco) document.querySelector(`[data-id="${CSS.escape(foco)}"]`)?.focus();
}

/* ---- formulario ---- */
const tipo = () => $('tS').checked ? 'salida' : 'entrada';
function opciones(cat) {
  const t = tipo(), c = CAT[t].slice(); if (cat && !c.includes(cat)) c.push(cat);
  const antes = cat ?? $('categoria').value;
  $('categoria').innerHTML = '<option value="">Elegí una</option>' + c.map(x => `<option>${esc(x)}</option>`).join('');
  $('categoria').value = c.includes(antes) ? antes : '';
  $('pl').textContent = t === 'entrada' ? 'Cliente' : 'Dónde lo compraste';
  $('estado').options[1].textContent = t === 'entrada' ? 'Falta que me paguen' : 'Falta pagarlo';
}
const raiz = t => t.trim().toLowerCase().split(/\s+/)[0].replace(/e?s$/, '');
function sugerir() { // misma categoría que la última vez que anotaste algo parecido
  const p = raiz($('concepto').value); if ($('categoria').value || p.length < 4) return;
  const r = filas.filter(r => r.tipo === tipo() && raiz(r.concepto) === p).sort((a, b) => (b.creado || 0) - (a.creado || 0))[0];
  if (r) $('categoria').value = r.categoria;
}
function cambio() {
  const mon = $('moneda').value, ext = mon !== 'HNL';
  $('tcw').hidden = !ext; $('tcm').textContent = mon === 'EUR' ? 'euro' : 'dólar';
  const m = num($('monto').value), tc = num($('tc').value);
  $('eq').textContent = ext && m != null && tc ? 'Son ' + L2(m * tc) : ''; $('eq').hidden = !$('eq').textContent;
}
function repetir() { // lo último distinto que anotaste, para no escribirlo otra vez
  const v = new Map();
  if (!edit?.id) for (const r of filas.filter(r => r.tipo === tipo() && !/ni idea|cuaderno|\?/i.test(r.concepto)).sort((a, b) => (b.creado || 0) - (a.creado || 0))) { if (v.size >= 4) break; const k = r.concepto.toLowerCase(); if (!v.has(k)) v.set(k, r); }
  $('rec').innerHTML = [...v.values()].map(r => `<button type="button" data-r="${esc(r.id)}">${esc(r.concepto)}</button>`).join('');
}
function resumen() { $('masT').textContent = 'Más detalles: ' + ($('fecha').value === hoy() ? 'hoy' : $('fecha').value ? dia($('fecha').value) : 'sin fecha') + ', ' + $('estado').selectedOptions[0].textContent.toLowerCase(); }
function tasa(mon) { const r = filas.filter(r => r.orig?.mon === mon && r.orig.tc).sort((a, b) => b.fecha.localeCompare(a.fecha))[0]; return r ? r.orig.tc : mon === 'EUR' ? 29 : 27; }
function abrir(t, r, borrador) {
  edit = {id: r?.id || null}; const d = borrador || {
    tipo: r?.tipo || t, monto: r ? (r.orig ? r.orig.m : r.monto ?? '') : '', moneda: r?.orig?.mon || 'HNL', tc: r?.orig?.tc || '',
    concepto: r?.concepto || '', categoria: r?.categoria || '', fecha: r?.fecha || hoy(), persona: r?.persona || '', nota: r?.nota || '', estado: r?.estado || 'listo'};
  $('dt').textContent = r ? 'Editar movimiento' : 'Anotar movimiento';
  $('tE').checked = d.tipo === 'entrada'; $('tS').checked = d.tipo === 'salida'; opciones(d.categoria);
  for (const k of ['monto', 'moneda', 'tc', 'concepto', 'fecha', 'persona', 'nota', 'estado']) $(k).value = d[k];
  $('gente').innerHTML = [...new Set(filas.map(x => x.persona).filter(Boolean))].map(x => `<option value="${esc(x)}">`).join('');
  $('borrar').hidden = !r; $('err').hidden = true; $('mas').open = !!r; repetir(); resumen(); cambio();
  if (!$('dlg').open) $('dlg').showModal();
  $('monto').focus();
}
const borrador = () => ({tipo: tipo(), ...Object.fromEntries(['monto', 'moneda', 'tc', 'concepto', 'categoria', 'fecha', 'persona', 'nota', 'estado'].map(k => [k, $(k).value]))});
const error = t => { $('err').textContent = t; $('err').hidden = false; };

function guardar(ev) {
  ev.preventDefault();
  const b = borrador(), m = num(b.monto), ext = b.moneda !== 'HNL', tc = num(b.tc);
  if (!b.concepto.trim()) { error('Escribí qué vendiste o compraste.'); return $('concepto').focus(); }
  if (!b.categoria) { error('Elegí la categoría.'); return $('categoria').focus(); }
  if (!b.fecha) { error('Poné la fecha.'); $('mas').open = true; return $('fecha').focus(); }
  if (b.monto.trim() && m == null) { error('El monto tiene que ser un número.'); return $('monto').focus(); }
  if (ext && m != null && !tc) { error('Poné a cuánto está el cambio.'); return $('tc').focus(); }
  const d = {tipo: b.tipo, concepto: b.concepto.trim(), categoria: b.categoria, fecha: b.fecha, persona: b.persona.trim(), nota: b.nota.trim(), estado: b.estado,
    monto: m == null ? null : ext ? Math.round(m * tc * 100) / 100 : m, orig: ext && m != null ? {m, mon: b.moneda, tc} : null};
  if (edit.id) Cuentas.guardar(edit.id, {...filas.find(r => r.id === edit.id), ...d}); else Cuentas.nuevo(d);
  $('dlg').close(); $('deshacer').hidden = true; toast('Anotado: ' + d.concepto + (d.monto == null ? ', falta el monto' : ', ' + L(d.monto)));
}
function toast(t) { $('toastT').textContent = t; $('toast').hidden = false; clearTimeout(reloj); reloj = setTimeout(() => $('toast').hidden = true, 9000); }

$('f').addEventListener('submit', guardar);
$('cerrar').onclick = () => $('dlg').close();
$('dlg').addEventListener('close', () => { edit = null; });
$('nuevaE').onclick = () => abrir('entrada'); $('nuevaS').onclick = () => abrir('salida');
$('tE').onchange = $('tS').onchange = () => { opciones(); repetir(); resumen(); };
$('fecha').onchange = $('estado').onchange = resumen;
$('rec').onclick = e => { const r = filas.find(r => r.id === e.target.closest('[data-r]')?.dataset.r); if (!r) return; $('concepto').value = r.concepto; $('categoria').value = r.categoria; if (!$('monto').value.trim()) $('monto').focus(); };
$('moneda').onchange = () => { const m = $('moneda').value; if (m !== 'HNL') $('tc').value = tasa(m); cambio(); };
$('monto').oninput = $('tc').oninput = cambio;
$('concepto').onchange = sugerir;
$('borrar').onclick = () => {
  const r = filas.find(x => x.id === edit?.id); if (!r) return;
  Cuentas.borrar(r.id); borrado = r; $('dlg').close(); $('deshacer').hidden = false; toast('Borraste ' + r.concepto);
};
$('deshacer').onclick = () => { if (!borrado) return; Cuentas.guardar(borrado.id, borrado); borrado = null; $('toast').hidden = true; };
$('lista').onclick = e => {
  const p = e.target.closest('[data-pago],[data-ok]'), b = e.target.closest('[data-id]');
  if (p) { const r = filas.find(x => x.id === (p.dataset.pago || p.dataset.ok)); if (r) Cuentas.guardar(r.id, {...r, estado: 'listo', ...(p.dataset.pago ? {fecha: hoy()} : {})}); }
  else if (b) { const r = filas.find(x => x.id === b.dataset.id); if (r) abrir(r.tipo, r); }
};
$('chips').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { ver.t = b.dataset.t; pintar(); document.querySelector(`[data-t="${ver.t}"]`).focus(); } };
$('ch').onclick = e => { const b = e.target.closest('[data-mes]'); if (b) { ver.mes = ver.mes === b.dataset.mes ? '' : b.dataset.mes; pintar(); document.querySelector(`[data-mes="${b.dataset.mes}"]`)?.focus({preventScroll: true}); if (ver.mes) $('chips').scrollIntoView({block: 'center'}); } };
$('mes').onchange = () => { ver.mes = $('mes').value; pintar(); };
$('q').oninput = () => { ver.q = $('q').value; if (listo) lista(); };
$('todoB').onclick = () => { ver = {t: 'completar', mes: '', q: ''}; $('q').value = ''; pintar(); $('chips').scrollIntoView({block: 'start'}); };

$('exportar').onclick = async () => {
  const c = v => '"' + String(v ?? '').replace(/^([=+\-@])/, "'$1").replace(/"/g, '""') + '"';
  const t = [['Fecha', 'Tipo', 'Concepto', 'Categoría', 'Cliente o tienda', 'Monto L', 'Moneda original', 'Monto original', 'Cambio', 'Estado', 'Nota'],
    ...filas.slice().sort((a, b) => a.fecha.localeCompare(b.fecha)).map(r => [r.fecha, r.tipo, r.concepto, r.categoria, r.persona, r.monto, r.orig?.mon, r.orig?.m, r.orig?.tc, r.estado, r.nota])].map(f => f.map(c).join(',')).join('\r\n');
  avisoArchivo(await bajar('cuentas-hc-customs-' + hoy() + '.csv', new Blob(['\ufeff' + t], {type: 'text/csv'})));
};
const avisoArchivo = ok => { $('deshacer').hidden = true; toast(ok ? 'Listo, ya se guardó.' : 'No se guardó nada.'); };
// En el celular abre el menú de compartir (WhatsApp, Drive, archivos); en la computadora lo descarga
async function bajar(nombre, blob) {
  const f = new File([blob], nombre, {type: blob.type});
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({files: [f]})) {
    try { await navigator.share({files: [f]}); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
}
$('respaldo').onclick = async () => avisoArchivo(await bajar('respaldo-cuentas-' + hoy() + '.json', new Blob([JSON.stringify({movimientos: filas, reporte: Cuentas.reporte()}, null, 1)], {type: 'application/json'})));
$('traer').onclick = () => $('archivo').click();
$('archivo').onchange = async () => {
  const f = $('archivo').files[0]; $('archivo').value = ''; if (!f) return; $('deshacer').hidden = true;
  try {
    let j; try { j = JSON.parse(await f.text()); } catch { throw new Error('Ese archivo no es un respaldo de cuentas.'); }
    const r = await Cuentas.traerRespaldo(j); toast((r.guardados ? `Se agregaron ${r.guardados} movimientos.` : 'No faltaba ninguno.') + (r.malos.length ? ` ${r.malos.length} no se pudieron leer.` : ''));
  } catch (e) { toast(e.message); }
};

/* ---- reporte ---- */
const REP = {per: '', para: '', mensaje: 'Así va el negocio.', nota: '', meta: '', fotos: true, cobrar: true, lista: '', nombres: false};
const RC = {per: 'rPer', para: 'rPara', mensaje: 'rMsg', meta: 'rMeta', nota: 'rNota', fotos: 'rFotos', cobrar: 'rCobrar', lista: 'rLista', nombres: 'rNom'};
let rep = {...REP}, hojas = [], rTurno = 0, rReloj = null, rLeido = false;
const poner = () => { for (const k in RC) { const e = $(RC[k]); if (e.type === 'checkbox') e.checked = rep[k]; else e.value = rep[k]; } $('rNomW').hidden = !rep.lista; };
const sacar = () => { for (const k in RC) { const e = $(RC[k]); rep[k] = e.type === 'checkbox' ? e.checked : e.value; } $('rNomW').hidden = !rep.lista; };
async function dibujar() {
  const n = ++rTurno;
  try {
    const h = await Reporte.paginas(filas, cuenta, {...rep, para: rep.para.trim()}, hoy()); if (n !== rTurno) return;
    hojas = h; h.forEach(c => { c.setAttribute('role', 'img'); c.setAttribute('aria-label', c.dataset.texto || 'Lista de movimientos'); });
    const p = $('rHojas'), s = p.scrollTop; p.replaceChildren(...h); p.scrollTop = s; $('rImg').disabled = $('rPdf').disabled = false; $('rEst').textContent = h.length > 1 ? `Son ${h.length} hojas. El PDF las trae todas, la imagen solo la primera.` : '';
  } catch { if (n === rTurno) $('rEst').textContent = 'No se pudo armar el reporte. Cerralo y abrilo otra vez.'; }
}
function abrirRep() {
  if (!listo) return;
  $('rPer').innerHTML = '<option value="">Desde el inicio</option>' + [...new Set(filas.filter(cuenta).map(r => r.fecha.slice(0, 7)))].sort().reverse().map(m => `<option value="${m}">${mesTxt(m)}</option>`).join('');
  $('rImg').disabled = $('rPdf').disabled = true; $('rEst').textContent = 'Armando el reporte.'; poner(); if (!$('rep').open) $('rep').showModal();
  if (!rLeido) { rLeido = true; const d = Cuentas.reporte(); if (d) { for (const k in REP) if (k !== 'per' && typeof d[k] === typeof REP[k]) rep[k] = d[k]; poner(); } }
  dibujar();
}
async function guardarRep(tipo) {
  $('rImg').disabled = $('rPdf').disabled = true; $('rEst').textContent = 'Preparando el archivo.';
  const nom = 'reporte-hc-customs-' + (rep.per || hoy());
  try {
    const data = tipo === 'pdf' ? await Reporte.pdf(hojas) : await Reporte.blob(hojas[0], 'image/jpeg');
    $('rEst').textContent = await bajar(nom + (tipo === 'pdf' ? '.pdf' : '.jpg'), data) ? 'Listo, ya se guardó.' : 'No se guardó.';
    const {per, ...d} = rep; Cuentas.guardarReporte(d);
  } catch { $('rEst').textContent = 'No se pudo guardar. Probá otra vez.'; }
  $('rImg').disabled = $('rPdf').disabled = false;
}
$('hacerRep').onclick = abrirRep; $('rCerrar').onclick = () => $('rep').close(); $('rImg').onclick = () => guardarRep('img'); $('rPdf').onclick = () => guardarRep('pdf');
for (const k in RC) $(RC[k]).addEventListener('input', () => { sacar(); clearTimeout(rReloj); rReloj = setTimeout(dibujar, 250); });

/* ---- datos ---- */
let espera = null;
function estado(s) {
  clearTimeout(espera);
  const n = s.faltan === 1 ? 'Hay 1 movimiento guardado solo en este aparato. ' : s.faltan ? `Hay ${s.faltan} movimientos guardados solo en este aparato. ` : '';
  if (s.estado === 'vencida') return avisar('Tu entrada venció. ' + n + (n ? 'Volvé a entrar para subirlo.' : 'Volvé a entrar para ver tus movimientos.'), true);
  if (s.malos) return avisar('Hay un movimiento que no se pudo subir. Abrilo, revisá el monto y la fecha, y guardalo otra vez.');
  if (s.estado === 'sinred') return avisar(n ? n + 'Se sube solo cuando vuelva la señal.' : 'Sin conexión. Podés anotar igual, se sube solo cuando vuelva la señal.');
  if (s.estado === 'error') return avisar(n + 'No se pudo hablar con tu base de datos. Se intenta otra vez cada minuto.');
  avisar(''); if (n) espera = setTimeout(() => avisar(n + 'Subiendo…'), 4000);
}
$('avisoB').onclick = () => location.reload();
Cuentas.abrir(s => {
  filas = s.filas.filter(r => /^\d{4}-\d\d-\d\d$/.test(r.fecha) && CAT[r.tipo]); filas.forEach(r => { if (typeof r.monto !== 'number') r.monto = null; });
  estado(s); if (s.cargado) { listo = true; pintar(); } else if (s.estado !== 'cargando') $('lead').textContent = 'No se pudieron traer tus movimientos.';
});
}
