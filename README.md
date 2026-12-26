# HC Customs

Catálogo web de piezas impresas en 3D. Pedidos por WhatsApp: 8797-3798.

Página: https://hccustomshn.com

## Archivos

- `productos.json`: todas las piezas. Es lo único que se edita a mano; lo demás se genera.
- `scripts/agregar-modelos.ps1`: agrega piezas nuevas desde links y regenera todo.
- `scripts/generar-web.ps1`: crea `productos.js`, una página por pieza en `p/`, vistas previas, `sitemap.xml` y los PDF.
  - Solo la web: `scripts/generar-web.ps1`
  - Con PDF: `scripts/generar-web.ps1 -Pdf carros,motos,regalos`
- `web/`: código y estilos de la página. `web/trabajos.js` es la lista de «Trabajos realizados» (fotos en `img/trabajos/`).
- `fuente/`: diseño de los PDF y de la imagen que sale al compartir el link.

## Precios

- Panel privado: https://hccustomshn.com/admin (carpeta `admin/`). Entra solo el correo autorizado en Cloudflare Access.
- Los precios, costos y ajustes viven en una base de datos de Cloudflare (D1), nunca en este repositorio, que es público. Su estructura está en `scripts/base-precios.sql`.
- `functions/` corre en Cloudflare: `functions/admin/` es la parte privada y `functions/api/precios.js` entrega a la página solo los precios activados.
- En Cloudflare Pages van: el enlace `DB` a la base de datos y las variables `ACCESO_EQUIPO`, `ACCESO_AUD` y `ACCESO_CORREOS`. Si falta una, el panel queda cerrado.

## Cuentas

- Página privada: https://hccustomshn.com/admin/cuentas (carpeta `admin/cuentas/`), con la misma entrada del panel.
- Los movimientos viven en la misma base de datos, en las tablas `movimientos` y `opciones`, que se crean solas (`functions/admin/api/cuentas.js`). Nunca en este repositorio.
- Lo que se anota sin señal queda en el aparato y se sube solo después.

## Códigos

Cada pieza tiene un código fijo (`MOTO-001`, `CARRO-027`…). No cambia ni se reutiliza, aunque se borre la pieza.
La equivalencia con los números viejos (#1 a #300) está en `fuente/numeros-viejos.txt`.

## Campos opcionales de una pieza

- `propias`: fotos nuestras (nombres dentro de `img/trabajos/`); salen antes que las del diseñador.
- `autos`: vehículos para el buscador, `"Marca|Modelo|desde|hasta"`, cuando no se detectan bien solos. `[]` = universal.
