function Product-StockValue($product) {
  # Missing / empty / non-numeric stock → 0 (not for sale). Never invent "1 in stock".
  if (-not $product) { return 0 }
  $has = $false
  try { $has = $product.ContainsKey("stock") } catch { $has = $false }
  if (-not $has) { return 0 }
  $raw = $product["stock"]
  if ($null -eq $raw) { return 0 }
  if ($raw -is [string] -and -not $raw.Trim()) { return 0 }
  $n = 0
  try { $n = [int]$raw } catch { return 0 }
  if ($n -lt 0) { $n = 0 }
  if ($n -gt 20) { $n = 20 }
  return $n
}

# Server-side guard so a bad/bypassed admin payload cannot create free or broken items.
# Returns $null when ok, otherwise an error message for the client.
function Assert-ProductPayload($item) {
  if (-not $item) { return "Нет украшения для сохранения." }
  $id = ""
  try { $id = ([string]$item["id"]).Trim() } catch { $id = "" }
  if (-not $id) { return "Нет id украшения." }
  if ($id.Length -gt 80) { return "Слишком длинный id." }

  $name = ""
  try { $name = ([string]$item["name"]).Trim() } catch { $name = "" }
  if (-not $name) { return "Напишите название украшения." }
  if ($name.Length -gt 120) { return "Название слишком длинное." }

  $hasPrice = $false
  try { $hasPrice = $item.ContainsKey("price") } catch { $hasPrice = $false }
  if (-not $hasPrice) { return "Укажите цену." }
  $price = 0.0
  try { $price = [double]$item["price"] } catch { return "Цена должна быть числом." }
  if ([double]::IsNaN($price) -or [double]::IsInfinity($price)) { return "Цена должна быть числом." }
  if ($price -le 0) { return "Цена должна быть больше нуля." }
  if ($price -gt 100000000) { return "Цена слишком большая." }

  $currency = "KZT"
  try { $currency = ([string]$item["currency"]).Trim().ToUpperInvariant() } catch { $currency = "KZT" }
  if (-not $currency) { $currency = "KZT" }
  if ($currency -notin @("KZT", "USD", "RUB")) { return "Валюта: только KZT, USD или RUB." }
  $item["currency"] = $currency

  $hasStock = $false
  try { $hasStock = $item.ContainsKey("stock") } catch { $hasStock = $false }
  if ($hasStock) {
    $stock = 0
    try { $stock = [int]$item["stock"] } catch { return "Остаток должен быть целым числом." }
    if ($stock -lt 0 -or $stock -gt 20) { return "Остаток: от 0 до 20." }
    $item["stock"] = $stock
  }

  $status = ""
  try { $status = ([string]$item["status"]).Trim().ToLowerInvariant() } catch { $status = "" }
  if ($status) {
    if ($status -notin @("available", "sold", "reserved", "продано", "бронь", "reserve")) {
      return "Статус: available, reserved или sold."
    }
  }

  $sku = ""
  try { $sku = ([string]$item["sku"]).Trim() } catch { $sku = "" }
  if ($sku.Length -gt 40) { return "Артикул слишком длинный." }

  return $null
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

# Mirror client arvaCanBuy / arvaHasValidPrice — chat must not offer unpriced items.
function Product-HasValidPrice($product) {
  if (-not $product) { return $false }
  $has = $false
  try { $has = $product.ContainsKey("price") } catch { $has = $false }
  if (-not $has) { return $false }
  $raw = $product["price"]
  if ($null -eq $raw) { return $false }
  if ($raw -is [string] -and -not $raw.Trim()) { return $false }
  $price = 0.0
  try { $price = [double]$raw } catch { return $false }
  if ([double]::IsNaN($price) -or [double]::IsInfinity($price)) { return $false }
  return ($price -gt 0)
}

function Product-CanBuy($product) {
  return ((Product-Status $product) -eq "available") -and (Product-HasValidPrice $product)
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

function Build-ProductStockJson($id, $left) {
  $raw = [ArvaDb]::ReadProductJson($id)
  if (-not $raw) { return $null }
  if ($left -lt 0) { $left = 0 }
  if ($left -gt 20) { $left = 20 }
  $status = "available"
  if ($left -le 0) { $status = "sold" }
  $json = Patch-JsonField $raw "stock" ([string]$left)
  $json = Patch-JsonField $json "status" ('"' + $status + '"')
  return $json
}

function Apply-ProductStock($id, $left) {
  $json = Build-ProductStockJson $id $left
  if (-not $json) { return }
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
