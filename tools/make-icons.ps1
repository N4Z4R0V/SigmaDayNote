# Tworzy ikony PNG (ten sam kształt co icons/icon.svg).
Add-Type -AssemblyName System.Drawing
$out = Join-Path $PSScriptRoot '..\icons'
$shape = @(160,136, 352,136, 352,180, 228,180, 308,256, 228,332, 352,332, 352,376, 160,376, 160,340, 264,256, 160,172)

foreach ($size in 192, 512) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.Clear([System.Drawing.ColorTranslator]::FromHtml('#0f1014'))
  $points = for ($i = 0; $i -lt $shape.Count; $i += 2) {
    New-Object System.Drawing.PointF ($shape[$i] * $size / 512), ($shape[$i + 1] * $size / 512)
  }
  $brush = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#f59e0b'))
  $g.FillPolygon($brush, [System.Drawing.PointF[]]$points)
  $bmp.Save((Join-Path $out "icon-$size.png"), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
}
