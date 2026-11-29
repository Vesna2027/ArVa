function Normalize-ForwardedIpToken([string]$raw) {
  if (-not $raw) { return "" }
  $token = $raw.Trim()
  if (-not $token) { return "" }
  if ($token -notmatch '^\[?[0-9a-fA-F:.]+\]?(?::\d+)?$') { return "" }
  $ip = $token.Trim("[", "]")
  # Drop trailing :port on IPv4 only (IPv6 keeps colons).
  if ($ip -match ':\d+$' -and $ip -notmatch ':.*:') {
    $ip = $ip -replace ':\d+$', ''
  }
  return $ip
}

function Test-DirectPeerIsLocal($context) {
  try {
    $addr = $context.Request.RemoteEndPoint.Address
    if (-not $addr) { return $false }
    if ([Net.IPAddress]::IsLoopback($addr)) { return $true }
    if ($addr.AddressFamily -eq [Net.Sockets.AddressFamily]::InterNetwork) {
      $bytes = $addr.GetAddressBytes()
      if ($bytes.Length -eq 4 -and $bytes[0] -eq 10) { return $true }
      if ($bytes.Length -eq 4 -and $bytes[0] -eq 172 -and $bytes[1] -ge 16 -and $bytes[1] -le 31) { return $true }
      if ($bytes.Length -eq 4 -and $bytes[0] -eq 192 -and $bytes[1] -eq 168) { return $true }
    }
  } catch { }
  return $false
}

function Get-RequestIp($context) {
  # Server binds to loopback; public traffic comes through a reverse proxy/tunnel.
  # Trust forwarded headers only when the direct peer is local.
  # Prefer proxy-set headers; for X-Forwarded-For take the RIGHTMOST hop
  # (appended by our edge). The leftmost value is client-spoofable.
  $direct = "unknown"
  try {
    $ep = $context.Request.RemoteEndPoint
    if ($ep -and $ep.Address) { $direct = [string]$ep.Address }
  } catch { $direct = "unknown" }

  if (-not (Test-DirectPeerIsLocal $context)) { return $direct }

  $cf = ""
  try { $cf = ([string]$context.Request.Headers["CF-Connecting-IP"]).Trim() } catch { $cf = "" }
  $cfIp = Normalize-ForwardedIpToken $cf
  if ($cfIp) { return $cfIp }

  $real = ""
  try { $real = ([string]$context.Request.Headers["X-Real-IP"]).Trim() } catch { $real = "" }
  $realIp = Normalize-ForwardedIpToken $real
  if ($realIp) { return $realIp }

  $forwarded = ""
  try { $forwarded = ([string]$context.Request.Headers["X-Forwarded-For"]).Trim() } catch { $forwarded = "" }
  if ($forwarded) {
    $parts = @($forwarded -split ",")
    for ($i = $parts.Length - 1; $i -ge 0; $i--) {
      $cand = Normalize-ForwardedIpToken $parts[$i]
      if ($cand) { return $cand }
    }
  }
  return $direct
}

function Prune-TimeQueue($queue, [datetime]$now, [double]$windowSeconds) {
  if (-not $queue) { return }
  $stamp = [DateTime]::MinValue
  while ($queue.TryPeek([ref]$stamp)) {
    if (($now - $stamp).TotalSeconds -lt $windowSeconds) { break }
    [void]$queue.TryDequeue([ref]$stamp)
  }
}

function Get-OrCreate-TimeQueue($dict, [string]$key) {
  if ($null -eq $dict) { throw "rate queue dictionary is null" }
  if (-not $key) { $key = "unknown" }
  if ($dict.ContainsKey($key)) {
    $existing = $dict[$key]
    if ($null -ne $existing) { return ,$existing }
  }
  $queue = New-Object "System.Collections.Concurrent.ConcurrentQueue[datetime]"
  if (-not $dict.TryAdd($key, $queue)) {
    $existing = $dict[$key]
    if ($null -ne $existing) { return ,$existing }
  }
  return ,$queue
}

function Remove-EmptyRateQueues($dict, [datetime]$now, [double]$windowSeconds) {
  if (-not $dict) { return }
  foreach ($pair in @($dict.ToArray())) {
    $queue = $pair.Value
    if ($null -eq $queue) {
      $ignored = $null
      [void]$dict.TryRemove($pair.Key, [ref]$ignored)
      continue
    }
    Prune-TimeQueue $queue $now $windowSeconds
    if ($queue.Count -lt 1) {
      $ignored = $null
      [void]$dict.TryRemove($pair.Key, [ref]$ignored)
    }
  }
}

function Test-OrderRateLimit($context, [string]$phone) {
  [System.Threading.Monitor]::Enter([ArvaHostState]::OrderRateGate)
  try {
    $now = [DateTime]::UtcNow
    $window = 600.0
    $ip = Get-RequestIp $context

    # Per-IP first — stops one bot from burning the global shop quota.
    $ipQueue = Get-OrCreate-TimeQueue ([ArvaHostState]::OrderIpHits) ("ip:" + $ip)
    Prune-TimeQueue $ipQueue $now $window
    if ($ipQueue.Count -ge 4) { return $false }

    $key = Normalize-Phone $phone
    if (-not $key) { $key = "ip:" + $ip }
    $phoneQueue = Get-OrCreate-TimeQueue ([ArvaHostState]::OrderPhoneHits) $key
    Prune-TimeQueue $phoneQueue $now $window
    if ($phoneQueue.Count -ge 4) { return $false }

    Prune-TimeQueue ([ArvaHostState]::OrderHits) $now $window
    if ([ArvaHostState]::OrderHits.Count -ge 24) { return $false }

    [ArvaHostState]::OrderHits.Enqueue($now)
    [void]$ipQueue.Enqueue($now)
    [void]$phoneQueue.Enqueue($now)
    Remove-EmptyRateQueues ([ArvaHostState]::OrderIpHits) $now $window
    Remove-EmptyRateQueues ([ArvaHostState]::OrderPhoneHits) $now $window
    return $true
  } finally {
    [System.Threading.Monitor]::Exit([ArvaHostState]::OrderRateGate)
  }
}

function Test-LoginRateLimit($context) {
  try {
    [System.Threading.Monitor]::Enter([ArvaHostState]::LoginRateGate)
    try {
      $now = [DateTime]::UtcNow
      $window = 600.0
      $key = "ip:" + (Get-RequestIp $context)
      $ipQueue = Get-OrCreate-TimeQueue ([ArvaHostState]::LoginIpHits) $key
      Prune-TimeQueue $ipQueue $now $window
      if ($ipQueue.Count -ge 20) { return $false }
      Remove-EmptyRateQueues ([ArvaHostState]::LoginIpHits) $now $window
      return $true
    } finally {
      [System.Threading.Monitor]::Exit([ArvaHostState]::LoginRateGate)
    }
  } catch {
    Write-Output ("LOGIN_RATE " + $_.Exception.Message)
    # Fail closed — do not open admin login when the limiter itself is broken.
    return $false
  }
}

function Register-LoginFailure($context) {
  try {
    [System.Threading.Monitor]::Enter([ArvaHostState]::LoginRateGate)
    try {
      $now = [DateTime]::UtcNow
      $key = "ip:" + (Get-RequestIp $context)
      $ipQueue = Get-OrCreate-TimeQueue ([ArvaHostState]::LoginIpHits) $key
      Prune-TimeQueue $ipQueue $now 600.0
      [void]$ipQueue.Enqueue($now)
      Remove-EmptyRateQueues ([ArvaHostState]::LoginIpHits) $now 600.0
    } finally {
      [System.Threading.Monitor]::Exit([ArvaHostState]::LoginRateGate)
    }
  } catch {
    Write-Output ("LOGIN_RATE " + $_.Exception.Message)
  }
}

# Chat limits persist in SQLite (survive restarts; shared by all workers on one DB).
# Returns @{ ok = $true } or @{ ok = $false; error = "rate"|"day" }.
function Test-ChatRateLimit($context) {
  $ip = Get-RequestIp $context
  try {
    $denied = [ArvaDb]::TryChatQuota($ip)
    if (-not $denied) { return ,@{ ok = $true } }
    if ($denied -eq "day") { return ,@{ ok = $false; error = "day" } }
    return ,@{ ok = $false; error = "rate" }
  } catch {
    Write-Output ("CHAT_RATE " + $_.Exception.Message)
    # Fail closed on DB errors — do not burn OpenAI if quota store is broken.
    return ,@{ ok = $false; error = "rate" }
  }
}

function Test-AllowedApiOrigin($context) {
  $origin = ""
  try { $origin = [string]$context.Request.Headers["Origin"] } catch { $origin = "" }
  if (-not $origin -or -not $origin.Trim()) { return $true }
  try {
    $ou = New-Object Uri ($origin.Trim())
    $oh = $ou.Host.ToLowerInvariant()
    if ($oh -eq "localhost" -or $oh -eq "127.0.0.1") { return $true }

    $hostHdr = ""
    try { $hostHdr = [string]$context.Request.Headers["Host"] } catch { $hostHdr = "" }
    if ($hostHdr) {
      $rh = $hostHdr.Split(":")[0].Trim().ToLowerInvariant()
      if ($oh -eq $rh) { return $true }
    }

    $extra = Get-EnvValue "CHAT_ALLOWED_ORIGINS"
    if (-not $extra) { $extra = Get-EnvValue "ALLOWED_ORIGINS" }
    if ($extra) {
      $want = $origin.Trim().TrimEnd("/")
      foreach ($item in $extra.Split(",")) {
        $entry = $item.Trim().TrimEnd("/")
        if (-not $entry) { continue }
        if ($want -eq $entry) { return $true }
        try {
          $eu = New-Object Uri $entry
          if ($oh -eq $eu.Host.ToLowerInvariant()) { return $true }
        } catch {
          if ($oh -eq $entry.ToLowerInvariant()) { return $true }
        }
      }
    }
  } catch {
    return $false
  }
  return $false
}

function Test-AllowedChatOrigin($context) {
  return (Test-AllowedApiOrigin $context)
}
