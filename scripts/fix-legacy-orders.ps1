# One-shot: mark pre-flag orders as stockApplied=false so cancel/sweep
# cannot inflate inventory, then cancel abandoned "new" (and audit test) safely.
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
Set-Location $root

Add-Type -AssemblyName System.Web.Extensions
if (-not ("ArvaDb" -as [type])) {
  Add-Type -Path (Join-Path $root "arva-db.cs")
}
[ArvaDb]::Open((Join-Path $root "data\arva.db"))

$ser = New-Object System.Web.Script.Serialization.JavaScriptSerializer
$ser.MaxJsonLength = 67108864

$parsed = $ser.DeserializeObject([ArvaDb]::ReadOrdersJson())
$orders = @()
if ($parsed -and $parsed["orders"]) { $orders = @($parsed["orders"]) }

$flagged = 0
$cancelled = 0
$touchedIds = New-Object System.Collections.Generic.List[string]

foreach ($order in $orders) {
  if (-not $order) { continue }
  $id = ""
  try { $id = ([string]$order["id"]).Trim() } catch { $id = "" }
  if (-not $id) { continue }

  $hadSa = $false
  $hadSr = $false
  try { $hadSa = $order.ContainsKey("stockApplied") } catch { $hadSa = $false }
  try { $hadSr = $order.ContainsKey("stockRestored") } catch { $hadSr = $false }

  $changed = $false
  if (-not $hadSa) {
    $order["stockApplied"] = $false
    $changed = $true
  }
  if (-not $hadSr) {
    $order["stockRestored"] = $false
    $changed = $true
  }

  $status = ""
  try { $status = ([string]$order["status"]).Trim().ToLowerInvariant() } catch { $status = "" }
  $itemNames = ""
  try {
    $parts = New-Object System.Collections.Generic.List[string]
    foreach ($line in @($order["items"])) {
      if (-not $line) { continue }
      $n = ""
      try { $n = ([string]$line["name"]).Trim() } catch { $n = "" }
      if ($n) { [void]$parts.Add($n) }
    }
    $itemNames = [string]::Join(" ", $parts.ToArray())
  } catch { $itemNames = "" }

  $isTest = $itemNames -match "(?i)тест|audit|анклет-аудит"
  $shouldCancel = ($status -eq "new") -or ($status -eq "progress" -and $isTest)

  if ($shouldCancel -and $status -ne "cancelled") {
    # No stock mutation: flags are false (legacy never reserved / already reconciled).
    $order["status"] = "cancelled"
    $order["autoCancelled"] = $true
    $order["legacyFix"] = $true
    $order["stockApplied"] = $false
    $order["stockRestored"] = $false
    $changed = $true
    $cancelled++
  }

  if ($changed) {
    $json = $ser.Serialize($order)
    if (-not [ArvaDb]::UpdateOrderJson($id, $json)) {
      throw "Failed to update order $id"
    }
    if (-not $hadSa -or -not $hadSr) { $flagged++ }
    [void]$touchedIds.Add($id)
    $number = ""
    try { $number = [string]$order["number"] } catch { $number = $id }
    Write-Output ("OK " + $number + " status=" + $order["status"] + " stockApplied=" + $order["stockApplied"] + " stockRestored=" + $order["stockRestored"])
  }
}

Write-Output ("DONE flagged_or_completed=$flagged cancelled=$cancelled touched=" + $touchedIds.Count)
