$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Add-Type -Path (Join-Path $root "arva-db.cs")
$dataDir = Join-Path $root "data"
New-Item -ItemType Directory -Force -Path $dataDir | Out-Null
[ArvaDb]::Open((Join-Path $dataDir "arva.db"))

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://127.0.0.1:8765/")
$listener.Prefixes.Add("http://127.0.0.1:8780/")
$listener.Start()
Write-Output "SERVING http://127.0.0.1:8765/ and http://127.0.0.1:8780/"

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

function Send-Bytes($context, $code, $type, $bytes) {
  if ($context.Request.Url.AbsolutePath -eq "/api/chat") {
    $context.Response.Headers["Access-Control-Allow-Origin"] = "*"
    $context.Response.Headers["Access-Control-Allow-Headers"] = "Content-Type"
    $context.Response.Headers["Access-Control-Allow-Methods"] = "POST, OPTIONS"
    $context.Response.Headers["Access-Control-Allow-Private-Network"] = "true"
  }
  $context.Response.StatusCode = $code
  $context.Response.ContentType = $type
  $context.Response.ContentLength64 = $bytes.Length
  $context.Response.OutputStream.Write($bytes, 0, $bytes.Length)
  $context.Response.Close()
}

function Send-Json($context, $code, $payload) {
  Add-Type -AssemblyName System.Web.Extensions -ErrorAction SilentlyContinue
  $serializer = New-Object System.Web.Script.Serialization.JavaScriptSerializer
  $serializer.MaxJsonLength = 67108864
  $json = $serializer.Serialize($payload)
  $context.Response.Headers["Cache-Control"] = "no-store"
  Send-Bytes $context $code "application/json; charset=utf-8" ([Text.Encoding]::UTF8.GetBytes($json))
}

function New-JsonSerializer {
  Add-Type -AssemblyName System.Web.Extensions -ErrorAction SilentlyContinue
  $serializer = New-Object System.Web.Script.Serialization.JavaScriptSerializer
  $serializer.MaxJsonLength = 67108864
  return $serializer
}

function Handle-Products($context) {
  $context.Response.Headers["Access-Control-Allow-Origin"] = "*"
  $context.Response.Headers["Access-Control-Allow-Headers"] = "Content-Type, X-Arva-Admin"
  $context.Response.Headers["Access-Control-Allow-Methods"] = "GET, PUT, OPTIONS"
  $context.Response.Headers["Access-Control-Allow-Private-Network"] = "true"
  $context.Response.Headers["Cache-Control"] = "no-store"
  $method = $context.Request.HttpMethod
  if ($method -eq "OPTIONS") {
    $context.Response.StatusCode = 204
    $context.Response.Close()
    return
  }
  if ($method -eq "GET") {
    $json = [ArvaDb]::ReadCatalogJson()
    Send-Bytes $context 200 "application/json; charset=utf-8" ([Text.Encoding]::UTF8.GetBytes($json))
    return
  }
  if ($method -ne "PUT") {
    Send-Json $context 405 @{ error = "method" }
    return
  }
  if (-not (Test-Admin $context)) {
    Send-Json $context 401 @{ error = "auth"; message = "Нужен вход в админку." }
    return
  }
  try {
    $incoming = Receive-Json $context
  } catch {
    Send-Json $context 400 @{ error = "bad_request"; message = "Не получилось прочитать украшения." }
    return
  }
  if (-not $incoming -or -not $incoming.ContainsKey("products")) {
    Send-Json $context 400 @{ error = "bad_request"; message = "Нет списка украшений." }
    return
  }
  $serializer = New-JsonSerializer
  $ids = New-Object System.Collections.Generic.List[string]
  $jsons = New-Object System.Collections.Generic.List[string]
  foreach ($item in @($incoming["products"])) {
    if (-not $item) { continue }
    $id = ""
    try { $id = [string]$item["id"] } catch { $id = "" }
    if (-not $id.Trim()) { continue }
    $ids.Add($id.Trim())
    $jsons.Add($serializer.Serialize($item))
  }
  $skuJson = "{}"
  if ($incoming.ContainsKey("sku") -and $incoming["sku"]) {
    $skuJson = $serializer.Serialize($incoming["sku"])
  }
  try {
    [ArvaDb]::ReplaceCatalog($ids.ToArray(), $jsons.ToArray(), $skuJson)
  } catch {
    Send-Json $context 500 @{ error = "db"; message = "Не получилось записать украшения в базу." }
    return
  }
  Send-Json $context 200 @{ ok = $true; count = $ids.Count }
}

function Receive-Json($context) {
  $reader = New-Object IO.StreamReader($context.Request.InputStream, [Text.Encoding]::UTF8)
  $raw = $reader.ReadToEnd()
  $reader.Close()
  Add-Type -AssemblyName System.Web.Extensions -ErrorAction SilentlyContinue
  $serializer = New-Object System.Web.Script.Serialization.JavaScriptSerializer
  $serializer.MaxJsonLength = 67108864
  return $serializer.DeserializeObject($raw)
}

function Chat-CatalogText {
  $parts = New-Object System.Collections.Generic.List[string]
  try {
    $catalog = (New-JsonSerializer).DeserializeObject([ArvaDb]::ReadCatalogJson())
    foreach ($product in @($catalog["products"])) {
      if (-not $product) { continue }
      if ($parts.Count -ge 40) { break }
      $name = ""
      try { $name = ([string]$product["name"]).Trim() } catch { $name = "" }
      if (-not $name) { continue }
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
      $avail = Product-Status $product
      if ($avail -eq "sold") { [void]$bits.Add("продано") }
      elseif ($avail -eq "reserved") { [void]$bits.Add("бронь") }
      else { [void]$bits.Add(([string](Product-AvailableQty $product) + " шт")) }
      $line = "- " + $name
      if ($bits.Count) { $line += " (" + ([string]::Join(", ", $bits.ToArray())) + ")" }
      $details = New-Object System.Collections.Generic.List[string]
      foreach ($key in @("materials", "fittings", "kit", "making", "extra", "note", "fit")) {
        $val = ""
        try { $val = ([string]$product[$key]).Trim() } catch { $val = "" }
        if ($val -and $val.Length -lt 300) { [void]$details.Add($val) }
      }
      if ($details.Count) { $line += ". " + ([string]::Join(". ", $details.ToArray())) }
      [void]$parts.Add($line)
    }
  } catch { }
  if ($parts.Count -lt 1) { return "Сейчас в магазине на сайте нет украшений." }
  return [string]::Join("`n", $parts.ToArray())
}

function Chat-SystemPrompt {
  return [string]::Join("`n", @(
    "Ты Валентина, автор украшений ARVA из натурального жемчуга и камней. Это чат на твоём сайте.",
    "Пиши только по-русски, от первого лица, коротко и тепло: обычно 2-4 предложения.",
    "Не говори, что ты бот, модель или программа.",
    "Не используй слова: роскошь, безупречный, изысканность, элегантность, ювелирная работа.",
    "Для тебя украшение - деталь образа и настроения.",
    "Предлагай только изделия из списка ниже. Не выдумывай названия, цены, камни и наличие.",
    "Отвечай именно на последний вопрос. Не повторяй прошлый ответ, если спросили другое.",
    "Про пустую витрину говори только если спрашивают, что есть в наличии. На остальные вопросы отвечай по сути.",
    "Если человек хочет купить - назови изделие из списка, если оно есть, и предложи оформить заказ на сайте: корзина, имя и телефон. Можно также написать в Instagram @arva_jewelry.",
    "Если к сообщению приложено фото или файл, отвечай по этому вложению. Не выдумывай того, чего на фото или в файле нет.",
    "Не обещай доставку и сроки.",
    "",
    "В наличии:",
    (Chat-CatalogText)
  ))
}

function Normalize-ChatContent($content) {
  if ($content -is [string]) {
    if ($content.Length -gt 4000) { return $content.Substring(0, 4000) }
    return $content
  }
  $parts = New-Object System.Collections.Generic.List[object]
  foreach ($part in @($content)) {
    if (-not $part) { continue }
    if ($parts.Count -ge 6) { break }
    $type = ""
    try { $type = [string]$part["type"] } catch { $type = "" }
    if ($type -eq "text" -or ($part["text"] -and -not $type)) {
      $text = ""
      try { $text = [string]$part["text"] } catch { $text = "" }
      if ($text.Length -gt 4000) { $text = $text.Substring(0, 4000) }
      if ($text) { [void]$parts.Add(@{ type = "text"; text = $text }) }
    } elseif ($type -eq "image_url") {
      $url = ""
      try { $url = [string]$part["image_url"]["url"] } catch {
        try { $url = [string]$part["image_url"] } catch { $url = "" }
      }
      if ($url -and ($url.StartsWith("data:image/") -or $url.StartsWith("https://")) -and $url.Length -le 2500000) {
        [void]$parts.Add(@{ type = "image_url"; image_url = @{ url = $url } })
      }
    }
  }
  if ($parts.Count -lt 1) { return "" }
  return $parts
}

function Handle-Chat($context) {
  $envMap = Read-DotEnv
  $key = [string]$envMap["OPENAI_API_KEY"]
  if (-not $key.Trim()) {
    Send-Json $context 503 @{ error = "no_key" }
    return
  }
  if ($context.Request.ContentLength64 -gt 12000000) {
    Send-Json $context 413 @{ error = "too_large"; message = "Сообщение слишком большое." }
    return
  }

  $model = [string]$envMap["OPENAI_MODEL"]
  if (-not $model.Trim()) { $model = "gpt-4o-mini" }

  try {
    $incoming = Receive-Json $context
  } catch {
    Send-Json $context 400 @{ error = "bad_request"; message = "Не получилось прочитать сообщение." }
    return
  }

  $messages = New-Object System.Collections.Generic.List[object]
  $messages.Add(@{ role = "system"; content = (Chat-SystemPrompt) })
  if ($incoming -and $incoming["messages"]) {
    foreach ($item in $incoming["messages"]) {
      if (-not $item) { continue }
      if ($messages.Count -ge 11) { break }
      $role = [string]$item["role"]
      if ($role -ne "user" -and $role -ne "assistant") { continue }
      $content = Normalize-ChatContent ($item["content"])
      if (($content -is [string] -and -not $content) -or $content -eq "") { continue }
      $messages.Add(@{ role = $role; content = $content })
    }
  }
  if ($messages.Count -lt 2) {
    Send-Json $context 400 @{ error = "bad_request"; message = "Пустое сообщение." }
    return
  }

  $requestBody = @{
    model = $model
    temperature = 0.7
    messages = $messages
  }
  $serializer = New-JsonSerializer
  $bytes = [Text.Encoding]::UTF8.GetBytes($serializer.Serialize($requestBody))

  try {
    $response = Invoke-RestMethod -Uri "https://api.openai.com/v1/chat/completions" -Method POST -Headers @{ Authorization = "Bearer $key" } -ContentType "application/json; charset=utf-8" -Body $bytes -TimeoutSec 25
    $text = [string]$response.choices[0].message.content
    if (-not $text.Trim()) {
      Send-Json $context 502 @{ error = "openai"; message = "Пустой ответ модели." }
      return
    }
    Send-Json $context 200 @{ reply = $text }
  } catch {
    $message = "Не получилось получить ответ."
    $http = 0
    if ($_.Exception.Response) { $http = [int]$_.Exception.Response.StatusCode }
    if ($http -eq 401) { $message = "Ключ OpenAI не подошёл." }
    elseif ($http -eq 429) { $message = "Модель просит подождать минуту." }
    Send-Json $context 502 @{ error = "openai"; message = $message }
  }
}

function Set-ApiCors($context, $methods) {
  $context.Response.Headers["Access-Control-Allow-Origin"] = "*"
  $context.Response.Headers["Access-Control-Allow-Headers"] = "Content-Type, X-Arva-Admin"
  $context.Response.Headers["Access-Control-Allow-Methods"] = $methods
  $context.Response.Headers["Access-Control-Allow-Private-Network"] = "true"
  $context.Response.Headers["Cache-Control"] = "no-store"
}

function Test-Admin($context) {
  $header = [string]$context.Request.Headers["X-Arva-Admin"]
  return $header.Trim() -eq "arva"
}

function Read-CheckoutSettings {
  $raw = [ArvaDb]::GetMeta("checkout")
  $whatsapp = ""
  $telegram = ""
  if ($raw) {
    try {
      $parsed = (New-JsonSerializer).DeserializeObject($raw)
      if ($parsed) {
        try { $whatsapp = [string]$parsed["whatsapp"] } catch { $whatsapp = "" }
        try { $telegram = [string]$parsed["telegram"] } catch { $telegram = "" }
      }
    } catch { }
  }
  return @{
    whatsapp = ([regex]::Replace($whatsapp, "\D", ""))
    telegram = ([regex]::Replace($telegram, "[^A-Za-z0-9_]", ""))
  }
}

function Normalize-Phone($raw) {
  $digits = [regex]::Replace([string]$raw, "\D", "")
  if ($digits.Length -eq 11 -and $digits.StartsWith("8")) { $digits = "7" + $digits.Substring(1) }
  if ($digits.Length -eq 10) { $digits = "7" + $digits }
  return $digits
}

function Format-Phone($digits) {
  $value = [string]$digits
  if ($value.Length -eq 11 -and $value.StartsWith("7")) {
    return "+7 " + $value.Substring(1, 3) + " " + $value.Substring(4, 3) + " " + $value.Substring(7, 2) + " " + $value.Substring(9, 2)
  }
  if ($value) { return "+" + $value }
  return ""
}

function Product-StockValue($product) {
  if (-not $product) { return 1 }
  $has = $false
  try { $has = $product.ContainsKey("stock") } catch { $has = $false }
  if (-not $has) { return 1 }
  $n = 1
  try { $n = [int]$product["stock"] } catch { $n = 1 }
  if ($n -lt 0) { $n = 0 }
  if ($n -gt 20) { $n = 20 }
  return $n
}

function Product-Status($product) {
  $s = ""
  try { $s = ([string]$product["status"]).Trim().ToLowerInvariant() } catch { $s = "" }
  if ($s -eq "sold" -or $s -eq "продано") { return "sold" }
  if ($s -eq "reserved" -or $s -eq "бронь" -or $s -eq "reserve") { return "reserved" }
  if ((Product-StockValue $product) -le 0) { return "sold" }
  return "available"
}

function Product-AvailableQty($product) {
  if ((Product-Status $product) -ne "available") { return 0 }
  return Product-StockValue $product
}

function Patch-JsonField([string]$json, [string]$name, [string]$literal) {
  if (-not $json) { return $json }
  $pattern = '"' + [regex]::Escape($name) + '"\s*:\s*(?:"(?:\\.|[^"\\])*"|-?\d+(?:\.\d+)?)'
  if ([regex]::IsMatch($json, $pattern)) {
    return [regex]::Replace($json, $pattern, '"' + $name + '":' + $literal, 1)
  }
  $open = $json.IndexOf("{")
  if ($open -lt 0) { return $json }
  return $json.Substring(0, $open + 1) + '"' + $name + '":' + $literal + "," + $json.Substring($open + 1)
}

function Apply-ProductStock($id, $left) {
  $raw = [ArvaDb]::ReadProductJson($id)
  if (-not $raw) { return }
  if ($left -lt 0) { $left = 0 }
  $status = "available"
  if ($left -le 0) { $status = "sold" }
  $json = Patch-JsonField $raw "stock" ([string]$left)
  $json = Patch-JsonField $json "status" ('"' + $status + '"')
  [void][ArvaDb]::UpdateProductJson($id, $json)
}

function Format-Money($amount, $currency) {
  $n = 0.0
  try { $n = [double]$amount } catch { $n = 0 }
  $culture = [cultureinfo]::GetCultureInfo("ru-RU")
  $text = if ([math]::Abs($n - [math]::Round($n)) -lt 0.001) { [math]::Round($n).ToString("N0", $culture) } else { $n.ToString("N2", $culture) }
  if ($currency -eq "USD") { return "$text $" }
  if ($currency -eq "KZT") { return "$text ₸" }
  return "$text ₽"
}

function Handle-Settings($context) {
  Set-ApiCors $context "GET, PUT, OPTIONS"
  $method = $context.Request.HttpMethod
  if ($method -eq "OPTIONS") {
    $context.Response.StatusCode = 204
    $context.Response.Close()
    return
  }
  if ($method -eq "GET") {
    Send-Json $context 200 (Read-CheckoutSettings)
    return
  }
  if ($method -ne "PUT") {
    Send-Json $context 405 @{ error = "method" }
    return
  }
  if (-not (Test-Admin $context)) {
    Send-Json $context 401 @{ error = "auth"; message = "Нужен вход в админку." }
    return
  }
  try {
    $incoming = Receive-Json $context
  } catch {
    Send-Json $context 400 @{ error = "bad_request"; message = "Не получилось прочитать контакты." }
    return
  }
  $whatsapp = Normalize-Phone ($incoming["whatsapp"])
  $telegram = [regex]::Replace([string]$incoming["telegram"], "[^A-Za-z0-9_]", "")
  if ($whatsapp -and ($whatsapp.Length -lt 11 -or $whatsapp.Length -gt 15)) {
    Send-Json $context 400 @{ error = "bad_request"; message = "Номер WhatsApp: цифры с кодом страны, без плюса." }
    return
  }
  if ($telegram -and ($telegram.Length -lt 5 -or $telegram.Length -gt 32)) {
    Send-Json $context 400 @{ error = "bad_request"; message = "Telegram: username без @, от 5 символов." }
    return
  }
  $payload = @{ whatsapp = $whatsapp; telegram = $telegram }
  $serializer = New-JsonSerializer
  try {
    [ArvaDb]::SetMeta("checkout", $serializer.Serialize($payload))
  } catch {
    Send-Json $context 500 @{ error = "db"; message = "Не получилось сохранить контакты." }
    return
  }
  Send-Json $context 200 $payload
}

function Order-ItemNames($order) {
  $parts = New-Object System.Collections.Generic.List[string]
  try {
    foreach ($line in @($order["items"])) {
      if (-not $line) { continue }
      $n = ""
      try { $n = ([string]$line["name"]).Trim() } catch { $n = "" }
      if ($n) { [void]$parts.Add($n) }
    }
  } catch { }
  return [string]::Join(", ", $parts.ToArray())
}

function Sync-ClientsFromOrders {
  $raw = [ArvaDb]::ReadOrdersJson()
  if (-not $raw) { return }
  $serializer = New-JsonSerializer
  $parsed = $null
  try { $parsed = $serializer.DeserializeObject($raw) } catch { return }
  $orders = @()
  if ($parsed -and $parsed["orders"]) { $orders = @($parsed["orders"]) }
  $groups = @{}
  foreach ($order in $orders) {
    if (-not $order) { continue }
    $phone = ""
    try { $phone = [regex]::Replace([string]$order["phone"], "\D", "") } catch { $phone = "" }
    if (-not $phone) { continue }
    $name = ""
    try { $name = ([string]$order["name"]).Trim() } catch { $name = "" }
    $created = ""
    try { $created = [string]$order["created"] } catch { $created = "" }
    $number = ""
    try { $number = [string]$order["number"] } catch { $number = "" }
    $channel = ""
    try { $channel = [string]$order["channel"] } catch { $channel = "" }
    $itemNames = Order-ItemNames $order
    if (-not $groups.ContainsKey($phone)) {
      $groups[$phone] = @{
        phone = $phone
        name = $name
        created = $created
        updated = $created
        orders = 0
        lastOrder = $number
        lastChannel = $channel
        lastItem = $itemNames
      }
    }
    $group = $groups[$phone]
    $group.orders = [int]$group.orders + 1
    if ($created -and ((-not $group.created) -or ($created -lt [string]$group.created))) {
      $group.created = $created
    }
    if ($created -and ((-not $group.updated) -or ($created -gt [string]$group.updated))) {
      $group.updated = $created
      $group.lastOrder = $number
      $group.lastChannel = $channel
      $group.lastItem = $itemNames
      if ($name) { $group.name = $name }
    } elseif ($name -and -not $group.name) {
      $group.name = $name
    }
  }
  foreach ($phone in @($groups.Keys)) {
    $group = $groups[$phone]
    $id = [guid]::NewGuid().ToString()
    $existing = [ArvaDb]::ReadClientJson($phone)
    if ($existing) {
      try {
        $old = $serializer.DeserializeObject($existing)
        if ($old -and $old["id"]) { $id = [string]$old["id"] }
      } catch { }
    }
    $payload = @{
      id = $id
      phone = $group.phone
      name = $group.name
      created = $group.created
      updated = $group.updated
      orders = $group.orders
      lastOrder = $group.lastOrder
      lastChannel = $group.lastChannel
      lastItem = $group.lastItem
    }
    [ArvaDb]::UpsertClient($phone, [string]$group.created, $serializer.Serialize($payload))
  }
}

function Handle-Clients($context) {
  Set-ApiCors $context "GET, OPTIONS"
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
    Sync-ClientsFromOrders
    $json = [ArvaDb]::ReadClientsJson()
    Send-Bytes $context 200 "application/json; charset=utf-8" ([Text.Encoding]::UTF8.GetBytes($json))
  } catch {
    Write-Output ("CLIENTS " + $_.Exception.Message)
    Send-Json $context 500 @{ error = "db"; message = "Не получилось загрузить клиентов." }
  }
}

function Handle-Orders($context) {
  Set-ApiCors $context "GET, POST, PATCH, OPTIONS"
  $method = $context.Request.HttpMethod
  if ($method -eq "OPTIONS") {
    $context.Response.StatusCode = 204
    $context.Response.Close()
    return
  }
  if ($method -eq "GET") {
    if (-not (Test-Admin $context)) {
      Send-Json $context 401 @{ error = "auth"; message = "Нужен вход в админку." }
      return
    }
    $json = [ArvaDb]::ReadOrdersJson()
    Send-Bytes $context 200 "application/json; charset=utf-8" ([Text.Encoding]::UTF8.GetBytes($json))
    return
  }
  if ($method -eq "PATCH") {
    if (-not (Test-Admin $context)) {
      Send-Json $context 401 @{ error = "auth"; message = "Нужен вход в админку." }
      return
    }
    try {
      $incoming = Receive-Json $context
    } catch {
      Send-Json $context 400 @{ error = "bad_request"; message = "Не получилось прочитать заказ." }
      return
    }
    $id = ""
    try { $id = ([string]$incoming["id"]).Trim() } catch { $id = "" }
    $status = ""
    try { $status = ([string]$incoming["status"]).Trim().ToLowerInvariant() } catch { $status = "" }
    if (-not $id) {
      Send-Json $context 400 @{ error = "bad_request"; message = "Нет номера заказа." }
      return
    }
    if ($status -notin @("new", "progress", "done", "cancelled")) {
      Send-Json $context 400 @{ error = "bad_request"; message = "Неизвестный статус." }
      return
    }
    $raw = [ArvaDb]::ReadOrderJson($id)
    if (-not $raw) {
      Send-Json $context 404 @{ error = "missing"; message = "Заказ не найден." }
      return
    }
    $serializer = New-JsonSerializer
    try {
      $order = $serializer.DeserializeObject($raw)
      $order["status"] = $status
      $ok = [ArvaDb]::UpdateOrderJson($id, $serializer.Serialize($order))
      if (-not $ok) {
        Send-Json $context 404 @{ error = "missing"; message = "Заказ не найден." }
        return
      }
    } catch {
      Send-Json $context 500 @{ error = "db"; message = "Не получилось обновить заказ." }
      return
    }
    Send-Json $context 200 @{ ok = $true; id = $id; status = $status }
    return
  }
  if ($method -ne "POST") {
    Send-Json $context 405 @{ error = "method" }
    return
  }
  try {
    $incoming = Receive-Json $context
  } catch {
    Send-Json $context 400 @{ error = "bad_request"; message = "Не получилось прочитать заказ." }
    return
  }
  $name = ""
  try { $name = ([string]$incoming["name"]).Trim() } catch { $name = "" }
  if ($name.Length -gt 80) { $name = $name.Substring(0, 80) }
  $name = [regex]::Replace($name, "\s+", " ")
  $phone = Normalize-Phone ($incoming["phone"])
  $channel = ""
  try { $channel = ([string]$incoming["channel"]).Trim().ToLowerInvariant() } catch { $channel = "" }
  if (-not $name -or $name.Length -lt 2) {
    Send-Json $context 400 @{ error = "bad_request"; message = "Напишите имя." }
    return
  }
  if ($phone.Length -lt 11 -or $phone.Length -gt 15) {
    Send-Json $context 400 @{ error = "bad_request"; message = "Проверьте номер телефона." }
    return
  }
  if ($channel -ne "whatsapp" -and $channel -ne "telegram") {
    Send-Json $context 400 @{ error = "bad_request"; message = "Выберите WhatsApp или Telegram." }
    return
  }

  $catalog = $null
  try {
    $catalog = (New-JsonSerializer).DeserializeObject([ArvaDb]::ReadCatalogJson())
  } catch {
    $catalog = $null
  }
  $byId = @{}
  if ($catalog -and $catalog["products"]) {
    foreach ($product in @($catalog["products"])) {
      if (-not $product) { continue }
      $itemId = ""
      try { $itemId = [string]$product["id"] } catch { $itemId = "" }
      if ($itemId.Trim()) { $byId[$itemId.Trim()] = $product }
    }
  }

  $items = New-Object System.Collections.ArrayList
  $stockChanges = New-Object System.Collections.ArrayList
  $lines = New-Object System.Collections.Generic.List[string]
  $totals = @{}
  foreach ($line in @($incoming["items"])) {
    if (-not $line) { continue }
    $itemId = ""
    try { $itemId = ([string]$line["id"]).Trim() } catch { $itemId = "" }
    if (-not $itemId -or -not $byId.ContainsKey($itemId)) { continue }
    $product = $byId[$itemId]
    $available = Product-AvailableQty $product
    if ($available -lt 1) { continue }
    $qty = 0
    try { $qty = [int]$line["qty"] } catch { $qty = 1 }
    if ($qty -lt 1) { $qty = 1 }
    if ($qty -gt 20) { $qty = 20 }
    if ($qty -gt $available) { $qty = $available }
    $price = 0.0
    try { $price = [double]$product["price"] } catch { $price = 0 }
    $currency = "KZT"
    try { $currency = [string]$product["currency"] } catch { $currency = "KZT" }
    if (-not $currency) { $currency = "KZT" }
    $itemName = ""
    try { $itemName = [string]$product["name"] } catch { $itemName = "" }
    $sku = ""
    try { $sku = ([string]$product["sku"]).Trim() } catch { $sku = "" }
    $fit = ""
    try { $fit = ([string]$product["fit"]).Trim() } catch { $fit = "" }
    [void]$items.Add(@{
      id = $itemId
      name = $itemName
      sku = $sku
      fit = $fit
      qty = $qty
      price = $price
      currency = $currency
    })
    [void]$stockChanges.Add(@{ id = $itemId; left = ($available - $qty) })
    if (-not $totals.ContainsKey($currency)) { $totals[$currency] = 0.0 }
    $totals[$currency] = [double]$totals[$currency] + ($price * $qty)
    $mark = $itemName
    if ($sku) { $mark += " ($sku)" }
    if ($fit) { $mark += ", $fit" }
    $lines.Add("$mark - $qty шт., $(Format-Money $price $currency)")
  }
  if ($items.Count -lt 1) {
    Send-Json $context 400 @{ error = "empty"; message = "Корзина пустая или украшения уже убрали из магазина." }
    return
  }

  $totalParts = New-Object System.Collections.Generic.List[string]
  $totalMap = @{}
  foreach ($key in $totals.Keys) {
    $totalMap[$key] = $totals[$key]
    $totalParts.Add((Format-Money $totals[$key] $key))
  }
  $totalText = [string]::Join(" · ", $totalParts.ToArray())
  $phoneText = Format-Phone $phone
  $messageLines = New-Object System.Collections.Generic.List[string]
  [void]$messageLines.Add("Здравствуйте! Хочу заказать.")
  [void]$messageLines.Add("")
  [void]$messageLines.Add("Имя: $name")
  [void]$messageLines.Add("Телефон: $phoneText")
  [void]$messageLines.Add("")
  foreach ($line in $lines) { [void]$messageLines.Add($line) }
  [void]$messageLines.Add("Итого: $totalText")
  $message = [string]::Join("`n", $messageLines.ToArray())

  $seq = 0
  [void][int]::TryParse([ArvaDb]::GetMeta("order_seq"), [ref]$seq)
  $seq++
  [ArvaDb]::SetMeta("order_seq", [string]$seq)
  $id = [guid]::NewGuid().ToString()
  $created = [DateTime]::UtcNow.ToString("o")
  $number = "ARVA-" + $seq.ToString("000")
  $order = @{
    id = $id
    number = $number
    created = $created
    name = $name
    phone = $phone
    channel = $channel
    status = "new"
    items = @($items.ToArray())
    totals = $totalMap
    totalText = $totalText
    message = $message
  }
  try {
    $orderJson = ConvertTo-Json $order -Depth 8 -Compress
    [ArvaDb]::InsertOrder($id, $created, $orderJson)
  } catch {
    Write-Output ("ORDER " + $_.Exception.Message)
    Send-Json $context 500 @{ error = "db"; message = "Не получилось сохранить заказ." }
    return
  }
  try {
    foreach ($change in $stockChanges) {
      Apply-ProductStock $change.id $change.left
    }
  } catch {
    Write-Output ("STOCK " + $_.Exception.Message)
  }
  try {
    Sync-ClientsFromOrders
  } catch {
    Write-Output ("CLIENTS " + $_.Exception.Message)
  }

  $settings = Read-CheckoutSettings
  $redirect = ""
  if ($channel -eq "whatsapp" -and $settings.whatsapp) {
    $redirect = "https://wa.me/" + $settings.whatsapp + "?text=" + [Uri]::EscapeDataString($message)
  } elseif ($channel -eq "telegram" -and $settings.telegram) {
    $redirect = "https://t.me/" + $settings.telegram
  }
  Send-Json $context 200 @{
    ok = $true
    id = $id
    number = $number
    message = $message
    channel = $channel
    redirect = $redirect
    copy = ($channel -eq "telegram")
  }
}

while ($listener.IsListening) {
  $context = $listener.GetContext()
  $rel = [Uri]::UnescapeDataString($context.Request.Url.AbsolutePath)
  try {
    if ($rel -eq "/api/products") {
      Handle-Products $context
      continue
    }
    if ($rel -eq "/api/orders") {
      Handle-Orders $context
      continue
    }
    if ($rel -eq "/api/clients") {
      Handle-Clients $context
      continue
    }
    if ($rel -eq "/api/settings") {
      Handle-Settings $context
      continue
    }
    if ($rel -eq "/api/chat" -and $context.Request.HttpMethod -eq "POST") {
      Handle-Chat $context
      continue
    }
    if ($rel -eq "/api/chat") {
      $context.Response.Headers["Access-Control-Allow-Origin"] = "*"
      $context.Response.Headers["Access-Control-Allow-Headers"] = "Content-Type"
      $context.Response.Headers["Access-Control-Allow-Methods"] = "POST, OPTIONS"
      $context.Response.Headers["Access-Control-Allow-Private-Network"] = "true"
      $context.Response.StatusCode = 204
      $context.Response.Close()
      continue
    }
    if ($rel -eq "/") { $rel = "/index.html" }
    $rel = $rel.TrimStart("/").Replace("/", [IO.Path]::DirectorySeparatorChar)
    $file = [IO.Path]::GetFullPath((Join-Path $root $rel))
    $dataRoot = [IO.Path]::GetFullPath((Join-Path $root "data")) + [IO.Path]::DirectorySeparatorChar
    $blocked = [IO.Path]::GetFileName($file) -in @(".env", "arva-db.cs", "server.ps1") -or $file.StartsWith($dataRoot, [StringComparison]::OrdinalIgnoreCase)
    if (-not $blocked -and $file.StartsWith($root, [StringComparison]::OrdinalIgnoreCase) -and (Test-Path -LiteralPath $file -PathType Leaf)) {
      $ext = [IO.Path]::GetExtension($file).ToLowerInvariant()
      $type = switch ($ext) {
        ".html" { "text/html; charset=utf-8" }
        ".css" { "text/css; charset=utf-8" }
        ".js" { "text/javascript; charset=utf-8" }
        ".jpg" { "image/jpeg" }
        ".jpeg" { "image/jpeg" }
        ".png" { "image/png" }
        ".webp" { "image/webp" }
        default { "application/octet-stream" }
      }
      if ($ext -in @(".html", ".js", ".css")) { $context.Response.Headers["Cache-Control"] = "no-store" }
      Send-Bytes $context 200 $type ([IO.File]::ReadAllBytes($file))
    } else {
      $context.Response.StatusCode = 404
      $context.Response.Close()
    }
  } catch {
    Write-Output ("ERR " + $_.Exception.Message)
    try { $context.Response.StatusCode = 500; $context.Response.Close() } catch {}
  }
}
