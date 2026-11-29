function Read-DotEnv {
  $map = @{}
  $path = Join-Path $root ".env"
  if (-not (Test-Path -LiteralPath $path)) { return $map }
  foreach ($line in [IO.File]::ReadAllLines($path)) {
    $trimmed = $line.Trim()
    if (-not $trimmed -or $trimmed.StartsWith("#")) { continue }
    $split = $trimmed.IndexOf("=")
    if ($split -lt 1) { continue }
    $name = $trimmed.Substring(0, $split).Trim()
    $value = $trimmed.Substring($split + 1).Trim()
    if (($value.StartsWith('"') -and $value.EndsWith('"')) -or ($value.StartsWith("'") -and $value.EndsWith("'"))) {
      $value = $value.Substring(1, $value.Length - 2)
    }
    $map[$name] = $value
  }
  return $map
}

function Get-EnvValue([string]$name) {
  # Docker / hosting: process environment wins; local .env is fallback.
  $fromProcess = [Environment]::GetEnvironmentVariable($name)
  if ($null -ne $fromProcess -and $fromProcess.Trim() -ne "") {
    return $fromProcess.Trim()
  }
  $map = Read-DotEnv
  if ($map.ContainsKey($name)) { return ([string]$map[$name]).Trim() }
  return ""
}

function Set-SecurityHeaders($context) {
  # HTTPS terminates at the reverse proxy; these headers still apply to the app response.
  try {
    if (-not $context.Response.Headers["X-Content-Type-Options"]) {
      $context.Response.Headers["X-Content-Type-Options"] = "nosniff"
    }
    if (-not $context.Response.Headers["X-Frame-Options"]) {
      $context.Response.Headers["X-Frame-Options"] = "SAMEORIGIN"
    }
    if (-not $context.Response.Headers["Referrer-Policy"]) {
      $context.Response.Headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    }
    if (-not $context.Response.Headers["Permissions-Policy"]) {
      $context.Response.Headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    }
  } catch { }
}

function Send-Bytes($context, $code, $type, $bytes) {
  # /api/chat is same-origin only — do not emit CORS allow-all.
  Set-SecurityHeaders $context
  $context.Response.StatusCode = $code
  $context.Response.ContentType = $type
  $context.Response.ContentLength64 = $bytes.Length
  $context.Response.OutputStream.Write($bytes, 0, $bytes.Length)
  $context.Response.Close()
}

function ConvertTo-JsonText($payload) {
  if ($payload -is [string]) { return $payload }
  # ConvertTo-Json works on PS 5.1 and PS 7; avoids circular refs on hashtables.
  return ($payload | ConvertTo-Json -Depth 30 -Compress)
}

function Send-Json($context, $code, $payload) {
  $json = ConvertTo-JsonText $payload
  $context.Response.Headers["Cache-Control"] = "no-store"
  Send-Bytes $context $code "application/json; charset=utf-8" ([Text.Encoding]::UTF8.GetBytes($json))
}

# Cross-platform JSON (PS 5.1 + PS 7 / Linux). Returns Dictionary/Hashtable so ["key"] access works.
# Large catalog payloads (base64 photos/video) need a raised size ceiling (~64 MB).
function ConvertFrom-ArvaJson([string]$raw, [int]$maxLength = 67108864) {
  if ($null -eq $raw) { return $null }
  if ($raw.Length -gt $maxLength) {
    throw [InvalidOperationException]::new("too_large")
  }
  if ($PSVersionTable.PSVersion.Major -ge 6) {
    return ($raw | ConvertFrom-Json -AsHashtable -Depth 100)
  }
  Add-Type -AssemblyName System.Web.Extensions -ErrorAction Stop
  $serializer = New-Object System.Web.Script.Serialization.JavaScriptSerializer
  $serializer.MaxJsonLength = [Math]::Max($maxLength, 1024)
  return $serializer.DeserializeObject($raw)
}

function ConvertTo-ArvaJson($obj, [int]$maxLength = 67108864) {
  if ($null -eq $obj) { return "null" }
  $json = $null
  if ($PSVersionTable.PSVersion.Major -ge 6) {
    $json = ($obj | ConvertTo-Json -Depth 100 -Compress)
  } else {
    Add-Type -AssemblyName System.Web.Extensions -ErrorAction SilentlyContinue
    try {
      $serializer = New-Object System.Web.Script.Serialization.JavaScriptSerializer
      $serializer.MaxJsonLength = [Math]::Max($maxLength, 1024)
      $json = $serializer.Serialize($obj)
    } catch {
      $json = ($obj | ConvertTo-Json -Depth 30 -Compress)
    }
  }
  if ($null -eq $json) { return "null" }
  if ($json.Length -gt $maxLength) {
    throw [InvalidOperationException]::new("too_large")
  }
  return $json
}

function New-JsonSerializer {
  # Drop-in for former JavaScriptSerializer: DeserializeObject / Serialize on PS 5.1 and PS 7.
  $proxy = New-Object psobject
  $proxy | Add-Member -MemberType ScriptMethod -Name DeserializeObject -Value {
    param($raw)
    return (ConvertFrom-ArvaJson ([string]$raw))
  }
  $proxy | Add-Member -MemberType ScriptMethod -Name Serialize -Value {
    param($obj)
    return (ConvertTo-ArvaJson $obj)
  }
  return $proxy
}

function New-ChatMap {
  # Non-generic Hashtable serializes cleanly with ConvertTo-Json / ConvertTo-ArvaJson.
  return New-Object System.Collections.Hashtable
}

function New-ChatList {
  return New-Object System.Collections.ArrayList
}

function Escape-ChatJson([string]$value) {
  if ($null -eq $value) { return "" }
  $sb = New-Object System.Text.StringBuilder
  foreach ($ch in $value.ToCharArray()) {
    $code = [int][char]$ch
    if ($ch -eq [char]'\' ) { [void]$sb.Append('\\') }
    elseif ($ch -eq [char]'"') { [void]$sb.Append('\"') }
    elseif ($ch -eq [char]"`r") { [void]$sb.Append('\r') }
    elseif ($ch -eq [char]"`n") { [void]$sb.Append('\n') }
    elseif ($ch -eq [char]"`t") { [void]$sb.Append('\t') }
    elseif ($code -lt 32) { [void]$sb.AppendFormat('\u{0:x4}', $code) }
    else { [void]$sb.Append($ch) }
  }
  return $sb.ToString()
}

function Build-OpenAiChatJson([string]$model, $messageItems, [bool]$stream = $false) {
  $chunks = New-Object System.Collections.ArrayList
  foreach ($msg in @($messageItems)) {
    $role = Escape-ChatJson ([string]$msg["role"])
    $contentValue = $msg["content"]
    if ($contentValue -is [string]) {
      [void]$chunks.Add(('{"role":"' + $role + '","content":"' + (Escape-ChatJson $contentValue) + '"}'))
    } else {
      $partBits = New-Object System.Collections.ArrayList
      foreach ($part in @($contentValue)) {
        $ptype = ""
        try { $ptype = [string]$part["type"] } catch { $ptype = "" }
        if ($ptype -eq "text") {
          [void]$partBits.Add(('{"type":"text","text":"' + (Escape-ChatJson ([string]$part["text"])) + '"}'))
        } elseif ($ptype -eq "image_url") {
          $url = ""
          if (Get-Command Get-ChatImageUrl -ErrorAction SilentlyContinue) {
            $url = Get-ChatImageUrl $part
          } else {
            $imageNode = $null
            try { $imageNode = $part["image_url"] } catch { $imageNode = $null }
            if ($imageNode -is [string]) { $url = [string]$imageNode }
            elseif ($imageNode) {
              try { $url = [string]$imageNode["url"] } catch { $url = "" }
            }
          }
          # Only data URLs — never https:// (blocks SSRF via OpenAI image fetch).
          if ($url -and $url.StartsWith("data:image/") -and $url.Length -le 2500000) {
            [void]$partBits.Add(('{"type":"image_url","image_url":{"url":"' + (Escape-ChatJson $url) + '"}}'))
          }
        }
      }
      if ($partBits.Count -lt 1) { continue }
      [void]$chunks.Add(('{"role":"' + $role + '","content":[' + ([string]::Join(",", $partBits.ToArray())) + ']}'))
    }
  }
  $streamBit = ""
  if ($stream) { $streamBit = ',"stream":true' }
  return '{"model":"' + (Escape-ChatJson $model) + '","temperature":0.7,"max_tokens":500,"messages":[' + ([string]::Join(",", $chunks.ToArray())) + ']}' + $streamBit
}

function Send-JsonReadError($context, $error, [string]$badMessage) {
  $msg = ""
  try { $msg = [string]$error.Exception.Message } catch { $msg = "" }
  if ($msg -eq "too_large") {
    # Unread/truncated body can poison HTTP keep-alive — force a new connection.
    try { $context.Response.Headers["Connection"] = "close" } catch { }
    Send-Json $context 413 @{ error = "too_large"; message = "Запрос слишком большой." }
    return
  }
  Send-Json $context 400 @{ error = "bad_request"; message = $badMessage }
}

# Default 1 MB. Orders/login pass a smaller cap; product media may need up to ~64 MB.
function Receive-Json($context, [int]$maxBytes = 1048576) {
  if ($maxBytes -lt 1024) { $maxBytes = 1024 }
  $declared = 0L
  try { $declared = [long]$context.Request.ContentLength64 } catch { $declared = -1 }
  if ($declared -gt $maxBytes) {
    throw [InvalidOperationException]::new("too_large")
  }
  $stream = $context.Request.InputStream
  $buffer = New-Object byte[] 8192
  $ms = New-Object IO.MemoryStream
  $total = 0
  while ($true) {
    $read = $stream.Read($buffer, 0, $buffer.Length)
    if ($read -le 0) { break }
    $total += $read
    if ($total -gt $maxBytes) {
      throw [InvalidOperationException]::new("too_large")
    }
    $ms.Write($buffer, 0, $read)
  }
  $raw = [Text.Encoding]::UTF8.GetString($ms.ToArray())
  # Keep deserializer budget aligned with the byte cap (not a fixed 64 MB).
  return (ConvertFrom-ArvaJson $raw ([Math]::Max($maxBytes, 1024)))
}

function Set-ApiCors($context, $methods) {
  Set-RestrictedCors $context $methods
}

function Set-RestrictedCors($context, $methods, [string]$extraHeaders = "Content-Type, X-Arva-Admin") {
  Set-SecurityHeaders $context
  $context.Response.Headers["Cache-Control"] = "no-store"
  $context.Response.Headers["Access-Control-Allow-Methods"] = $methods
  $context.Response.Headers["Access-Control-Allow-Headers"] = $extraHeaders
  $origin = ""
  try { $origin = ([string]$context.Request.Headers["Origin"]).Trim() } catch { $origin = "" }
  if ($origin -and (Test-AllowedApiOrigin $context)) {
    $context.Response.Headers["Access-Control-Allow-Origin"] = $origin
    $context.Response.Headers["Vary"] = "Origin"
    # Private Network Access only for allowlisted origins (never "*").
    $context.Response.Headers["Access-Control-Allow-Private-Network"] = "true"
  }
}
