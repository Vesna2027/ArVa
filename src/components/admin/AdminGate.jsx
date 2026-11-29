import { useEffect, useState } from "react";

export default function AdminGate({ onLogin, notice, resume = false }) {
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState(notice || "");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (notice) setStatus(notice);
  }, [notice]);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setStatus("Проверяю…");
    const result = await onLogin(password);
    // При успехе родитель скроет форму; при resume панель уже смонтирована.
    if (!result.ok) {
      setStatus(result.message || "Пароль не подошёл.");
      setBusy(false);
    }
  }

  return (
    <form className={"admin-gate" + (resume ? " admin-gate--resume" : "")} onSubmit={submit}>
      <p className="eyebrow">Админка</p>
      <h1>{resume ? "Снова войдите" : "Добавить украшение"}</h1>
      <p>
        {resume
          ? "Сессия закончилась. Введённые данные в форме сохранены — после входа можно продолжить."
          : "Это ваша страница. Пароль нужен, чтобы случайно не открыть её посетителю."}
      </p>
      <label>
        Пароль
        <input
          type="password"
          name="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>
      <button className="btn btn--primary" type="submit" disabled={busy}>Войти</button>
      <p className="admin-status">{status}</p>
    </form>
  );
}
