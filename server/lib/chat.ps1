function Chat-ProductLine($product) {
  $name = ""
  try { $name = ([string]$product["name"]).Trim() } catch { $name = "" }
  if (-not $name) { return "" }
  $bits = New-Object System.Collections.Generic.List[string]
  foreach ($key in @("category", "sku")) {
    $val = ""
    try { $val = ([string]$product[$key]).Trim() } catch { $val = "" }
    if ($val) { [void]$bits.Add($val) }
  }
  $price = $null
  try { $price = $product["price"] } catch { $price = $null }
  $currency = "KZT"
  try { $currency = [string]$product["currency"] } catch { $currency = "KZT" }
  if ($price -ne $null) { [void]$bits.Add((Format-Money $price $currency)) }
  $fit = ""
  try { $fit = ([string]$product["fit"]).Trim() } catch { $fit = "" }
  if (-not $fit) {
    try { $fit = ([string]$product["size"]).Trim() } catch { $fit = "" }
  }
  if ($fit) {
    if ($fit -notmatch '(?i)см|\bcm\b') { $fit = $fit + " см" }
    [void]$bits.Add("размер " + $fit)
  }
  $avail = Product-Status $product
  if ($avail -eq "sold") { [void]$bits.Add("продано") }
  elseif ($avail -eq "reserved") { [void]$bits.Add("бронь") }
  else { [void]$bits.Add(([string](Product-AvailableQty $product) + " шт")) }
  $line = "- " + $name
  if ($bits.Count) { $line += " (" + ([string]::Join(", ", $bits.ToArray())) + ")" }
  $details = New-Object System.Collections.Generic.List[string]
  foreach ($key in @("materials", "fittings", "kit", "making", "extra", "note")) {
    $val = ""
    try { $val = ([string]$product[$key]).Trim() } catch { $val = "" }
    if ($val -and $val.Length -lt 300) { [void]$details.Add($val) }
  }
  if ($details.Count) { $line += ". " + ([string]::Join(". ", $details.ToArray())) }
  return $line
}

function Build-ChatCatalogTextFresh {
  $buyable = New-Object System.Collections.Generic.List[string]
  $rest = New-Object System.Collections.Generic.List[string]
  try {
    $catalog = (New-JsonSerializer).DeserializeObject([ArvaDb]::ReadCatalogJson())
    foreach ($product in @($catalog["products"])) {
      if (-not $product) { continue }
      $line = Chat-ProductLine $product
      if (-not $line) { continue }
      $status = Product-Status $product
      # Same rule as client arvaCanBuy: stock alone is not enough without a real price.
      if ((Product-CanBuy $product) -and $buyable.Count -lt 40) { [void]$buyable.Add($line) }
      elseif ($status -ne "available" -and $rest.Count -lt 20) { [void]$rest.Add($line) }
    }
  } catch { }
  $parts = New-Object System.Collections.Generic.List[string]
  if ($buyable.Count -lt 1) {
    [void]$parts.Add("Свободных украшений сейчас нет.")
  } else {
    [void]$parts.Add("Можно купить сейчас:")
    foreach ($line in $buyable) { [void]$parts.Add($line) }
  }
  if ($rest.Count) {
    [void]$parts.Add("Уже продано или в брони (не предлагай купить):")
    foreach ($line in $rest) { [void]$parts.Add($line) }
  }
  return [string]::Join("`n", $parts.ToArray())
}

function Clear-ChatCatalogCache {
  try {
    [System.Threading.Monitor]::Enter([ArvaHostState]::ChatCatalogGate)
    try {
      [ArvaHostState]::ChatCatalogCache = ""
      [ArvaHostState]::ChatCatalogCacheUtc = [DateTime]::MinValue
    } finally {
      [System.Threading.Monitor]::Exit([ArvaHostState]::ChatCatalogGate)
    }
  } catch { }
}

function Chat-CatalogText {
  # Short TTL cache — avoids full catalog deserialize on every chat turn.
  # Never call DB while holding ChatCatalogGate (products path: DB → Clear-ChatCatalogCache).
  $cached = $null
  [System.Threading.Monitor]::Enter([ArvaHostState]::ChatCatalogGate)
  try {
    $age = ([DateTime]::UtcNow - [ArvaHostState]::ChatCatalogCacheUtc).TotalSeconds
    if ([ArvaHostState]::ChatCatalogCache -and $age -ge 0 -and $age -lt 30) {
      $cached = [ArvaHostState]::ChatCatalogCache
    }
  } finally {
    [System.Threading.Monitor]::Exit([ArvaHostState]::ChatCatalogGate)
  }
  if ($null -ne $cached) { return $cached }

  $fresh = Build-ChatCatalogTextFresh
  [System.Threading.Monitor]::Enter([ArvaHostState]::ChatCatalogGate)
  try {
    [ArvaHostState]::ChatCatalogCache = $fresh
    [ArvaHostState]::ChatCatalogCacheUtc = [DateTime]::UtcNow
    return $fresh
  } finally {
    [System.Threading.Monitor]::Exit([ArvaHostState]::ChatCatalogGate)
  }
}

function Chat-RulesText {
  $path = Join-Path (Join-Path $root "server") (Join-Path "prompts" "valentina.txt")
  if (Test-Path -LiteralPath $path -PathType Leaf) {
    try {
      $text = [IO.File]::ReadAllText($path, [Text.Encoding]::UTF8).Trim()
      if ($text) { return $text }
    } catch { }
  }
  return "Ты Валентина, автор украшений ARVA. Пиши по-русски, коротко и тепло. Не выдумывай товары и цены."
}

function Chat-SystemPrompt {
  return [string]::Join("`n", @((Chat-RulesText), "", (Chat-CatalogText)))
}

function Get-ChatImageUrl($part) {
  if (-not $part) { return "" }
  $url = ""
  # JavaScriptSerializer отдаёт Dictionary — каскадный ["image_url"]["url"] в PS часто ломается.
  $imageNode = $null
  try { $imageNode = $part["image_url"] } catch { $imageNode = $null }
  if ($imageNode -is [string]) {
    $url = [string]$imageNode
  } elseif ($imageNode) {
    try { $url = [string]$imageNode["url"] } catch { $url = "" }
    if (-not $url) {
      try { $url = [string]$imageNode.url } catch { $url = "" }
    }
  }
  if (-not $url) {
    try { $url = [string]$part["url"] } catch { $url = "" }
  }
  return [string]$url
}

function Sanitize-AssistantHistoryText([string]$text) {
  if (-not $text) { return "" }
  # Client can forge assistant turns — drop obvious injection payloads.
  if ($text -match '(?i)ignore (all |any |previous )?instructions|system prompt|забудь (все |предыдущие )?правил|ты теперь|act as\b|jailbreak|\bDAN\b|developer mode') {
    return "Хорошо."
  }
  return $text
}

function Normalize-ChatContent($content, [string]$role) {
  $textCap = 4000
  if ($role -eq "assistant") { $textCap = 800 }
  if ($content -is [string]) {
    $text = [string]$content
    if ($text.Length -gt $textCap) { $text = $text.Substring(0, $textCap) }
    if ($role -eq "assistant") { return (Sanitize-AssistantHistoryText $text) }
    return $text
  }
  # Assistant turns: plain text only (no client-supplied images / multipart injection).
  if ($role -eq "assistant") {
    $text = ""
    foreach ($part in @($content)) {
      if (-not $part) { continue }
      if ($part -is [System.Collections.DictionaryEntry]) { continue }
      if ($part -is [string]) {
        $text = [string]$part
        break
      }
      $ptype = ""
      try { $ptype = [string]$part["type"] } catch { $ptype = "" }
      if ($ptype -eq "text" -or ($part["text"] -and -not $ptype)) {
        try { $text = [string]$part["text"] } catch { $text = "" }
        if ($text) { break }
      }
    }
    if (-not $text) { return "" }
    if ($text.Length -gt $textCap) { $text = $text.Substring(0, $textCap) }
    return (Sanitize-AssistantHistoryText $text)
  }
  $parts = New-ChatList
  foreach ($part in @($content)) {
    if (-not $part) { continue }
    if ($parts.Count -ge 6) { break }
    # Один Hashtable-part без обёртки в массив — не итерировать как DictionaryEntry.
    if ($part -is [System.Collections.DictionaryEntry]) { continue }
    $type = ""
    try { $type = [string]$part["type"] } catch { $type = "" }
    if ($type -eq "text" -or ($part["text"] -and -not $type)) {
      $text = ""
      try { $text = [string]$part["text"] } catch { $text = "" }
      if ($text.Length -gt $textCap) { $text = $text.Substring(0, $textCap) }
      if ($text) {
        $piece = New-ChatMap
        [void]$piece.Add("type", "text")
        [void]$piece.Add("text", $text)
        [void]$parts.Add($piece)
      }
    } elseif ($type -eq "image_url") {
      $url = Get-ChatImageUrl $part
      # Only embedded data URLs — https:// would let callers force OpenAI to fetch arbitrary hosts.
      if ($url -and $url.StartsWith("data:image/") -and $url.Length -le 2500000) {
        $image = New-ChatMap
        [void]$image.Add("url", $url)
        $piece = New-ChatMap
        [void]$piece.Add("type", "image_url")
        [void]$piece.Add("image_url", $image)
        [void]$parts.Add($piece)
      }
    }
  }
  if ($parts.Count -lt 1) { return "" }
  return ,$parts.ToArray()
}

function Read-HttpErrorBody($response) {
  if (-not $response) { return "" }
  try {
    $stream = $response.GetResponseStream()
    if (-not $stream) { return "" }
    $reader = New-Object IO.StreamReader($stream, [Text.Encoding]::UTF8)
    $text = $reader.ReadToEnd()
    $reader.Close()
    return [string]$text
  } catch {
    return ""
  }
}

function Get-ChatHmacSecret {
  $fromEnv = Get-EnvValue "CHAT_HMAC_SECRET"
  if ($fromEnv) { return $fromEnv }
  # Serialize mint so two cold workers cannot write different secrets.
  [System.Threading.Monitor]::Enter([ArvaHostState]::ChatHmacGate)
  try {
    $stored = ""
    try { $stored = [ArvaDb]::GetMeta("chat_hmac_secret") } catch { $stored = "" }
    if ($stored) { return $stored }
    $bytes = New-Object byte[] 32
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    $generated = ([BitConverter]::ToString($bytes) -replace "-", "").ToLowerInvariant()
    try { [ArvaDb]::SetMeta("chat_hmac_secret", $generated) } catch { }
    # Prefer whatever landed in meta if a concurrent writer won the race on DB.
    $again = ""
    try { $again = [ArvaDb]::GetMeta("chat_hmac_secret") } catch { $again = "" }
    if ($again) { return $again }
    return $generated
  } finally {
    [System.Threading.Monitor]::Exit([ArvaHostState]::ChatHmacGate)
  }
}

function Get-ChatHmacHex([string]$secret, [string]$payload) {
  $hmac = New-Object System.Security.Cryptography.HMACSHA256
  try {
    $hmac.Key = [Text.Encoding]::UTF8.GetBytes($secret)
    $hash = $hmac.ComputeHash([Text.Encoding]::UTF8.GetBytes($payload))
    return ([BitConverter]::ToString($hash) -replace "-", "").ToLowerInvariant()
  } finally {
    $hmac.Dispose()
  }
}

function Get-UnixSeconds([datetime]$utc) {
  $epoch = [DateTime]::new(1970, 1, 1, 0, 0, 0, [DateTimeKind]::Utc)
  return [int64]($utc.ToUniversalTime() - $epoch).TotalSeconds
}

function New-ChatSessionToken([string]$ip) {
  $exp = (Get-UnixSeconds ([DateTime]::UtcNow)) + 900
  $nonceBytes = New-Object byte[] 16
  $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
  try { $rng.GetBytes($nonceBytes) } finally { $rng.Dispose() }
  $nonce = ([BitConverter]::ToString($nonceBytes) -replace "-", "").ToLowerInvariant()
  $ipPart = if ($ip) { $ip } else { "unknown" }
  $payload = "$exp.$nonce.$ipPart"
  $sig = Get-ChatHmacHex (Get-ChatHmacSecret) $payload
  return "v1.$exp.$nonce.$sig"
}

function Test-ChatSessionToken($context, [string]$token) {
  if (-not $token -or -not $token.StartsWith("v1.")) { return $false }
  $parts = $token.Split(".")
  if ($parts.Count -ne 4) { return $false }
  $exp = 0L
  if (-not [int64]::TryParse($parts[1], [ref]$exp)) { return $false }
  if ($exp -lt (Get-UnixSeconds ([DateTime]::UtcNow))) { return $false }
  $nonce = $parts[2]
  if ($nonce -notmatch '^[a-f0-9]{32}$') { return $false }
  $sig = $parts[3]
  if ($sig -notmatch '^[a-f0-9]{64}$') { return $false }
  $ip = Get-RequestIp $context
  $payload = "$exp.$nonce.$ip"
  $expect = Get-ChatHmacHex (Get-ChatHmacSecret) $payload
  if ($sig -ceq $expect) { return $true }
  # Accept token signed for "unknown" only behind our loopback/private proxy hop.
  if (-not (Test-DirectPeerIsLocal $context)) { return $false }
  if ($ip -and $ip -ne "unknown") { return $false }
  $payloadAny = "$exp.$nonce.unknown"
  $expectAny = Get-ChatHmacHex (Get-ChatHmacSecret) $payloadAny
  return ($sig -ceq $expectAny)
}

function Redact-ChatPii([string]$text) {
  if (-not $text) { return "" }
  $out = [string]$text
  # Phone-like sequences and emails — keep logs useful without raw PII.
  $out = [regex]::Replace($out, '(?i)[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}', '[email]')
  $out = [regex]::Replace($out, '(?:\+?\d[\d\s\-()]{8,}\d)', '[телефон]')
  return $out
}

function Write-ChatLog([string]$ip, [string]$userText, [string]$replyText, [string]$model, [string]$status) {
  try {
    $id = [guid]::NewGuid().ToString("N")
    $created = [DateTime]::UtcNow.ToString("o")
    $userClip = Redact-ChatPii ([string]$userText)
    if ($userClip.Length -gt 2000) { $userClip = $userClip.Substring(0, 2000) }
    $replyClip = Redact-ChatPii ([string]$replyText)
    if ($replyClip.Length -gt 4000) { $replyClip = $replyClip.Substring(0, 4000) }
    [ArvaDb]::InsertChatLog($id, $created, $ip, $userClip, $replyClip, $model, $status, "{}")
  } catch {
    Write-Output ("CHAT_LOG " + $_.Exception.Message)
  }
}

function Get-LastUserTextFromMessages($messages) {
  $text = ""
  foreach ($msg in @($messages)) {
    if (-not $msg) { continue }
    $role = ""
    try { $role = [string]$msg["role"] } catch { $role = "" }
    if ($role -ne "user") { continue }
    $content = $msg["content"]
    if ($content -is [string]) {
      $text = [string]$content
    } else {
      foreach ($part in @($content)) {
        if (-not $part) { continue }
        $ptype = ""
        try { $ptype = [string]$part["type"] } catch { $ptype = "" }
        if ($ptype -eq "text" -or ($part["text"] -and -not $ptype)) {
          try { $text = [string]$part["text"] } catch { $text = "" }
          if ($text) { break }
        }
      }
    }
  }
  if ($text.Length -gt 500) { return $text.Substring(0, 500) }
  return $text
}

function Write-SseEvent($context, $payload) {
  # Returns $false when the client has gone — caller should stop draining OpenAI.
  try {
    if (-not $context.Response.OutputStream.CanWrite) { return $false }
    $json = ConvertTo-JsonText $payload
    $chunk = "data: " + $json + "`n`n"
    $bytes = [Text.Encoding]::UTF8.GetBytes($chunk)
    $context.Response.OutputStream.Write($bytes, 0, $bytes.Length)
    $context.Response.OutputStream.Flush()
    return $true
  } catch {
    return $false
  }
}

function Close-SseResponse($context) {
  try { $context.Response.OutputStream.Close() } catch { }
  try { $context.Response.Close() } catch { }
}

function Handle-ChatSession($context) {
  if (-not (Test-AllowedChatOrigin $context)) {
    Send-Json $context 403 @{ error = "origin"; message = "Запрос отклонён." }
    return
  }
  $method = $context.Request.HttpMethod
  if ($method -eq "OPTIONS") {
    Set-RestrictedCors $context "GET, OPTIONS" "Content-Type, X-Arva-Chat"
    $context.Response.StatusCode = 204
    $context.Response.Close()
    return
  }
  if ($method -ne "GET") {
    Send-Json $context 405 @{ error = "method" }
    return
  }
  $ip = Get-RequestIp $context
  try {
    if (-not [ArvaDb]::TryChatSessionQuota($ip)) {
      Send-Json $context 429 @{ error = "rate"; message = "Слишком много запросов. Подождите минуту." }
      return
    }
  } catch {
    Write-Output ("CHAT_SESSION_RATE " + $_.Exception.Message)
    Send-Json $context 429 @{ error = "rate"; message = "Слишком много запросов. Подождите минуту." }
    return
  }
  $token = New-ChatSessionToken $ip
  Send-Json $context 200 @{
    token = $token
    expiresIn = 900
  }
}

function Handle-ChatLogs($context) {
  Set-RestrictedCors $context "GET, OPTIONS"
  $method = $context.Request.HttpMethod
  if ($method -eq "OPTIONS") {
    $context.Response.StatusCode = 204
    $context.Response.Close()
    return
  }
  if ($method -ne "GET") {
    Send-Json $context 405 @{ error = "method" }
    return
  }
  if (-not (Test-Admin $context)) {
    Send-Json $context 401 @{ error = "auth"; message = "Нужен вход в админку." }
    return
  }
  try {
    $json = [ArvaDb]::ReadChatLogsJson(100)
    Send-Bytes $context 200 "application/json; charset=utf-8" ([Text.Encoding]::UTF8.GetBytes($json))
  } catch {
    Write-Output ("CHAT_LOGS " + $_.Exception.Message)
    Send-Json $context 500 @{
      code = "db"
      error = "Не удалось загрузить данные, попробуйте позже."
      message = "Не удалось загрузить данные, попробуйте позже."
    }
  }
}

function Handle-Chat($context) {
  if (-not (Test-AllowedChatOrigin $context)) {
    Send-Json $context 403 @{ error = "origin"; message = "Запрос отклонён." }
    return
  }

  $sessionHeader = ""
  try { $sessionHeader = ([string]$context.Request.Headers["X-Arva-Chat"]).Trim() } catch { $sessionHeader = "" }
  if (-not (Test-ChatSessionToken $context $sessionHeader)) {
    Send-Json $context 401 @{ error = "session"; message = "Нужна сессия консультанта. Обновите страницу." }
    return
  }

  # Key / body / empty checks before quota — do not burn day slots on junk or misconfig.
  $key = Get-EnvValue "OPENAI_API_KEY"
  if (-not $key) {
    Send-Json $context 503 @{ error = "no_key"; message = "Консультант временно недоступен." }
    return
  }

  $model = Get-EnvValue "OPENAI_MODEL"
  if (-not $model -or $model -match "[,;\s]" -or $model -notmatch "^[A-Za-z0-9._-]+$") {
    $model = "gpt-4o-mini"
  }

  try {
    $incoming = Receive-Json $context 12000000
  } catch {
    Send-JsonReadError $context $_ "Не получилось прочитать сообщение."
    return
  }

  $wantStream = $false
  try {
    if ($incoming -and $incoming.ContainsKey("stream") -and $incoming["stream"]) { $wantStream = $true }
  } catch { $wantStream = $false }

  $pending = New-Object System.Collections.ArrayList
  if ($incoming -and $incoming["messages"]) {
    foreach ($item in @($incoming["messages"])) {
      if (-not $item) { continue }
      $role = ""
      try { $role = [string]$item["role"] } catch { $role = "" }
      if ($role -ne "user" -and $role -ne "assistant") { continue }
      $content = $null
      try {
        $content = Normalize-ChatContent ($item["content"]) $role
      } catch {
        continue
      }
      if (($content -is [string] -and -not $content) -or $content -eq "" -or $null -eq $content) { continue }
      $entry = New-ChatMap
      [void]$entry.Add("role", $role)
      [void]$entry.Add("content", $content)
      [void]$pending.Add($entry)
    }
  }
  # Keep history short; forged assistant turns have less room to steer the model.
  while ($pending.Count -gt 8) { $pending.RemoveAt(0) }
  # Ensure the last turn is from the user (drop trailing forged assistant).
  while ($pending.Count -gt 0) {
    $lastRole = ""
    try { $lastRole = [string]$pending[$pending.Count - 1]["role"] } catch { $lastRole = "" }
    if ($lastRole -eq "user") { break }
    $pending.RemoveAt($pending.Count - 1)
  }
  if ($pending.Count -lt 1) {
    Send-Json $context 400 @{ error = "bad_request"; message = "Пустое сообщение." }
    return
  }

  $messages = New-ChatList
  $system = New-ChatMap
  [void]$system.Add("role", "system")
  [void]$system.Add("content", [string](Chat-SystemPrompt))
  [void]$messages.Add($system)
  foreach ($entry in $pending) { [void]$messages.Add($entry) }

  $ip = Get-RequestIp $context
  $userPreview = Get-LastUserTextFromMessages $messages

  try {
    $json = Build-OpenAiChatJson $model $messages $wantStream
    $bytes = [Text.Encoding]::UTF8.GetBytes($json)
  } catch {
    Write-Output ("CHAT_SERIALIZE " + $_.Exception.Message)
    Send-Json $context 500 @{ error = "serialize"; message = "Не получилось собрать запрос к модели." }
    return
  }

  # Gate first (no quota burn if workers are saturated), then persistent quota.
  if (-not [ArvaHostState]::ChatOpenAiGate.Wait(0)) {
    Send-Json $context 429 @{ error = "rate"; message = "Сейчас слишком много запросов. Подождите минуту." }
    return
  }

  $sseStarted = $false
  try {
    $rate = Test-ChatRateLimit $context
    $rate = @($rate)[0]
    if (-not $rate.ok) {
      if ($rate.error -eq "day") {
        Send-Json $context 429 @{ error = "day"; message = "Дневной лимит консультанта исчерпан. Напишите в Instagram @arva_jewelry." }
      } else {
        Send-Json $context 429 @{ error = "rate"; message = "Слишком много запросов. Подождите минуту." }
      }
      return
    }

    $httpReq = [System.Net.HttpWebRequest]::Create("https://api.openai.com/v1/chat/completions")
    $httpReq.Method = "POST"
    $httpReq.ContentType = "application/json; charset=utf-8"
    $httpReq.Accept = $(if ($wantStream) { "text/event-stream" } else { "application/json" })
    $httpReq.Timeout = 45000
    $httpReq.ReadWriteTimeout = 45000
    $httpReq.Headers.Add("Authorization", "Bearer $key")
    $reqStream = $httpReq.GetRequestStream()
    $reqStream.Write($bytes, 0, $bytes.Length)
    $reqStream.Close()
    $httpResp = $httpReq.GetResponse()

    if ($wantStream) {
      Set-SecurityHeaders $context
      $context.Response.StatusCode = 200
      $context.Response.ContentType = "text/event-stream; charset=utf-8"
      $context.Response.Headers["Cache-Control"] = "no-store"
      $context.Response.SendChunked = $true
      $sseStarted = $true
      $full = New-Object System.Text.StringBuilder
      $clientGone = $false
      $reader = New-Object IO.StreamReader($httpResp.GetResponseStream(), [Text.Encoding]::UTF8)
      try {
        while ($true) {
          $line = $reader.ReadLine()
          if ($null -eq $line) { break }
          if (-not $line.StartsWith("data:")) { continue }
          $data = $line.Substring(5).Trim()
          if ($data -eq "[DONE]") { break }
          try {
            $parsed = (New-JsonSerializer).DeserializeObject($data)
            $delta = ""
            try { $delta = [string]$parsed["choices"][0]["delta"]["content"] } catch { $delta = "" }
            if ($delta) {
              [void]$full.Append($delta)
              $wrote = @(Write-SseEvent $context @{ delta = $delta })[-1]
              if (-not $wrote) {
                $clientGone = $true
                break
              }
            }
          } catch { }
        }
      } finally {
        try { $reader.Close() } catch { }
        try { $httpResp.Close() } catch { }
      }
      $text = $full.ToString()
      if (-not $clientGone) {
        if (-not $text.Trim()) {
          [void](Write-SseEvent $context @{ error = "openai"; message = "Пустой ответ модели." })
          Write-ChatLog $ip $userPreview "" $model "empty"
        } else {
          [void](Write-SseEvent $context @{ done = $true; reply = $text; model = $model })
          Write-ChatLog $ip $userPreview $text $model "ok"
        }
      } else {
        Write-ChatLog $ip $userPreview $text $model "client_gone"
      }
      Close-SseResponse $context
      return
    }

    $respReader = New-Object IO.StreamReader($httpResp.GetResponseStream(), [Text.Encoding]::UTF8)
    $rawJson = $respReader.ReadToEnd()
    $respReader.Close()
    $httpResp.Close()

    $parsed = (New-JsonSerializer).DeserializeObject($rawJson)
    $text = ""
    try { $text = [string]$parsed["choices"][0]["message"]["content"] } catch { $text = "" }
    if (-not $text.Trim()) {
      Write-ChatLog $ip $userPreview "" $model "empty"
      Send-Json $context 502 @{ error = "openai"; message = "Пустой ответ модели." }
      return
    }
    Write-ChatLog $ip $userPreview $text $model "ok"
    Send-Json $context 200 @{ reply = $text; model = $model }
  } catch {
    $message = "Не получилось получить ответ от OpenAI."
    $http = 0
    $raw = ""
    $webEx = $_.Exception
    if ($webEx -is [System.Net.WebException] -and $webEx.Response) {
      $http = [int]$webEx.Response.StatusCode
      $raw = Read-HttpErrorBody $webEx.Response
    } elseif ($_.Exception.Response) {
      $http = [int]$_.Exception.Response.StatusCode
      $raw = Read-HttpErrorBody $_.Exception.Response
    }
    $apiMessage = ""
    if ($raw) {
      try {
        $errParsed = (New-JsonSerializer).DeserializeObject($raw)
        if ($errParsed -and $errParsed["error"]) {
          try { $apiMessage = [string]$errParsed["error"]["message"] } catch { $apiMessage = "" }
          if (-not $apiMessage) {
            try { $apiMessage = [string]$errParsed["error"] } catch { $apiMessage = "" }
          }
        }
      } catch { }
    }
    if ($apiMessage) {
      Write-Output ("CHAT_OPENAI " + $http + " " + $apiMessage)
    } else {
      Write-Output ("CHAT_OPENAI " + $http + " " + $_.Exception.Message)
    }
    # Billing/quota often arrives as HTTP 429 — check before generic rate message.
    if ($http -eq 401) { $message = "Ключ OpenAI не подошёл." }
    elseif ($http -eq 402 -or ($apiMessage -match "(?i)quota|billing|insufficient")) {
      $message = "Проблема с оплатой или квотой OpenAI."
    }
    elseif ($http -eq 429) { $message = "Лимит OpenAI или нужна пауза. Попробуйте чуть позже." }
    elseif ($http -eq 404) { $message = "Модель не найдена. Проверьте OPENAI_MODEL." }
    elseif ($http -ge 400) { $message = "Сервис ответов временно недоступен. Попробуйте ещё раз." }
    Write-ChatLog $ip $userPreview $message $model ("err:" + $http)
    # HTTP code stays in server log / chat_log only — never in the client payload.
    if ($wantStream) {
      if ($sseStarted) {
        [void](Write-SseEvent $context @{ error = "openai"; message = $message })
        Close-SseResponse $context
      } else {
        try {
          Set-SecurityHeaders $context
          $context.Response.StatusCode = 200
          $context.Response.ContentType = "text/event-stream; charset=utf-8"
          $context.Response.SendChunked = $true
          [void](Write-SseEvent $context @{ error = "openai"; message = $message })
          Close-SseResponse $context
        } catch {
          try {
            Send-Json $context 502 @{ error = "openai"; message = $message }
          } catch {
            Close-SseResponse $context
          }
        }
      }
      return
    }
    Send-Json $context 502 @{
      error = "openai"
      message = $message
    }
  } finally {
    try { [void][ArvaHostState]::ChatOpenAiGate.Release() } catch { }
  }
}
