function Handle-Static($context, $rel) {
  $distRoot = Join-Path $root "dist"
  $hasDist = Test-Path -LiteralPath (Join-Path $distRoot "index.html") -PathType Leaf
  if (-not $hasDist) {
    $hint = "<!DOCTYPE html><html lang=`"ru`"><meta charset=`"utf-8`"><title>ARVA</title><body style=`"font-family:system-ui;padding:2rem;background:#F5F1EB;color:#292725`"><p>Сборка сайта ещё не готова. В папке проекта выполните <code>npm run build</code>, затем обновите страницу.</p></body></html>"
    Send-Bytes $context 503 "text/html; charset=utf-8" ([Text.Encoding]::UTF8.GetBytes($hint))
    return
  }
  $staticRoot = $distRoot
  if ($rel -eq "/admin.html" -or $rel -eq "/admin" -or $rel -eq "/admin/") {
    $rel = "/index.html"
  }
  if ($rel -eq "/") { $rel = "/index.html" }
  $relPath = $rel.TrimStart("/").Replace("/", [IO.Path]::DirectorySeparatorChar)
  $file = [IO.Path]::GetFullPath((Join-Path $staticRoot $relPath))
  $distFull = [IO.Path]::GetFullPath($distRoot) + [IO.Path]::DirectorySeparatorChar
  $rootFull = [IO.Path]::GetFullPath($root) + [IO.Path]::DirectorySeparatorChar
  $imagesRoot = [IO.Path]::GetFullPath((Join-Path $root "images")) + [IO.Path]::DirectorySeparatorChar
  $publicImagesRoot = [IO.Path]::GetFullPath((Join-Path (Join-Path $root "public") "images")) + [IO.Path]::DirectorySeparatorChar
  if (-not (Test-Path -LiteralPath $file -PathType Leaf)) {
    $fromRoot = [IO.Path]::GetFullPath((Join-Path $root $relPath))
    $rootOk = $fromRoot.StartsWith($rootFull, [StringComparison]::OrdinalIgnoreCase) -or $fromRoot -eq [IO.Path]::GetFullPath($root)
    if ($rootOk -and (Test-Path -LiteralPath $fromRoot -PathType Leaf)) {
      $leaf = [IO.Path]::GetFileName($fromRoot)
      $extRoot = [IO.Path]::GetExtension($fromRoot).ToLowerInvariant()
      $mediaExt = $extRoot -in @(".jpg", ".jpeg", ".png", ".webp", ".svg", ".ico", ".woff", ".woff2")
      $inImages = $fromRoot.StartsWith($imagesRoot, [StringComparison]::OrdinalIgnoreCase) -or $fromRoot.StartsWith($publicImagesRoot, [StringComparison]::OrdinalIgnoreCase)
      $isIcon = $leaf -match "^(favicon|apple-touch-icon)"
      if ($mediaExt -and ($inImages -or $isIcon)) { $file = $fromRoot }
    }
  }
  $dataRoot = [IO.Path]::GetFullPath((Join-Path $root "data")) + [IO.Path]::DirectorySeparatorChar
  $srcRoot = [IO.Path]::GetFullPath((Join-Path $root "src")) + [IO.Path]::DirectorySeparatorChar
  $nmRoot = [IO.Path]::GetFullPath((Join-Path $root "node_modules")) + [IO.Path]::DirectorySeparatorChar
  $legacyRoot = [IO.Path]::GetFullPath((Join-Path $root "_legacy")) + [IO.Path]::DirectorySeparatorChar
  $restoreRoot = [IO.Path]::GetFullPath((Join-Path $root "_restore_2026-10-27")) + [IO.Path]::DirectorySeparatorChar
  $cursorRoot = [IO.Path]::GetFullPath((Join-Path $root ".cursor")) + [IO.Path]::DirectorySeparatorChar
  $serverRoot = [IO.Path]::GetFullPath((Join-Path $root "server")) + [IO.Path]::DirectorySeparatorChar
  $blockedNames = @(".env", "arva-db.cs", "server.ps1", "package.json", "package-lock.json", "vite.config.js", ".gitignore", ".cursorignore", "help.txt")
  $fromDist = $file.StartsWith($distFull, [StringComparison]::OrdinalIgnoreCase)
  $blocked = [IO.Path]::GetFileName($file) -in $blockedNames `
    -or $file.StartsWith($dataRoot, [StringComparison]::OrdinalIgnoreCase) `
    -or $file.StartsWith($srcRoot, [StringComparison]::OrdinalIgnoreCase) `
    -or $file.StartsWith($nmRoot, [StringComparison]::OrdinalIgnoreCase) `
    -or $file.StartsWith($legacyRoot, [StringComparison]::OrdinalIgnoreCase) `
    -or $file.StartsWith($restoreRoot, [StringComparison]::OrdinalIgnoreCase) `
    -or $file.StartsWith($cursorRoot, [StringComparison]::OrdinalIgnoreCase) `
    -or $file.StartsWith($serverRoot, [StringComparison]::OrdinalIgnoreCase) `
    -or (-not $fromDist -and -not (
        $file.StartsWith($imagesRoot, [StringComparison]::OrdinalIgnoreCase) `
        -or $file.StartsWith($publicImagesRoot, [StringComparison]::OrdinalIgnoreCase) `
        -or ([IO.Path]::GetFileName($file) -match "^(favicon|apple-touch-icon)")
      ))
  $underRoot = $file.StartsWith($rootFull, [StringComparison]::OrdinalIgnoreCase) `
    -or $file.StartsWith($distFull, [StringComparison]::OrdinalIgnoreCase)
  if (-not $blocked -and $underRoot -and (Test-Path -LiteralPath $file -PathType Leaf)) {
    $ext = [IO.Path]::GetExtension($file).ToLowerInvariant()
    $type = switch ($ext) {
      ".html" { "text/html; charset=utf-8" }
      ".css" { "text/css; charset=utf-8" }
      ".js" { "text/javascript; charset=utf-8" }
      ".mjs" { "text/javascript; charset=utf-8" }
      ".map" { "application/json; charset=utf-8" }
      ".svg" { "image/svg+xml" }
      ".ico" { "image/x-icon" }
      ".jpg" { "image/jpeg" }
      ".jpeg" { "image/jpeg" }
      ".png" { "image/png" }
      ".webp" { "image/webp" }
      ".woff" { "font/woff" }
      ".woff2" { "font/woff2" }
      default { "application/octet-stream" }
    }
    if ($ext -in @(".html", ".js", ".mjs", ".css")) { $context.Response.Headers["Cache-Control"] = "no-store" }
    Send-Bytes $context 200 $type ([IO.File]::ReadAllBytes($file))
  } elseif ($context.Request.HttpMethod -eq "GET" -and ($rel -notmatch "^/api/") -and ($rel -notmatch "\.")) {
    $spa = Join-Path $distRoot "index.html"
    Send-Bytes $context 200 "text/html; charset=utf-8" ([IO.File]::ReadAllBytes($spa))
  } else {
    $context.Response.StatusCode = 404
    $context.Response.Close()
  }
}

function Dispatch-HttpRequest($context) {
  $rel = [Uri]::UnescapeDataString($context.Request.Url.AbsolutePath)
  Set-SecurityHeaders $context
  try {
    if ($rel -eq "/api/products") {
      Handle-Products $context
      return
    }
    if ($rel -eq "/api/admin/login") {
      Handle-AdminLogin $context
      return
    }
    if ($rel -eq "/api/orders") {
      Handle-Orders $context
      return
    }
    if ($rel -eq "/api/clients") {
      Handle-Clients $context
      return
    }
    if ($rel -eq "/api/settings") {
      Handle-Settings $context
      return
    }
    if ($rel -eq "/api/chat/session") {
      Handle-ChatSession $context
      return
    }
    if ($rel -eq "/api/chat/logs") {
      Handle-ChatLogs $context
      return
    }
    if ($rel -eq "/api/chat" -and $context.Request.HttpMethod -eq "POST") {
      Handle-Chat $context
      return
    }
    if ($rel -eq "/api/chat") {
      # Same-origin only: no CORS allow-all. Preflight may echo allowlisted Origin.
      Set-SecurityHeaders $context
      if ($context.Request.HttpMethod -eq "OPTIONS") {
        if (-not (Test-AllowedChatOrigin $context)) {
          $context.Response.StatusCode = 403
        } else {
          Set-RestrictedCors $context "POST, OPTIONS" "Content-Type, X-Arva-Chat"
          $context.Response.StatusCode = 204
        }
      } else {
        $context.Response.StatusCode = 405
      }
      $context.Response.Close()
      return
    }
    Handle-Static $context $rel
  } catch {
    Write-Output ("ERR " + $_.Exception.Message)
    try { $context.Response.StatusCode = 500; $context.Response.Close() } catch {}
  }
}
