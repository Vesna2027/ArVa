# PSScriptRoot is reliable under pwsh -File (Linux Docker); MyInvocation fallback for older hosts.
$root = $PSScriptRoot
if (-not $root) {
  $root = Split-Path -Parent $MyInvocation.MyCommand.Path
}
if (-not $root) {
  throw "Cannot resolve project root (PSScriptRoot / MyInvocation empty)."
}
$dataDir = Join-Path $root "data"
New-Item -ItemType Directory -Force -Path $dataDir | Out-Null

. (Join-Path (Join-Path $root "server") (Join-Path "lib" "ensure-db.ps1"))
Initialize-ArvaDbType -ProjectRoot $root
[ArvaDb]::Open((Join-Path $dataDir "arva.db"))

. (Join-Path (Join-Path $root "server") (Join-Path "lib" "load.ps1"))

# OpenAI keeps several chat streams open; .NET default (often 2/host) starves workers.
try {
  [System.Net.ServicePointManager]::DefaultConnectionLimit = 32
  [System.Net.ServicePointManager]::Expect100Continue = $false
  [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.SecurityProtocolType]::Tls12
} catch {
  Write-Output ("SERVICEPOINT " + $_.Exception.Message)
}

# Bind/port from env (Docker: ARVA_BIND=0.0.0.0 or +). Defaults keep local Windows behaviour.
# HttpListener on .NET/Linux does not accept "0.0.0.0" — map it to "+" (all interfaces).
$arvaBind = [Environment]::GetEnvironmentVariable("ARVA_BIND")
if (-not $arvaBind -or -not $arvaBind.Trim()) { $arvaBind = "127.0.0.1" } else { $arvaBind = $arvaBind.Trim() }
if ($arvaBind -eq "0.0.0.0" -or $arvaBind -eq "*") { $arvaBind = "+" }
$arvaPort = [Environment]::GetEnvironmentVariable("ARVA_PORT")
if (-not $arvaPort -or -not $arvaPort.Trim()) { $arvaPort = "8765" } else { $arvaPort = $arvaPort.Trim() }
$arvaPortAlt = [Environment]::GetEnvironmentVariable("ARVA_PORT_ALT")
if ($null -eq $arvaPortAlt) { $arvaPortAlt = "8780" } else { $arvaPortAlt = $arvaPortAlt.Trim() }

$prefixMain = "http://{0}:{1}/" -f $arvaBind, $arvaPort
$prefixAlt = $null
if ($arvaPortAlt -and $arvaPortAlt -ne $arvaPort) {
  $prefixAlt = "http://{0}:{1}/" -f $arvaBind, $arvaPortAlt
}

# Try both ports, then each alone — Docker/WSL often occupies 8765 on this machine.
$bindAttempts = New-Object System.Collections.ArrayList
if ($prefixAlt) { [void]$bindAttempts.Add(@($prefixMain, $prefixAlt)) }
[void]$bindAttempts.Add(@($prefixMain))
if ($prefixAlt) { [void]$bindAttempts.Add(@($prefixAlt)) }

$listener = $null
$boundPrefixes = @()
$lastBindError = $null
foreach ($set in $bindAttempts) {
  $candidate = New-Object System.Net.HttpListener
  try {
    foreach ($prefix in $set) { $candidate.Prefixes.Add($prefix) }
    $candidate.Start()
    $listener = $candidate
    $boundPrefixes = @($set)
    break
  } catch {
    $lastBindError = $_
    Write-Output ("BIND_SKIP " + ($set -join ", ") + " :: " + $_.Exception.Message)
    try { $candidate.Abort() } catch { }
    try { $candidate.Close() } catch { }
  }
}
if (-not $listener) {
  throw $lastBindError
}
Write-Output ("SERVING " + ($boundPrefixes -join " and "))
Write-Output "WORKERS 8 (chat does not block catalog; stock writes serialized)"
$autoCancelHours = Get-OrderAutoCancelHours
if ($autoCancelHours -gt 0) {
  Write-Output ("ORDER_AUTO_CANCEL_HOURS $autoCancelHours (timer + admin poll)")
} else {
  Write-Output "ORDER_AUTO_CANCEL_HOURS off"
}
Write-Output "MAINTENANCE backup every 6h → data/backups ; WAL checkpoint hourly"

# Multiple threads call GetContext on the same listener — long OpenAI waits no longer stall products/admin.
# Extra workers keep catalog responsive even if several chats are in flight.
$workerCount = 8
$runspaces = New-Object System.Collections.ArrayList
$pool = [runspacefactory]::CreateRunspacePool(1, $workerCount)
$pool.Open()
$lastMaintenanceUtc = [DateTime]::MinValue

$workerScript = {
  param($Listener, $Root)
  $root = $Root
  . (Join-Path (Join-Path $root "server") (Join-Path "lib" "ensure-db.ps1"))
  Initialize-ArvaDbType -ProjectRoot $root
  . (Join-Path (Join-Path $root "server") (Join-Path "lib" "load.ps1"))
  while ($Listener.IsListening) {
    $context = $null
    try {
      $context = $Listener.GetContext()
    } catch {
      if (-not $Listener.IsListening) { break }
      Start-Sleep -Milliseconds 50
      continue
    }
    try {
      Dispatch-HttpRequest $context
    } catch {
      Write-Output ("ERR " + $_.Exception.Message)
      try {
        if ($context -and $context.Response) {
          $context.Response.StatusCode = 500
          $context.Response.Close()
        }
      } catch { }
    }
  }
}

for ($i = 0; $i -lt $workerCount; $i++) {
  $ps = [powershell]::Create()
  $ps.RunspacePool = $pool
  [void]$ps.AddScript($workerScript).AddArgument($listener).AddArgument($root)
  $handle = $ps.BeginInvoke()
  [void]$runspaces.Add(@{ PowerShell = $ps; Handle = $handle })
}

try {
  while ($listener.IsListening) {
    Start-Sleep -Seconds 1
    foreach ($item in @($runspaces)) {
      if ($item.Handle.IsCompleted) {
        try { $item.PowerShell.EndInvoke($item.Handle) } catch {
          Write-Output ("WORKER " + $_.Exception.Message)
        }
        try { $item.PowerShell.Dispose() } catch { }
        $ps = [powershell]::Create()
        $ps.RunspacePool = $pool
        [void]$ps.AddScript($workerScript).AddArgument($listener).AddArgument($root)
        $handle = $ps.BeginInvoke()
        $item.PowerShell = $ps
        $item.Handle = $handle
      }
    }
    # Sweep / checkpoint / backup on the host thread (not inside request workers).
    $nowUtc = [DateTime]::UtcNow
    if (($lastMaintenanceUtc -eq [DateTime]::MinValue) -or (($nowUtc - $lastMaintenanceUtc).TotalMinutes -ge 5)) {
      $lastMaintenanceUtc = $nowUtc
      try { Invoke-ArvaMaintenance } catch { Write-Output ("MAINT " + $_.Exception.Message) }
    }
  }
} finally {
  try { $listener.Stop() } catch { }
  foreach ($item in @($runspaces)) {
    try { $item.PowerShell.Stop() } catch { }
    try { $item.PowerShell.Dispose() } catch { }
  }
  try { $pool.Close() } catch { }
  try { $pool.Dispose() } catch { }
}
