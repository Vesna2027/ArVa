function Order-FlagBool($order, $key, $defaultWhenMissing) {
  if (-not $order) { return $defaultWhenMissing }
  $has = $false
  try { $has = $order.ContainsKey($key) } catch { $has = $false }
  if (-not $has) { return $defaultWhenMissing }
  try { return [bool]$order[$key] } catch { return $defaultWhenMissing }
}

function Get-OrderLines($order) {
  $lines = New-Object System.Collections.Generic.List[object]
  if (-not $order) { return $lines }
  foreach ($line in @($order["items"])) {
    if (-not $line) { continue }
    $itemId = ""
    try { $itemId = ([string]$line["id"]).Trim() } catch { $itemId = "" }
    if (-not $itemId) { continue }
    $qty = 0
    try { $qty = [int]$line["qty"] } catch { $qty = 0 }
    if ($qty -lt 1) { continue }
    [void]$lines.Add(@{ id = $itemId; qty = $qty })
  }
  return $lines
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
    try { $phone = Normalize-Phone ($order["phone"]) } catch { $phone = "" }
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
    Write-Output ("CLIENTS_READ " + $_.Exception.Message)
    Send-Json $context 500 @{
      code = "db"
      error = "Не удалось загрузить данные, попробуйте позже."
      message = "Не удалось загрузить данные, попробуйте позже."
    }
  }
}

function Cancel-StaleOrderObject($serializer, $order) {
  if (-not $order) { return $false }
  $id = ""
  try { $id = ([string]$order["id"]).Trim() } catch { $id = "" }
  if (-not $id) { return $false }
  $prevStatus = ""
  try { $prevStatus = ([string]$order["status"]).Trim().ToLowerInvariant() } catch { $prevStatus = "" }
  if ($prevStatus -eq "cancelled") { return $false }

  # Missing flag = do not touch stock (legacy / pre-reserve orders).
  $stockApplied = Order-FlagBool $order "stockApplied" $false
  $stockRestored = Order-FlagBool $order "stockRestored" $false
  $orderLines = Get-OrderLines $order
  $productIds = New-Object System.Collections.Generic.List[string]
  $productJsons = New-Object System.Collections.Generic.List[string]

  if ($stockApplied -and -not $stockRestored) {
    $pending = @{}
    foreach ($line in $orderLines) {
      if ($pending.ContainsKey($line.id)) { $pending[$line.id] = [int]$pending[$line.id] + [int]$line.qty }
      else { $pending[$line.id] = [int]$line.qty }
    }
    foreach ($itemId in @($pending.Keys)) {
      $qty = [int]$pending[$itemId]
      $productRaw = [ArvaDb]::ReadProductJson($itemId)
      if (-not $productRaw) { return $false }
      $product = $serializer.DeserializeObject($productRaw)
      $current = Product-StockValue $product
      $json = Build-ProductStockJson $itemId ($current + $qty)
      if (-not $json) { return $false }
      $productIds.Add($itemId)
      $productJsons.Add($json)
    }
    $order["stockApplied"] = $true
    $order["stockRestored"] = $true
  }

  $order["status"] = "cancelled"
  $order["autoCancelled"] = $true
  if (-not $order.ContainsKey("stockApplied")) { $order["stockApplied"] = $stockApplied }
  if (-not $order.ContainsKey("stockRestored")) { $order["stockRestored"] = $stockRestored }
  return [ArvaDb]::UpdateOrderWithProductUpdates($id, $serializer.Serialize($order), $productIds.ToArray(), $productJsons.ToArray())
}

function Sweep-StaleNewOrders {
  $hours = Get-OrderAutoCancelHours
  if ($hours -le 0) { return 0 }
  $now = [DateTime]::UtcNow
  if (([ArvaHostState]::LastOrderSweepUtc -ne [DateTime]::MinValue) -and (($now - [ArvaHostState]::LastOrderSweepUtc).TotalMinutes -lt 5)) {
    return 0
  }
  [ArvaHostState]::LastOrderSweepUtc = $now

  $raw = [ArvaDb]::ReadOrdersJson()
  if (-not $raw) { return 0 }
  $serializer = New-JsonSerializer
  $parsed = $null
  try { $parsed = $serializer.DeserializeObject($raw) } catch { return 0 }
  $orders = @()
  if ($parsed -and $parsed["orders"]) { $orders = @($parsed["orders"]) }
  $cutoff = $now.AddHours(-1 * $hours)
  $cancelled = 0
  foreach ($order in $orders) {
    if (-not $order) { continue }
    $status = ""
    try { $status = ([string]$order["status"]).Trim().ToLowerInvariant() } catch { $status = "" }
    if ($status -ne "new") { continue }
    $createdRaw = ""
    try { $createdRaw = [string]$order["created"] } catch { $createdRaw = "" }
    if (-not $createdRaw) { continue }
    $created = [DateTime]::MinValue
    if (-not [DateTime]::TryParse($createdRaw, [ref]$created)) { continue }
    if ($created.Kind -eq [DateTimeKind]::Unspecified) {
      $created = [DateTime]::SpecifyKind($created, [DateTimeKind]::Utc)
    } else {
      $created = $created.ToUniversalTime()
    }
    if ($created -gt $cutoff) { continue }
    try {
      if (Cancel-StaleOrderObject $serializer $order) { $cancelled++ }
    } catch {
      Write-Output ("SWEEP " + $_.Exception.Message)
    }
  }
  if ($cancelled -gt 0) {
    try { Sync-ClientsFromOrders } catch { Write-Output ("CLIENTS " + $_.Exception.Message) }
  }
  return $cancelled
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
    Enter-ArvaWrite
    try {
      [void](Sweep-StaleNewOrders)
    } catch {
      Write-Output ("SWEEP " + $_.Exception.Message)
    } finally {
      Exit-ArvaWrite
    }
    try {
      $json = [ArvaDb]::ReadOrdersJson()
      Send-Bytes $context 200 "application/json; charset=utf-8" ([Text.Encoding]::UTF8.GetBytes($json))
    } catch {
      Write-Output ("ORDERS_READ " + $_.Exception.Message)
      Send-Json $context 500 @{
        code = "db"
        error = "Не удалось загрузить данные, попробуйте позже."
        message = "Не удалось загрузить данные, попробуйте позже."
      }
    }
    return
  }
  if ($method -eq "PATCH") {
    if (-not (Test-Admin $context)) {
      Send-Json $context 401 @{ error = "auth"; message = "Нужен вход в админку." }
      return
    }
    try {
      $incoming = Receive-Json $context 65536
    } catch {
      Send-JsonReadError $context $_ "Не получилось прочитать заказ."
      return
    }
    Enter-ArvaWrite
    try {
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
      $prevStatus = ""
      try { $prevStatus = ([string]$order["status"]).Trim().ToLowerInvariant() } catch { $prevStatus = "" }
      # Без явного stockApplied остаток не трогаем (защита от накрутки на legacy-заказах).
      $stockApplied = Order-FlagBool $order "stockApplied" $false
      $stockRestored = Order-FlagBool $order "stockRestored" $false
      $orderLines = Get-OrderLines $order

      $productIds = New-Object System.Collections.Generic.List[string]
      $productJsons = New-Object System.Collections.Generic.List[string]

      if ($status -eq "cancelled" -and $prevStatus -ne "cancelled" -and $stockApplied -and -not $stockRestored) {
        $pending = @{}
        foreach ($line in $orderLines) {
          if ($pending.ContainsKey($line.id)) { $pending[$line.id] = [int]$pending[$line.id] + [int]$line.qty }
          else { $pending[$line.id] = [int]$line.qty }
        }
        foreach ($itemId in @($pending.Keys)) {
          $qty = [int]$pending[$itemId]
          $productRaw = [ArvaDb]::ReadProductJson($itemId)
          if (-not $productRaw) {
            Send-Json $context 409 @{ error = "stock"; message = "Не получилось вернуть украшение в наличие: товар уже удалён из каталога. Статус не меняю." }
            return
          }
          $product = $serializer.DeserializeObject($productRaw)
          # Сырой stock, не AvailableQty — иначе sold/reserved дают 0 и портят остаток.
          $current = Product-StockValue $product
          $restored = $current + $qty
          $json = Build-ProductStockJson $itemId $restored
          if (-not $json) {
            Send-Json $context 409 @{ error = "stock"; message = "Не получилось вернуть остаток. Статус не меняю." }
            return
          }
          $productIds.Add($itemId)
          $productJsons.Add($json)
        }
        $order["stockApplied"] = $true
        $order["stockRestored"] = $true
      }

      if ($prevStatus -eq "cancelled" -and $status -ne "cancelled" -and $stockApplied -and $stockRestored) {
        $pending = @{}
        foreach ($line in $orderLines) {
          if ($pending.ContainsKey($line.id)) { $pending[$line.id] = [int]$pending[$line.id] + [int]$line.qty }
          else { $pending[$line.id] = [int]$line.qty }
        }
        foreach ($itemId in @($pending.Keys)) {
          $qty = [int]$pending[$itemId]
          $productRaw = [ArvaDb]::ReadProductJson($itemId)
          if (-not $productRaw) {
            Send-Json $context 409 @{ error = "stock"; message = "Нельзя снова открыть заказ: украшение уже убрали из магазина." }
            return
          }
          $product = $serializer.DeserializeObject($productRaw)
          $available = Product-AvailableQty $product
          if ($qty -gt $available) {
            Send-Json $context 409 @{ error = "stock"; message = "Не хватает остатка, чтобы снова открыть заказ. Сначала верните украшение в наличие." }
            return
          }
          $json = Build-ProductStockJson $itemId ($available - $qty)
          if (-not $json) {
            Send-Json $context 409 @{ error = "stock"; message = "Не получилось снова списать остаток. Статус не меняю." }
            return
          }
          $productIds.Add($itemId)
          $productJsons.Add($json)
        }
        $order["stockApplied"] = $true
        $order["stockRestored"] = $false
      }

      $order["status"] = $status
      if (-not $order.ContainsKey("stockApplied")) { $order["stockApplied"] = $stockApplied }
      if (-not $order.ContainsKey("stockRestored")) { $order["stockRestored"] = $stockRestored }
      $ok = [ArvaDb]::UpdateOrderWithProductUpdates($id, $serializer.Serialize($order), $productIds.ToArray(), $productJsons.ToArray())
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
    } finally {
      Exit-ArvaWrite
    }
  }
  if ($method -ne "POST") {
    Send-Json $context 405 @{ error = "method" }
    return
  }
  try {
    $incoming = Receive-Json $context 65536
  } catch {
    Send-JsonReadError $context $_ "Не получилось прочитать заказ."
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

  $out = $null
  $notifyInfo = $null
  Enter-ArvaWrite
  try {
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

  $idem = ""
  try { $idem = ([string]$incoming["idempotencyKey"]).Trim() } catch { $idem = "" }
  if ($idem.Length -gt 80) { $idem = $idem.Substring(0, 80) }
  if ($idem -and $idem -notmatch '^[A-Za-z0-9._:-]+$') { $idem = "" }
  if ($idem) {
    try {
      $prevId = [ArvaDb]::GetMeta("idem:" + $idem)
      if ($prevId) {
        $prevRaw = [ArvaDb]::ReadOrderJson($prevId)
        if ($prevRaw) {
          $prevOrder = (New-JsonSerializer).DeserializeObject($prevRaw)
          if ($prevOrder) {
            $settingsReplay = Read-CheckoutSettings
            $prevMessage = ""
            try { $prevMessage = [string]$prevOrder["message"] } catch { $prevMessage = "" }
            $prevChannel = ""
            try { $prevChannel = [string]$prevOrder["channel"] } catch { $prevChannel = "" }
            $prevNumber = ""
            try { $prevNumber = [string]$prevOrder["number"] } catch { $prevNumber = "" }
            $prevItems = @()
            try { if ($prevOrder["items"]) { $prevItems = @($prevOrder["items"]) } } catch { $prevItems = @() }
            $prevTotal = ""
            try { $prevTotal = [string]$prevOrder["totalText"] } catch { $prevTotal = "" }
            $redirectReplay = ""
            if ($prevChannel -eq "whatsapp" -and $settingsReplay.whatsapp -and $prevMessage) {
              $redirectReplay = "https://wa.me/" + $settingsReplay.whatsapp + "?text=" + [Uri]::EscapeDataString($prevMessage)
            } elseif ($prevChannel -eq "telegram" -and $settingsReplay.telegram) {
              $redirectReplay = "https://t.me/" + $settingsReplay.telegram
            }
            Send-Json $context 200 @{
              ok = $true
              id = $prevId
              number = $prevNumber
              message = $prevMessage
              channel = $prevChannel
              redirect = $redirectReplay
              items = $prevItems
              totalText = $prevTotal
              replayed = $true
              copy = ($prevChannel -eq "telegram")
            }
            return
          }
        }
      }
    } catch { }
  }

  # Сначала складываем qty по id — иначе два одинаковых id обходят лимит остатка.
  # Цена/валюта с клиента — только для сверки с тем, что видела покупательница.
  $wantedQty = @{}
  $quotedPrice = @{}
  $quotedCurrency = @{}
  $missing = $false
  $priceChanged = $false
  foreach ($line in @($incoming["items"])) {
    if (-not $line) { continue }
    $itemId = ""
    try { $itemId = ([string]$line["id"]).Trim() } catch { $itemId = "" }
    if (-not $itemId) { continue }
    if (-not $byId.ContainsKey($itemId)) {
      $missing = $true
      continue
    }
    # Invalid qty must fail the order — never invent "1".
    $qtyRaw = $null
    try { $qtyRaw = $line["qty"] } catch { $qtyRaw = $null }
    if ($null -eq $qtyRaw -or ($qtyRaw -is [string] -and -not ([string]$qtyRaw).Trim())) {
      Send-Json $context 400 @{ error = "bad_request"; message = "Некорректное количество товара" }
      return
    }
    $qty = 0
    $qtyOk = $false
    try {
      if ($qtyRaw -is [double] -or $qtyRaw -is [decimal] -or $qtyRaw -is [float]) {
        if ([Math]::Abs([double]$qtyRaw - [Math]::Round([double]$qtyRaw)) -gt 0.0000001) {
          Send-Json $context 400 @{ error = "bad_request"; message = "Некорректное количество товара" }
          return
        }
      }
      $qty = [int]$qtyRaw
      $qtyOk = $true
    } catch {
      $qtyOk = $false
    }
    if (-not $qtyOk -or $qty -lt 1 -or $qty -gt 20) {
      Send-Json $context 400 @{ error = "bad_request"; message = "Некорректное количество товара" }
      return
    }
    if ($wantedQty.ContainsKey($itemId)) {
      $sum = [int]$wantedQty[$itemId] + $qty
      if ($sum -gt 20) { $sum = 20 }
      $wantedQty[$itemId] = $sum
    } else {
      $wantedQty[$itemId] = $qty
    }
    $hasQuote = $false
    try { $hasQuote = $line.ContainsKey("price") } catch { $hasQuote = $false }
    if ($hasQuote) {
      $clientPrice = 0.0
      try { $clientPrice = [double]$line["price"] } catch { $clientPrice = 0 }
      if ($quotedPrice.ContainsKey($itemId)) {
        if ([Math]::Abs([double]$quotedPrice[$itemId] - $clientPrice) -gt 0.009) { $priceChanged = $true }
      } else {
        $quotedPrice[$itemId] = $clientPrice
      }
      $clientCurrency = ""
      try { $clientCurrency = ([string]$line["currency"]).Trim().ToUpperInvariant() } catch { $clientCurrency = "" }
      if ($clientCurrency) {
        if ($quotedCurrency.ContainsKey($itemId) -and $quotedCurrency[$itemId] -ne $clientCurrency) {
          $priceChanged = $true
        } else {
          $quotedCurrency[$itemId] = $clientCurrency
        }
      }
    }
  }
  if ($missing) {
    Send-Json $context 409 @{ error = "stock_changed"; message = "Некоторые украшения уже недоступны. Обновите корзину и оформите заказ снова." }
    return
  }
  if ($wantedQty.Count -lt 1) {
    Send-Json $context 400 @{ error = "empty"; message = "Корзина пустая или украшения уже убрали из магазина." }
    return
  }
  if ($priceChanged) {
    Send-Json $context 409 @{ error = "price_changed"; message = "Цена обновилась. Проверьте корзину и оформите заказ снова." }
    return
  }

  $items = New-Object System.Collections.ArrayList
  $stockChanges = New-Object System.Collections.ArrayList
  $lines = New-Object System.Collections.Generic.List[string]
  $totals = @{}
  foreach ($itemId in @($wantedQty.Keys)) {
    $product = $byId[$itemId]
    $available = Product-AvailableQty $product
    $qty = [int]$wantedQty[$itemId]
    if ($available -lt 1 -or $qty -gt $available) {
      Send-Json $context 409 @{ error = "stock_changed"; message = "Остаток изменился. Обновите корзину и оформите заказ снова." }
      return
    }
    $price = 0.0
    try { $price = [double]$product["price"] } catch { $price = 0 }
    if ($price -le 0 -or [double]::IsNaN($price) -or [double]::IsInfinity($price)) {
      Send-Json $context 409 @{ error = "price_changed"; message = "Цена украшения недоступна. Обновите корзину и оформите заказ снова." }
      return
    }
    $currency = "KZT"
    try { $currency = [string]$product["currency"] } catch { $currency = "KZT" }
    if (-not $currency) { $currency = "KZT" }
    $currencyNorm = $currency.Trim().ToUpperInvariant()
    if ($quotedPrice.ContainsKey($itemId) -and [Math]::Abs([double]$quotedPrice[$itemId] - $price) -gt 0.009) {
      Send-Json $context 409 @{ error = "price_changed"; message = "Цена обновилась. Проверьте корзину и оформите заказ снова." }
      return
    }
    if ($quotedCurrency.ContainsKey($itemId) -and $quotedCurrency[$itemId] -ne $currencyNorm) {
      Send-Json $context 409 @{ error = "price_changed"; message = "Цена обновилась. Проверьте корзину и оформите заказ снова." }
      return
    }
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

  # Лимит только перед реальной записью — пустые/устаревшие заявки слот не сжигают.
  if (-not (Test-OrderRateLimit $context $phone)) {
    Send-Json $context 429 @{ error = "rate"; message = "Слишком много заявок. Подождите несколько минут и попробуйте снова." }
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
    stockApplied = $true
    stockRestored = $false
    items = @($items.ToArray())
    totals = $totalMap
    totalText = $totalText
    message = $message
  }
  $productIds = New-Object System.Collections.Generic.List[string]
  $productJsons = New-Object System.Collections.Generic.List[string]
  foreach ($change in $stockChanges) {
    $json = Build-ProductStockJson $change.id $change.left
    if (-not $json) {
      Send-Json $context 409 @{ error = "stock"; message = "Не получилось обновить остаток. Заказ не создан." }
      return
    }
    $productIds.Add($change.id)
    $productJsons.Add($json)
  }
  $metaKeys = New-Object System.Collections.Generic.List[string]
  $metaValues = New-Object System.Collections.Generic.List[string]
  $metaKeys.Add("order_seq")
  $metaValues.Add([string]$seq)
  if ($idem) {
    $metaKeys.Add("idem:" + $idem)
    $metaValues.Add($id)
  }
  try {
    $orderJson = ConvertTo-Json $order -Depth 8 -Compress
    [ArvaDb]::InsertOrderWithProductUpdates(
      $id,
      $created,
      $orderJson,
      $productIds.ToArray(),
      $productJsons.ToArray(),
      $metaKeys.ToArray(),
      $metaValues.ToArray()
    )
  } catch {
    Write-Output ("ORDER " + $_.Exception.Message)
    Send-Json $context 500 @{ error = "db"; message = "Не получилось сохранить заказ." }
    return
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
  $itemsText = [string]::Join("`n", $lines.ToArray())
  $notifyInfo = @{
    number = $number
    name = $name
    phoneText = $phoneText
    totalText = $totalText
    itemsText = $itemsText
  }
  $out = @{
    ok = $true
    id = $id
    number = $number
    message = $message
    channel = $channel
    redirect = $redirect
    items = @($items.ToArray())
    totalText = $totalText
    copy = ($channel -eq "telegram")
  }
  } finally {
    Exit-ArvaWrite
  }
  if ($null -ne $out) {
    try {
      Send-SellerOrderNotify $notifyInfo
    } catch {
      Write-Output ("NOTIFY_FAIL " + $_.Exception.Message)
    }
    Send-Json $context 200 $out
  }
}
