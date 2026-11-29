/**
 * Форматирование для PDF счёт-фактуры (учебный образец).
 */

import { formatPdfDate, formatPdfFileDate, formatPdfPrice } from "./format.js";

export function invoiceNumberFromOrder(order) {
  const raw = String(order && order.number || "").trim();
  if (raw) return `СФ-${raw}`;
  const id = String(order && order.id || "").trim().slice(0, 8);
  return id ? `СФ-${id}` : "СФ-ARVA";
}

export function invoiceFilename(order, date = new Date()) {
  const mark = String(order && order.number || order && order.id || "order")
    .trim()
    .replace(/[^\w\-А-Яа-яЁё]+/g, "_")
    .slice(0, 40);
  return `ARVA_Schet_faktura_${mark}_${formatPdfFileDate(date)}.pdf`;
}

export function formatInvoiceIssueDate(date = new Date()) {
  return formatPdfDate(date);
}

export function formatBuyerPhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("7")) {
    return `+7 ${digits.slice(1, 4)} ${digits.slice(4, 7)} ${digits.slice(7, 9)} ${digits.slice(9)}`;
  }
  if (digits) return `+${digits}`;
  return "";
}

/**
 * Имя покупателя для PDF. Пустое / «????» / без букв → "" (в бланке линия для заполнения).
 * Данные заказа не меняет.
 */
export function formatBuyerDisplayName(name) {
  const value = String(name || "").trim();
  if (!value) return "";
  if (/^[?\uFFFD\s._\-–—]+$/u.test(value)) return "";
  if (!/[A-Za-zА-Яа-яЁё]/.test(value)) return "";
  return value;
}

/**
 * Строки таблицы из заказа. Цены — snapshot заказа, без обращения к каталогу.
 * Перед вызовом — assertInvoiceLinePrices.
 */
export function assertInvoiceLinePrices(order) {
  const items = Array.isArray(order && order.items) ? order.items : [];
  for (const line of items) {
    if (!line) continue;
    const name = String(line.name || "Украшение").trim() || "Украшение";
    const raw = line.price;
    if (raw === undefined || raw === null || raw === "") {
      throw new Error(`Нельзя сформировать счёт: у «${name}» нет корректной цены.`);
    }
    const price = Number(raw);
    if (!Number.isFinite(price) || price <= 0) {
      throw new Error(`Нельзя сформировать счёт: у «${name}» нет корректной цены.`);
    }
  }
}

export function buildInvoiceLines(order) {
  const items = Array.isArray(order && order.items) ? order.items : [];
  return items
    .map((line, index) => {
      if (!line) return null;
      const qty = Math.max(1, Math.floor(Number(line.qty) || 1));
      const price = Number(line.price);
      const currency = String(line.currency || "KZT").trim() || "KZT";
      const sum = price * qty;
      const name = String(line.name || "Украшение").trim() || "Украшение";
      const sku = String(line.sku || "").trim();
      const fit = String(line.fit || "").trim();
      return {
        index: index + 1,
        name,
        sku,
        fit,
        qty,
        price,
        currency,
        sum,
        priceText: formatPdfPrice(price, currency),
        sumText: formatPdfPrice(sum, currency)
      };
    })
    .filter(Boolean);
}

export function buildInvoiceTotals(lines, order) {
  const byCurrency = {};
  for (const line of lines) {
    const key = line.currency || "KZT";
    byCurrency[key] = (byCurrency[key] || 0) + line.sum;
  }
  const currencies = Object.keys(byCurrency);
  if (!currencies.length && order && order.totals && typeof order.totals === "object") {
    Object.entries(order.totals).forEach(([key, value]) => {
      byCurrency[key] = Number(value) || 0;
    });
  }
  const parts = Object.entries(byCurrency).map(([currency, amount]) => ({
    currency,
    amount,
    text: formatPdfPrice(amount, currency)
  }));
  const totalText =
    parts.map((part) => part.text).join(" · ") ||
    String(order && order.totalText || "").trim() ||
    formatPdfPrice(0, "KZT");
  return { byCurrency, parts, totalText };
}

const ONES = [
  "", "один", "два", "три", "четыре", "пять", "шесть", "семь", "восемь", "девять"
];
const ONES_FEM = [
  "", "одна", "две", "три", "четыре", "пять", "шесть", "семь", "восемь", "девять"
];
const TEENS = [
  "десять", "одиннадцать", "двенадцать", "тринадцать", "четырнадцать",
  "пятнадцать", "шестнадцать", "семнадцать", "восемнадцать", "девятнадцать"
];
const TENS = [
  "", "", "двадцать", "тридцать", "сорок", "пятьдесят",
  "шестьдесят", "семьдесят", "восемьдесят", "девяносто"
];
const HUNDREDS = [
  "", "сто", "двести", "триста", "четыреста", "пятьсот",
  "шестьсот", "семьсот", "восемьсот", "девятьсот"
];

function triadToWords(n, female) {
  const words = [];
  const h = Math.floor(n / 100);
  const t = Math.floor((n % 100) / 10);
  const o = n % 10;
  if (h) words.push(HUNDREDS[h]);
  if (t === 1) {
    words.push(TEENS[o]);
  } else {
    if (t) words.push(TENS[t]);
    if (o) words.push((female ? ONES_FEM : ONES)[o]);
  }
  return words;
}

function pluralForm(n, one, few, many) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

/**
 * Сумма прописью для целых тенге (KZT). Иные валюты — без автопрописи.
 */
export function amountInWordsKzt(amount) {
  let n = Math.round(Math.abs(Number(amount) || 0));
  if (!Number.isFinite(n)) n = 0;
  if (n === 0) return "Ноль тенге";

  const parts = [];
  const billions = Math.floor(n / 1e9);
  const millions = Math.floor((n % 1e9) / 1e6);
  const thousands = Math.floor((n % 1e6) / 1e3);
  const rest = n % 1000;

  if (billions) {
    parts.push(...triadToWords(billions, false));
    parts.push(pluralForm(billions, "миллиард", "миллиарда", "миллиардов"));
  }
  if (millions) {
    parts.push(...triadToWords(millions, false));
    parts.push(pluralForm(millions, "миллион", "миллиона", "миллионов"));
  }
  if (thousands) {
    parts.push(...triadToWords(thousands, true));
    parts.push(pluralForm(thousands, "тысяча", "тысячи", "тысяч"));
  }
  if (rest) {
    parts.push(...triadToWords(rest, false));
  }

  const text = parts.filter(Boolean).join(" ");
  const titled = text.charAt(0).toUpperCase() + text.slice(1);
  return `${titled} ${pluralForm(n, "тенге", "тенге", "тенге")}`;
}

export function invoiceAmountInWords(totals) {
  const entries = totals && totals.parts ? totals.parts : [];
  if (entries.length === 1 && entries[0].currency === "KZT") {
    return amountInWordsKzt(entries[0].amount);
  }
  if (entries.length === 1) {
    return `${entries[0].text} (прописью — заполнить вручную)`;
  }
  if (entries.length > 1) {
    return "Суммы в разных валютах — пропись заполнить вручную";
  }
  return amountInWordsKzt(0);
}
