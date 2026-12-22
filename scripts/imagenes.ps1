# Funciones de fotos que usan agregar-modelos.ps1 y generar-web.ps1
Add-Type -AssemblyName System.Drawing

# Convierte cualquier foto a JPG con fondo blanco (1440 px para Instagram, 800 px para la web)
function Convertir-Jpg($origen, $destino, $max = 1440, $calidad = 92) {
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
    $p.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]$calidad)
    $bmp.Save($destino, $codec, $p)
    $g.Dispose(); $bmp.Dispose(); $img.Dispose()
    return $true
  } catch {
    if ($img) { $img.Dispose() }
    # System.Drawing no abre WebP: se intenta con el decodificador de imágenes de Windows (WIC)
    return (Convertir-Wic $origen $destino $max $calidad)
  }
}

# Respaldo para WebP y otros formatos que System.Drawing no abre (usa los códecs de Windows)
function Convertir-Wic($origen, $destino, $max, $calidad = 92) {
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
    $enc.QualityLevel = $calidad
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
