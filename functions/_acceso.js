/* Comprueba quién entra al panel. Cloudflare Access manda una credencial firmada con cada visita;
   aquí se revisa la firma, para quién es, que no esté vencida y que el correo esté autorizado.
   El equipo, el código de la aplicación y los correos se configuran en Cloudflare, no aquí.
   Si falta cualquiera de los tres, no entra nadie. */
const HORA = 3600e3, MINUTO = 60e3;
let guardadas = { equipo: "", cuando: 0, llaves: [] };

const bytes = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
const json = s => JSON.parse(new TextDecoder().decode(bytes(s)));

async function llave(equipo, kid) {
  const edad = Date.now() - guardadas.cuando, otra = guardadas.equipo !== equipo;
  const conocida = !otra && guardadas.llaves.find(k => k.kid === kid);
  if (conocida && edad < HORA) return conocida;
  if (otra || edad > MINUTO) {
    const r = await fetch(`https://${equipo}/cdn-cgi/access/certs`);
    if (!r.ok) return null;
    guardadas = { equipo, cuando: Date.now(), llaves: (await r.json()).keys || [] };
  }
  return guardadas.llaves.find(k => k.kid === kid) || null;
}

export async function quienEntra(request, env) {
  const equipo = env.ACCESO_EQUIPO || "", aud = env.ACCESO_AUD || "";
  const correos = (env.ACCESO_CORREOS || "").toLowerCase().split(",").map(c => c.trim()).filter(Boolean);
  if (!/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(equipo) || !aud || !correos.length) return null;
  try {
    const partes = (request.headers.get("Cf-Access-Jwt-Assertion") || "").split(".");
    if (partes.length !== 3) return null;
    const cab = json(partes[0]), d = json(partes[1]);
    if (cab.alg !== "RS256") return null;
    const jwk = await llave(equipo, cab.kid);
    if (!jwk) return null;
    const clave = await crypto.subtle.importKey("jwk", { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: "RS256", ext: true }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    if (!await crypto.subtle.verify("RSASSA-PKCS1-v1_5", clave, bytes(partes[2]), new TextEncoder().encode(partes[0] + "." + partes[1]))) return null;
    const ahora = Date.now() / 1000;
    if (d.iss !== `https://${equipo}` || ![].concat(d.aud || []).includes(aud)) return null;
    if (!(d.exp > ahora) || (d.nbf && d.nbf > ahora + 60)) return null;
    const correo = String(d.email || "").toLowerCase();
    return correos.includes(correo) ? correo : null;
  } catch { return null; }
}

export const responder = (datos, status = 200) => new Response(JSON.stringify(datos), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });
