function Get-OrderAutoCancelHours {
  # Production default: release abandoned "new" reservations after 72h.
  # Set ORDER_AUTO_CANCEL_HOURS=0 in .env to disable.
  $raw = Get-EnvValue "ORDER_AUTO_CANCEL_HOURS"
  if (-not $raw) { return 72 }
  $hours = 0
  if (-not [int]::TryParse($raw, [ref]$hours)) { return 72 }
  if ($hours -lt 0) { return 0 }
  if ($hours -gt 720) { return 720 }
  return $hours
}

function Send-SellerOrderNotify($info) {
  if (-not $info) { return }
  $token = Get-EnvValue "TELEGRAM_BOT_TOKEN"
  $chat = Get-EnvValue "TELEGRAM_CHAT_ID"
  # Telegram not configured — skip quietly (no log spam, no "sent" UI).
  if (-not $token -or -not $chat) { return }

  $number = ""
  try { $number = [string]$info["number"] } catch {
    try { $number = [string]$info.number } catch { $number = "" }
  }
  $name = ""
  try { $name = [string]$info["name"] } catch {
    try { $name = [string]$info.name } catch { $name = "" }
  }
  $phone = ""
  try { $phone = [string]$info["phoneText"] } catch {
    try { $phone = [string]$info.phoneText } catch { $phone = "" }
  }
  $total = ""
  try { $total = [string]$info["totalText"] } catch {
    try { $total = [string]$info.totalText } catch { $total = "" }
  }
  $itemsText = ""
  try { $itemsText = [string]$info["itemsText"] } catch {
    try { $itemsText = [string]$info.itemsText } catch { $itemsText = "" }
  }

  $parts = @("Новый заказ $number")
  if ($name) { $parts += "Имя: $name" }
  if ($phone) { $parts += "Телефон: $phone" }
  if ($itemsText) { $parts += $itemsText }
  if ($total) { $parts += "Итого: $total" }
  $parts += "Откройте админку ARVA → Заказы."
  $text = [string]::Join("`n", $parts)

  $uri = "https://api.telegram.org/bot$token/sendMessage"
  $payload = @{
    chat_id = $chat
    text = $text
    disable_web_page_preview = $true
  }
  try {
    Invoke-RestMethod -Method Post -Uri $uri -Body ($payload | ConvertTo-Json -Compress) -ContentType "application/json; charset=utf-8" -TimeoutSec 4 | Out-Null
  } catch {
    # Configured but failed — log for the host; order itself already accepted.
    Write-Output ("NOTIFY_FAIL " + $_.Exception.Message)
  }
}
