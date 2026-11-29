import { useCallback, useState } from "react";

const FLAG_KEY = "arva-admin";
const TOKEN_KEY = "arva-admin-token";

function readSession() {
  try {
    return sessionStorage.getItem(FLAG_KEY) === "1" && Boolean(sessionStorage.getItem(TOKEN_KEY));
  } catch {
    return false;
  }
}

export default function useAdminAuth() {
  const [loggedIn, setLoggedIn] = useState(readSession);
  const [notice, setNotice] = useState("");

  const login = useCallback(async (password) => {
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: String(password || "") })
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.token) {
        return { ok: false, message: payload.message || "Пароль не подошёл." };
      }
      try {
        sessionStorage.setItem(TOKEN_KEY, String(payload.token));
        sessionStorage.setItem(FLAG_KEY, "1");
      } catch {
        return { ok: false, message: "Не удалось сохранить сессию в браузере." };
      }
      setNotice("");
      setLoggedIn(true);
      return { ok: true };
    } catch {
      return { ok: false, message: "Не получилось связаться с сервером." };
    }
  }, []);

  const logout = useCallback((reason) => {
    try {
      sessionStorage.removeItem(FLAG_KEY);
      sessionStorage.removeItem(TOKEN_KEY);
    } catch { /* */ }
    setNotice(typeof reason === "string" ? reason : "");
    setLoggedIn(false);
  }, []);

  return { loggedIn, login, logout, notice };
}
