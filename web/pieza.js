/* Página de una sola pieza (p/CODIGO.html): fotos, material y compartir */
(function () {
  const s = document.querySelector(".slides"), c = document.querySelector(".count"), ped = document.querySelector(".pedir");
  const idx = () => Math.round(s.scrollLeft / s.clientWidth), ir = d => s.scrollTo({ left: (idx() + d) * s.clientWidth, behavior: "smooth" });
  if (c) s.addEventListener("scroll", () => { c.textContent = `${idx() + 1} / ${s.children.length}`; }, { passive: true });
  document.querySelector(".prev")?.addEventListener("click", () => ir(-1));
  document.querySelector(".next")?.addEventListener("click", () => ir(1));
  document.querySelectorAll('input[name="mat"]').forEach(r => { if (r.checked) ped.href = r.value; r.addEventListener("change", () => { ped.href = r.value; }); });
  document.querySelector(".compartir").addEventListener("click", async e => {
    const b = e.currentTarget, url = document.querySelector('link[rel="canonical"]').href, title = document.querySelector("h1").textContent;
    if (navigator.share && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ title, text: `${title} – HC Customs`, url }); } catch {} return; }
    try { await navigator.clipboard.writeText(url); b.textContent = "Link copiado"; } catch { prompt("Copia el link:", url); }
    setTimeout(() => { b.textContent = "Compartir"; }, 2000);
  });
})();
