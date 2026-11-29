# Shared process state for multi-runspace HTTP workers.
if (-not ("ArvaHostState" -as [type])) {
  Add-Type -Language CSharp -TypeDefinition @"
using System;
using System.Collections.Concurrent;
public static class ArvaHostState {
  public static ConcurrentDictionary<string, DateTime> AdminTokens = new ConcurrentDictionary<string, DateTime>();
  public static ConcurrentQueue<DateTime> ChatHits = new ConcurrentQueue<DateTime>();
  public static ConcurrentQueue<DateTime> ChatDayHits = new ConcurrentQueue<DateTime>();
  public static ConcurrentDictionary<string, ConcurrentQueue<DateTime>> ChatIpHits = new ConcurrentDictionary<string, ConcurrentQueue<DateTime>>();
  public static ConcurrentDictionary<string, ConcurrentQueue<DateTime>> ChatIpDayHits = new ConcurrentDictionary<string, ConcurrentQueue<DateTime>>();
  public static ConcurrentQueue<DateTime> OrderHits = new ConcurrentQueue<DateTime>();
  public static ConcurrentDictionary<string, ConcurrentQueue<DateTime>> OrderPhoneHits = new ConcurrentDictionary<string, ConcurrentQueue<DateTime>>();
  public static ConcurrentDictionary<string, ConcurrentQueue<DateTime>> OrderIpHits = new ConcurrentDictionary<string, ConcurrentQueue<DateTime>>();
  public static ConcurrentQueue<DateTime> LoginHits = new ConcurrentQueue<DateTime>();
  public static ConcurrentDictionary<string, ConcurrentQueue<DateTime>> LoginIpHits = new ConcurrentDictionary<string, ConcurrentQueue<DateTime>>();
  public static string AdminPassword = "";
  public static DateTime LastOrderSweepUtc = DateTime.MinValue;
  public static DateTime LastBackupUtc = DateTime.MinValue;
  public static DateTime LastCheckpointUtc = DateTime.MinValue;
  // Serializes stock/order/catalog mutations across workers (read-check-write).
  public static readonly object WriteGate = new object();
  public static readonly object ChatRateGate = new object();
  public static readonly object OrderRateGate = new object();
  public static readonly object LoginRateGate = new object();
  public static readonly object MaintenanceGate = new object();
  // Cap concurrent OpenAI waits so catalog/admin keep workers free.
  public static readonly System.Threading.SemaphoreSlim ChatOpenAiGate = new System.Threading.SemaphoreSlim(4, 4);
  public static readonly object ChatCatalogGate = new object();
  public static readonly object ChatHmacGate = new object();
  public static string ChatCatalogCache = "";
  public static DateTime ChatCatalogCacheUtc = DateTime.MinValue;
}
"@
}

function Enter-ArvaWrite {
  [System.Threading.Monitor]::Enter([ArvaHostState]::WriteGate)
}

function Exit-ArvaWrite {
  [System.Threading.Monitor]::Exit([ArvaHostState]::WriteGate)
}
