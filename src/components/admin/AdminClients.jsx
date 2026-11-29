import { useEffect, useState } from "react";
import { arvaFormatPhone, arvaFormatPrice, arvaPersistHeaders, arvaReadJson } from "../../lib/catalog.js";
import {
  ORDER_STATUS,
  authLostMessage,
  clientPhoneKey,
  clientWriteMessage,
  displayPersonName,
  formatOrderTime,
  isAuthError,
  orderChannelLabel,
  orderStatusValue,
  ordersLabel
} from "./adminUtils.js";

function ClientOrders({ orders, onStatus }) {
  if (!orders.length) return <p className="admin-empty">Заказов по этому номеру пока не видно.</p>;
  return orders.map((order) => {
    const items = Array.isArray(order.items) ? order.items : [];
    return (
      <div className="admin-client__order" key={order.id}>
        <div className="admin-client__order-head">
          <p>{`${order.number || "Заказ"} · ${orderChannelLabel(order.channel)}`}</p>
          <p>{formatOrderTime(order.created)}</p>
        </div>
        <ul className="admin-client__order-items">
          {items.map((line, index) => {
            const sku = String(line.sku || "").trim();
            return <li key={index}>{`${line.name || "Украшение"}${sku ? ` (${sku})` : ""} — ${line.qty || 1} шт.`}</li>;
          })}
        </ul>
        <p className="admin-client__order-total">{"Итого: " + (order.totalText || arvaFormatPrice(0))}</p>
        <div className="admin-client__order-bar">
          <label>
            Статус
            <select value={orderStatusValue(order)} onChange={(event) => onStatus(order.id, event.target.value)}>
              {Object.entries(ORDER_STATUS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
        </div>
      </div>
    );
  });
}

export default function AdminClients({ orders, onStatus, error, refreshKey, onAuthLost }) {
  const [clients, setClients] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [authLost, setAuthLost] = useState(false);
  const [selected, setSelected] = useState("");

  // refreshKey меняется по таймеру родителя (раз в 20 с), пока открыта вкладка.
  useEffect(() => {
    let alive = true;
    arvaReadJson("/api/clients", { cache: "no-store", headers: arvaPersistHeaders() })
      .then((data) => {
        if (!alive) return;
        setClients(Array.isArray(data.clients) ? data.clients : []);
        setLoaded(true);
        setFailed(false);
        setAuthLost(false);
      })
      .catch((error) => {
        if (!alive) return;
        if (isAuthError(error)) {
          setAuthLost(true);
          onAuthLost?.();
          return;
        }
        setFailed(true);
        setClients([]);
      });
    return () => {
      alive = false;
    };
  }, [refreshKey, onAuthLost]);

  const people = clients
    .slice()
    .sort((a, b) => String(b.updated || b.created || "").localeCompare(String(a.updated || a.created || "")));

  function ordersFor(phone) {
    const key = clientPhoneKey(phone);
    if (!key) return [];
    return orders
      .filter((order) => clientPhoneKey(order.phone) === key)
      .slice()
      .sort((a, b) => String(b.created || "").localeCompare(String(a.created || "")));
  }

  let body;
  if (authLost) {
    body = <p className="admin-empty">{authLostMessage()}</p>;
  } else if (!loaded && !clients.length) {
    body = <p className="admin-empty">{failed ? "Не удалось загрузить данные, попробуйте позже." : "Загружаю клиентов…"}</p>;
  } else if (!people.length) {
    body = <p className="admin-empty">Пока нет клиентов. Они появятся здесь после первого заказа — один человек на один номер.</p>;
  } else {
    body = people.map((client, index) => {
      const digits = clientPhoneKey(client.phone);
      const open = Boolean(selected) && selected === digits;
      const phone = arvaFormatPhone(client.phone) || client.phone || "";
      const bits = [ordersLabel(client.orders)];
      if (client.lastOrder) bits.push(client.lastOrder);
      const when = formatOrderTime(client.updated || client.created);
      if (when) bits.push(when);
      return (
        <article className={"admin-client" + (open ? " is-open" : "")} key={digits || client.id || index}>
          <p className="admin-client__name">{displayPersonName(client.name)}</p>
          <p className="admin-client__phone">{phone}</p>
          <p className="admin-client__meta">{bits.join(" · ")}</p>
          <div className="admin-client__bar">
            <button
              className="admin-client__toggle"
              type="button"
              onClick={() => setSelected(open ? "" : digits)}
            >
              {open ? "Скрыть заказы" : "Показать заказы"}
            </button>
            {digits ? <a className="admin-order__call" href={"tel:+" + digits}>Позвонить</a> : null}
            {digits ? (
              <a
                className="admin-order__call"
                href={"https://wa.me/" + digits + "?text=" + encodeURIComponent(clientWriteMessage(client))}
                target="_blank"
                rel="noopener noreferrer"
              >
                Написать
              </a>
            ) : null}
          </div>
          {open ? (
            <div className="admin-client__orders">
              <ClientOrders orders={ordersFor(digits)} onStatus={onStatus} />
            </div>
          ) : null}
        </article>
      );
    });
  }

  return (
    <div className="admin-crm" data-admin-clients>
      <section className="admin-window admin-window--list" aria-label="Список клиентов">
        <p className="admin-window__title">Клиенты</p>
        {error ? <p className="admin-status">{error}</p> : null}
        <div className="admin-clients">{body}</div>
      </section>
    </div>
  );
}
