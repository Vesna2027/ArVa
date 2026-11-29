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

    [DllImport("winsqlite3.dll", CallingConvention = CallingConvention.Cdecl)]
    static extern int sqlite3_open_v2(byte[] filename, out IntPtr handle, int flags, IntPtr vfs);

    [DllImport("winsqlite3.dll", CallingConvention = CallingConvention.Cdecl)]
    static extern int sqlite3_close(IntPtr handle);

    [DllImport("winsqlite3.dll", CallingConvention = CallingConvention.Cdecl)]
    static extern int sqlite3_exec(IntPtr handle, byte[] sql, IntPtr callback, IntPtr arg, out IntPtr err);

    [DllImport("winsqlite3.dll", CallingConvention = CallingConvention.Cdecl)]
    static extern void sqlite3_free(IntPtr ptr);

    [DllImport("winsqlite3.dll", CallingConvention = CallingConvention.Cdecl)]
    static extern int sqlite3_prepare_v2(IntPtr handle, byte[] sql, int nbytes, out IntPtr stmt, IntPtr tail);

    [DllImport("winsqlite3.dll", CallingConvention = CallingConvention.Cdecl)]
    static extern int sqlite3_bind_text(IntPtr stmt, int index, byte[] value, int nbytes, IntPtr destructor);

    [DllImport("winsqlite3.dll", CallingConvention = CallingConvention.Cdecl)]
    static extern int sqlite3_bind_int(IntPtr stmt, int index, int value);

    [DllImport("winsqlite3.dll", CallingConvention = CallingConvention.Cdecl)]
    static extern int sqlite3_step(IntPtr stmt);

    [DllImport("winsqlite3.dll", CallingConvention = CallingConvention.Cdecl)]
    static extern IntPtr sqlite3_column_text(IntPtr stmt, int column);

    [DllImport("winsqlite3.dll", CallingConvention = CallingConvention.Cdecl)]
    static extern int sqlite3_column_bytes(IntPtr stmt, int column);

    [DllImport("winsqlite3.dll", CallingConvention = CallingConvention.Cdecl)]
    static extern int sqlite3_finalize(IntPtr stmt);

    [DllImport("winsqlite3.dll", CallingConvention = CallingConvention.Cdecl)]
    static extern int sqlite3_reset(IntPtr stmt);

    [DllImport("winsqlite3.dll", CallingConvention = CallingConvention.Cdecl)]
    static extern int sqlite3_clear_bindings(IntPtr stmt);

    [DllImport("winsqlite3.dll", CallingConvention = CallingConvention.Cdecl)]
    static extern IntPtr sqlite3_errmsg(IntPtr handle);

    [DllImport("winsqlite3.dll", CallingConvention = CallingConvention.Cdecl)]
    static extern int sqlite3_busy_timeout(IntPtr handle, int ms);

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
        }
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
}
