function Get-BackupDir {
  $dir = Join-Path (Join-Path $root "data") "backups"
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  return $dir
}

function Invoke-ArvaWalCheckpoint {
  try {
    [ArvaDb]::CheckpointWal()
    [ArvaHostState]::LastCheckpointUtc = [DateTime]::UtcNow
    Write-Output ("CHECKPOINT " + [DateTime]::UtcNow.ToString("o"))
  } catch {
    Write-Output ("CHECKPOINT " + $_.Exception.Message)
  }
}

function Invoke-ArvaDbBackup {
  $dir = Get-BackupDir
  $stamp = [DateTime]::UtcNow.ToString("yyyyMMdd-HHmmss")
  $target = Join-Path $dir ("arva-" + $stamp + ".db")
  try {
    [ArvaDb]::BackupTo($target)
    [ArvaHostState]::LastBackupUtc = [DateTime]::UtcNow
    Write-Output ("BACKUP " + $target)
  } catch {
    Write-Output ("BACKUP " + $_.Exception.Message)
    return
  }
  # Keep the newest 14 snapshots; delete older ones.
  try {
    $files = @(Get-ChildItem -LiteralPath $dir -Filter "arva-*.db" -File | Sort-Object LastWriteTimeUtc -Descending)
    for ($i = 14; $i -lt $files.Count; $i++) {
      try { Remove-Item -LiteralPath $files[$i].FullName -Force } catch { }
    }
  } catch {
    Write-Output ("BACKUP_PRUNE " + $_.Exception.Message)
  }
}

function Invoke-ArvaOrderSweep {
  Enter-ArvaWrite
  try {
    $n = Sweep-StaleNewOrders
    if ($n -gt 0) {
      Write-Output ("SWEEP cancelled=$n")
    }
  } catch {
    Write-Output ("SWEEP " + $_.Exception.Message)
  } finally {
    Exit-ArvaWrite
  }
}

function Invoke-ArvaMaintenance {
  [System.Threading.Monitor]::Enter([ArvaHostState]::MaintenanceGate)
  try {
    $now = [DateTime]::UtcNow

    # Stale "new" orders — every ~5 minutes, independent of admin polling.
    try { Invoke-ArvaOrderSweep } catch { Write-Output ("SWEEP " + $_.Exception.Message) }

    # Flush WAL hourly so arva.db itself stays current.
    $needCheckpoint = ([ArvaHostState]::LastCheckpointUtc -eq [DateTime]::MinValue) -or `
      (($now - [ArvaHostState]::LastCheckpointUtc).TotalHours -ge 1)
    if ($needCheckpoint) {
      try { Invoke-ArvaWalCheckpoint } catch { Write-Output ("CHECKPOINT " + $_.Exception.Message) }
    }

    # Full snapshot every 6 hours (and once shortly after start).
    $needBackup = ([ArvaHostState]::LastBackupUtc -eq [DateTime]::MinValue) -or `
      (($now - [ArvaHostState]::LastBackupUtc).TotalHours -ge 6)
    if ($needBackup) {
      try { Invoke-ArvaDbBackup } catch { Write-Output ("BACKUP " + $_.Exception.Message) }
    }
  } finally {
    [System.Threading.Monitor]::Exit([ArvaHostState]::MaintenanceGate)
  }
}
