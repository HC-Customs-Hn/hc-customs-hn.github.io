/* La misma fórmula de «Precio HC Customs.xlsx». Los costos y porcentajes llegan de los ajustes guardados. */
const subir = (n, paso) => Math.ceil(n / paso - 1e-9) * paso;

export function cotizar(e, a) {
  const m = a?.materiales.find(x => x.nombre === e.material), t = a?.tipos.find(x => x.nombre === e.tipo), n = +e.cant || 0, h = +e.horas || 0;
  if (!m || !t || n <= 0 || !(+e.gramos > 0) || h <= 0) return null;
  const v = k => +e[k] || 0;
  const maquinaHora = a.maquinas / a.vida + a.mantenimiento;
  const filamento = v("gramos") * n * m.kg / 1000, luz = h * n * m.watts / 1000 * a.luz, maquina = h * n * maquinaHora;
  const fallas = (filamento + luz + maquina) * m.fallas / (1 - m.fallas);
  const trabajo = (v("minPieza") * n + v("minPedido")) / 60 * a.hora, insumos = v("insumos") * n;
  const costo = filamento + luz + maquina + fallas + trabajo + insumos;
  const diseno = (v("horasDiseno") * a.hora + v("archivo")) / Math.max(1, v("pedidos"));
  const base = Math.max(a.pedidoMinimo, costo + diseno + Math.max(costo * t.ganancia / (1 - t.ganancia), h * n * a.gananciaHora), v("original") * n * a.parteOriginal) / n;
  const precio = subir(base, base < 100 ? 5 : base < 500 ? 10 : 50), total = precio * n, ganancia = total - costo - diseno;
  return {
    precio, total, anticipo: subir(total * a.anticipo, 10), minimo: Math.min(precio, subir((costo * 1.15 + diseno) / n, 5)),
    costo: Math.round((costo + diseno) / n), ganancia: Math.round(ganancia), porHora: ganancia / (h * n), poca: ganancia / (h * n) < a.gananciaHora,
    partes: { Filamento: filamento, Luz: luz, "Desgaste de la máquina": maquina, "Impresiones que fallan": fallas, "Sus horas": trabajo, "Tornillos y empaque": insumos, "Archivo y diseño": diseno },
  };
}
