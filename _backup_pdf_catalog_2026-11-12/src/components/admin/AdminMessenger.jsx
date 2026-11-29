import { useEffect, useState } from "react";
import {
  arvaNormalizePhone,
  arvaPersistHeaders,
  arvaReadJson,
  arvaReadSettings
} from "../../lib/catalog.js";
import { authLostMessage, isAuthError } from "./adminUtils.js";

export default function AdminMessenger({ onAuthLost }) {
  const [whatsapp, setWhatsapp] = useState("");
  const [telegram, setTelegram] = useState("");
  const [status, setStatus] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    arvaReadSettings()
      .then((settings) => {
        if (!alive) return;
        setWhatsapp(settings.whatsapp || "");
        setTelegram(settings.telegram || "");
        setLoaded(true);
        setStatus("");
      })
      .catch(() => {
        if (!alive) return;
        setLoaded(false);
        setStatus("Не удалось загрузить контакты. Обновите страницу, прежде чем сохранять.");
      });
    return () => {
      alive = false;
    };
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    if (!loaded) {
      setStatus("Сначала дождитесь загрузки контактов — иначе можно стереть номер.");
      return;
    }
    const phone = arvaNormalizePhone(whatsapp);
    const handle = String(telegram || "").trim().replace(/^@/, "");
    setBusy(true);
    setStatus("Сохраняю…");
    try {
      const saved = await arvaReadJson("/api/settings", {
        method: "PUT",
        headers: arvaPersistHeaders(),
        body: JSON.stringify({ whatsapp: phone, telegram: handle })
      });
      setWhatsapp(saved.whatsapp || "");
      setTelegram(saved.telegram || "");
      setStatus("Контакты сохранены. Клиент уйдёт в этот WhatsApp и Telegram.");
    } catch (error) {
      if (isAuthError(error)) {
        setStatus(authLostMessage());
        onAuthLost?.();
        return;
      }
      setStatus(error.message === "request" ? "Не получилось сохранить контакты." : error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="admin-window" aria-label="Контакты для заказов">
      <p className="admin-window__title">Контакты</p>
      <form className="admin-form admin-form--checkout" onSubmit={submit}>
        <p className="admin-orders__intro">Куда открывать чат, когда клиент оформляет заказ. Номер — с кодом страны, без плюса.</p>
        <label>
          WhatsApp
          <input
            type="tel"
            name="whatsapp"
            inputMode="tel"
            maxLength={16}
            placeholder="77001234567"
            autoComplete="off"
            value={whatsapp}
            disabled={!loaded}
            onChange={(event) => setWhatsapp(event.target.value)}
          />
        </label>
        <label>
          Telegram
          <input
            type="text"
            name="telegram"
            maxLength={32}
            placeholder="username без @"
            autoComplete="off"
            value={telegram}
            disabled={!loaded}
            onChange={(event) => setTelegram(event.target.value)}
          />
        </label>
        <div className="admin-form__actions">
          <button className="btn btn--primary" type="submit" disabled={!loaded || busy}>
            Сохранить контакты
          </button>
        </div>
        <p className="admin-status">{status}</p>
      </form>
    </section>
  );
}
