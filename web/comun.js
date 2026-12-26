/* Lógica compartida por la página (index.html) y el PDF (fuente/catalogo.html):
   marcas, modelos y años de cada pieza, sinónimos del buscador y mensajes de WhatsApp. */
(function () {
  const WA = "50487973798";
  const SITIO = "https://hccustomshn.com/";
  const wa = t => `https://wa.me/${WA}?text=${encodeURIComponent(t)}`;
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const norm = s => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  // Modelos que reconoce el buscador por vehículo: [marca, modelo, cómo se reconoce en el texto].
  // Si agregas una pieza de un modelo que no está aquí, añade una línea.
  const MODELOS = [
    ["Toyota", "Hilux", /hilux(?! surf)/i], ["Toyota", "Corolla", /corolla/i], ["Toyota", "Land Cruiser Prado", /prado/i],
    ["Toyota", "Land Cruiser", /land ?cruiser(?! prado)/i], ["Toyota", "4Runner", /4runner|hilux surf/i], ["Toyota", "RAV4", /rav4/i],
    ["Toyota", "Tacoma", /tacoma/i], ["Toyota", "Tundra", /tundra/i], ["Toyota", "GT86", /gt86|toyota 86/i], ["Toyota", "GR86", /gr86/i],
    ["Honda", "Civic", /civic/i], ["Honda", "CRX", /\bcrx\b/i], ["Honda", "CR-V", /cr-?v\b/i], ["Honda", "S2000", /s2000/i],
    ["Honda", "XR150L", /xr ?150/i], ["Honda", "XR190L", /xr ?190/i], ["Honda", "XR250 Tornado", /xr ?250|tornado/i],
    ["Honda", "CRF300L", /crf300l|crf300 rally/i], ["Honda", "Navi", /\bnavi\b/i],
    ["Yamaha", "MT-03", /mt-?03/i], ["Yamaha", "MT-07", /mt-?07|fz-?07/i], ["Yamaha", "MT-09", /mt-?09(?! tracer)/i], ["Yamaha", "MT-10", /mt-?10/i],
    ["Yamaha", "MT-15", /mt-?15/i], ["Yamaha", "MT-25", /mt-?25/i], ["Yamaha", "Tracer 9 / 900", /tracer( 9| 900|\b)/i],
    ["Yamaha", "R1", /\br1m?\b/i], ["Yamaha", "R3", /\br3\b/i], ["Yamaha", "R6", /\br6\b/i], ["Yamaha", "R7", /\br7\b/i],
    ["Yamaha", "R15", /\br15\b/i], ["Yamaha", "R25", /\br25\b/i], ["Yamaha", "XSR", /xsr/i],
    ["Suzuki", "Jimny / Samurai", /jimny|samurai/i], ["Suzuki", "Grand Vitara", /vitara/i], ["Suzuki", "Gixxer SF", /gixxer/i],
    ["Mitsubishi", "Montero Sport", /montero sport|pajero sport/i], ["Mitsubishi", "Montero", /montero(?! sport)|pajero(?! sport)/i],
    ["Mitsubishi", "L200", /l200|triton/i], ["Mitsubishi", "Lancer Evolution", /evolution|\bevo\b/i], ["Mitsubishi", "Lancer", /lancer(?! evolution)/i],
    ["Nissan", "Frontier / Navara", /frontier|navara/i], ["Nissan", "Patrol", /patrol/i], ["Nissan", "X-Trail / Rogue", /x-?trail|rogue/i], ["Nissan", "D21 Hardbody", /d21|hardbody/i],
    ["Kawasaki", "Ninja 400", /ninja 400/i], ["Kawasaki", "ZX-4RR", /zx-?4/i],
    ["Bajaj", "Pulsar NS", /pulsar ns/i], ["Bajaj", "Pulsar RS200", /pulsar rs/i], ["Bajaj", "Dominar 400", /dominar/i],
    ["CFMOTO", "250SR", /250sr/i], ["CFMOTO", "300SR", /300sr/i], ["CFMOTO", "450NK", /450nk/i],
    ["Ford", "F-150", /f-?150/i], ["Ford", "F-250 / F-350", /f-?250|f-?350/i], ["Ford", "Bronco", /bronco/i], ["Ford", "Focus", /focus/i], ["Ford", "Mustang S197", /mustang.*s197/i], ["Ford", "Mustang S550", /mustang.*s550/i], ["Ford", "Mustang S650", /mustang.*s650/i],
    ["Isuzu", "D-Max", /d-?max/i], ["Isuzu", "Pickup (TFR)", /\btfr\b/i],
    ["BMW", "Serie 2", /bmw serie 2/i], ["BMW", "Serie 3", /bmw serie 3/i], ["BMW", "Z4", /\bz4\b/i], ["BMW", "S1000RR", /s1000rr/i], ["BMW", "R1200GS", /r1200gs/i],
    ["Jeep", "Wrangler", /wrangler/i], ["Chevrolet", "Corvette", /corvette/i], ["Chevrolet", "Jimny", /chevrolet jimny/i],
    ["Mercedes-Benz", "Clase E", /mercedes/i], ["Audi", "A4", /audi a4/i], ["Subaru", "BRZ", /\bbrz\b/i], ["MINI", "Cooper R53", /\bmini\b.*\br5[03]\b/i], ["MINI", "Cooper R56", /\bmini\b.*\br56\b/i], ["MINI", "Cooper R52 convertible", /\bmini\b.*\br52\b/i], ["MINI", "John Cooper Works", /john cooper works|\bjcw\b/i],
    ["Ducati", "Panigale", /panigale/i], ["Vespa / Piaggio", "Clásicas", /vespa|piaggio/i],
    // Solo marca (sirve para varios modelos)
    ["Toyota", "", /camionetas toyota/i], ["Ford", "", /camionetas ford/i], ["Volkswagen", "", /volkswagen/i],
  ];

  function anios(t) {
    let m = t.match(/((?:19|20)\d\d)\s*[–-]\s*((?:19|20)\d\d)/);
    if (m) return [+m[1], +m[2]];
    m = t.match(/((?:19|20)\d\d)\s+en adelante/);
    if (m) return [+m[1], null];
    m = t.match(/\b((?:19|20)\d\d)\b/);
    return m ? [+m[1], +m[1]] : [null, null];
  }

  // Lista de vehículos de una pieza: [{ marca, modelo, de, a }].
  // Si productos.json trae "autos" ("Marca|Modelo|desde|hasta"), eso manda sobre el texto; [] = universal.
  function vehiculos(p) {
    if (Array.isArray(p.autos)) return p.autos.map(s => { const [marca, modelo, de, a] = s.split("|"); return { marca, modelo, de: +de || null, a: +a || null }; });
    if (!p.vehiculo) return [];
    const [de, a] = anios(p.vehiculo);
    return MODELOS.filter(([, , re]) => re.test(p.vehiculo)).map(([marca, modelo]) => ({ marca, modelo, de, a }));
  }

  // Palabras que la gente usa para la misma pieza: si el texto tiene la primera, también se encuentra con las otras
  const SINONIMOS = [
    [/aleron|canard/, "winglet winglets spoiler aleta aletas ala"], [/toma de aire|ducto|admision|snorkel/, "intake inlet entrada aire cono"],
    [/rejilla|salida de aire|salida lateral|ventila/, "ventila ventilacion difusor aire acondicionado ac"], [/manija/, "manecilla agarradera jaladera"],
    [/manubrio|manillar/, "timon"], [/parachoques/, "bumper defensa"], [/parrilla/, "grill"], [/perilla/, "boton control"],
    [/porta placa/, "tail tidy portaplaca"], [/neblinera/, "halogeno exploradora fog"], [/\brin\b/, "aro copa tapacubo"], [/faro/, "foco luz silvin"],
    [/retrovisor|espejo/, "espejo retrovisor"], [/tablero|consola/, "dash dashboard"], [/deposito de freno/, "bomba bote liquido"], [/guardafango/, "lodera"],
    [/separador/, "marcapaginas marcador bookmark"], [/llavero/, "keychain"], [/cortador/, "molde galleta"], [/clicker/, "fidget antiestres juguete"],
    [/lampara/, "luz pantalla"], [/gopro/, "camara accion"], [/enganche|remolque/, "hitch tiro"], [/porta reloj|relojes/, "manometro indicador gauge boost"],
    [/\bjcw\b|john cooper works/, "jcw john cooper works"], [/\br5[0236]\b/, "minicooper"], [/mustang/, "coyote v8"], [/persiana/, "louver louvers"], [/splitter/, "lip labio"], [/capo\b/, "hood vent cofre"], [/bumper/, "parachoques defensa"], [/calavera/, "stop tail light"],
    [/ps5/, "playstation play"], [/volante/, "timon simulador"],
  ];
  const REPUESTO = /rejilla|manija|moldura|marco|perilla|concha|tapa|carcasa|salida|panel|empaque|cubre cadena|porta placa|consola|bisel|aro de|soporte del deposito/;

  function palabras(p, extra) {
    const t = norm([p.codigo, p.nombre, p.vehiculo, p.desc, p.detalle, extra].filter(Boolean).join(" "));
    let s = t;
    for (const [re, mas] of SINONIMOS) if (re.test(t)) s += " " + mas;
    if (/^piezas-/.test(p.cat) && REPUESTO.test(norm(p.nombre))) s += " repuesto repuestos";
    const w = s.split(/[^a-z0-9]+/).filter(Boolean), set = new Set(w);
    // MT-09 = mt09 = mt 09
    for (let i = 0; i < w.length - 1; i++) set.add(w[i] + w[i + 1]);
    return set;
  }

  // Fotos de una pieza: primero las nuestras ("propias", en img/trabajos/) y luego las del diseñador
  const fotos = p => (p.propias || []).map(f => `img/trabajos/${f}`).concat(Array.from({ length: p.fotos }, (_, i) => `img/${p.id}-${i}.${p.ext || "webp"}`));
  const link = p => `${SITIO}p/${p.codigo}`;
  const mensaje = (p, material) => `Hola HC Customs, me interesa la pieza ${p.codigo}: ${p.nombre}` +
    (p.vehiculo ? `\nVehículo: ${p.vehiculo}` : "") + (p.asa ? `\nMaterial: ${material || "ASA"}` : "") + `\n${link(p)}`;

  window.HC = { WA, SITIO, wa, esc, norm, vehiculos, anios, palabras, fotos, link, mensaje, MODELOS };
})();
