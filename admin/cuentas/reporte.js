// Dibuja el reporte en hojas tamaño carta. Lo mismo que se ve es lo que se guarda.
{
const W = 1275, H = 1650, M = 80, CW = W - 2 * M, ESC = 1.6;
const C = {ink: '#0b0b0b', mut: '#5f5f59', line: '#d6d6d0', in: '#0a7a43', inR: '#8cc7a8', out: '#0b0b0b', outR: '#9a9a94'};
const F = 'Archivo, "Helvetica Neue", Arial, sans-serif';
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const L = n => 'L ' + Math.round(Math.abs(n)).toLocaleString('en-US');
const suma = a => a.reduce((s, r) => s + r.monto, 0);
const larga = f => +f.slice(8) + ' de ' + MES[f.slice(5, 7) - 1] + ' de ' + f.slice(0, 4);
const may = s => s[0].toUpperCase() + s.slice(1);
const raro = /ni idea/i, claro = s => raro.test(s) ? 'Venta sin detalle' : may(s.replace(/\?+$/, '').trim() || 'Sin detalle');

function hoja(e = ESC) {
  const c = document.createElement('canvas'); c.width = W * e; c.height = H * e;
  const g = c.getContext('2d'); g.scale(e, e); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); return [c, g];
}
const letra = (g, p, z) => { g.font = `${p} ${z}px ${F}`; };
function t(g, s, x, y, {p = 400, z = 22, c = C.ink, a = 'left', w = 0} = {}) {
  letra(g, p, z); g.fillStyle = c; g.textAlign = a; s = String(s);
  if (w && g.measureText(s).width > w) { while (s && g.measureText(s + '…').width > w) s = s.slice(0, -1); s = s.trimEnd() + '…'; }
  g.fillText(s, x, y); return g.measureText(s).width;
}
function parte(g, s, w, p, z, max) {
  letra(g, p, z); const r = []; let l = '';
  for (const q of String(s).trim().split(/[ \n\t]+/)) { const n = l ? l + ' ' + q : q; if (l && g.measureText(n).width > w) { r.push(l); l = q; } else l = n; }
  if (l) r.push(l); if (r.length > max) { r.length = max; r[max - 1] += '…'; } return r;
}
function raya(g, x, y, w, h = 1, c = C.line) { g.fillStyle = c; g.fillRect(x, y, w, h); }
function capas(g, x, y, w, h, verde, parado) { // barras hechas de capas, como una impresión
  if (w <= 0 || h <= 0) return; g.fillStyle = verde ? C.in : C.out; g.fillRect(x, y, w, h); g.fillStyle = verde ? C.inR : C.outR;
  if (parado) for (let k = y + h - 6; k > y; k -= 6) g.fillRect(x, k, w, 1); else for (let k = x + 6; k < x + w; k += 6) g.fillRect(k, y, 1, h);
}
const foto = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const IMG = '/admin/cuentas/img/', FOTOS = {logo: IMG + 'logo.png', piezas: [['Ducto de Ford Focus ST', IMG + 'ducto-focus.jpg'], ['Alerones de Yamaha MT-09', IMG + 'alerones-mt09.jpg'], ['Soporte para GoPro', IMG + 'soporte-gopro.jpg'], ['Cortadores de casita', IMG + 'cortadores-casita.jpg']]};
let imgs = null;
async function preparar() {
  await Promise.all([400, 600, 700, 800].map(p => document.fonts.load(`${p} 20px Archivo`).catch(() => 0)));
  imgs ??= {logo: await foto(FOTOS.logo), piezas: await Promise.all(FOTOS.piezas.map(async ([n, s]) => [n, await foto(s)]))};
}
function cabeza(g, o, rango, alto, que = 'Reporte del negocio') {
  g.fillStyle = '#0b0b0b'; g.fillRect(0, 0, W, alto);
  const l = alto * .5; g.drawImage(imgs.logo, M, (alto - l) / 2, l * imgs.logo.width / imgs.logo.height, l);
  const x = M + l + 26, m = alto / 2;
  t(g, 'HC Customs', x, m - 4, {p: 800, z: alto > 150 ? 46 : 34, c: '#fff'}); t(g, que, x, m + 34, {z: 24, c: '#c9c9c3'});
  if (o.para) t(g, 'Para ' + o.para, W - M, m - 4, {p: 700, z: 32, c: '#fff', a: 'right', w: 520});
  t(g, rango, W - M, m + 34, {z: 22, c: '#c9c9c3', a: 'right'});
}
function pie(g, hoy, n, de) {
  t(g, 'Hecho el ' + larga(hoy) + '. Montos en lempiras.', M, H - 42, {z: 19, c: C.mut});
  if (de > 1) t(g, `Hoja ${n} de ${de}`, W - M, H - 42, {z: 19, c: C.mut, a: 'right'});
}

async function paginas(filas, cuenta, o, hoy) {
  await preparar();
  const todas = filas.filter(cuenta), ok = todas.filter(r => !o.per || r.fecha.startsWith(o.per)).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const en = ok.filter(r => r.tipo === 'entrada'), sa = ok.filter(r => r.tipo === 'salida'), trab = en.filter(r => r.categoria !== 'Venta de equipo');
  const E = suma(en), S = suma(sa), T = suma(trab), maq = suma(sa.filter(r => r.categoria === 'Máquinas')), neto = E - S;
  const rango = o.per ? may(MES[o.per.slice(5) - 1]) + ' de ' + o.per.slice(0, 4) : ok.length ? 'Del ' + larga(ok[0].fecha) + ' a hoy' : 'Desde el inicio';
  const [c, g] = hoja(), B = [];

  if (o.mensaje.trim()) { const l = parte(g, o.mensaje, CW, 400, 29, 3); B.push([l.length * 38, y => l.forEach((s, i) => t(g, s, M, y + 28 + i * 38, {z: 29}))]); }

  B.push([128, y => {
    const w = t(g, L(T), M - 4, y + 112, {p: 800, z: 146}), x = M + w + 34;
    t(g, !trab.length ? 'sin cobros anotados' : trab.length === 1 ? 'cobrados, en 1 pago' : `cobrados, en ${trab.length} pagos`, x, y + 56, {p: 700, z: 32, c: C.in});
    const n = o.nota.trim() ? o.nota.replace(/\bL (?=\d)/g, 'L\u00a0') : trab.length ? `En promedio, ${L(T / trab.length)} por pago.` : '';
    parte(g, n, W - M - x, 400, 23, 2).forEach((s, i) => t(g, s, x, y + 90 + i * 29, {z: 23, c: C.mut}));
  }]);

  const nums = [['Entró en total', E, E - T ? L(E - T) + ' por equipo vendido' : E ? 'todo por trabajos' : ''], ['Salió en total', S, sa.length + ' compras y pagos'],
    ['Metido en máquinas', maq, maq ? Math.round(maq / S * 100) + ' % de lo que salió' : ''],
    [neto < 0 ? (o.per ? 'Faltó en el mes' : 'Falta por recuperar') : (o.per ? 'Quedó en el mes' : 'Ganancia'), neto, neto < 0 && !o.per && E ? 'ya regresó el ' + Math.floor(E / S * 100) + ' %' : '']];
  B.push([116, y => { raya(g, M, y, CW, 2, C.ink); nums.forEach((n, i) => { const x = M + i * CW / 4 + (i ? 18 : 0); if (i) raya(g, x - 18, y + 16, 1, 96);
    t(g, n[0], x, y + 38, {z: 21, c: C.mut}); t(g, L(n[1]), x, y + 78, {p: 700, z: 37, c: i === 3 && neto >= 0 ? C.in : C.ink}); t(g, n[2], x, y + 106, {z: 19, c: C.mut, w: CW / 4 - 30}); }); }]);

  const cw = 520, x2 = M + cw + 60, w2 = CW - cw - 60;
  const g1 = {}; sa.forEach(r => g1[r.categoria] = (g1[r.categoria] || 0) + r.monto);
  let cats = Object.entries(g1).sort((a, b) => b[1] - a[1]); if (cats.length > 5) { const r = cats.slice(4); cats = [...cats.slice(0, 4), ['Lo demás', r.reduce((s, x) => s + x[1], 0)]]; }
  const fin = o.per || [hoy.slice(0, 7), todas.map(r => r.fecha.slice(0, 7)).sort().at(-1) || ''].sort().at(-1), ini = todas.map(r => r.fecha.slice(0, 7)).sort()[0] || fin, ms = [];
  for (let [a, m] = fin.split('-').map(Number), k = 0; k < 6; k++) { const s = a + '-' + String(m).padStart(2, '0'); if (s < ini) break; ms.unshift(s); if (!--m) { m = 12; a--; } }
  B.push([304, y => {
    t(g, 'Mes por mes', M, y + 26, {p: 700, z: 28});
    const v = ms.map(m => ['entrada', 'salida'].map(q => suma(todas.filter(r => r.tipo === q && r.fecha.startsWith(m))))), top = Math.max(1, ...v.flat()), base = y + 236, alto = 160, an = cw / ms.length, bw = Math.min(52, an * .4);
    ms.forEach((m, i) => { const cx = M + an * (i + .5); g.globalAlpha = o.per && m !== o.per ? .35 : 1;
      v[i].forEach((n, k) => { const h = n / top * alto, x = k ? cx + 3 : cx - bw - 3; capas(g, x, base - h, bw, h, !k, true); t(g, n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : Math.round(n), x + bw / 2, base - h - 8, {z: 18, a: 'center', c: k ? C.ink : C.in}); });
      raya(g, cx - an / 2 + 8, base + 1, an - 16); t(g, may(MES[m.slice(5) - 1]).slice(0, an < 100 ? 3 : 10), cx, base + 28, {z: 20, a: 'center', c: C.mut}); g.globalAlpha = 1; });
    let x = M; capas(g, x, base + 48, 18, 18, true, true); x += 28; x += t(g, 'Entró', x, base + 64, {z: 20}) + 26; capas(g, x, base + 48, 18, 18, false, true); t(g, 'Salió', x + 28, base + 64, {z: 20});
    t(g, 'En qué se fue', x2, y + 26, {p: 700, z: 28});
    cats.forEach(([n, m], i) => { const yy = y + 66 + i * 49; t(g, n, x2, yy, {z: 21}); t(g, L(m), W - M, yy, {p: 600, z: 21, a: 'right'}); capas(g, x2, yy + 9, Math.max(3, m / cats[0][1] * w2), 11, false); });
    if (!cats.length) t(g, 'No hubo gastos.', x2, y + 66, {z: 21, c: C.mut});
  }]);

  if (o.fotos) { const s = (CW - 60) / 4; B.push([s + 32, y => imgs.piezas.forEach(([n, i], k) => { const x = M + k * (s + 20); g.drawImage(i, x, y, s, s); t(g, n, x, y + s + 27, {z: 20, w: s}); })]); }

  // no salen los que no dicen qué fue
  const top = trab.filter(r => !/ni idea|cuaderno|\?/i.test(r.concepto)).sort((a, b) => b.monto - a.monto).slice(0, 5);
  const cob = o.cobrar ? filas.filter(r => r.tipo === 'entrada' && r.estado === 'pendiente' && r.monto != null && r.categoria !== 'Préstamos').sort((a, b) => b.monto - a.monto).slice(0, 4) : [], meta = o.meta.trim() ? parte(g, o.meta, 460, 600, 24, 3) : [];
  const der = []; if (cob.length) der.push(['Falta que me paguen', cob]);
  const izq = !top.length && der.length && meta.length ? der.shift() : null; // sin trabajos grandes, una cosa a cada lado
  const hI = top.length ? 44 + top.length * 36 : izq ? 44 + izq[1].length * 36 : 0, hD = der.reduce((s, d) => s + 44 + d[1].length * 36, 0) + Math.max(0, der.length - 1) * 14 + (meta.length ? (der.length ? 14 : 0) + 44 + meta.length * 32 : 0);
  if (hI || hD) B.push([Math.max(hI, hD), y => {
    const filasDe = (r, x, w, yy) => r.forEach((f, i) => { const b = yy + 66 + i * 36; const m = t(g, L(f.monto), x + w, b, {p: 600, z: 21, a: 'right'}); t(g, claro(f.concepto), x, b, {z: 21, w: w - m - 20}); });
    if (top.length) { t(g, 'Los trabajos más grandes', M, y + 26, {p: 700, z: 28}); filasDe(top, M, cw, y); }
    if (izq) { t(g, izq[0], M, y + 26, {p: 700, z: 28}); filasDe(izq[1], M, cw, y); }
    const xd = top.length || izq ? x2 : M; let yy = y;
    der.forEach(([n, r]) => { t(g, n, xd, yy + 26, {p: 700, z: 28}); filasDe(r, xd, w2, yy); yy += 44 + r.length * 36 + 14; });
    if (meta.length) { t(g, 'Mi próxima meta', xd, yy + 26, {p: 700, z: 28}); meta.forEach((s, i) => t(g, s, xd, yy + 64 + i * 32, {p: 600, z: 24, c: C.in})); }
  }]);

  const alto = 190, libre = H - 84 - alto - B.reduce((s, b) => s + b[0], 0), gap = Math.max(14, Math.min(58, libre / (B.length + .4)));
  let y = alto + gap; for (const [h, d] of B) { d(y); y += h + gap; }

  // Hojas con los movimientos: los del periodo, o el estado de cuenta con todo desde el primer día y su saldo
  const extra = [], ec = o.lista === 'todo', mov = ec ? todas.slice().sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.creado || 0) - (b.creado || 0)) : o.lista ? ok : [];
  const de1 = f => f.length ? 'Del ' + larga(f[0].fecha) + ' a hoy' : rango, tot = (a, q) => suma(a.filter(r => r.tipo === q)), signo = n => (n < -.5 ? '−' : '') + L(n);
  const pag = [[]], ALTO = 34, TOPE = 39; let saldo = 0, mesA = '', van = 0;
  for (const r of mov) {
    const m = r.fecha.slice(0, 7), nuevo = ec && m !== mesA;
    if (van + (nuevo ? 3 : 1) > TOPE) { pag.push([]); van = 0; } // un mes nunca empieza solo al pie de la hoja
    if (nuevo) { pag.at(-1).push({mes: m}); van += 1.6; mesA = m; }
    saldo += r.tipo === 'entrada' ? r.monto : -r.monto; pag.at(-1).push({r, saldo}); van++;
  }
  if (van + (ec ? 2.5 : 1.3) > TOPE) { const u = pag.at(-1); let n = 3; while (n < u.length - 1 && u.at(-n - 1).mes) n++; pag.push(u.splice(-n)); } // el total no queda solo en una hoja
  if (mov.length) pag.forEach((items, k) => {
    const [c2, q] = hoja(pag.length > 8 ? 1.1 : ESC), xS = W - M, xE = ec ? xS - 330 : xS - 170, xO = ec ? xS - 165 : xS, xc = M + 100; let yy = 196;
    [['Fecha', M, 'left'], ['Concepto', xc, 'left'], ['Entró', xE, 'right'], ['Salió', xO, 'right'], ...(ec ? [['Saldo', xS, 'right']] : [])].forEach(([s, x, a]) => t(q, s, x, yy, {p: 700, z: 21, a})); raya(q, M, yy + 12, CW, 2, C.ink); yy += 8;
    for (const {mes, r, saldo: s} of items) {
      if (mes) { const g = mov.filter(x => x.fecha.startsWith(mes)); yy += ALTO * 1.6; t(q, may(MES[mes.slice(5) - 1]) + ' ' + mes.slice(0, 4), M, yy + 2, {p: 700, z: 23}); t(q, `Entró ${L(tot(g, 'entrada'))}, salió ${L(tot(g, 'salida'))}`, xS, yy + 2, {z: 19, c: C.mut, a: 'right'}); raya(q, M, yy + 13, CW, 1, C.ink); continue; }
      yy += ALTO; const e = r.tipo === 'entrada';
      t(q, +r.fecha.slice(8) + ' ' + MES[r.fecha.slice(5, 7) - 1].slice(0, 3), M, yy + 4, {z: 19, c: C.mut}); t(q, claro(r.concepto) + (o.nombres && e && r.persona && !raro.test(r.persona) ? ', ' + r.persona : ''), xc, yy + 4, {z: 20, w: xE - xc - 120});
      t(q, L(r.monto), e ? xE : xO, yy + 4, {z: 20, a: 'right', p: 600, c: e ? C.in : C.ink}); if (ec) t(q, signo(s), xS, yy + 4, {z: 20, a: 'right', c: C.mut}); raya(q, M, yy + 13, CW);
    }
    if (k === pag.length - 1) {
      yy += 42; t(q, 'Total', xc, yy, {p: 700, z: 22}); t(q, L(tot(mov, 'entrada')), xE, yy, {p: 700, z: 22, a: 'right', c: C.in}); t(q, L(tot(mov, 'salida')), xO, yy, {p: 700, z: 22, a: 'right'});
      if (ec) { t(q, signo(saldo), xS, yy, {p: 700, z: 22, a: 'right'}); t(q, 'Saldo: todo lo que entró menos todo lo que salió hasta ese día.' + (saldo < 0 ? ' Con el signo menos, es lo que falta por recuperar.' : ''), M, yy + 40, {z: 19, c: C.mut}); }
    }
    extra.push([c2, q]);
  });
  const de = 1 + extra.length; cabeza(g, o, rango, alto); pie(g, hoy, 1, de);
  extra.forEach(([, q], i) => { cabeza(q, o, ec ? de1(mov) : rango, 130, ec ? 'Estado de cuenta' : 'Movimientos'); pie(q, hoy, i + 2, de); });
  c.dataset.texto = `Reporte de HC Customs. ${rango}. Cobrado ${L(T)} en ${trab.length} pagos. ${nums.map(n => n[0] + ' ' + L(n[1])).join('. ')}.`;
  c.dataset.sobra = Math.round(libre);
  return [c, ...extra.map(x => x[0])];
}

const blob = (c, tipo) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('sin imagen')), tipo, .92));
async function pdf(hojas) { // PDF sencillo: una imagen por hoja, tamaño carta
  const enc = new TextEncoder(), P = [], pos = []; let n = 0;
  const pon = x => { const b = typeof x === 'string' ? enc.encode(x) : x; P.push(b); n += b.length; }, obj = (i, s) => { pos[i] = n; pon(`${i} 0 obj\n${s}\nendobj\n`); };
  pon('%PDF-1.4\n'); obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, `<</Type/Pages/Count ${hojas.length}/Kids[${hojas.map((_, i) => 3 + i * 3 + ' 0 R').join(' ')}]>>`);
  for (let i = 0; i < hojas.length; i++) {
    const a = 3 + i * 3, j = new Uint8Array(await (await blob(hojas[i], 'image/jpeg')).arrayBuffer()), d = 'q 612 0 0 792 0 0 cm /I Do Q';
    obj(a, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Resources<</XObject<</I ${a + 2} 0 R>>>>/Contents ${a + 1} 0 R>>`); obj(a + 1, `<</Length ${d.length}>>\nstream\n${d}\nendstream`);
    pos[a + 2] = n; pon(`${a + 2} 0 obj\n<</Type/XObject/Subtype/Image/Width ${hojas[i].width}/Height ${hojas[i].height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${j.length}>>\nstream\n`); pon(j); pon('\nendstream\nendobj\n');
  }
  const x = n; pon(`xref\n0 ${pos.length}\n0000000000 65535 f \n` + pos.slice(1).map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<</Size ${pos.length}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(P, {type: 'application/pdf'});
}
window.Reporte = {paginas, pdf, blob};
}
