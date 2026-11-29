# Load ArvaDb (arva-db.cs). On Linux/PS7, register a NativeLibrary resolver so
# PowerShell's Add-Type host does not break DllImport("sqlite3") via Path.Combine(null,...).
function Initialize-ArvaDbType {
  param([Parameter(Mandatory = $true)][string]$ProjectRoot)
  if ("ArvaDb" -as [type]) { return }

  $onUnix = $false
  try {
    if ($PSVersionTable.PSVersion.Major -ge 6 -and -not $IsWindows) { $onUnix = $true }
  } catch { }
  if (-not $onUnix) {
    $plat = [Environment]::OSVersion.Platform
    if ($plat -eq [PlatformID]::Unix -or [int]$plat -eq 4) { $onUnix = $true }
  }

  if ($onUnix -and -not ("ArvaSqliteLoader" -as [type])) {
    Add-Type -TypeDefinition @"
using System;
using System.Reflection;
using System.Runtime.InteropServices;
public static class ArvaSqliteLoader {
  public static void Register(Assembly asm) {
    NativeLibrary.SetDllImportResolver(asm, (name, assembly, path) => {
      if (name != "sqlite3") return IntPtr.Zero;
      string[] candidates = {
        "libsqlite3.so.0", "libsqlite3.so",
        "/usr/lib/x86_64-linux-gnu/libsqlite3.so.0",
        "/usr/lib/aarch64-linux-gnu/libsqlite3.so.0",
        "/lib/x86_64-linux-gnu/libsqlite3.so.0",
        "/lib/aarch64-linux-gnu/libsqlite3.so.0"
      };
      foreach (var c in candidates) {
        if (NativeLibrary.TryLoad(c, out var h)) return h;
      }
      return IntPtr.Zero;
    });
  }
}
"@
  }

  Add-Type -Path (Join-Path $ProjectRoot "arva-db.cs")
  if ($onUnix -and ("ArvaSqliteLoader" -as [type])) {
    [ArvaSqliteLoader]::Register([ArvaDb].Assembly)
  }
}
