# HC Customs

Catálogo web de piezas impresas en 3D. Pedidos por WhatsApp: 8797-3798.

Página: https://hc-customs-hn.github.io

## Archivos

- `productos.json`: todas las piezas. Es lo único que se edita a mano; lo demás se genera.
- `scripts/agregar-modelos.ps1`: agrega piezas nuevas desde links y regenera todo.
- `scripts/generar-web.ps1`: crea `productos.js`, una página por pieza en `p/`, vistas previas, `sitemap.xml` y los PDF.
  - Solo la web: `scripts/generar-web.ps1`
  - Con PDF: `scripts/generar-web.ps1 -Pdf carros,motos,regalos`
- `web/`: código y estilos de la página. `web/trabajos.js` es la lista de «Trabajos realizados» (fotos en `img/trabajos/`).
- `fuente/`: diseño de los PDF y de la imagen que sale al compartir el link.

## Códigos

Cada pieza tiene un código fijo (`MOTO-001`, `CARRO-027`…). No cambia ni se reutiliza, aunque se borre la pieza.
La equivalencia con los números viejos (#1 a #300) está en `fuente/numeros-viejos.txt`.

## Campos opcionales de una pieza

- `propias`: fotos nuestras (nombres dentro de `img/trabajos/`); salen antes que las del diseñador.
- `autos`: vehículos para el buscador, `"Marca|Modelo|desde|hasta"`, cuando no se detectan bien solos. `[]` = universal.
