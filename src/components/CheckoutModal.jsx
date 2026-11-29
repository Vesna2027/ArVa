import { useEffect, useRef, useState } from "react";
import { useCart } from "../context/CartContext.jsx";
import { useUi } from "../context/UiContext.jsx";
import {
  arvaCreateOrder,
  arvaFormatPhone,
  arvaFormatPrice,
  arvaId,
  arvaNormalizePhone,
  arvaReadContact,
  arvaReadSettings,
  arvaRefreshCatalog,
  arvaWriteContact
} from "../lib/catalog.js";

const COLUMN = { display: "flex", flexDirection: "column", gap: "0.75rem" };
const IDEM_KEY = "arva-checkout-idem";

function cartFingerprint(items) {
  return (items || [])
    .map((item) => String(item.id) + ":" + String(item.qty || 1))
    .sort()
    .join("|");
}

function readIdempotency(fingerprint) {
  if (!fingerprint) return "";
  try {
    const data = JSON.parse(localStorage.getItem(IDEM_KEY) || "null");
    if (data && data.fp === fingerprint && data.key) return String(data.key);
  } catch {
    /* ignore */
  }
  // Старый ключ из sessionStorage — один раз переносим.
  try {
    const legacy = JSON.parse(sessionStorage.getItem(IDEM_KEY) || "null");
    if (legacy && legacy.fp === fingerprint && legacy.key) {
      writeIdempotency(fingerprint, String(legacy.key));
      sessionStorage.removeItem(IDEM_KEY);
      return String(legacy.key);
    }
  } catch {
    /* ignore */
  }
  return "";
}

function writeIdempotency(fingerprint, key) {
  if (!fingerprint || !key) return;
  try {
    localStorage.setItem(IDEM_KEY, JSON.stringify({ fp: fingerprint, key }));
  } catch {
    /* private mode / quota */
  }
}

function clearIdempotency() {
  try {
    localStorage.removeItem(IDEM_KEY);
  } catch {
    /* ignore */
  }
  try {
    sessionStorage.removeItem(IDEM_KEY);
  } catch {
    /* ignore */
  }
}

function buildWhatsAppMessage(name, phone, snapshot) {
  const lines = [
    "Здравствуйте! Хочу заказать.",
    "",
    "Имя: " + name,
    "Телефон: " + arvaFormatPhone(phone),
    ""
  ];
  (snapshot.items || []).forEach((item) => {
    const mark = [item.name || "Украшение ARVA", item.sku ? "(" + item.sku + ")" : ""].filter(Boolean).join(" ");
    // Как на сервере: в строке цена за штуку, итог отдельной строкой.
    lines.push(mark + " — " + item.qty + " шт., " + arvaFormatPrice(item.price, item.currency));
  });
  lines.push("Итого: " + (snapshot.totalText || "цена недоступна"));
  return lines.join("\n");
}

function lineTitle(item) {
  const title = item.name || "Украшение ARVA";
  const category = String(item.category || "").trim();
  return category ? category + " „" + title + "“" : title;
}

function normalizeResultItems(raw, fallback) {
  if (Array.isArray(raw) && raw.length) {
    return raw.map((item) => ({
      id: item.id,
      name: item.name || "Украшение ARVA",
      sku: String(item.sku || "").trim(),
      qty: Math.max(1, Number(item.qty) || 1),
      price: Number(item.price) || 0,
      currency: item.currency || "KZT"
    }));
  }
  return fallback || [];
}

export default function CheckoutModal() {
  const { snapshot, clearCart } = useCart();
  const { isOpen, closeCheckout } = useUi();
  const open = isOpen("checkout");

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [status, setStatus] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const nameRef = useRef(null);
  const phoneRef = useRef(null);
  const idemRef = useRef("");

  const itemsFingerprint = cartFingerprint(snapshot.items);

  // При открытии — контакты из памяти и чистый статус формы.
  useEffect(() => {
    if (!open) return undefined;
    const saved = arvaReadContact();
    setName(saved.name);
    setPhone(saved.phone ? arvaFormatPhone(saved.phone) : "");
    setStatus("");
    setLink("");
    setDone(null);
    const timer = window.setTimeout(() => {
      const field = saved.name ? phoneRef.current : nameRef.current;
      if (field) field.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [open]);

  // Ключ идемпотентности тот же, пока состав корзины не менялся
  // (повтор после таймаута не создаёт второй заказ).
  useEffect(() => {
    if (!open) return;
    const existing = readIdempotency(itemsFingerprint);
    const key = existing || arvaId();
    idemRef.current = key;
    writeIdempotency(itemsFingerprint, key);
  }, [open, itemsFingerprint]);

  const onPhoneBlur = () => {
    const digits = arvaNormalizePhone(phone);
    if (digits.length >= 11) setPhone(arvaFormatPhone(digits));
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    if (busy) return;
    const channel = (event.nativeEvent.submitter && event.nativeEvent.submitter.value) || "whatsapp";
    if (channel !== "whatsapp") return;
    const cleanName = name.trim();
    const digits = arvaNormalizePhone(phone);
    if (cleanName.length < 2) {
      setStatus("Напишите имя.");
      if (nameRef.current) nameRef.current.focus();
      return;
    }
    if (digits.length < 11 || digits.length > 15) {
      setStatus("Проверьте номер телефона.");
      if (phoneRef.current) phoneRef.current.focus();
      return;
    }
    if (!snapshot.items.length) {
      setStatus(snapshot.pending ? "Каталог ещё загружается. Подождите секунду." : "Корзина пустая.");
      return;
    }
    const order = snapshot;
    if (!idemRef.current) idemRef.current = arvaId();
    setBusy(true);
    setLink("");
    setStatus("Проверяю WhatsApp…");
    try {
      const settings = await arvaReadSettings();
      const sellerWhatsApp = arvaNormalizePhone((settings && settings.whatsapp) || "");
      if (!sellerWhatsApp) {
        setStatus("Номер WhatsApp ещё не указан в админке. Добавьте его в настройках контактов.");
        return;
      }
      setStatus("Сохраняю заказ…");
      const popup = window.open("about:blank", "arva-order");
      try {
        const result = await arvaCreateOrder({
          name: cleanName,
          phone: digits,
          channel: "whatsapp",
          idempotencyKey: idemRef.current,
          items: order.items.map((item) => ({
            id: item.id,
            qty: item.qty,
            price: Number(item.price) || 0,
            currency: item.currency || "KZT"
          }))
        });
        try {
          arvaWriteContact(cleanName, digits);
        } catch {
          /* private mode / quota */
        }
        clearCart();
        clearIdempotency();
        arvaRefreshCatalog();
        const accepted = {
          items: normalizeResultItems(result.items, order.items),
          totalText: String(result.totalText || order.totalText || "")
        };
        const message = String(result.message || buildWhatsAppMessage(cleanName, digits, accepted)).trim();
        const redirect =
          result.redirect || "https://wa.me/" + sellerWhatsApp + "?text=" + encodeURIComponent(message);
        let opened = false;
        if (popup && !popup.closed) {
          try {
            popup.location.href = redirect;
            opened = true;
          } catch {
            popup.close();
          }
        } else if (popup) {
          popup.close();
        }
        setDone({
          number: String((result && result.number) || "").trim(),
          items: accepted.items,
          redirect
        });
        setStatus("");
        idemRef.current = "";
        if (!opened) setLink(redirect);
      } catch (error) {
        if (popup) popup.close();
        throw error;
      }
    } catch (error) {
      if (
        error &&
        (error.code === "stock_changed" || error.code === "price_changed" || error.status === 409)
      ) {
        clearIdempotency();
        idemRef.current = arvaId();
        arvaRefreshCatalog();
        setStatus(
          error.message ||
            (error.code === "price_changed"
              ? "Цена обновилась. Проверьте корзину и оформите заказ снова."
              : "Остаток изменился. Обновите корзину и оформите заказ снова.")
        );
      } else if (error && (error.code === "rate" || error.status === 429)) {
        setStatus(error.message || "Слишком много заявок. Подождите несколько минут.");
      } else {
        const raw = error && error.message ? String(error.message) : "";
        const network = !raw || raw === "request" || /failed to fetch|networkerror|load failed|abort/i.test(raw);
        setStatus(network ? "Не получилось сохранить заказ. Попробуйте ещё раз." : raw);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="checkout" hidden={!open}>
      <button className="checkout__backdrop" type="button" aria-label="Закрыть оформление" onClick={closeCheckout}></button>
      <form className="checkout__panel" onSubmit={onSubmit}>
        <button className="checkout__close" type="button" aria-label="Закрыть" onClick={closeCheckout}>×</button>
        {done ? (
          <div className="checkout__done" style={COLUMN}>
            <p className="eyebrow">Готово</p>
            <h2>Заказ принят</h2>
            <p className="checkout__done-number">{done.number ? "Номер заказа " + done.number : null}</p>
            <ul className="checkout__lines">
              {done.items.map((item) => (
                <li className="checkout__line" key={item.id}>
                  {(item.name || "Украшение") + " — " + (item.qty || 1) + " шт."}
                </li>
              ))}
            </ul>
            <p className="checkout__lead">Открою WhatsApp, чтобы мы уточнили детали.</p>
            <div className="checkout__actions">
              {done.redirect ? (
                <a className="btn btn--primary" href={done.redirect} target="_blank" rel="noopener noreferrer">
                  Написать в WhatsApp
                </a>
              ) : null}
              <button className="btn btn--ghost" type="button" onClick={closeCheckout}>Остаться на сайте</button>
            </div>
          </div>
        ) : (
          <div data-checkout-form-view style={COLUMN}>
            <p className="eyebrow">Заявка</p>
            <h2>Оформление заказа</h2>
            <p className="checkout__lead">Оставьте свои контакты, чтобы мы могли уточнить детали заказа, оплаты и доставки.</p>
            <div className="checkout__summary">
              <p className="checkout__summary-label">Ваш заказ</p>
              <ul className="checkout__lines">
                {snapshot.items.map((item) => (
                  <li className="checkout__line" key={item.id}>
                    <div className="checkout__line-main">
                      <span className="checkout__line-name">{lineTitle(item)}</span>
                      <span className="checkout__line-qty">{item.qty + "\u00a0шт."}</span>
                    </div>
                    <span className="checkout__line-meta">
                      {item.price === undefined || item.price === null || item.price === "" || !Number.isFinite(Number(item.price))
                        ? "цена недоступна"
                        : arvaFormatPrice(Number(item.price) * item.qty, item.currency)}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="checkout__summary-total">Итого {snapshot.totalText || "цена недоступна"}</p>
            </div>
            <p className="checkout__lead">Заказ оформляется через WhatsApp</p>
            <label>
              Имя
              <input
                ref={nameRef}
                type="text"
                name="name"
                required
                maxLength={80}
                autoComplete="name"
                placeholder="Анна"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <label>
              Телефон
              <input
                ref={phoneRef}
                type="tel"
                name="phone"
                required
                maxLength={20}
                inputMode="tel"
                autoComplete="tel"
                placeholder="+7 700 000 00 00"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                onBlur={onPhoneBlur}
              />
            </label>
            <p className="checkout__status">{status}</p>
            <a
              className="btn btn--primary"
              data-checkout-link
              href={link || undefined}
              hidden={!link}
              target="_blank"
              rel="noopener noreferrer"
            >
              Открыть WhatsApp
            </a>
            <div className="checkout__actions">
              <button className="btn btn--primary" type="submit" name="channel" value="whatsapp" disabled={busy}>
                Оформить через WhatsApp
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
