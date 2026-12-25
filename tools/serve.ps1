# Prosty serwer lokalny (bez instalowania czegokolwiek).
# Uruchom:  powershell -ExecutionPolicy Bypass -File tools\serve.ps1
# Potem otwórz http://localhost:8080   (zatrzymanie: Ctrl+C)
param([int]$Port = 8080)

$root = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..')).TrimEnd('\') + '\'
$types = @{
  '.html' = 'text/html; charset=utf-8'; '.css' = 'text/css; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'
  '.json' = 'application/json'; '.webmanifest' = 'application/manifest+json'; '.svg' = 'image/svg+xml'; '.png' = 'image/png'
}
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "SigmaDayNote: http://localhost:$Port/"

try {
  while ($listener.IsListening) {
    $context = $listener.GetContext()
    try {
      $path = [Uri]::UnescapeDataString($context.Request.Url.AbsolutePath).TrimStart('/')
      if ($path -eq '' -or $path.EndsWith('/')) { $path += 'index.html' }
      $file = [System.IO.Path]::GetFullPath((Join-Path $root $path))
      # tylko pliki z folderu projektu i bez ukrytych (.git)
      if ($file.StartsWith($root) -and $path -notmatch '(^|/)\.' -and (Test-Path -LiteralPath $file -PathType Leaf)) {
        $bytes = [System.IO.File]::ReadAllBytes($file)
        $type = $types[[System.IO.Path]::GetExtension($file)]
        if ($type) { $context.Response.ContentType = $type }
        $context.Response.Headers.Add('Cache-Control', 'no-cache')
        $context.Response.OutputStream.Write($bytes, 0, $bytes.Length)
      } else {
        $context.Response.StatusCode = 404
      }
      $context.Response.Close()
    } catch {
      Write-Warning $_
    }
  }
} finally {
  $listener.Stop()
}
