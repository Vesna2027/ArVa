function Handle-Products($context) {
  Set-RestrictedCors $context "GET, PUT, PATCH, DELETE, OPTIONS"
  $method = $context.Request.HttpMethod
  if ($method -eq "OPTIONS") {
    $context.Response.StatusCode = 204
    $context.Response.Close()
    return
  }
  if ($method -eq "GET") {
    try {
      $json = [ArvaDb]::ReadCatalogJson()
      Send-Bytes $context 200 "application/json; charset=utf-8" ([Text.Encoding]::UTF8.GetBytes($json))
    } catch {
      Write-Output ("PRODUCTS_READ " + $_.Exception.Message)
      Send-Json $context 500 @{
        code = "db"
        error = "Не удалось загрузить данные, попробуйте позже."
        message = "Не удалось загрузить данные, попробуйте позже."
      }
    }
    return
  }
  if ($method -notin @("PUT", "PATCH", "DELETE")) {
    Send-Json $context 405 @{ error = "method" }
    return
  }
  if (-not (Test-Admin $context)) {
    Send-Json $context 401 @{ error = "auth"; message = "Нужен вход в админку." }
    return
  }
  try {
    # Product JSON may include inline photos/video — allow up to the serializer ceiling.
    $incoming = Receive-Json $context 67108864
  } catch {
    Send-JsonReadError $context $_ "Не получилось прочитать украшения."
    return
  }
  $serializer = New-JsonSerializer
  # Serialize catalog writes vs concurrent order stock updates across workers.
  Enter-ArvaWrite
  try {
  if ($method -eq "PATCH") {
    if (-not $incoming -or -not $incoming.ContainsKey("product") -or -not $incoming["product"]) {
      Send-Json $context 400 @{ error = "bad_request"; message = "Нет украшения для сохранения." }
      return
    }
    $item = $incoming["product"]
    $id = ""
    try { $id = ([string]$item["id"]).Trim() } catch { $id = "" }
    if (-not $id) {
      Send-Json $context 400 @{ error = "bad_request"; message = "Нет id украшения." }
      return
    }
    $preserveStock = $false
    try {
      if ($incoming.ContainsKey("preserveStock")) { $preserveStock = [bool]$incoming["preserveStock"] }
    } catch { $preserveStock = $false }
    if ($preserveStock) {
      try {
        $existingRaw = [ArvaDb]::ReadProductJson($id)
        if ($existingRaw) {
          $existing = $serializer.DeserializeObject($existingRaw)
          if ($existing) {
            if ($existing.ContainsKey("stock")) { $item["stock"] = $existing["stock"] }
            if ($existing.ContainsKey("status")) { $item["status"] = $existing["status"] }
          }
        }
      } catch { }
    }
    $validateError = Assert-ProductPayload $item
    if ($validateError) {
      Send-Json $context 400 @{ error = "bad_request"; message = $validateError }
      return
    }
    $skuJson = $null
    if ($incoming.ContainsKey("sku") -and $incoming["sku"]) {
      $skuJson = $serializer.Serialize($incoming["sku"])
    }
    try {
      [ArvaDb]::UpsertProduct($id, $serializer.Serialize($item), $skuJson)
      Clear-ChatCatalogCache
    } catch {
      Send-Json $context 500 @{ error = "db"; message = "Не получилось записать украшение в базу." }
      return
    }
    Send-Json $context 200 @{ ok = $true; id = $id }
    return
  }

  if ($method -eq "DELETE") {
    $id = ""
    try { $id = ([string]$incoming["id"]).Trim() } catch { $id = "" }
    if (-not $id) {
      Send-Json $context 400 @{ error = "bad_request"; message = "Нет id украшения." }
      return
    }
    try {
      [void][ArvaDb]::DeleteProduct($id)
      Clear-ChatCatalogCache
    } catch {
      Send-Json $context 500 @{ error = "db"; message = "Не получилось убрать украшение." }
      return
    }
    Send-Json $context 200 @{ ok = $true; id = $id }
    return
  }

  if (-not $incoming -or -not $incoming.ContainsKey("products")) {
    Send-Json $context 400 @{ error = "bad_request"; message = "Нет списка украшений." }
    return
  }
  $ids = New-Object System.Collections.Generic.List[string]
  $jsons = New-Object System.Collections.Generic.List[string]
  foreach ($item in @($incoming["products"])) {
    if (-not $item) { continue }
    $id = ""
    try { $id = [string]$item["id"] } catch { $id = "" }
    if (-not $id.Trim()) { continue }
    $validateError = Assert-ProductPayload $item
    if ($validateError) {
      Send-Json $context 400 @{ error = "bad_request"; message = $validateError }
      return
    }
    $ids.Add($id.Trim())
    $jsons.Add($serializer.Serialize($item))
  }
  $confirmEmpty = $false
  try {
    if ($incoming.ContainsKey("confirmEmpty")) { $confirmEmpty = [bool]$incoming["confirmEmpty"] }
  } catch { $confirmEmpty = $false }
  if ($ids.Count -eq 0 -and -not $confirmEmpty) {
    Send-Json $context 400 @{ error = "empty_catalog"; message = "Пустой каталог не сохраняю. Это защита от случайного удаления всех украшений." }
    return
  }
  $skuJson = "{}"
  if ($incoming.ContainsKey("sku") -and $incoming["sku"]) {
    $skuJson = $serializer.Serialize($incoming["sku"])
  }
  try {
    [ArvaDb]::ReplaceCatalog($ids.ToArray(), $jsons.ToArray(), $skuJson)
    Clear-ChatCatalogCache
  } catch {
    Send-Json $context 500 @{ error = "db"; message = "Не получилось записать украшения в базу." }
    return
  }
  Send-Json $context 200 @{ ok = $true; count = $ids.Count }
  } finally {
    Exit-ArvaWrite
  }
}
