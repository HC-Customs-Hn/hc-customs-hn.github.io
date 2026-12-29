/* Página principal: catálogo, buscador, buscador por vehículo, ficha de cada pieza y solicitud a medida. */
(function () {
  const { wa, esc, norm, vehiculos, palabras, fotos, link, mensaje } = window.HC;
  const D = window.HCC, $ = id => document.getElementById(id);
  const POR_PAGINA = 24, POR_SECCION = 8;

  const AREAS = D.areas, CATS = D.categorias.filter(c => D.productos.some(p => p.cat === c.id));
  const areaDe = Object.fromEntries(CATS.map(c => [c.id, c.area]));
  const ITEMS = D.productos.map(p => Object.assign(p, { fs: fotos(p), autosL: vehiculos(p), hay: palabras(p, D.categorias.find(c => c.id === p.cat).nombre) }));
  const POR = Object.fromEntries(ITEMS.map(p => [p.codigo, p]));

  const general = wa("Hola HC Customs, vi su catálogo y quiero hacer un pedido.");
  document.querySelectorAll(".js-wa").forEach(a => { a.href = general; a.target = "_blank"; a.rel = "noopener"; });

  // Estado de la vista
  const S = { area: AREAS[0].id, cat: "todo", q: "", tema: "", tipo: "", marca: "", modelo: "", anio: "", uso: "", n: POR_PAGINA };
  const filtrando = () => !!(S.q.trim() || S.tema || S.marca);

  // ---------- Precios ----------
  // Solo llegan los que están activados en el panel privado; si no hay, la página se ve sin precios
  let PRECIOS = {};
  const textoPrecio = (x, asa) => `${x.desde ? "Desde " : ""}<b>L ${Number(x.precio).toLocaleString("en-US")}</b>${x.unidad ? " " + esc(x.unidad) : ""}${asa ? (x.unidad ? ", en ASA" : " en ASA") : ""}`;
  // En la ficha se aclara que el precio es en ASA: los otros materiales cuestan más
  const precio = (p, ficha) => { const x = PRECIOS[p.codigo], asa = ficha && p.asa; return `<p class="precio" data-precio="${p.codigo}"${asa ? " data-asa" : ""}${x ? "" : " hidden"}>${x ? textoPrecio(x, asa) : ""}</p>`; };
  fetch("/api/precios").then(r => r.ok ? r.json() : {}).then(d => {
    PRECIOS = d;
    document.querySelectorAll("[data-precio]").forEach(e => { const x = d[e.dataset.precio]; if (x) { e.innerHTML = textoPrecio(x, "asa" in e.dataset); e.hidden = false; } });
  }).catch(() => {});

  // ---------- Tarjetas ----------
  const tarjeta = p => `<article class="item" data-c="${p.codigo}">
      <div class="ph">
        <div class="slides">${p.fs.map((f, i) => `<img src="${f}" alt="${i ? "" : esc(p.nombre)}" loading="lazy" decoding="async">`).join("")}</div>
        ${p.fs.length > 1 ? `<span class="count">1 / ${p.fs.length}</span><button class="nav prev" type="button" aria-label="Foto anterior">‹</button><button class="nav next" type="button" aria-label="Foto siguiente">›</button>` : ""}
      </div>
      <div class="body">
        <span class="cod">${p.codigo}</span>
        <h3><button type="button" class="abrir">${esc(p.nombre)}</button></h3>
        ${p.vehiculo ? `<p class="veh">Para ${esc(p.vehiculo)}</p>` : ""}${precio(p)}
        <div class="acts"><a class="wa" href="${esc(wa(mensaje(p)))}" target="_blank" rel="noopener">Pedir</a><button class="btn abrir" type="button">Ver detalles</button></div>
      </div>
    </article>`;
  const aMedida = t => `<div class="nohay"><div><b>${t}</b><p>Mándanos foto y medidas: la buscamos o la diseñamos en máximo 2 días.</p></div><a class="btn dark" href="#a-medida">Pedir una pieza a medida</a></div>`;

  // ---------- Buscador ----------
  // Distancia corta entre palabras, para perdonar errores como «hylux» o «rejiya»
  function parecida(a, b) {
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0, j = 0, e = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++e > 1) return false;
      if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
    }
    return e + (a.length - i) + (b.length - j) <= 1;
  }
  // Cómo suena: rejiya = rejilla, bisera = visera
  const sonido = t => t.replace(/ll/g, "y").replace(/v/g, "b").replace(/z|c(?=[ei])/g, "s").replace(/qu|c|k/g, "k").replace(/h/g, "");
  const enRango = (v, y) => (v.de === null || y >= v.de) && (v.a === null || y <= v.a);
  const singular = t => t.length > 4 ? t.replace(/es$|s$/, "") : t;
  function coincide(p, t, floja) {
    if (/^(19|20)\d\d$/.test(t) && p.autosL.some(v => v.de !== null && enRango(v, +t))) return true;
    if (p.hay.has(t)) return true;
    if (t.length < 3) return false;
    const s = singular(t);
    for (const w of p.hay) { if (w.startsWith(s) || (s.length > 4 && w.includes(s))) return true; if (floja && s.length > 3 && parecida(sonido(s), sonido(w))) return true; }
    return false;
  }
  const VACIAS = new Set(["de", "del", "para", "la", "el", "los", "las", "un", "una", "en", "con", "mi", "y"]);
  function buscar(q) {
    const ts = norm(q).split(/[^a-z0-9]+/).filter(t => t && !VACIAS.has(t));
    if (!ts.length) return ITEMS;
    let r = ITEMS.filter(p => ts.every(t => coincide(p, t, false)));
    if (!r.length) r = ITEMS.filter(p => ts.every(t => coincide(p, t, true)));
    // Primero las que tienen la palabra exacta en el nombre
    const pts = p => ts.reduce((s, t) => s + (norm(p.nombre).split(/[^a-z0-9]+/).some(w => w === t || singular(w) === singular(t)) ? 2 : p.hay.has(t) ? 1 : 0), 0);
    return r.map((p, i) => [pts(p), i, p]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(x => x[2]);
  }

  // ---------- Buscador por vehículo ----------
  const fMarca = $("fMarca"), fModelo = $("fModelo"), fAnio = $("fAnio"), fVer = $("fVer");
  // Primero se elige carro o moto, para que Honda, Suzuki o BMW no mezclen las dos cosas.
  // En las piezas que no son de una sola categoría (cámaras, taller) es moto si el modelo ya existe entre las piezas para moto.
  const CAT_TIPO = { "piezas-para-moto": "moto", "piezas-para-carro": "carro" }, claveV = v => v.marca + "|" + v.modelo;
  const DE_MOTO = new Set(ITEMS.filter(p => p.cat === "piezas-para-moto").flatMap(p => p.autosL.map(claveV)));
  ITEMS.forEach(p => p.autosL.forEach(v => { v.tipo = CAT_TIPO[p.cat] || (DE_MOTO.has(claveV(v)) ? "moto" : "carro"); }));
  const fTipos = [...document.querySelectorAll("#fTipo button")];
  const deVehiculo = (marca, modelo, anio, tipo = S.tipo) => ITEMS.filter(p => p.autosL.some(v => v.marca === marca && (!tipo || v.tipo === tipo) && (!modelo || v.modelo === modelo) && (!anio || enRango(v, +anio))));
  // Repuestos o performance: sale cuando ya hay marca. Las piezas sin "uso" (accesorios) solo salen en Todo.
  const USOS = [["", "Todo"], ["repuesto", "Repuestos"], ["performance", "Performance"]];
  const elegidas = (uso = S.uso) => deVehiculo(S.marca, S.modelo, S.anio).filter(p => !uso || p.uso === uso);
  const usosHtml = () => USOS.map(([u, t]) => { const n = elegidas(u).length; return `<button type="button" data-uso="${u}" aria-pressed="${S.uso === u}"${n ? "" : " disabled"}>${t}<small>${n}</small></button>`; }).join("");
  const opciones = (l, vacio) => `<option value="">${vacio}</option>` + l.map(([v, n]) => `<option value="${esc(v)}">${esc(v)}${n ? ` (${n})` : ""}</option>`).join("");
  const marcasDe = tipo => [...new Set(ITEMS.flatMap(p => p.autosL.filter(v => !tipo || v.tipo === tipo).map(v => v.marca)))].map(m => [m, deVehiculo(m, "", "", tipo).length]).sort((a, b) => a[0].localeCompare(b[0], "es"));
  const MARCAS = marcasDe("");
  function pintarFinder() {
    const { tipo, marca, modelo, anio } = S;
    fTipos.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.tipo === tipo)));
    fMarca.innerHTML = opciones(tipo ? marcasDe(tipo) : [], tipo ? "Elige" : "—"); fMarca.disabled = !tipo; fMarca.value = marca;
    const modelos = marca ? [...new Set(deVehiculo(marca).flatMap(p => p.autosL.filter(v => v.marca === marca && v.tipo === tipo && v.modelo).map(v => v.modelo)))].map(m => [m, deVehiculo(marca, m).length]).sort((a, b) => a[0].localeCompare(b[0], "es", { numeric: true })) : [];
    fModelo.innerHTML = opciones(modelos, marca ? "Todos" : "—"); fModelo.disabled = !modelos.length; fModelo.value = modelo;
    let anios = [];
    if (modelo) {
      const vs = deVehiculo(marca, modelo).flatMap(p => p.autosL.filter(v => v.marca === marca && v.modelo === modelo && v.de));
      if (vs.length) { const hoy = new Date().getFullYear(), a = Math.min(...vs.map(v => v.de)), b = Math.max(...vs.map(v => v.a || hoy)); for (let y = b; y >= a; y--) anios.push([String(y), 0]); }
    }
    fAnio.innerHTML = opciones(anios, modelo ? "Todos" : "—"); fAnio.disabled = !anios.length; fAnio.value = anio;
    if (S.uso && (!marca || !elegidas().length)) S.uso = "";
    $("fUso").hidden = !marca || !elegidas("").length; $("fUso").innerHTML = marca ? usosHtml() : "";
    const n = marca ? elegidas().length : 0;
    fVer.disabled = !marca; fVer.textContent = !tipo ? "Elige carro o moto" : !marca ? "Elige una marca" : n ? `Ver ${n} pieza${n === 1 ? "" : "s"}` : "Pedirla a medida";
  }
  const vehTexto = () => [S.marca, S.modelo, S.anio].filter(Boolean).join(" ");
  fTipos.forEach(b => b.onclick = () => { if (S.tipo === b.dataset.tipo) return; Object.assign(S, { tipo: b.dataset.tipo, marca: "", modelo: "", anio: "", n: POR_PAGINA }); pintar(); });
  document.addEventListener("click", e => { const b = e.target.closest("[data-uso]"); if (!b) return; const donde = b.closest("#fUso") ? "#fUso" : "#lista"; S.uso = b.dataset.uso; S.n = POR_PAGINA; pintar(); document.querySelector(`${donde} [data-uso="${S.uso}"]`)?.focus({ preventScroll: true }); });
  fMarca.onchange = () => { Object.assign(S, { marca: fMarca.value, modelo: "", anio: "", q: "", tema: "", n: POR_PAGINA }); $("q").value = ""; pintar(); };
  fModelo.onchange = () => { S.modelo = fModelo.value; S.anio = ""; S.n = POR_PAGINA; pintar(); };
  fAnio.onchange = () => { S.anio = fAnio.value; S.n = POR_PAGINA; pintar(); };
  fVer.onclick = () => (deVehiculo(S.marca, S.modelo, S.anio).length ? document.querySelector(".filters") : $("a-medida")).scrollIntoView();

  // ---------- Pintar ----------
  const TEMAS = [["Snoopy", /snoopy/i], ["Harry Potter", /harry potter|hogwarts/i], ["Grinch", /grinch/i], ["Flork", /flork/i], ["Pokémon", /pok[eé]/i], ["PlayStation", /ps5/i], ["Logitech", /logitech/i], ["Nintendo", /switch 2/i], ["GoPro", /gopro/i]];
  const conTema = t => { const re = TEMAS.find(x => x[0] === t)[1]; return ITEMS.filter(p => re.test(p.nombre)); };
  $("areas").innerHTML = AREAS.map(a => `<button class="area" type="button" data-a="${a.id}">${esc(a.corto)}</button>`).join("");

  function pintarArea() {
    const A = AREAS.find(a => a.id === S.area), auto = A.id === AREAS[0].id;
    document.querySelectorAll(".area").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.a === S.area)));
    $("heroTitle").textContent = A.titulo; $("heroText").textContent = A.texto;
    $("q").placeholder = auto ? "Buscar: Hilux, winglet, rejilla…" : "Buscar: Snoopy, lámpara, cortador…"; $("finder").hidden = !auto; $("heroWa").hidden = auto;
    $("mosaic").innerHTML = A.mosaico.map(s => `<img src="${esc(s)}" alt="">`).join("") + `<figcaption>Piezas hechas por nosotros</figcaption>`;
    $("temas").innerHTML = auto ? "" : "<span>Temas:</span>" + TEMAS.filter(([t]) => conTema(t).some(p => areaDe[p.cat] === S.area)).map(([t]) => `<button class="chip" type="button" data-t="${esc(t)}">${esc(t)}</button>`).join("");
    $("strip").innerHTML = (window.HCC_TRABAJOS || []).filter(t => t.area === S.area).map(t => `<li><img src="img/trabajos/${esc(t.img)}" alt="${esc(t.titulo)}, ${esc(t.para)}" loading="lazy"><b>${esc(t.titulo)}</b><span>${esc(t.para)}</span>${t.codigo && POR[t.codigo]
      ? `<button type="button" data-abre="${t.codigo}">Ver la pieza</button>` : `<a href="${esc(wa(`Hola HC Customs, quiero algo así: ${t.titulo} (${t.para}). Lo vi en Trabajos realizados.`))}" target="_blank" rel="noopener">Quiero algo así</a>`}</li>`).join("");
  }
  let areaPintada = "";
  function pintar() {
    if (areaPintada !== S.area) { areaPintada = S.area; pintarArea(); }
    const mias = CATS.filter(c => c.area === S.area), de = c => ITEMS.filter(p => p.cat === c.id), f = filtrando();
    $("chips").innerHTML = `<button class="chip" type="button" data-f="todo" aria-pressed="${!f && S.cat === "todo"}">Todo</button>` + mias.map(c => `<button class="chip" type="button" data-f="${c.id}" aria-pressed="${!f && S.cat === c.id}">${esc(c.nombre)}<small>${de(c).length}</small></button>`).join("");
    document.querySelectorAll("#temas .chip").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.t === S.tema)));
    pintarFinder();
    $("clearBtn").hidden = !f;
    let h = "";
    if (f) {
      const l = S.marca ? elegidas() : S.tema ? conTema(S.tema) : buscar(S.q);
      const que = S.marca ? `${{ repuesto: "de repuesto ", performance: "de performance " }[S.uso] || ""}para ${vehTexto()}` : S.tema ? `de ${S.tema}` : `para «${S.q.trim()}»`;
      const dudosas = S.anio && l.some(p => p.autosL.some(v => v.marca === S.marca && v.modelo === S.modelo && v.de === null));
      h = `<div class="result" role="status"><div><h2>${l.length ? `${l.length} pieza${l.length === 1 ? "" : "s"} ${esc(que)}` : `No tenemos piezas ${esc(que)} en el catálogo`}</h2>${dudosas ? "<p>Algunas no indican el año: te lo confirmamos con una foto de tu pieza.</p>" : ""}</div></div>${S.marca && l.length ? `<div class="uso" role="group" aria-label="Tipo de pieza">${usosHtml()}</div>` : ""}
        ${l.length ? `<div class="grid">${l.slice(0, S.n).map(tarjeta).join("")}</div>${masBoton(l.length)}` : ""}${aMedida(l.length ? "¿No es la pieza que buscas?" : "Te la hacemos a la medida")}`;
    } else if (S.cat === "todo") {
      const dest = S.area === AREAS[0].id ? (D.destacadas || []).map(c => POR[c]).filter(Boolean) : [];
      if (dest.length) h += `<section class="cat"><h2>Destacadas</h2><p class="sub">Para los carros y motos que más se ven en Honduras.</p><div class="grid">${dest.map(tarjeta).join("")}</div></section>`;
      h += mias.map(c => { const l = de(c); return `<section class="cat"><h2>${esc(c.nombre)}</h2><p class="sub">${esc(c.sub)}</p><div class="grid">${l.slice(0, POR_SECCION).map(tarjeta).join("")}</div>${l.length > POR_SECCION ? `<div class="vermas"><button class="btn" type="button" data-f="${c.id}">Ver las ${l.length}</button></div>` : ""}</section>`; }).join("");
      h += aMedida("¿No encuentras tu pieza?");
    } else {
      const c = CATS.find(x => x.id === S.cat), l = de(c);
      h = `<section class="cat"><h2>${esc(c.nombre)}</h2><p class="sub">${esc(c.sub)}</p><div class="grid">${l.slice(0, S.n).map(tarjeta).join("")}</div>${masBoton(l.length)}</section>${aMedida("¿No encuentras tu pieza?")}`;
    }
    $("lista").innerHTML = h;
  }
  const masBoton = t => t > S.n ? `<div class="vermas"><button class="btn" type="button" id="mas">Ver más (${t - S.n})</button></div>` : "";

  // ---------- Navegación ----------
  const poner = h => history.replaceState(null, "", h ? "#" + h : location.pathname);
  function ver(h) { // área o categoría
    const c = CATS.find(x => x.id === h), a = AREAS.find(x => x.id === h);
    Object.assign(S, { area: c ? c.area : a ? a.id : AREAS[0].id, cat: c ? c.id : "todo", q: "", tema: "", marca: "", modelo: "", anio: "", n: POR_PAGINA });
    $("q").value = ""; pintar();
  }
  const irA = f => { const h = f === "todo" ? (S.area === AREAS[0].id ? "" : S.area) : f; poner(h); ver(h); document.querySelector(".filters").scrollIntoView(); };
  $("areas").addEventListener("click", e => { const b = e.target.closest(".area"); if (b) { const h = b.dataset.a === AREAS[0].id ? "" : b.dataset.a; poner(h); ver(h); } });
  $("chips").addEventListener("click", e => { const b = e.target.closest("[data-f]"); if (b) irA(b.dataset.f); });
  $("temas").addEventListener("click", e => { const b = e.target.closest("[data-t]"); if (b) { Object.assign(S, { tema: S.tema === b.dataset.t ? "" : b.dataset.t, q: "", marca: "", n: POR_PAGINA }); $("q").value = ""; pintar(); } });
  let tq; $("q").addEventListener("input", () => { clearTimeout(tq); tq = setTimeout(() => { Object.assign(S, { q: $("q").value, tema: "", marca: "", modelo: "", anio: "", n: POR_PAGINA }); pintar(); if (S.q.trim()) document.querySelector(".filters").scrollIntoView(); }, 180); });
  $("q").addEventListener("keydown", e => { if (e.key === "Enter") $("q").blur(); });
  $("clearBtn").onclick = () => { Object.assign(S, { q: "", tema: "", marca: "", modelo: "", anio: "", n: POR_PAGINA }); $("q").value = ""; pintar(); };

  const idx = s => Math.round(s.scrollLeft / s.clientWidth);
  const mover = (s, d) => s.scrollTo({ left: (idx(s) + d) * s.clientWidth, behavior: "smooth" });
  document.addEventListener("scroll", e => { const s = e.target; if (s.classList && s.classList.contains("slides")) { const c = s.parentElement.querySelector(".count"); if (c) c.textContent = `${idx(s) + 1} / ${s.children.length}`; } }, true);
  document.addEventListener("click", e => {
    const nav = e.target.closest(".nav"); if (nav) return mover(nav.parentElement.querySelector(".slides"), nav.classList.contains("next") ? 1 : -1);
    if (e.target.id === "mas") { S.n += POR_PAGINA; const n = document.querySelectorAll("#lista .item").length; pintar(); document.querySelectorAll("#lista .item .abrir")[n * 2]?.focus({ preventScroll: true }); return; }
    const abre = e.target.closest("[data-abre]"); if (abre) return abrir(abre.dataset.abre);
    const f = e.target.closest("#lista [data-f]"); if (f) return irA(f.dataset.f);
    const it = e.target.closest(".item"); if (it && e.target.closest(".abrir, .slides")) abrir(it.dataset.c, idx(it.querySelector(".slides")));
  });

  // ---------- Ficha de la pieza ----------
  // Los textos de los materiales están en materiales.js; generar-web.ps1 arma con ellos este mismo bloque en p/
  const M = window.HC_MATERIALES;
  const MATERIALES = `<div class="mat" role="radiogroup" aria-label="Material"><p>Elige el material</p><div class="op">
            ${M.opciones.map((m, i) => `<label><input type="radio" name="mat" value="${m.id}"${i ? "" : " checked"}><b>${m.nombre}</b>${m.texto}</label>`).join("")}</div></div>
          <details class="comp"><summary>Comparar los tres materiales</summary><table><thead><tr><td></td>${M.opciones.map(m => `<th scope="col">${m.id}</th>`).join("")}</tr></thead><tbody>${M.tabla.map(([t, ...v]) => `<tr><th scope="row">${t}</th>${v.map(x => `<td>${x}</td>`).join("")}</tr>`).join("")}</tbody></table><p>${M.nota}</p></details>`;
  let lb = null, foco = null, empujada = false;
  function abrir(codigo, desde = 0, sinHistorial = false) {
    const p = POR[codigo]; if (!p || lb) return;
    foco = document.activeElement; empujada = !sinHistorial;
    if (empujada) history.pushState({ ficha: codigo }, "", "#" + codigo); // así el botón «atrás» del celular cierra la ficha
    let mat = "ASA";
    lb = document.createElement("div"); lb.className = "lb"; lb.setAttribute("role", "dialog"); lb.setAttribute("aria-modal", "true"); lb.setAttribute("aria-label", p.nombre);
    lb.innerHTML = `<div class="lb-top"><b>${p.codigo}</b><button class="btn cerrar" type="button">Cerrar</button></div>
      <div class="ficha">
        <div class="gal"><div class="slides">${p.fs.map((f, i) => `<img src="${f}" alt="${esc(p.nombre)}, foto ${i + 1}" ${Math.abs(i - desde) > 1 ? 'loading="lazy"' : ""}>`).join("")}</div>
          ${p.fs.length > 1 ? `<span class="count">${desde + 1} / ${p.fs.length}</span><button class="nav prev" type="button" aria-label="Foto anterior">‹</button><button class="nav next" type="button" aria-label="Foto siguiente">›</button>` : ""}</div>
        <div class="info">
          <h2>${esc(p.nombre)}</h2>
          ${p.vehiculo ? `<p class="veh"><span>Para:</span> ${esc(p.vehiculo)}</p>` : ""}${precio(p, true)}
          ${p.desc ? `<p>${esc(p.desc)}</p>` : ""}${p.detalle ? `<p>${esc(p.detalle)}</p>` : ""}
          ${p.asa ? MATERIALES : ""}
          <div class="acts"><a class="wa pedir" target="_blank" rel="noopener"><svg aria-hidden="true"><use href="#wa-i"/></svg>Pedir por WhatsApp</a><button class="btn compartir" type="button">Compartir</button></div>
          <p class="fine">${p.vehiculo ? "Antes de imprimir confirmamos contigo el modelo y el año. " : ""}${p.asa ? "En ASA, el color lo eliges tú." : "El color lo eliges tú."} 30 % de anticipo; lista en 1 a 3 días hábiles según el tamaño.</p>
        </div>
      </div>`;
    document.body.appendChild(lb); document.body.style.overflow = "hidden"; $("fab").hidden = true;
    const s = lb.querySelector(".slides"), ped = lb.querySelector(".pedir");
    s.scrollLeft = desde * s.clientWidth;
    ped.href = wa(mensaje(p, mat));
    lb.addEventListener("change", e => { if (e.target.name === "mat") { mat = e.target.value; ped.href = wa(mensaje(p, mat)); } });
    lb.querySelector(".cerrar").onclick = () => empujada ? history.back() : (poner(S.cat !== "todo" ? S.cat : S.area === AREAS[0].id ? "" : S.area), cerrar());
    lb.querySelector(".compartir").onclick = async e => {
      const b = e.currentTarget, url = link(p);
      if (navigator.share && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ title: p.nombre, text: `${p.nombre} – HC Customs`, url }); } catch {} return; }
      try { await navigator.clipboard.writeText(url); b.textContent = "Link copiado"; } catch { prompt("Copia el link:", url); }
      setTimeout(() => b.textContent = "Compartir", 2000);
    };
    lb.querySelector(".cerrar").focus();
  }
  function cerrar() { if (!lb) return; lb.remove(); lb = null; document.body.style.overflow = ""; $("fab").hidden = false; foco?.focus?.({ preventScroll: true }); }
  document.addEventListener("keydown", e => {
    if (!lb) return;
    const s = lb.querySelector(".slides");
    if (e.key === "Escape") lb.querySelector(".cerrar").click();
    if (e.target.name === "mat") return;
    if (e.key === "ArrowRight") mover(s, 1);
    if (e.key === "ArrowLeft") mover(s, -1);
    if (e.key === "Tab") { const f = [...lb.querySelectorAll("button, a[href], input, summary")], a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  });

  // La dirección puede ser un área, una categoría o el código de una pieza
  function ruta() {
    const h = decodeURIComponent(location.hash.slice(1));
    if (POR[h]) { if (!lb) abrir(h, 0, true); return; }
    cerrar();
    if (CATS.some(c => c.id === h) || AREAS.some(a => a.id === h)) { if (!(S.cat === h || (S.cat === "todo" && S.area === h))) ver(h); }
  }
  addEventListener("popstate", ruta); addEventListener("hashchange", ruta);

  // ---------- Pieza a medida ----------
  const F = $("fMedida"), err = $("mErr");
  F.addEventListener("submit", e => {
    e.preventDefault();
    const v = n => F.elements[n].value.trim(), falta = [["para", "para qué es (marca, modelo y año)"], ["pieza", "qué pieza es"]].filter(([n]) => !v(n));
    ["para", "pieza"].forEach(n => F.elements[n].setAttribute("aria-invalid", String(falta.some(x => x[0] === n))));
    const msg = [falta.length ? `Falta: ${falta.map(x => x[1]).join(" y ")}.` : "", F.elements.ok.checked ? "" : "Marca la casilla de los términos."].filter(Boolean).join(" ");
    err.hidden = !msg; err.textContent = msg;
    if (msg) { (falta.length ? F.elements[falta[0][0]] : F.elements.ok).focus(); return; }
    const t = ["Hola HC Customs, quiero una pieza a medida.", `Qué necesito: ${v("tipo")}`, `Para: ${v("para")}`, `Pieza: ${v("pieza")}`, v("medidas") && `Medidas: ${v("medidas")}`, `Dónde va: ${v("donde")}`, `Cantidad: ${v("cant")}`, v("ciudad") && `Ciudad: ${v("ciudad")}`, "Leí los términos. Ahora les mando las fotos."].filter(Boolean).join("\n");
    window.open(wa(t), "_blank", "noopener");
  });
  document.addEventListener("click", e => { if (e.target.closest('a[href="#a-medida"]') && S.marca && !F.elements.para.value) F.elements.para.value = vehTexto(); });

  $("copyBtn").onclick = async e => {
    const b = e.currentTarget;
    try { await navigator.clipboard.writeText("87973798"); b.textContent = "Copiado"; } catch { getSelection().selectAllChildren($("num")); b.textContent = "Número seleccionado"; }
    setTimeout(() => b.textContent = "Copiar número", 2000);
  };

  // Inicio: siempre Automotriz, salvo que el link diga otra cosa (?marca=Honda&modelo=Civic&anio=1995 o ?q=…)
  const u = new URLSearchParams(location.search), h0 = decodeURIComponent(location.hash.slice(1));
  ver(POR[h0] ? areaDe[POR[h0].cat] : h0);
  if (u.get("marca") && MARCAS.some(m => m[0] === u.get("marca"))) {
    const m = u.get("marca"), mod = u.get("modelo") || "", hay = t => deVehiculo(m, mod, "", t).length;
    const tipo = ["carro", "moto"].includes(u.get("tipo")) ? u.get("tipo") : hay("carro") >= hay("moto") ? "carro" : "moto";
    Object.assign(S, { tipo, marca: m, modelo: mod, anio: u.get("anio") || "", uso: ["repuesto", "performance"].includes(u.get("uso")) ? u.get("uso") : "" }); pintar();
  }
  else if (u.get("q")) { S.q = $("q").value = u.get("q"); pintar(); }
  if (u.toString()) document.querySelector(".filters").scrollIntoView();
  if (POR[h0]) abrir(h0, 0, true);
  window.HC_APP = { ITEMS, buscar, deVehiculo, MARCAS };
})();
