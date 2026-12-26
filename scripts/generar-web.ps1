# HC Customs - Genera la web a partir de productos.json
#   - Da código fijo a las piezas nuevas (MOTO-089, CARRO-116…). Un código nunca cambia ni se reutiliza.
#   - productos.js, una página por pieza en p\ (para compartirla por WhatsApp con su foto), sitemap.xml
#   - Con -Pdf carros,motos,regalos regenera también esos catálogos en PDF
param([string[]]$Pdf = @())

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'imagenes.ps1')
$Repo  = Split-Path $PSScriptRoot -Parent
$Json  = Join-Path $Repo 'productos.json'
$Utf8  = New-Object System.Text.UTF8Encoding($false)
$Edge  = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
$Sitio = 'https://hccustomshn.com/'
$WaNum = '50487973798'

$data = [IO.File]::ReadAllText($Json, [Text.Encoding]::UTF8) | ConvertFrom-Json
function Esc($s) { return "$s".Replace('&', '&amp;').Replace('<', '&lt;').Replace('>', '&gt;').Replace('"', '&quot;') }

# ---------- Códigos fijos ----------
$cats = @{}; foreach ($c in $data.categorias) { $cats[$c.id] = $c }
$ultimo = @{}
foreach ($x in @($data.productos)) {
  if ($x.codigo -match '^([A-Z]+)-(\d+)$') { if ([int]$Matches[2] -gt [int]$ultimo[$Matches[1]]) { $ultimo[$Matches[1]] = [int]$Matches[2] } }
}
# Se recuerda el número más alto usado aunque la pieza se borre, para no repetir códigos
if ($data.ultimoCodigo) { foreach ($k in $data.ultimoCodigo.PSObject.Properties) { if ([int]$k.Value -gt [int]$ultimo[$k.Name]) { $ultimo[$k.Name] = [int]$k.Value } } }
foreach ($x in @($data.productos | Where-Object { -not $_.codigo })) {
  $pre = $cats[$x.cat].codigo
  $ultimo[$pre] = [int]$ultimo[$pre] + 1
  $x | Add-Member -Force -NotePropertyName codigo -NotePropertyValue ('{0}-{1:D3}' -f $pre, $ultimo[$pre])
  Write-Host "Código nuevo: $($x.codigo)  $($x.nombre)"
}
$o = [ordered]@{}; foreach ($k in ($ultimo.Keys | Sort-Object)) { $o[$k] = $ultimo[$k] }
$data | Add-Member -Force -NotePropertyName ultimoCodigo -NotePropertyValue ([pscustomobject]$o)
$out = $data | ConvertTo-Json -Depth 6
[IO.File]::WriteAllText($Json, $out, $Utf8)
[IO.File]::WriteAllText((Join-Path $Repo 'productos.js'), "window.HCC = $out;`n", $Utf8)

# ---------- Materiales ----------
# Los textos están en web\materiales.js (los usa también web\app.js)
$M = ([IO.File]::ReadAllText((Join-Path $Repo 'web\materiales.js'), [Text.Encoding]::UTF8) -replace '^\s*window\.HC_MATERIALES\s*=\s*', '' -replace ';\s*$', '') | ConvertFrom-Json
$comparar = '<details class="comp"><summary>Comparar los tres materiales</summary><table><thead><tr><td></td>' + (($M.opciones | ForEach-Object { "<th scope=`"col`">$(Esc $_.id)</th>" }) -join '') + '</tr></thead><tbody>' +
  (($M.tabla | ForEach-Object { $f = @($_); "<tr><th scope=`"row`">$(Esc $f[0])</th>" + (($f[1..($f.Count - 1)] | ForEach-Object { "<td>$(Esc $_)</td>" }) -join '') + '</tr>' }) -join '') + "</tbody></table><p>$(Esc $M.nota)</p></details>"

# ---------- Una página por pieza ----------
$dirP = Join-Path $Repo 'p'; $dirOg = Join-Path $Repo 'img\og'
New-Item -ItemType Directory -Force $dirP, $dirOg | Out-Null
$wa = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3Z"/></svg>'
$vivas = New-Object System.Collections.Generic.HashSet[string]
$urls = New-Object System.Collections.Generic.List[string]
$sinVista = @()
foreach ($x in $data.productos) {
  $c = $x.codigo; [void]$vivas.Add("$c.html"); $url = "${Sitio}p/$c"; $urls.Add($url)
  $ext = if ($x.ext) { $x.ext } else { 'webp' }
  $fotos = @(@($x.propias) | Where-Object { $_ } | ForEach-Object { "img/trabajos/$_" }) + @(for ($i = 0; $i -lt $x.fotos; $i++) { "img/$($x.id)-$i.$ext" })

  # Vista previa para WhatsApp y Facebook: JPG liviano (WebP y las fotos pesadas no siempre se ven)
  $prim = Join-Path $Repo ($fotos[0] -replace '/', '\')
  $og = $fotos[0]
  if ($ext -eq 'webp' -and -not $x.propias -or (Get-Item $prim).Length -gt 250KB) {
    $og = "img/og/$c.jpg"; $dst = Join-Path $dirOg "$c.jpg"
    if (-not (Test-Path $dst) -or (Get-Item $dst).LastWriteTime -lt (Get-Item $prim).LastWriteTime) {
      if (-not (Convertir-Jpg $prim $dst 800 80)) { $sinVista += $c; $og = 'img/vista-previa.jpg' }
    }
  }
  # Si la pieza tiene portada con marco (img\portadas\CODIGO.jpg), esa es la vista previa; las fotos de la página no cambian
  $med = ''
  if (Test-Path (Join-Path $Repo "img\portadas\$c.jpg")) {
    $og = "img/portadas/$c.jpg"
    $med = "`n<meta property=`"og:image:width`" content=`"1080`">`n<meta property=`"og:image:height`" content=`"1080`">"
  }
  $msg = "Hola HC Customs, me interesa la pieza ${c}: $($x.nombre)"
  if ($x.vehiculo) { $msg += "`nVehículo: $($x.vehiculo)" }
  $link = { param($m) "https://wa.me/$WaNum`?text=" + [Uri]::EscapeDataString($(if ($m) { "$msg`nMaterial: $m`n$url" } else { "$msg`n$url" })) }
  $res = if ($x.vehiculo) { "Para $($x.vehiculo). $($x.desc)" } else { "$($x.desc)" }
  $res = "$res Impreso en 3D en San Pedro Sula, con envíos a todo Honduras.".Trim()
  $mat = if ($x.asa) { @"
        <div class="mat" role="radiogroup" aria-label="Material"><p>Elige el material</p><div class="op">
$($i = 0; ($M.opciones | ForEach-Object { "          <label><input type=`"radio`" name=`"mat`" value=`"$(Esc (& $link $_.id))`"$(if (-not $i++) { ' checked' })><b>$(Esc $_.nombre)</b>$(Esc $_.texto)</label>" }) -join "`n")</div></div>
        $comparar
"@ } else { '' }
  $href = Esc (& $link $(if ($x.asa) { 'ASA' } else { '' }))
  $n = 0; $imgs = ($fotos | ForEach-Object { $n++; "<img src=`"../$_`" alt=`"$(Esc $x.nombre), foto $n`"$(if ($n -gt 1) { ' loading="lazy"' })>" }) -join ''
  $flechas = if ($fotos.Count -gt 1) { "<span class=`"count`">1 / $($fotos.Count)</span><button class=`"nav prev`" type=`"button`" aria-label=`"Foto anterior`">‹</button><button class=`"nav next`" type=`"button`" aria-label=`"Foto siguiente`">›</button>" } else { '' }
  $html = @"
<!doctype html>
<html lang="es-HN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>$(Esc $x.nombre) · HC Customs</title>
<meta name="description" content="$(Esc $res)">
<link rel="canonical" href="$url">
<meta property="og:type" content="product">
<meta property="og:locale" content="es_HN">
<meta property="og:site_name" content="HC Customs">
<meta property="og:title" content="$(Esc $x.nombre)">
<meta property="og:description" content="$(Esc $res)">
<meta property="og:image" content="$Sitio$og">$med
<meta property="og:url" content="$url">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0e0e0e">
<link rel="icon" type="image/png" href="../img/favicon.png">
<link rel="apple-touch-icon" href="../img/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;700;900&family=DM+Sans:wght@400;500;700&display=swap">
<link rel="stylesheet" href="../web/estilo.css?v=2">
</head>
<body>
<header class="band"><div class="wrap top"><a class="mark" href="../" aria-label="HC Customs, ver el catálogo"><img class="logo-h" src="../img/logo-horizontal.png" alt="HC Customs, impresión 3D" width="199" height="54"></a><a class="btn" href="../">Ver catálogo</a></div></header>
<main class="pieza">
  <div class="ficha">
    <div class="gal"><div class="slides">$imgs</div>$flechas</div>
    <div class="info">
      <div><span class="cod">$c</span><h1>$(Esc $x.nombre)</h1></div>
      $(if ($x.vehiculo) { "<p class=`"veh`"><span>Para:</span> $(Esc $x.vehiculo)</p>" })
      $(if ($x.desc) { "<p>$(Esc $x.desc)</p>" })
      $(if ($x.detalle) { "<p>$(Esc $x.detalle)</p>" })
$mat
      <div class="acts"><a class="wa pedir" href="$href" target="_blank" rel="noopener">${wa}Pedir por WhatsApp</a><button class="btn compartir" type="button">Compartir</button></div>
      <p class="fine">$(if ($x.vehiculo) { 'Antes de imprimir confirmamos contigo el modelo y el año. ' })$(if ($x.asa) { 'En ASA, el color lo eliges tú.' } else { 'El color lo eliges tú.' }) 30 % de anticipo; lista en 1 a 3 días hábiles según el tamaño. <a href="../#terminos">Ver términos</a></p>
      <p><a href="../#$($x.cat)">Ver más: $(Esc $cats[$x.cat].nombre)</a></p>
    </div>
  </div>
</main>
<footer><div class="wrap"><p>HC Customs · San Pedro Sula, Honduras · WhatsApp 8797-3798</p></div></footer>
<script src="../web/pieza.js?v=2" defer></script>
</body>
</html>
"@
  $f = Join-Path $dirP "$c.html"
  if (-not (Test-Path $f) -or [IO.File]::ReadAllText($f, [Text.Encoding]::UTF8) -cne $html) { [IO.File]::WriteAllText($f, $html, $Utf8) }
}
# Páginas de piezas que ya no están en el catálogo
Get-ChildItem $dirP -Filter '*.html' | Where-Object { -not $vivas.Contains($_.Name) } | Remove-Item

$sm = '<?xml version="1.0" encoding="UTF-8"?>' + "`n" + '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + "`n<url><loc>$Sitio</loc></url>`n" + (($urls | ForEach-Object { "<url><loc>$_</loc></url>" }) -join "`n") + "`n</urlset>`n"
[IO.File]::WriteAllText((Join-Path $Repo 'sitemap.xml'), $sm, $Utf8)
[IO.File]::WriteAllText((Join-Path $Repo 'robots.txt'), "User-agent: *`nAllow: /`nSitemap: ${Sitio}sitemap.xml`n", $Utf8)
Write-Host "Páginas de piezas: $($urls.Count)"
if ($sinVista.Count) { Write-Host "Sin vista previa propia (usan la general): $($sinVista -join ', ')" -ForegroundColor DarkYellow }

# ---------- PDF (los tres a la vez) ----------
$proc = foreach ($g in $Pdf) {
  $dst = Join-Path $Repo "catalogo-$g.pdf"
  $src = 'file:///' + ((Join-Path $Repo 'fuente\catalogo.html') -replace '\\', '/') + "?pdf=$g"
  $prof = Join-Path $env:TEMP "hcc-edge-$g"
  [pscustomobject]@{ g = $g; dst = $dst; antes = $(if (Test-Path $dst) { (Get-Item $dst).LastWriteTime } else { [datetime]0 })
    p = Start-Process -PassThru -FilePath $Edge -ArgumentList '--headless=new', '--disable-gpu', '--allow-file-access-from-files', '--no-pdf-header-footer', "--user-data-dir=`"$prof`"", '--virtual-time-budget=30000', "--print-to-pdf=`"$dst`"", "`"$($src -replace ' ', '%20')`"" }
}
foreach ($x in @($proc)) {
  $x.p.WaitForExit()
  if ((Test-Path $x.dst) -and (Get-Item $x.dst).LastWriteTime -gt $x.antes) { Write-Host ("PDF {0}: {1:N1} MB" -f $x.g, ((Get-Item $x.dst).Length / 1MB)) }
  else { Write-Host "No se pudo generar el PDF de $($x.g) (¿está abierto? ciérralo y corre generar-web.ps1 otra vez)" -ForegroundColor Red }
}
