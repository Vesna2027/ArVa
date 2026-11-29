import { arvaNormalizePhone } from "../../lib/catalog.js";

export const ORDER_STATUS = {
  new: "Новый",
  progress: "В работе",
  done: "Готово",
  cancelled: "Отменён"
};

export function isAuthError(error) {
  return Boolean(error && (error.code === "auth" || error.status === 401));
}

export function authLostMessage() {
  return "Сессия админки истекла. Войдите снова.";
}

const LETTERS = /[A-Za-zА-Яа-яЁё]/;

export function formatOrderTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit"
  });
}

/** Сколько часов заказ со статусом «Новый» считается зависшим. */
export const ORDER_STALE_HOURS = 24;

export function orderAgeHours(order) {
  const date = new Date(order && order.created);
  if (Number.isNaN(date.getTime())) return 0;
  return Math.max(0, (Date.now() - date.getTime()) / 3600000);
}

export function orderChannelLabel(channel) {
  if (channel === "telegram") return "Telegram";
  return "WhatsApp";
}

export function personHello(name) {
  const value = String(name || "").trim();
  return LETTERS.test(value) ? `Здравствуйте, ${value}!` : "Здравствуйте!";
}

export function orderWriteMessage(order) {
  const names = (Array.isArray(order.items) ? order.items : [])
    .map((line) => String(line.name || "").trim())
    .filter((name) => LETTERS.test(name));
  let what = "украшение";
  if (names.length === 1) what = names[0];
  else if (names.length === 2) what = names[0] + " и " + names[1];
  else if (names.length > 2) what = names.slice(0, -1).join(", ") + " и " + names[names.length - 1];
  const number = String((order && order.number) || "").trim();
  const mark = number ? ` (заказ ${number})` : "";
  return `${personHello(order.name)} Вы хотели заказать у нас ${what}${mark}.`;
}

export function clientWriteMessage(client) {
  const raw = String(client.lastItem || "").trim();
  const what = LETTERS.test(raw) ? raw : "украшение";
  return `${personHello(client.name)} Вы хотели заказать у нас ${what}.`;
}

export function ordersLabel(count) {
  const n = Number(count) || 0;
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return n + " заказ";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return n + " заказа";
  return n + " заказов";
}

export function orderStatusValue(order) {
  return ORDER_STATUS[order.status] ? order.status : "new";
}

export function isStaleNewOrder(order) {
  return orderStatusValue(order) === "new" && orderAgeHours(order) >= ORDER_STALE_HOURS;
}

export function orderMatchesFilter(order, filter) {
  const status = orderStatusValue(order);
  if (filter === "new") return status === "new" || status === "progress";
  if (filter === "done") return status === "done";
  if (filter === "cancelled") return status === "cancelled";
  return true;
}

export function displayPersonName(name) {
  return LETTERS.test(String(name || "")) ? name : "Клиент";
}

export function clientPhoneKey(value) {
  return arvaNormalizePhone(value);
}
