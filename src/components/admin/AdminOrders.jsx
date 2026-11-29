import { useState } from "react";
import { arvaFormatPhone, arvaFormatPrice, arvaNormalizePhone } from "../../lib/catalog.js";
import AdminMessenger from "./AdminMessenger.jsx";
import {
  ORDER_STATUS,
  displayPersonName,
  formatOrderTime,
  isStaleNewOrder,
  orderChannelLabel,
  orderMatchesFilter,
  orderStatusValue,
  orderWriteMessage
} from "./adminUtils.js";

const FILTERS = [
  ["all", "Все"],
  ["new", "Новые"],
  ["done", "Готово"],
  ["cancelled", "Отменён"]
];

function emptyText(filter) {
  if (filter === "new") return "Новых заказов пока нет.";
  if (filter === "done") return "Готовых заказов пока нет.";
  if (filter === "cancelled") return "Отменённых заказов пока нет.";
  return "Пока нет заказов. Они появятся здесь, когда кто-то оформит покупку на сайте.";
}

function OrderCard({ order, onStatus }) {
  const status = orderStatusValue(order);
  const phone = arvaFormatPhone(order.phone) || order.phone || "";
  const items = Array.isArray(order.items) ? order.items : [];
  const digits = arvaNormalizePhone(order.phone);
  const stale = isStaleNewOrder(order);
  const [invoiceBusy, setInvoiceBusy] = useState(false);
  const [invoiceError, setInvoiceError] = useState("");

  async function downloadInvoice() {
    if (invoiceBusy) return;
    setInvoiceError("");
    setInvoiceBusy(true);
    try {
      const { downloadOrderInvoicePdf } = await import("../../modules/pdf/invoiceExport.js");
      await downloadOrderInvoicePdf(order);
    } catch (error) {
      setInvoiceError(
        error && error.message
          ? String(error.message)
          : "Не получилось сформировать счёт-фактуру."
      );
    } finally {
      setInvoiceBusy(false);
    }
  }

  return (
    <article className={"admin-order" + (stale ? " is-stale" : "")}>
      <div className="admin-order__head">
        <p className="admin-order__number">{`${order.number || "Заказ"} · ${orderChannelLabel(order.channel)}`}</p>
        <p className="admin-order__time">{formatOrderTime(order.created)}</p>
      </div>
      {stale ? (
        <p className="admin-order__stale">Заявка без ответа больше суток — остаток всё ещё зарезервирован. Напишите клиенту или отмените заказ.</p>
      ) : null}
      <p className="admin-order__client">{[displayPersonName(order.name), phone].filter(Boolean).join(" · ")}</p>
      <ul className="admin-order__items">
        {items.map((line, index) => {
          const sku = String(line.sku || "").trim();
          return (
            <li key={index}>
              {`${line.name || "Украшение"}${sku ? ` (${sku})` : ""} — ${line.qty || 1} шт., ${arvaFormatPrice(line.price, line.currency)}`}
            </li>
          );
        })}
      </ul>
      <p className="admin-order__total">{"Итого: " + (order.totalText || "цена недоступна")}</p>
      <div className="admin-order__bar">
        <label>
          Статус
          <select value={status} onChange={(event) => onStatus(order.id, event.target.value)}>
            {Object.entries(ORDER_STATUS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        {digits ? (
          <a className="admin-order__call" href={"tel:+" + digits}>Позвонить</a>
        ) : null}
        {digits ? (
          <a
            className="admin-order__call"
            href={"https://wa.me/" + digits + "?text=" + encodeURIComponent(orderWriteMessage(order))}
            target="_blank"
            rel="noopener noreferrer"
          >
            Написать
          </a>
        ) : null}
        <button
          type="button"
          className="admin-order__call"
          disabled={invoiceBusy || !items.length}
          onClick={downloadInvoice}
        >
          {invoiceBusy ? "Формирую PDF…" : "Скачать счёт-фактуру PDF"}
        </button>
        <span className="admin-order__sample-note">образец</span>
      </div>
      {invoiceError ? <p className="admin-status">{invoiceError}</p> : null}
    </article>
  );
}

export default function AdminOrders({ orders, loaded, failed, error, onStatus, onAuthLost }) {
  const [filter, setFilter] = useState("all");
  const visible = orders.filter((order) => orderMatchesFilter(order, filter));

  let body;
  if (!loaded && !orders.length) {
    body = <p className="admin-empty">{failed ? "Не удалось загрузить данные, попробуйте позже." : "Загружаю заказы…"}</p>;
  } else if (!visible.length) {
    body = <p className="admin-empty">{emptyText(filter)}</p>;
  } else {
    body = visible.map((order) => <OrderCard key={order.id} order={order} onStatus={onStatus} />);
  }

  return (
    <div className="admin-crm" data-admin-orders>
      <AdminMessenger onAuthLost={onAuthLost} />
      <section className="admin-window admin-window--list" aria-label="Список заказов">
        <div className="admin-window__top">
          <p className="admin-window__title">Заказы</p>
          <nav className="admin-order-filters" aria-label="Фильтр заказов">
            {FILTERS.map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={filter === value ? "is-on" : ""}
                onClick={() => setFilter(value)}
              >
                {label}
              </button>
            ))}
          </nav>
        </div>
        {failed && loaded ? (
          <p className="admin-status">Не удалось обновить список. Показаны последние загруженные заказы.</p>
        ) : null}
        {error ? <p className="admin-status">{error}</p> : null}
        <div className="admin-orders">{body}</div>
      </section>
    </div>
  );
}
