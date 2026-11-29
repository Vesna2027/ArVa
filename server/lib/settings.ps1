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

function Handle-Settings($context) {
  Set-ApiCors $context "GET, PUT, OPTIONS"
  $method = $context.Request.HttpMethod
  if ($method -eq "OPTIONS") {
    $context.Response.StatusCode = 204
    $context.Response.Close()
    return
  }
  if ($method -eq "GET") {
    try {
      Send-Json $context 200 (Read-CheckoutSettings)
    } catch {
      Write-Output ("SETTINGS_READ " + $_.Exception.Message)
      Send-Json $context 500 @{
        code = "db"
        error = "Не удалось загрузить данные, попробуйте позже."
        message = "Не удалось загрузить данные, попробуйте позже."
      }
    }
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
    $incoming = Receive-Json $context 65536
  } catch {
    Send-JsonReadError $context $_ "Не получилось прочитать контакты."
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
