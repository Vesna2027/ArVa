function Get-AdminPassword {
  if ([ArvaHostState]::AdminPassword) { return [ArvaHostState]::AdminPassword }
  $value = Get-EnvValue "ADMIN_PASSWORD"
  [ArvaHostState]::AdminPassword = $value
  return [ArvaHostState]::AdminPassword
}

function New-AdminToken {
  $bytes = New-Object byte[] 32
  [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  return ([BitConverter]::ToString($bytes) -replace "-", "").ToLowerInvariant()
}

function Prune-AdminTokens {
  $now = [DateTime]::UtcNow
  foreach ($pair in @([ArvaHostState]::AdminTokens.ToArray())) {
    if ($pair.Value -le $now) {
      $removed = [DateTime]::MinValue
      [void][ArvaHostState]::AdminTokens.TryRemove($pair.Key, [ref]$removed)
    }
  }
}

function Test-Admin($context) {
  $header = ([string]$context.Request.Headers["X-Arva-Admin"]).Trim()
  if (-not $header) { return $false }
  Prune-AdminTokens
  $expires = [DateTime]::MinValue
  if ([ArvaHostState]::AdminTokens.TryGetValue($header, [ref]$expires)) {
    return $expires -gt [DateTime]::UtcNow
  }
  return $false
}

function Handle-AdminLogin($context) {
  Set-ApiCors $context "POST, OPTIONS"
  $method = $context.Request.HttpMethod
  if ($method -eq "OPTIONS") {
    $context.Response.StatusCode = 204
    $context.Response.Close()
    return
  }
  if ($method -ne "POST") {
    Send-Json $context 405 @{ error = "method" }
    return
  }
  if (-not (Test-LoginRateLimit $context)) {
    Send-Json $context 429 @{ error = "rate"; message = "Слишком много попыток входа. Подождите несколько минут." }
    return
  }
  try {
    $incoming = Receive-Json $context 4096
  } catch {
    Send-JsonReadError $context $_ "Не получилось прочитать пароль."
    return
  }
  $password = ""
  try { $password = [string]$incoming["password"] } catch { $password = "" }
  $expected = Get-AdminPassword
  if (-not $expected) {
    Send-Json $context 503 @{ error = "no_password"; message = "В .env нет ADMIN_PASSWORD." }
    return
  }
  if ($password -cne $expected) {
    Register-LoginFailure $context
    Start-Sleep -Milliseconds 400
    Send-Json $context 401 @{ error = "auth"; message = "Пароль не подошёл." }
    return
  }
  Prune-AdminTokens
  $token = New-AdminToken
  [ArvaHostState]::AdminTokens[$token] = [DateTime]::UtcNow.AddHours(12)
  Send-Json $context 200 @{ ok = $true; token = $token; expiresInHours = 12 }
}
