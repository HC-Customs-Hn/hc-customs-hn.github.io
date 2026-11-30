# HC Customs - Agregar modelos de MakerWorld y Cults3D
# Lee los links de Modelos\links.txt y por cada uno:
#   1. Crea Modelos\<Nombre>\ con todas las fotos en JPG, descripcion.txt (texto para Instagram) e info.txt
#   2. Lo agrega a la web (productos.json + fotos en img\) y regenera el PDF
#   3. Pregunta antes de subir los cambios a GitHub
# Modo lote: si existe Modelos\lote.json (nombre, vehículo, descripción y detalle ya escritos),
# se usa ese archivo en vez de links.txt y no se hacen preguntas. Las entradas con "id" (sin "link")
# actualizan la descripción de productos que ya están en la web, sin volver a bajar las fotos.

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Add-Type -AssemblyName System.Drawing

$Repo    = Split-Path $PSScriptRoot -Parent
$Modelos = Join-Path (Split-Path $Repo -Parent) 'Modelos'
$Links   = Join-Path $Modelos 'links.txt'
$Json    = Join-Path $Repo 'productos.json'
$UA      = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'
$Utf8    = New-Object System.Text.UTF8Encoding($false)
$Edge    = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
$GhUser  = 'josuecastro230801-stack'

$Hashtags = @{
  adornos      = '#navidad #adornosnavideños #decoracionnavideña'
  cocina       = '#cortadoresdegalletas #reposteria #galletasdecoradas'
  hogar        = '#decoracion #hogar #navidad'
  regalos      = '#regalos #regalospersonalizados #llaveros'
  herramientas = '#accesorios #gopro #utilidades'
}

$Lote    = Join-Path $Modelos 'lote.json'
# Categorías de piezas para vehículos: se ofrecen en ASA o ASA-CF
$CatsVehiculo = 'piezas-para-moto', 'piezas-para-carro', 'gopro-camera-mounts'

function Write-Titulo($t) { Write-Host ''; Write-Host "=== $t ===" -ForegroundColor Cyan }

# Textos de la carpeta: descripcion.txt (lo mismo que sale en la web + original) e instagram.txt (para copiar y pegar)
function Escribir-Textos($dir, $p, $fuente, $original, $extraTags) {
  $icono = switch ($p.cat) { 'piezas-para-carro' { '🚗' } 'gopro-camera-mounts' { '📷' } default { '🏍️' } }
  $tags = '#impresion3d #hechoenhonduras #honduras #hccustoms'
  if ($p.cat -eq 'piezas-para-moto') { $tags += ' #motoshonduras #motos #tuning' }
  elseif ($p.cat -eq 'piezas-para-carro') { $tags += ' #carroshonduras #autos #tuning' }
  elseif ($Hashtags.ContainsKey($p.cat)) { $tags += " $($Hashtags[$p.cat])" }
  if ($extraTags) { $tags = "$extraTags $tags" }
  $partes = @("$($p.nombre)", '', $p.desc)
  if ($p.detalle) { $partes += @('', $p.detalle) }
  if ($p.vehiculo) { $partes += @('', "$icono Compatible con: $($p.vehiculo)") }
  if ($p.asa) {
    $partes += @('', '🧪 Material a elegir:',
      '• ASA: resiste el sol, la lluvia y el calor del motor sin deformarse ni decolorarse.',
      '• ASA-CF (con fibra de carbono): más rígido, con acabado mate tipo carbono.')
  }
  $partes += @('', '🎨 Color a tu elección', '📲 Pedidos por WhatsApp: 8797-3798', '🌐 hc-customs-hn.github.io', '', $tags)
  [IO.File]::WriteAllText((Join-Path $dir 'instagram.txt'), ($partes -join "`r`n"), $Utf8)
  $web = @("NOMBRE: $($p.nombre)")
  if ($p.vehiculo) { $web += "VEHÍCULO: $($p.vehiculo)" }
  if ($p.asa) { $web += 'MATERIAL: ASA o ASA-CF (a elección del cliente)' }
  $web += @('', '===== DESCRIPCIÓN PARA LA WEB =====', '', $p.desc)
  if ($p.detalle) { $web += @('', $p.detalle) }
  $web += @('', "===== DESCRIPCIÓN ORIGINAL DE $($fuente.ToUpper()) =====", '', $original)
  [IO.File]::WriteAllText((Join-Path $dir 'descripcion.txt'), ($web -join "`r`n"), $Utf8)
}

# Saca la descripción original de un descripcion.txt (formato viejo o nuevo)
function Leer-Original($dir) {
  $f = Join-Path $dir 'descripcion.txt'
  if (-not (Test-Path $f)) { return '' }
  $t = [IO.File]::ReadAllText($f, [Text.Encoding]::UTF8)
  $k = $t.LastIndexOf('=====')
  if ($k -lt 0) { return $t.Trim() }
  return $t.Substring($k + 5).Trim()
}

function Carpeta-De($id) {
  foreach ($d in Get-ChildItem -Path $Modelos -Directory) {
    if (Test-Path -LiteralPath (Join-Path $d.FullName "id-$id.txt")) { return $d.FullName }
  }
  return $null
}

function Aplicar-Lote($prod, $e) {
  foreach ($k in 'nombre', 'desc', 'vehiculo', 'detalle') {
    if ($e.$k) { $prod | Add-Member -Force -NotePropertyName $k -NotePropertyValue $e.$k }
  }
  if ($e.cat) { $prod.cat = $e.cat }
  $asa = if ($null -ne $e.asa) { [bool]$e.asa } else { $CatsVehiculo -contains $prod.cat }
  $prod | Add-Member -Force -NotePropertyName 'asa' -NotePropertyValue $asa
}

function Get-Text($url) {
  # La cookie lang=es hace que MakerWorld devuelva el título y la descripción traducidos
  $s = New-Object Microsoft.PowerShell.Commands.WebRequestSession
  $s.Cookies.Add((New-Object System.Net.Cookie('lang', 'es', '/', 'makerworld.com')))
  $r = Invoke-WebRequest -Uri $url -UserAgent $UA -WebSession $s -Headers @{ Accept = 'application/json' } -UseBasicParsing
  $ms = New-Object System.IO.MemoryStream
  $r.RawContentStream.CopyTo($ms)
  return [System.Text.Encoding]::UTF8.GetString($ms.ToArray())
}

function Save-Url($url, $path) {
  Invoke-WebRequest -Uri $url -UserAgent $UA -OutFile $path -UseBasicParsing
}

function Limpiar-Html($html) {
  if (-not $html) { return '' }
  $t = $html -replace '(?s)<boostme>.*?</boostme>', ''
  $t = $t -replace '<(br|/p|/li|/h\d)[^>]*>', "`n"
  $t = $t -replace '<[^>]+>', ''
  $t = [System.Net.WebUtility]::HtmlDecode($t)
  $t = ($t -split "`n" | ForEach-Object { $_.Trim() } | Where-Object { $_ }) -join "`n"
  return $t.Trim()
}

function Nombre-Carpeta($nombre, $id) {
  $n = ($nombre -replace '[<>:"/\\|?*]', '' -replace '\s+', ' ').Trim().TrimEnd('.')
  if ($n.Length -gt 60) { $n = $n.Substring(0, 60).Trim().TrimEnd('.', ' ') }
  if (-not $n) { $n = "Modelo $id" }
  $dir = Join-Path $Modelos $n
  if ((Test-Path $dir) -and -not (Test-Path (Join-Path $dir "id-$id.txt"))) { $dir = Join-Path $Modelos "$n ($id)" }
  return $dir
}

# Convierte cualquier foto a JPG con fondo blanco (1440 px para Instagram, 800 px para la web)
function Convertir-Jpg($origen, $destino, $max = 1440) {
  $img = $null
  try {
    $img = [System.Drawing.Image]::FromFile($origen)
    $w = [Math]::Min($max, $img.Width); $h = [int]($img.Height * $w / $img.Width)
    $bmp = New-Object System.Drawing.Bitmap($w, $h)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.Clear([System.Drawing.Color]::White)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.DrawImage($img, 0, 0, $w, $h)
    $codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
    $p = New-Object System.Drawing.Imaging.EncoderParameters(1)
    $p.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]92)
    $bmp.Save($destino, $codec, $p)
    $g.Dispose(); $bmp.Dispose(); $img.Dispose()
    return $true
  } catch {
    if ($img) { $img.Dispose() }
    # System.Drawing no abre WebP: se intenta con el decodificador de imágenes de Windows (WIC)
    return (Convertir-Wic $origen $destino $max)
  }
}

# Respaldo para WebP y otros formatos que System.Drawing no abre (usa los códecs de Windows)
function Convertir-Wic($origen, $destino, $max) {
  Add-Type -AssemblyName PresentationCore, WindowsBase
  $fs = $null
  try {
    $fs = [IO.File]::OpenRead($origen)
    $dec = [Windows.Media.Imaging.BitmapDecoder]::Create([IO.Stream]$fs, [Windows.Media.Imaging.BitmapCreateOptions]::None, [Windows.Media.Imaging.BitmapCacheOption]::OnLoad)
    $f = $dec.Frames[0]
    $w = [Math]::Min($max, $f.PixelWidth); $h = [int]($f.PixelHeight * $w / $f.PixelWidth)
    $r = New-Object Windows.Rect(0, 0, $w, $h)
    $dv = New-Object Windows.Media.DrawingVisual
    $dc = $dv.RenderOpen()
    $dc.DrawRectangle([Windows.Media.Brushes]::White, $null, $r)
    $dc.DrawImage($f, $r)
    $dc.Close()
    $rtb = New-Object Windows.Media.Imaging.RenderTargetBitmap($w, $h, 96, 96, [Windows.Media.PixelFormats]::Pbgra32)
    $rtb.Render($dv)
    $enc = New-Object Windows.Media.Imaging.JpegBitmapEncoder
    $enc.QualityLevel = 92
    $enc.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($rtb))
    $out = [IO.File]::Create($destino)
    try { $enc.Save($out) } finally { $out.Dispose() }
    return $true
  } catch {
    return $false
  } finally {
    if ($fs) { $fs.Dispose() }
  }
}

# ---------- MakerWorld ----------
function Get-ModeloMakerWorld($id) {
  $d = Get-Text "https://makerworld.com/api/v1/design-service/design/$id" | ConvertFrom-Json
  [pscustomobject]@{
    id       = [int64]$id
    fuente   = 'MakerWorld'
    titulo   = $(if ($d.titleTranslated) { $d.titleTranslated.Trim() } else { $d.title.Trim() })
    resumen  = Limpiar-Html $(if ($d.summaryTranslated) { $d.summaryTranslated } else { $d.summary })
    fotos    = @(@($d.coverUrl) + @($d.designExtension.design_pictures | ForEach-Object { $_.url }) | Where-Object { $_ } | Select-Object -Unique)
    original = $d.title
    autor    = $d.designCreator.name
    licencia = $d.license
    precio   = ''
    link     = "https://makerworld.com/en/models/$id"
    ext      = 'webp'
  }
}

# ---------- Cults3D (API oficial; la clave se guarda con 'Configurar Cults3D.bat') ----------
function Get-CultsAuth {
  $f = Join-Path $Modelos 'cults-clave.dat'
  if (-not (Test-Path $f)) { throw "Falta tu clave de Cults3D. Corre 'Configurar Cults3D.bat' en la carpeta Modelos." }
  $l = [IO.File]::ReadAllLines($f)
  $sec = $l[1] | ConvertTo-SecureString
  $key = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
  return [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes("$($l[0]):$key"))
}

function Get-ModeloCults($slug) {
  $q = '{ creation(slug:"' + $slug + '") { identifier name(locale:ES) nameEn: name(locale:EN) description(locale:ES) url(locale:ES) illustrations { imageUrl(version:LARGE) position } creator { nick } license { name } price { cents currency } } }'
  $body = @{ query = $q } | ConvertTo-Json -Compress
  $r = Invoke-WebRequest -Uri 'https://cults3d.com/graphql' -Method Post -UseBasicParsing -UserAgent $UA `
    -Headers @{ Authorization = "Basic $(Get-CultsAuth)" } -ContentType 'application/json; charset=utf-8' `
    -Body ([Text.Encoding]::UTF8.GetBytes($body))
  $ms = New-Object System.IO.MemoryStream; $r.RawContentStream.CopyTo($ms)
  $c = ([Text.Encoding]::UTF8.GetString($ms.ToArray()) | ConvertFrom-Json).data.creation
  if (-not $c) { throw "Cults3D no encontró el modelo '$slug'." }
  # identifier es base64 de 'Creation/<número>'
  $b = $c.identifier.Replace('-', '+').Replace('_', '/'); while ($b.Length % 4) { $b += '=' }
  $num = ([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($b)) -split '/')[-1]
  # La foto original está después de '/https://' en la dirección de la miniatura
  $fotos = @($c.illustrations | Sort-Object position | ForEach-Object {
    $u = $_.imageUrl; $k = $u.LastIndexOf('/https://'); if ($k -ge 0) { $u.Substring($k + 1) } else { $u } })
  $precio = if ($c.price -and $c.price.cents -gt 0) { '{0:N2} {1}' -f ($c.price.cents / 100), $c.price.currency } else { 'Gratis' }
  [pscustomobject]@{
    id       = "c$num"
    fuente   = 'Cults3D'
    titulo   = $c.name.Trim()
    resumen  = Limpiar-Html $c.description
    fotos    = $fotos
    original = $c.nameEn
    autor    = $c.creator.nick
    licencia = $c.license.name
    precio   = $precio
    link     = $c.url
    ext      = 'jpg'
  }
}

function Leer-Link($link) {
  if ($link -match 'makerworld\.com/.*models/(\d+)') { return Get-ModeloMakerWorld $Matches[1] }
  if ($link -match 'cults3d\.com/[^?#]*/([^/?#\s]+)') { return Get-ModeloCults $Matches[1] }
  throw 'Link no reconocido.'
}

function Elegir-Categoria($data) {
  Write-Host 'Categoría:' -ForegroundColor Yellow
  $i = 1
  foreach ($c in $data.categorias) { Write-Host "  $i) $($c.nombre)"; $i++ }
  Write-Host '  N) Nueva categoría'
  while ($true) {
    $r = (Read-Host 'Elige el número').Trim()
    if ($r -match '^\d+$' -and [int]$r -ge 1 -and [int]$r -le $data.categorias.Count) { return $data.categorias[[int]$r - 1].id }
    if ($r -match '^[nN]$') {
      $nombre = (Read-Host 'Nombre de la nueva categoría').Trim()
      if (-not $nombre) { continue }
      $sub = (Read-Host 'Frase corta para la categoría (Enter para dejar vacío)').Trim()
      $id = ($nombre.ToLower().Normalize([Text.NormalizationForm]::FormD) -replace '\p{Mn}', '' -replace '[^a-z0-9]+', '-').Trim('-')
      if (-not $id) { $id = 'categoria' }
      # El código interno no se puede repetir (si no, los productos salen en dos categorías)
      $base = $id; $k = 2
      # Tampoco puede llamarse igual que un área de la web
      while (@($data.categorias | Where-Object { $_.id -eq $id }).Count -or @($data.areas | Where-Object { $_.id -eq $id }).Count) { $id = "$base-$k"; $k++ }
      $colores = '#6b4e16', '#0f6b6b', '#7a2e4d', '#3d5a1f', '#5a3d8a'
      $color = $colores[$data.categorias.Count % $colores.Count]
      # Área de la web donde sale la categoría (Automotriz e Ingeniería / Hogar y Regalos)
      $area = ''
      if ($data.areas) {
        Write-Host '¿En qué área de la web va?' -ForegroundColor Yellow
        $k = 1; foreach ($a in $data.areas) { Write-Host "  $k) $($a.nombre)"; $k++ }
        while (-not $area) {
          $r = (Read-Host 'Elige el número').Trim()
          if ($r -match '^\d+$' -and [int]$r -ge 1 -and [int]$r -le $data.areas.Count) { $area = $data.areas[[int]$r - 1].id }
        }
      }
      $data.categorias += [pscustomobject]@{ id = $id; nombre = $nombre; sub = $sub; color = $color; area = $area }
      return $id
    }
  }
}

# ---------- Inicio ----------
if (-not (Test-Path $Modelos)) { New-Item -ItemType Directory $Modelos | Out-Null }
if (-not (Test-Path $Links)) {
  [IO.File]::WriteAllText($Links, "# Pega aquí los links de MakerWorld o Cults3D, uno por línea. Las líneas que empiezan con # se ignoran.`r`n", $Utf8)
}

$modoLote = Test-Path $Lote
$loteData = @()
$soloIds = @()
if ($modoLote) {
  # Lote con descripciones ya escritas: no se usa links.txt ni se hacen preguntas
  # En PowerShell 5.1 ConvertFrom-Json entrega el arreglo como un solo objeto: se guarda primero en una variable
  $tmpLote = [IO.File]::ReadAllText($Lote, [Text.Encoding]::UTF8) | ConvertFrom-Json
  $loteData = @($tmpLote)
  $pendientes = @($loteData | Where-Object { $_.link } | ForEach-Object { $_.link.Trim() })
  $soloIds = @($loteData | Where-Object { $_.id -and -not $_.link })
  Write-Host "Modo lote: $($pendientes.Count) links nuevos y $($soloIds.Count) productos para actualizar." -ForegroundColor Cyan
} else {
  $lineas = [IO.File]::ReadAllLines($Links, [Text.Encoding]::UTF8)
  $pendientes = @($lineas | Where-Object { $_ -notmatch '^\s*#' -and ($_ -match 'makerworld\.com/.*models/\d+' -or $_ -match 'cults3d\.com/') } | ForEach-Object { $_.Trim() })
  if ($pendientes.Count -eq 0) {
    Write-Host 'No hay links en Modelos\links.txt. Pega los links (uno por línea), guarda el archivo y vuelve a correr esto.' -ForegroundColor Yellow
    Start-Process notepad.exe $Links
    exit
  }
}

$data = [IO.File]::ReadAllText($Json, [Text.Encoding]::UTF8) | ConvertFrom-Json
$fallidos = @()
$agregados = @()
$actualizados = @()

foreach ($link in $pendientes) {
  Write-Titulo $link
  try {
    $e = $null
    if ($modoLote) { $e = $loteData | Where-Object { $_.link -and $_.link.Trim() -eq $link } | Select-Object -First 1 }
    $m = Leer-Link $link
    $id = $m.id; $titulo = $m.titulo; $resumen = $m.resumen; $fotos = $m.fotos
    Write-Host "[$($m.fuente)] $titulo  ($($fotos.Count) fotos)"

    $yaEsta = @($data.productos | Where-Object { "$($_.id)" -eq "$id" }).Count -gt 0
    $nombre = $titulo; $desc = ''; $cat = $null; $vehiculo = ''
    if ($yaEsta) {
      $p = $data.productos | Where-Object { "$($_.id)" -eq "$id" } | Select-Object -First 1
      if ($e) { Aplicar-Lote $p $e; $actualizados += $p.nombre }
      $nombre = $p.nombre; $desc = $p.desc; $cat = $p.cat
      Write-Host 'Ya está en la web.' -ForegroundColor DarkYellow
    } elseif ($e) {
      $nombre = $e.nombre; $desc = $e.desc; $cat = $e.cat
    } else {
      $r = (Read-Host "Nombre para el catálogo (Enter = '$titulo')").Trim()
      if ($r) { $nombre = $r }
      # Sugerencia: primera oración del resumen, máximo ~150 caracteres cortando en palabra
      # Se salta frases de relleno típicas de los autores (likes, Patreon, links, separadores)
      $relleno = 'disfrut|me gusta|like|patreon|s[íi]gue|seguid|follow|http|boost|apoy|support|gracias|thank|^[-=*_~\s]+$'
      $auto = ($resumen -split "`n" | Where-Object { $_.Length -gt 20 -and $_ -notmatch $relleno } | Select-Object -First 1)
      if (-not $auto) { $auto = '' }
      $auto = ($auto -split '(?<=[.!?])\s+')[0]
      if ($auto.Length -gt 150) { $auto = $auto.Substring(0, $auto.LastIndexOf(' ', 150)).TrimEnd(',', ';', ':') + '.' }
      Write-Host "Descripción sugerida: $auto" -ForegroundColor DarkGray
      $r = (Read-Host 'Descripción corta (Enter = usar la sugerida)').Trim()
      $desc = if ($r) { $r } else { $auto }
      $cat = Elegir-Categoria $data
      if ($CatsVehiculo -contains $cat) { $vehiculo = (Read-Host 'Vehículo compatible (ej. Yamaha MT-09 2024–2026; Enter para dejar vacío)').Trim() }
    }

    # Carpeta con fotos para Instagram (si el producto ya está y su carpeta existe, no se vuelven a bajar las fotos)
    $dirExistente = if ($yaEsta) { Carpeta-De $id } else { $null }
    $dir = if ($dirExistente) { $dirExistente } else { Nombre-Carpeta $nombre $id }
    New-Item -ItemType Directory -Force $dir | Out-Null
    [IO.File]::WriteAllText((Join-Path $dir "id-$id.txt"), "$id", $Utf8)
    $web = 0   # fotos que sí van a la web (Cults3D a veces trae videos entre las fotos)
    if (-not $dirExistente) {
      $i = 0
      foreach ($u in $fotos) {
        $i++
        $tmp = Join-Path $dir ('{0:D2}.tmp' -f $i)
        Save-Url $u $tmp
        # Cults3D: la foto chica de la web sale de la misma original (MakerWorld la da ya reducida, más abajo)
        if ($m.ext -eq 'jpg' -and -not $yaEsta) {
          if (Convertir-Jpg $tmp (Join-Path $Repo ("img\$id-{0}.jpg" -f $web)) 800) { $web++ }
          else { Write-Host "  archivo $i no es foto (¿video?): se guarda para Instagram pero no va a la web" -ForegroundColor DarkYellow }
        }
        if (Convertir-Jpg $tmp (Join-Path $dir ('{0:D2}.jpg' -f $i))) {
          Remove-Item $tmp
        } else {
          $ext = [IO.Path]::GetExtension(($u -split '\?')[0]); if (-not $ext) { $ext = '.img' }
          Move-Item -Force $tmp (Join-Path $dir ('{0:D2}{1}' -f $i, $ext))
        }
        Write-Host "  foto $i/$($fotos.Count)"
      }
    }

    $info = @"
Página: $($m.fuente)
Link: $($m.link)
Título original: $($m.original)
Autor: $($m.autor)
Licencia: $($m.licencia)
$(if ($m.precio) { "Precio del archivo: $($m.precio)`r`n" })Descargado: $(Get-Date -Format 'yyyy-MM-dd')
"@
    [IO.File]::WriteAllText((Join-Path $dir 'info.txt'), $info, $Utf8)

    # Web: fotos chicas en img\ y producto en productos.json
    if (-not $yaEsta) {
      if ($m.ext -eq 'webp') {
        $i = 0
        foreach ($u in $fotos) {
          Save-Url "$($u)?x-oss-process=image/resize,w_800" (Join-Path $Repo "img\$id-$i.webp")
          $i++
        }
      }
      $nFotos = if ($m.ext -eq 'jpg') { $web } else { $fotos.Count }
      if ($nFotos -eq 0) { throw 'El modelo no tiene ninguna foto que sirva para la web.' }
      $prod = [pscustomobject][ordered]@{ id = $id; cat = $cat; nombre = $nombre; desc = $desc; fotos = $nFotos }
      if ($m.ext -ne 'webp') { $prod | Add-Member -NotePropertyName 'ext' -NotePropertyValue $m.ext }
      if ($e) { Aplicar-Lote $prod $e }
      else {
        if ($vehiculo) { $prod | Add-Member -NotePropertyName 'vehiculo' -NotePropertyValue $vehiculo }
        $prod | Add-Member -NotePropertyName 'asa' -NotePropertyValue ($CatsVehiculo -contains $cat)
      }
      $data.productos += $prod
      $agregados += $nombre
      $p = $prod
    }

    Escribir-Textos $dir $p $m.fuente $resumen $(if ($e) { $e.tags } else { '' })
    Write-Host "Listo: $dir" -ForegroundColor Green
  } catch {
    Write-Host "No se pudo con $link : $($_.Exception.Message)" -ForegroundColor Red
    $fallidos += $link
  }
}

# Productos que ya están en la web: solo se actualizan los textos (no se bajan fotos)
foreach ($e in $soloIds) {
  $p = $data.productos | Where-Object { "$($_.id)" -eq "$($e.id)" } | Select-Object -First 1
  if (-not $p) { Write-Host "No está en la web: $($e.id)" -ForegroundColor Red; $fallidos += "$($e.id)"; continue }
  Aplicar-Lote $p $e
  $dir = Carpeta-De $e.id
  if ($dir) {
    $fuente = 'la página'
    $inf = Join-Path $dir 'info.txt'
    if (Test-Path $inf) { $l = [IO.File]::ReadAllLines($inf, [Text.Encoding]::UTF8) | Where-Object { $_ -like 'Página:*' } | Select-Object -First 1; if ($l) { $fuente = $l.Substring(7).Trim() } }
    Escribir-Textos $dir $p $fuente (Leer-Original $dir) $e.tags
  } else {
    Write-Host "  (sin carpeta en Modelos para $($p.nombre); solo se actualiza la web)" -ForegroundColor DarkYellow
  }
  $actualizados += $p.nombre
  Write-Host "Actualizado: $($p.nombre)" -ForegroundColor Green
}

if ($modoLote) {
  # El lote ya se usó: se guarda con fecha para no repetirlo
  $hecho = Join-Path $Modelos ("lote-hecho-{0}.json" -f (Get-Date -Format 'yyyyMMdd-HHmm'))
  Move-Item -Force $Lote $hecho
  if ($fallidos.Count) { Write-Host "Fallaron: $($fallidos -join ', ')" -ForegroundColor Red }
} else {
  # Deja en links.txt solo los comentarios y los que fallaron
  $quedan = @($lineas | Where-Object { $_ -match '^\s*#' }) + $fallidos
  [IO.File]::WriteAllLines($Links, [string[]]$quedan, $Utf8)
}

if ($agregados.Count -eq 0 -and $actualizados.Count -eq 0) {
  Write-Titulo 'Terminado'
  Write-Host 'No hubo productos nuevos para la web.'
  if (-not $env:HCC_TEST) { Start-Process explorer.exe $Modelos }
  exit
}

# Guardar productos y regenerar productos.js
$out = $data | ConvertTo-Json -Depth 6
[IO.File]::WriteAllText($Json, $out, $Utf8)
[IO.File]::WriteAllText((Join-Path $Repo 'productos.js'), "window.HCC = $out;`n", $Utf8)

# Regenerar el PDF
Write-Titulo 'Generando el PDF'
$prof = Join-Path $env:TEMP 'hcc-edge'
$src = 'file:///' + ((Join-Path $Repo 'fuente\catalogo.html') -replace '\\', '/')
$pdf = Join-Path $Repo 'catalogo-hc-customs.pdf'
Start-Process -Wait -FilePath $Edge -ArgumentList '--headless=new', '--disable-gpu', '--allow-file-access-from-files', '--no-pdf-header-footer', "--user-data-dir=`"$prof`"", '--virtual-time-budget=20000', "--print-to-pdf=`"$pdf`"", "`"$src`""
Write-Host "PDF actualizado: $pdf"

$mensaje = @()
if ($agregados.Count) { $mensaje += "Agregar: $($agregados -join ', ')" }
if ($actualizados.Count) { $mensaje += "Nuevas descripciones: $($actualizados.Count) productos" }
$mensaje = $mensaje -join ' | '

Write-Titulo 'Subir a la web'
Write-Host "Productos nuevos: $($agregados.Count)  ·  Descripciones actualizadas: $($actualizados.Count)"
if ($env:HCC_NOPUSH) {
  Write-Host 'No se subió nada (HCC_NOPUSH). Los cambios quedan guardados en tu PC.'
  exit
}
$r = (Read-Host '¿Subir los cambios a hc-customs-hn.github.io? (S/N)').Trim()
if ($r -match '^[sS]') {
  Push-Location $Repo
  try {
    git add -A
    git commit -q -m $mensaje
    $tok = (gh auth token -u $GhUser).Trim()
    git -c credential.helper= -c "credential.helper=!f(){ echo username=x-access-token; echo password=$tok; }; f" push -q
    Write-Host 'Subido. La página se actualiza en 1 o 2 minutos.' -ForegroundColor Green
  } finally { Pop-Location }
} else {
  Write-Host 'No se subió nada. Los cambios quedan guardados en tu PC.'
}
if (-not $env:HCC_TEST) { Start-Process explorer.exe $Modelos }
