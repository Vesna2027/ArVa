using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;

public static class ArvaDb
{
    const int SqliteOpenReadWrite = 2;
    const int SqliteOpenCreate = 4;
    const int SqliteOpenFullMutex = 0x00010000;
    const int SqliteOk = 0;
    const int SqliteRow = 100;
    const int SqliteDone = 101;

    static readonly IntPtr Transient = new IntPtr(-1);
    static readonly object Gate = new object();
    static IntPtr db;

    // Windows: winsqlite3.dll; Linux (Docker/PS7): libsqlite3 via "sqlite3".
    static readonly bool IsWindows =
        Environment.OSVersion.Platform == PlatformID.Win32NT
        || (int)Environment.OSVersion.Platform == 2;

    [DllImport("winsqlite3.dll", EntryPoint = "sqlite3_open_v2", CallingConvention = CallingConvention.Cdecl)]
    static extern int win_sqlite3_open_v2(byte[] filename, out IntPtr handle, int flags, IntPtr vfs);
    [DllImport("sqlite3", EntryPoint = "sqlite3_open_v2", CallingConvention = CallingConvention.Cdecl)]
    static extern int nix_sqlite3_open_v2(byte[] filename, out IntPtr handle, int flags, IntPtr vfs);
    static int sqlite3_open_v2(byte[] filename, out IntPtr handle, int flags, IntPtr vfs)
    {
        return IsWindows
            ? win_sqlite3_open_v2(filename, out handle, flags, vfs)
            : nix_sqlite3_open_v2(filename, out handle, flags, vfs);
    }

    [DllImport("winsqlite3.dll", EntryPoint = "sqlite3_close", CallingConvention = CallingConvention.Cdecl)]
    static extern int win_sqlite3_close(IntPtr handle);
    [DllImport("sqlite3", EntryPoint = "sqlite3_close", CallingConvention = CallingConvention.Cdecl)]
    static extern int nix_sqlite3_close(IntPtr handle);
    static int sqlite3_close(IntPtr handle)
    {
        return IsWindows ? win_sqlite3_close(handle) : nix_sqlite3_close(handle);
    }

    [DllImport("winsqlite3.dll", EntryPoint = "sqlite3_exec", CallingConvention = CallingConvention.Cdecl)]
    static extern int win_sqlite3_exec(IntPtr handle, byte[] sql, IntPtr callback, IntPtr arg, out IntPtr err);
    [DllImport("sqlite3", EntryPoint = "sqlite3_exec", CallingConvention = CallingConvention.Cdecl)]
    static extern int nix_sqlite3_exec(IntPtr handle, byte[] sql, IntPtr callback, IntPtr arg, out IntPtr err);
    static int sqlite3_exec(IntPtr handle, byte[] sql, IntPtr callback, IntPtr arg, out IntPtr err)
    {
        return IsWindows
            ? win_sqlite3_exec(handle, sql, callback, arg, out err)
            : nix_sqlite3_exec(handle, sql, callback, arg, out err);
    }

    [DllImport("winsqlite3.dll", EntryPoint = "sqlite3_free", CallingConvention = CallingConvention.Cdecl)]
    static extern void win_sqlite3_free(IntPtr ptr);
    [DllImport("sqlite3", EntryPoint = "sqlite3_free", CallingConvention = CallingConvention.Cdecl)]
    static extern void nix_sqlite3_free(IntPtr ptr);
    static void sqlite3_free(IntPtr ptr)
    {
        if (IsWindows) win_sqlite3_free(ptr); else nix_sqlite3_free(ptr);
    }

    [DllImport("winsqlite3.dll", EntryPoint = "sqlite3_prepare_v2", CallingConvention = CallingConvention.Cdecl)]
    static extern int win_sqlite3_prepare_v2(IntPtr handle, byte[] sql, int nbytes, out IntPtr stmt, IntPtr tail);
    [DllImport("sqlite3", EntryPoint = "sqlite3_prepare_v2", CallingConvention = CallingConvention.Cdecl)]
    static extern int nix_sqlite3_prepare_v2(IntPtr handle, byte[] sql, int nbytes, out IntPtr stmt, IntPtr tail);
    static int sqlite3_prepare_v2(IntPtr handle, byte[] sql, int nbytes, out IntPtr stmt, IntPtr tail)
    {
        return IsWindows
            ? win_sqlite3_prepare_v2(handle, sql, nbytes, out stmt, tail)
            : nix_sqlite3_prepare_v2(handle, sql, nbytes, out stmt, tail);
    }

    [DllImport("winsqlite3.dll", EntryPoint = "sqlite3_bind_text", CallingConvention = CallingConvention.Cdecl)]
    static extern int win_sqlite3_bind_text(IntPtr stmt, int index, byte[] value, int nbytes, IntPtr destructor);
    [DllImport("sqlite3", EntryPoint = "sqlite3_bind_text", CallingConvention = CallingConvention.Cdecl)]
    static extern int nix_sqlite3_bind_text(IntPtr stmt, int index, byte[] value, int nbytes, IntPtr destructor);
    static int sqlite3_bind_text(IntPtr stmt, int index, byte[] value, int nbytes, IntPtr destructor)
    {
        return IsWindows
            ? win_sqlite3_bind_text(stmt, index, value, nbytes, destructor)
            : nix_sqlite3_bind_text(stmt, index, value, nbytes, destructor);
    }

    [DllImport("winsqlite3.dll", EntryPoint = "sqlite3_bind_int", CallingConvention = CallingConvention.Cdecl)]
    static extern int win_sqlite3_bind_int(IntPtr stmt, int index, int value);
    [DllImport("sqlite3", EntryPoint = "sqlite3_bind_int", CallingConvention = CallingConvention.Cdecl)]
    static extern int nix_sqlite3_bind_int(IntPtr stmt, int index, int value);
    static int sqlite3_bind_int(IntPtr stmt, int index, int value)
    {
        return IsWindows ? win_sqlite3_bind_int(stmt, index, value) : nix_sqlite3_bind_int(stmt, index, value);
    }

    [DllImport("winsqlite3.dll", EntryPoint = "sqlite3_step", CallingConvention = CallingConvention.Cdecl)]
    static extern int win_sqlite3_step(IntPtr stmt);
    [DllImport("sqlite3", EntryPoint = "sqlite3_step", CallingConvention = CallingConvention.Cdecl)]
    static extern int nix_sqlite3_step(IntPtr stmt);
    static int sqlite3_step(IntPtr stmt)
    {
        return IsWindows ? win_sqlite3_step(stmt) : nix_sqlite3_step(stmt);
    }

    [DllImport("winsqlite3.dll", EntryPoint = "sqlite3_column_text", CallingConvention = CallingConvention.Cdecl)]
    static extern IntPtr win_sqlite3_column_text(IntPtr stmt, int column);
    [DllImport("sqlite3", EntryPoint = "sqlite3_column_text", CallingConvention = CallingConvention.Cdecl)]
    static extern IntPtr nix_sqlite3_column_text(IntPtr stmt, int column);
    static IntPtr sqlite3_column_text(IntPtr stmt, int column)
    {
        return IsWindows ? win_sqlite3_column_text(stmt, column) : nix_sqlite3_column_text(stmt, column);
    }

    [DllImport("winsqlite3.dll", EntryPoint = "sqlite3_column_bytes", CallingConvention = CallingConvention.Cdecl)]
    static extern int win_sqlite3_column_bytes(IntPtr stmt, int column);
    [DllImport("sqlite3", EntryPoint = "sqlite3_column_bytes", CallingConvention = CallingConvention.Cdecl)]
    static extern int nix_sqlite3_column_bytes(IntPtr stmt, int column);
    static int sqlite3_column_bytes(IntPtr stmt, int column)
    {
        return IsWindows ? win_sqlite3_column_bytes(stmt, column) : nix_sqlite3_column_bytes(stmt, column);
    }

    [DllImport("winsqlite3.dll", EntryPoint = "sqlite3_column_int", CallingConvention = CallingConvention.Cdecl)]
    static extern int win_sqlite3_column_int(IntPtr stmt, int column);
    [DllImport("sqlite3", EntryPoint = "sqlite3_column_int", CallingConvention = CallingConvention.Cdecl)]
    static extern int nix_sqlite3_column_int(IntPtr stmt, int column);
    static int sqlite3_column_int(IntPtr stmt, int column)
    {
        return IsWindows ? win_sqlite3_column_int(stmt, column) : nix_sqlite3_column_int(stmt, column);
    }

    [DllImport("winsqlite3.dll", EntryPoint = "sqlite3_finalize", CallingConvention = CallingConvention.Cdecl)]
    static extern int win_sqlite3_finalize(IntPtr stmt);
    [DllImport("sqlite3", EntryPoint = "sqlite3_finalize", CallingConvention = CallingConvention.Cdecl)]
    static extern int nix_sqlite3_finalize(IntPtr stmt);
    static int sqlite3_finalize(IntPtr stmt)
    {
        return IsWindows ? win_sqlite3_finalize(stmt) : nix_sqlite3_finalize(stmt);
    }

    [DllImport("winsqlite3.dll", EntryPoint = "sqlite3_reset", CallingConvention = CallingConvention.Cdecl)]
    static extern int win_sqlite3_reset(IntPtr stmt);
    [DllImport("sqlite3", EntryPoint = "sqlite3_reset", CallingConvention = CallingConvention.Cdecl)]
    static extern int nix_sqlite3_reset(IntPtr stmt);
    static int sqlite3_reset(IntPtr stmt)
    {
        return IsWindows ? win_sqlite3_reset(stmt) : nix_sqlite3_reset(stmt);
    }

    [DllImport("winsqlite3.dll", EntryPoint = "sqlite3_clear_bindings", CallingConvention = CallingConvention.Cdecl)]
    static extern int win_sqlite3_clear_bindings(IntPtr stmt);
    [DllImport("sqlite3", EntryPoint = "sqlite3_clear_bindings", CallingConvention = CallingConvention.Cdecl)]
    static extern int nix_sqlite3_clear_bindings(IntPtr stmt);
    static int sqlite3_clear_bindings(IntPtr stmt)
    {
        return IsWindows ? win_sqlite3_clear_bindings(stmt) : nix_sqlite3_clear_bindings(stmt);
    }

    [DllImport("winsqlite3.dll", EntryPoint = "sqlite3_errmsg", CallingConvention = CallingConvention.Cdecl)]
    static extern IntPtr win_sqlite3_errmsg(IntPtr handle);
    [DllImport("sqlite3", EntryPoint = "sqlite3_errmsg", CallingConvention = CallingConvention.Cdecl)]
    static extern IntPtr nix_sqlite3_errmsg(IntPtr handle);
    static IntPtr sqlite3_errmsg(IntPtr handle)
    {
        return IsWindows ? win_sqlite3_errmsg(handle) : nix_sqlite3_errmsg(handle);
    }

    [DllImport("winsqlite3.dll", EntryPoint = "sqlite3_busy_timeout", CallingConvention = CallingConvention.Cdecl)]
    static extern int win_sqlite3_busy_timeout(IntPtr handle, int ms);
    [DllImport("sqlite3", EntryPoint = "sqlite3_busy_timeout", CallingConvention = CallingConvention.Cdecl)]
    static extern int nix_sqlite3_busy_timeout(IntPtr handle, int ms);
    static int sqlite3_busy_timeout(IntPtr handle, int ms)
    {
        return IsWindows ? win_sqlite3_busy_timeout(handle, ms) : nix_sqlite3_busy_timeout(handle, ms);
    }


    static byte[] Utf8(string text)
    {
        return Encoding.UTF8.GetBytes(text ?? "");
    }

    static byte[] Utf8Z(string text)
    {
        byte[] body = Utf8(text);
        byte[] z = new byte[body.Length + 1];
        Buffer.BlockCopy(body, 0, z, 0, body.Length);
        return z;
    }

    static string ReadPtr(IntPtr ptr, int count)
    {
        if (ptr == IntPtr.Zero || count <= 0) return "";
        byte[] buf = new byte[count];
        Marshal.Copy(ptr, buf, 0, count);
        return Encoding.UTF8.GetString(buf);
    }

    static string LastError()
    {
        IntPtr ptr = sqlite3_errmsg(db);
        if (ptr == IntPtr.Zero) return "";
        int count = 0;
        while (Marshal.ReadByte(ptr, count) != 0) count++;
        return ReadPtr(ptr, count);
    }

    static void Check(int code, string action)
    {
        if (code == SqliteOk || code == SqliteRow || code == SqliteDone) return;
        throw new InvalidOperationException(action + ": " + LastError() + " (" + code + ")");
    }

    static void Exec(string sql)
    {
        IntPtr err;
        int code = sqlite3_exec(db, Utf8Z(sql), IntPtr.Zero, IntPtr.Zero, out err);
        if (code == SqliteOk) return;
        string message = LastError();
        if (err != IntPtr.Zero)
        {
            int count = 0;
            while (Marshal.ReadByte(err, count) != 0) count++;
            message = ReadPtr(err, count);
            sqlite3_free(err);
        }
        throw new InvalidOperationException(message);
    }

    static void BindText(IntPtr stmt, int index, string value)
    {
        byte[] bytes = Utf8(value ?? "");
        Check(sqlite3_bind_text(stmt, index, bytes, bytes.Length, Transient), "bind");
    }

    public static void Open(string path)
    {
        lock (Gate)
        {
            if (db != IntPtr.Zero) return;
            IntPtr handle;
            int flags = SqliteOpenReadWrite | SqliteOpenCreate | SqliteOpenFullMutex;
            int code = sqlite3_open_v2(Utf8Z(path), out handle, flags, IntPtr.Zero);
            db = handle;
            Check(code, "open");
            sqlite3_busy_timeout(db, 5000);
            Exec("PRAGMA journal_mode=WAL;");
            Exec("PRAGMA synchronous=NORMAL;");
            Exec("CREATE TABLE IF NOT EXISTS products (id TEXT PRIMARY KEY, position INTEGER NOT NULL, json TEXT NOT NULL);");
            Exec("CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);");
            Exec("CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, created TEXT NOT NULL, json TEXT NOT NULL);");
            Exec("CREATE TABLE IF NOT EXISTS clients (phone TEXT PRIMARY KEY, created TEXT NOT NULL, json TEXT NOT NULL);");
            Exec("CREATE TABLE IF NOT EXISTS rate_hits (bucket TEXT NOT NULL, ts TEXT NOT NULL);");
            Exec("CREATE INDEX IF NOT EXISTS idx_rate_hits_bucket_ts ON rate_hits(bucket, ts);");
            Exec("CREATE TABLE IF NOT EXISTS chat_log (id TEXT PRIMARY KEY, created TEXT NOT NULL, ip TEXT, user_text TEXT, reply_text TEXT, model TEXT, status TEXT, json TEXT);");
            Exec("CREATE INDEX IF NOT EXISTS idx_chat_log_created ON chat_log(created);");
        }
    }

    static int CountRateHitsUnlocked(string bucket, string cutoffIso)
    {
        IntPtr stmt;
        Check(sqlite3_prepare_v2(db, Utf8Z("SELECT COUNT(*) FROM rate_hits WHERE bucket = ?1 AND ts >= ?2;"), -1, out stmt, IntPtr.Zero), "prepare");
        try
        {
            BindText(stmt, 1, bucket);
            BindText(stmt, 2, cutoffIso);
            if (sqlite3_step(stmt) != SqliteRow) return 0;
            return sqlite3_column_int(stmt, 0);
        }
        finally
        {
            sqlite3_finalize(stmt);
        }
    }

    static void InsertRateHitUnlocked(string bucket, string tsIso)
    {
        IntPtr stmt;
        Check(sqlite3_prepare_v2(db, Utf8Z("INSERT INTO rate_hits (bucket, ts) VALUES (?1, ?2);"), -1, out stmt, IntPtr.Zero), "prepare");
        try
        {
            BindText(stmt, 1, bucket);
            BindText(stmt, 2, tsIso);
            int step = sqlite3_step(stmt);
            if (step != SqliteDone) Check(step, "rate");
        }
        finally
        {
            sqlite3_finalize(stmt);
        }
    }

    static void PruneRateHitsUnlocked()
    {
        string cutoff = DateTime.UtcNow.AddDays(-2).ToString("o");
        IntPtr stmt;
        Check(sqlite3_prepare_v2(db, Utf8Z("DELETE FROM rate_hits WHERE ts < ?1;"), -1, out stmt, IntPtr.Zero), "prepare");
        try
        {
            BindText(stmt, 1, cutoff);
            int step = sqlite3_step(stmt);
            if (step != SqliteDone) Check(step, "prune-rate");
        }
        finally
        {
            sqlite3_finalize(stmt);
        }
    }

    /// <summary>Returns empty string if allowed; "rate" or "day" if denied. Persists across process restarts.</summary>
    public static string TryChatQuota(string ip)
    {
        if (string.IsNullOrEmpty(ip)) ip = "unknown";
        lock (Gate)
        {
            PruneRateHitsUnlocked();
            DateTime now = DateTime.UtcNow;
            string nowIso = now.ToString("o");
            string minCut = now.AddSeconds(-60).ToString("o");
            string dayCut = now.AddSeconds(-86400).ToString("o");
            string ipMin = "chat:i:m:" + ip;
            string ipDay = "chat:i:d:" + ip;

            if (CountRateHitsUnlocked("chat:g:m", minCut) >= 30) return "rate";
            if (CountRateHitsUnlocked(ipMin, minCut) >= 8) return "rate";
            if (CountRateHitsUnlocked("chat:g:d", dayCut) >= 400) return "day";
            if (CountRateHitsUnlocked(ipDay, dayCut) >= 80) return "day";

            InsertRateHitUnlocked("chat:g:m", nowIso);
            InsertRateHitUnlocked("chat:g:d", nowIso);
            InsertRateHitUnlocked(ipMin, nowIso);
            InsertRateHitUnlocked(ipDay, nowIso);
            return "";
        }
    }

    /// <summary>Session mint limiter. Returns false when denied.</summary>
    public static bool TryChatSessionQuota(string ip)
    {
        if (string.IsNullOrEmpty(ip)) ip = "unknown";
        lock (Gate)
        {
            PruneRateHitsUnlocked();
            DateTime now = DateTime.UtcNow;
            string nowIso = now.ToString("o");
            string minCut = now.AddSeconds(-60).ToString("o");
            string bucket = "chat:s:m:" + ip;
            if (CountRateHitsUnlocked(bucket, minCut) >= 20) return false;
            InsertRateHitUnlocked(bucket, nowIso);
            return true;
        }
    }

    public static void InsertChatLog(string id, string created, string ip, string userText, string replyText, string model, string status, string json)
    {
        if (string.IsNullOrEmpty(id)) throw new ArgumentException("id");
        lock (Gate)
        {
            IntPtr stmt;
            Check(sqlite3_prepare_v2(db, Utf8Z("INSERT INTO chat_log (id, created, ip, user_text, reply_text, model, status, json) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8);"), -1, out stmt, IntPtr.Zero), "prepare");
            try
            {
                BindText(stmt, 1, id);
                BindText(stmt, 2, created ?? DateTime.UtcNow.ToString("o"));
                BindText(stmt, 3, ip ?? "");
                BindText(stmt, 4, userText ?? "");
                BindText(stmt, 5, replyText ?? "");
                BindText(stmt, 6, model ?? "");
                BindText(stmt, 7, status ?? "");
                BindText(stmt, 8, string.IsNullOrEmpty(json) ? "{}" : json);
                int step = sqlite3_step(stmt);
                if (step != SqliteDone) Check(step, "chat-log");
            }
            finally
            {
                sqlite3_finalize(stmt);
            }
            // Keep the newest ~200 rows (SQLite-safe form) — less PII retained.
            Exec("DELETE FROM chat_log WHERE id IN (SELECT id FROM chat_log ORDER BY created DESC LIMIT -1 OFFSET 200);");
        }
    }

    public static string ReadChatLogsJson(int limit)
    {
        if (limit < 1) limit = 50;
        if (limit > 200) limit = 200;
        lock (Gate)
        {
            List<string> rows = new List<string>();
            IntPtr stmt;
            Check(sqlite3_prepare_v2(db, Utf8Z("SELECT id, created, ip, user_text, reply_text, model, status, json FROM chat_log ORDER BY created DESC LIMIT ?1;"), -1, out stmt, IntPtr.Zero), "prepare");
            try
            {
                Check(sqlite3_bind_int(stmt, 1, limit), "bind");
                while (sqlite3_step(stmt) == SqliteRow)
                {
                    string id = ReadPtr(sqlite3_column_text(stmt, 0), sqlite3_column_bytes(stmt, 0));
                    string created = ReadPtr(sqlite3_column_text(stmt, 1), sqlite3_column_bytes(stmt, 1));
                    string ip = ReadPtr(sqlite3_column_text(stmt, 2), sqlite3_column_bytes(stmt, 2));
                    string userText = ReadPtr(sqlite3_column_text(stmt, 3), sqlite3_column_bytes(stmt, 3));
                    string replyText = ReadPtr(sqlite3_column_text(stmt, 4), sqlite3_column_bytes(stmt, 4));
                    string model = ReadPtr(sqlite3_column_text(stmt, 5), sqlite3_column_bytes(stmt, 5));
                    string status = ReadPtr(sqlite3_column_text(stmt, 6), sqlite3_column_bytes(stmt, 6));
                    string json = ReadPtr(sqlite3_column_text(stmt, 7), sqlite3_column_bytes(stmt, 7));
                    // Escape via minimal JSON object built with System.Text would be nicer; keep safe by using serializer-free escaping.
                    rows.Add(
                        "{\"id\":" + JsonString(id) +
                        ",\"created\":" + JsonString(created) +
                        ",\"ip\":" + JsonString(ip) +
                        ",\"userText\":" + JsonString(userText) +
                        ",\"replyText\":" + JsonString(replyText) +
                        ",\"model\":" + JsonString(model) +
                        ",\"status\":" + JsonString(status) +
                        ",\"meta\":" + (string.IsNullOrEmpty(json) ? "{}" : json) +
                        "}");
                }
            }
            finally
            {
                sqlite3_finalize(stmt);
            }
            return "{\"logs\":[" + string.Join(",", rows.ToArray()) + "]}";
        }
    }

    static string JsonString(string value)
    {
        if (value == null) value = "";
        StringBuilder sb = new StringBuilder(value.Length + 2);
        sb.Append('"');
        foreach (char ch in value)
        {
            if (ch == '\\' || ch == '"') { sb.Append('\\'); sb.Append(ch); }
            else if (ch == '\n') sb.Append("\\n");
            else if (ch == '\r') sb.Append("\\r");
            else if (ch == '\t') sb.Append("\\t");
            else if (ch < 32) sb.AppendFormat("\\u{0:x4}", (int)ch);
            else sb.Append(ch);
        }
        sb.Append('"');
        return sb.ToString();
    }

    public static string ReadCatalogJson()
    {
        lock (Gate)
        {
            List<string> rows = new List<string>();
            IntPtr stmt;
            Check(sqlite3_prepare_v2(db, Utf8Z("SELECT json FROM products ORDER BY position ASC;"), -1, out stmt, IntPtr.Zero), "prepare");
            try
            {
                while (sqlite3_step(stmt) == SqliteRow)
                {
                    rows.Add(ReadPtr(sqlite3_column_text(stmt, 0), sqlite3_column_bytes(stmt, 0)));
                }
            }
            finally
            {
                sqlite3_finalize(stmt);
            }
            string sku = GetMetaUnlocked("sku");
            if (string.IsNullOrEmpty(sku)) sku = "{}";
            return "{\"products\":[" + string.Join(",", rows.ToArray()) + "],\"sku\":" + sku + "}";
        }
    }

    static string GetMetaUnlocked(string key)
    {
        IntPtr stmt;
        Check(sqlite3_prepare_v2(db, Utf8Z("SELECT value FROM meta WHERE key = ?1;"), -1, out stmt, IntPtr.Zero), "prepare");
        try
        {
            BindText(stmt, 1, key);
            if (sqlite3_step(stmt) != SqliteRow) return "";
            return ReadPtr(sqlite3_column_text(stmt, 0), sqlite3_column_bytes(stmt, 0));
        }
        finally
        {
            sqlite3_finalize(stmt);
        }
    }

    public static void ReplaceCatalog(string[] ids, string[] jsons, string skuJson)
    {
        if (ids == null) ids = new string[0];
        if (jsons == null) jsons = new string[0];
        if (ids.Length != jsons.Length) throw new ArgumentException("products");
        lock (Gate)
        {
            Exec("BEGIN IMMEDIATE;");
            try
            {
                Exec("DELETE FROM products;");
                IntPtr stmt;
                Check(sqlite3_prepare_v2(db, Utf8Z("INSERT INTO products (id, position, json) VALUES (?1, ?2, ?3);"), -1, out stmt, IntPtr.Zero), "prepare");
                try
                {
                    for (int i = 0; i < ids.Length; i++)
                    {
                        sqlite3_reset(stmt);
                        sqlite3_clear_bindings(stmt);
                        BindText(stmt, 1, ids[i]);
                        Check(sqlite3_bind_int(stmt, 2, i), "bind");
                        BindText(stmt, 3, jsons[i]);
                        int step = sqlite3_step(stmt);
                        if (step != SqliteDone) Check(step, "insert");
                    }
                }
                finally
                {
                    sqlite3_finalize(stmt);
                }
                IntPtr meta;
                Check(sqlite3_prepare_v2(db, Utf8Z("INSERT INTO meta (key, value) VALUES ('sku', ?1) ON CONFLICT(key) DO UPDATE SET value = excluded.value;"), -1, out meta, IntPtr.Zero), "prepare");
                try
                {
                    BindText(meta, 1, string.IsNullOrEmpty(skuJson) ? "{}" : skuJson);
                    int step = sqlite3_step(meta);
                    if (step != SqliteDone) Check(step, "sku");
                }
                finally
                {
                    sqlite3_finalize(meta);
                }
                Exec("COMMIT;");
            }
            catch
            {
                try { Exec("ROLLBACK;"); } catch { }
                throw;
            }
        }
    }

    public static string GetMeta(string key)
    {
        lock (Gate)
        {
            return GetMetaUnlocked(key);
        }
    }

    public static void SetMeta(string key, string value)
    {
        lock (Gate)
        {
            SetMetaUnlocked(key, value);
        }
    }

    static void SetMetaUnlocked(string key, string value)
    {
        IntPtr stmt;
        Check(sqlite3_prepare_v2(db, Utf8Z("INSERT INTO meta (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value;"), -1, out stmt, IntPtr.Zero), "prepare");
        try
        {
            BindText(stmt, 1, key);
            BindText(stmt, 2, value ?? "");
            int step = sqlite3_step(stmt);
            if (step != SqliteDone) Check(step, "meta");
        }
        finally
        {
            sqlite3_finalize(stmt);
        }
    }

    public static void InsertOrder(string id, string created, string json)
    {
        lock (Gate)
        {
            IntPtr stmt;
            Check(sqlite3_prepare_v2(db, Utf8Z("INSERT INTO orders (id, created, json) VALUES (?1, ?2, ?3);"), -1, out stmt, IntPtr.Zero), "prepare");
            try
            {
                BindText(stmt, 1, id);
                BindText(stmt, 2, created);
                BindText(stmt, 3, json ?? "{}");
                int step = sqlite3_step(stmt);
                if (step != SqliteDone) Check(step, "order");
            }
            finally
            {
                sqlite3_finalize(stmt);
            }
        }
    }

    public static string ReadOrdersJson()
    {
        lock (Gate)
        {
            List<string> rows = new List<string>();
            IntPtr stmt;
            Check(sqlite3_prepare_v2(db, Utf8Z("SELECT json FROM orders ORDER BY created DESC;"), -1, out stmt, IntPtr.Zero), "prepare");
            try
            {
                while (sqlite3_step(stmt) == SqliteRow)
                {
                    rows.Add(ReadPtr(sqlite3_column_text(stmt, 0), sqlite3_column_bytes(stmt, 0)));
                }
            }
            finally
            {
                sqlite3_finalize(stmt);
            }
            return "{\"orders\":[" + string.Join(",", rows.ToArray()) + "]}";
        }
    }

    public static string ReadProductJson(string id)
    {
        lock (Gate)
        {
            IntPtr stmt;
            Check(sqlite3_prepare_v2(db, Utf8Z("SELECT json FROM products WHERE id = ?1;"), -1, out stmt, IntPtr.Zero), "prepare");
            try
            {
                BindText(stmt, 1, id ?? "");
                if (sqlite3_step(stmt) != SqliteRow) return "";
                return ReadPtr(sqlite3_column_text(stmt, 0), sqlite3_column_bytes(stmt, 0));
            }
            finally
            {
                sqlite3_finalize(stmt);
            }
        }
    }

    public static bool UpdateProductJson(string id, string json)
    {
        lock (Gate)
        {
            return UpdateProductJsonUnlocked(id, json);
        }
    }

    static bool UpdateProductJsonUnlocked(string id, string json)
    {
        IntPtr find;
        Check(sqlite3_prepare_v2(db, Utf8Z("SELECT 1 FROM products WHERE id = ?1;"), -1, out find, IntPtr.Zero), "prepare");
        try
        {
            BindText(find, 1, id ?? "");
            if (sqlite3_step(find) != SqliteRow) return false;
        }
        finally
        {
            sqlite3_finalize(find);
        }
        IntPtr stmt;
        Check(sqlite3_prepare_v2(db, Utf8Z("UPDATE products SET json = ?1 WHERE id = ?2;"), -1, out stmt, IntPtr.Zero), "prepare");
        try
        {
            BindText(stmt, 1, json ?? "{}");
            BindText(stmt, 2, id ?? "");
            int step = sqlite3_step(stmt);
            if (step != SqliteDone) Check(step, "product-update");
        }
        finally
        {
            sqlite3_finalize(stmt);
        }
        return true;
    }

    public static void UpsertProduct(string id, string json, string skuJson)
    {
        if (string.IsNullOrWhiteSpace(id)) throw new ArgumentException("id");
        lock (Gate)
        {
            Exec("BEGIN IMMEDIATE;");
            try
            {
                IntPtr find;
                int position = 0;
                bool exists = false;
                Check(sqlite3_prepare_v2(db, Utf8Z("SELECT position FROM products WHERE id = ?1;"), -1, out find, IntPtr.Zero), "prepare");
                try
                {
                    BindText(find, 1, id);
                    if (sqlite3_step(find) == SqliteRow)
                    {
                        exists = true;
                    }
                }
                finally
                {
                    sqlite3_finalize(find);
                }
                if (exists)
                {
                    if (!UpdateProductJsonUnlocked(id, json)) throw new InvalidOperationException("product-update");
                }
                else
                {
                    IntPtr pstmt;
                    Check(sqlite3_prepare_v2(db, Utf8Z("SELECT COALESCE(MIN(position), 0) FROM products;"), -1, out pstmt, IntPtr.Zero), "prepare");
                    try
                    {
                        position = 0;
                        if (sqlite3_step(pstmt) == SqliteRow)
                        {
                            position = sqlite3_column_int(pstmt, 0) - 1;
                        }
                    }
                    finally
                    {
                        sqlite3_finalize(pstmt);
                    }
                    IntPtr insert;
                    Check(sqlite3_prepare_v2(db, Utf8Z("INSERT INTO products (id, position, json) VALUES (?1, ?2, ?3);"), -1, out insert, IntPtr.Zero), "prepare");
                    try
                    {
                        BindText(insert, 1, id);
                        Check(sqlite3_bind_int(insert, 2, position), "bind");
                        BindText(insert, 3, json ?? "{}");
                        int step = sqlite3_step(insert);
                        if (step != SqliteDone) Check(step, "product-insert");
                    }
                    finally
                    {
                        sqlite3_finalize(insert);
                    }
                }
                if (!string.IsNullOrEmpty(skuJson))
                {
                    SetMetaUnlocked("sku", skuJson);
                }
                Exec("COMMIT;");
            }
            catch
            {
                try { Exec("ROLLBACK;"); } catch { }
                throw;
            }
        }
    }

    public static bool DeleteProduct(string id)
    {
        if (string.IsNullOrWhiteSpace(id)) return false;
        lock (Gate)
        {
            IntPtr stmt;
            Check(sqlite3_prepare_v2(db, Utf8Z("DELETE FROM products WHERE id = ?1;"), -1, out stmt, IntPtr.Zero), "prepare");
            try
            {
                BindText(stmt, 1, id);
                int step = sqlite3_step(stmt);
                if (step != SqliteDone) Check(step, "product-delete");
            }
            finally
            {
                sqlite3_finalize(stmt);
            }
            return true;
        }
    }

    public static void InsertOrderWithProductUpdates(string id, string created, string orderJson, string[] productIds, string[] productJsons)
    {
        InsertOrderWithProductUpdates(id, created, orderJson, productIds, productJsons, null, null);
    }

    // Заказ, остатки и meta (idem / order_seq) — одна транзакция: повтор после сбоя не дублирует списание.
    public static void InsertOrderWithProductUpdates(string id, string created, string orderJson, string[] productIds, string[] productJsons, string[] metaKeys, string[] metaValues)
    {
        if (productIds == null) productIds = new string[0];
        if (productJsons == null) productJsons = new string[0];
        if (productIds.Length != productJsons.Length) throw new ArgumentException("products");
        if (metaKeys == null) metaKeys = new string[0];
        if (metaValues == null) metaValues = new string[0];
        if (metaKeys.Length != metaValues.Length) throw new ArgumentException("meta");
        lock (Gate)
        {
            Exec("BEGIN IMMEDIATE;");
            try
            {
                IntPtr stmt;
                Check(sqlite3_prepare_v2(db, Utf8Z("INSERT INTO orders (id, created, json) VALUES (?1, ?2, ?3);"), -1, out stmt, IntPtr.Zero), "prepare");
                try
                {
                    BindText(stmt, 1, id);
                    BindText(stmt, 2, created);
                    BindText(stmt, 3, orderJson ?? "{}");
                    int step = sqlite3_step(stmt);
                    if (step != SqliteDone) Check(step, "order");
                }
                finally
                {
                    sqlite3_finalize(stmt);
                }
                for (int i = 0; i < productIds.Length; i++)
                {
                    if (!UpdateProductJsonUnlocked(productIds[i], productJsons[i]))
                        throw new InvalidOperationException("stock");
                }
                for (int i = 0; i < metaKeys.Length; i++)
                {
                    string key = metaKeys[i];
                    if (string.IsNullOrEmpty(key)) continue;
                    SetMetaUnlocked(key, metaValues[i]);
                }
                Exec("COMMIT;");
            }
            catch
            {
                try { Exec("ROLLBACK;"); } catch { }
                throw;
            }
        }
    }

    public static bool UpdateOrderWithProductUpdates(string id, string orderJson, string[] productIds, string[] productJsons)
    {
        if (productIds == null) productIds = new string[0];
        if (productJsons == null) productJsons = new string[0];
        if (productIds.Length != productJsons.Length) throw new ArgumentException("products");
        lock (Gate)
        {
            Exec("BEGIN IMMEDIATE;");
            try
            {
                if (string.IsNullOrEmpty(ReadOrderUnlocked(id)))
                {
                    Exec("ROLLBACK;");
                    return false;
                }
                IntPtr stmt;
                Check(sqlite3_prepare_v2(db, Utf8Z("UPDATE orders SET json = ?1 WHERE id = ?2;"), -1, out stmt, IntPtr.Zero), "prepare");
                try
                {
                    BindText(stmt, 1, orderJson ?? "{}");
                    BindText(stmt, 2, id);
                    int step = sqlite3_step(stmt);
                    if (step != SqliteDone) Check(step, "order-update");
                }
                finally
                {
                    sqlite3_finalize(stmt);
                }
                for (int i = 0; i < productIds.Length; i++)
                {
                    if (!UpdateProductJsonUnlocked(productIds[i], productJsons[i]))
                        throw new InvalidOperationException("stock");
                }
                Exec("COMMIT;");
                return true;
            }
            catch
            {
                try { Exec("ROLLBACK;"); } catch { }
                throw;
            }
        }
    }

    public static string ReadOrderJson(string id)
    {
        lock (Gate)
        {
            return ReadOrderUnlocked(id);
        }
    }

    static string ReadOrderUnlocked(string id)
    {
        IntPtr stmt;
        Check(sqlite3_prepare_v2(db, Utf8Z("SELECT json FROM orders WHERE id = ?1;"), -1, out stmt, IntPtr.Zero), "prepare");
        try
        {
            BindText(stmt, 1, id);
            if (sqlite3_step(stmt) != SqliteRow) return "";
            return ReadPtr(sqlite3_column_text(stmt, 0), sqlite3_column_bytes(stmt, 0));
        }
        finally
        {
            sqlite3_finalize(stmt);
        }
    }

    public static bool UpdateOrderJson(string id, string json)
    {
        lock (Gate)
        {
            if (string.IsNullOrEmpty(ReadOrderUnlocked(id))) return false;
            IntPtr stmt;
            Check(sqlite3_prepare_v2(db, Utf8Z("UPDATE orders SET json = ?1 WHERE id = ?2;"), -1, out stmt, IntPtr.Zero), "prepare");
            try
            {
                BindText(stmt, 1, json ?? "{}");
                BindText(stmt, 2, id);
                int step = sqlite3_step(stmt);
                if (step != SqliteDone) Check(step, "order-update");
            }
            finally
            {
                sqlite3_finalize(stmt);
            }
            return true;
        }
    }

    public static string ReadClientJson(string phone)
    {
        lock (Gate)
        {
            IntPtr stmt;
            Check(sqlite3_prepare_v2(db, Utf8Z("SELECT json FROM clients WHERE phone = ?1;"), -1, out stmt, IntPtr.Zero), "prepare");
            try
            {
                BindText(stmt, 1, phone ?? "");
                if (sqlite3_step(stmt) != SqliteRow) return "";
                return ReadPtr(sqlite3_column_text(stmt, 0), sqlite3_column_bytes(stmt, 0));
            }
            finally
            {
                sqlite3_finalize(stmt);
            }
        }
    }

    public static void UpsertClient(string phone, string created, string json)
    {
        lock (Gate)
        {
            IntPtr stmt;
            Check(sqlite3_prepare_v2(db, Utf8Z("INSERT INTO clients (phone, created, json) VALUES (?1, ?2, ?3) ON CONFLICT(phone) DO UPDATE SET json = excluded.json;"), -1, out stmt, IntPtr.Zero), "prepare");
            try
            {
                BindText(stmt, 1, phone ?? "");
                BindText(stmt, 2, created ?? "");
                BindText(stmt, 3, json ?? "{}");
                int step = sqlite3_step(stmt);
                if (step != SqliteDone) Check(step, "client");
            }
            finally
            {
                sqlite3_finalize(stmt);
            }
        }
    }

    public static string ReadClientsJson()
    {
        lock (Gate)
        {
            List<string> rows = new List<string>();
            IntPtr stmt;
            Check(sqlite3_prepare_v2(db, Utf8Z("SELECT json FROM clients ORDER BY created DESC;"), -1, out stmt, IntPtr.Zero), "prepare");
            try
            {
                while (sqlite3_step(stmt) == SqliteRow)
                {
                    rows.Add(ReadPtr(sqlite3_column_text(stmt, 0), sqlite3_column_bytes(stmt, 0)));
                }
            }
            finally
            {
                sqlite3_finalize(stmt);
            }
            return "{\"clients\":[" + string.Join(",", rows.ToArray()) + "]}";
        }
    }

    // Flush WAL into the main db file so a plain copy of arva.db is complete.
    public static void CheckpointWal()
    {
        lock (Gate)
        {
            if (db == IntPtr.Zero) return;
            Exec("PRAGMA wal_checkpoint(TRUNCATE);");
        }
    }

    // Consistent snapshot via VACUUM INTO (SQLite 3.27+ / winsqlite3 on modern Windows).
    public static void BackupTo(string path)
    {
        if (string.IsNullOrEmpty(path)) throw new ArgumentException("path");
        lock (Gate)
        {
            if (db == IntPtr.Zero) throw new InvalidOperationException("closed");
            string escaped = path.Replace("'", "''");
            Exec("VACUUM INTO '" + escaped + "';");
        }
    }
}
