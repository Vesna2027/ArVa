// scripts/pdf-invoice-entry.jsx
import React from "react";
import fs from "fs";
import path from "path";
import { pdf, Font } from "@react-pdf/renderer";

// src/modules/pdf/fonts.js
var registered = false;
function fontBaseUrl() {
  if (typeof window !== "undefined" && window.location && window.location.origin) {
    return `${window.location.origin}/fonts/pdf`;
  }
  return "/fonts/pdf";
}
function pdfFontPaths(base = fontBaseUrl()) {
  const root = String(base || "").replace(/\/$/, "");
  return {
    manropeRegular: `${root}/Manrope-Regular.ttf`,
    manropeMedium: `${root}/Manrope-Medium.ttf`,
    manropeSemiBold: `${root}/Manrope-SemiBold.ttf`,
    unboundedRegular: `${root}/Unbounded-Regular.ttf`,
    unboundedMedium: `${root}/Unbounded-Medium.ttf`,
    unboundedSemiBold: `${root}/Unbounded-SemiBold.ttf`,
    notoRegular: `${root}/NotoSans-Regular.ttf`,
    notoMedium: `${root}/NotoSans-Medium.ttf`,
    notoSemiBold: `${root}/NotoSans-SemiBold.ttf`
  };
}
function registerPdfFonts(Font2, baseUrl) {
  if (registered) return;
  const paths = pdfFontPaths(baseUrl || fontBaseUrl());
  Font2.register({
    family: "ARVA-Manrope",
    fonts: [
      { src: paths.manropeRegular, fontWeight: 400 },
      { src: paths.manropeMedium, fontWeight: 500 },
      { src: paths.manropeSemiBold, fontWeight: 600 }
    ]
  });
  Font2.register({
    family: "ARVA-Unbounded",
    fonts: [
      { src: paths.unboundedRegular, fontWeight: 400 },
      { src: paths.unboundedMedium, fontWeight: 500 },
      { src: paths.unboundedSemiBold, fontWeight: 600 }
    ]
  });
  Font2.register({
    family: "ARVA-NotoSans",
    fonts: [
      { src: paths.notoRegular, fontWeight: 400 },
      { src: paths.notoMedium, fontWeight: 500 },
      { src: paths.notoSemiBold, fontWeight: 600 }
    ]
  });
  registered = true;
}

// src/modules/pdf/InvoicePdf.jsx
import { Document, Page, View, StyleSheet } from "@react-pdf/renderer";

// src/modules/pdf/theme.js
var PDF_MM = 2.83465;
var pdfTheme = {
  colors: {
    bg: "#F5F1EB",
    bgSoft: "#EAE3DA",
    ink: "#292725",
    mute: "#77716B",
    accent: "#9A5B55",
    white: "#FFFFFF",
    line: "rgba(41, 39, 37, 0.12)"
  },
  fonts: {
    /** Display / журнальные заголовки. Cormorant в репозитории как TTF нет. */
    display: "ARVA-Unbounded",
    body: "ARVA-Manrope",
    /** Запасной: ₸ и казахские буквы (проверено fontkit). */
    fallback: "ARVA-NotoSans"
  },
  page: {
    size: "A4",
    orientation: "portrait",
    /** ~15 mm */
    margin: Math.round(15 * PDF_MM),
    footerBand: 26
  },
  /** Самое частое соотношение главных фото живых товаров (w/h ≈ 0.563). */
  grid: {
    photoAspect: 0.563,
    gap: 8,
    rowsPerPage: 2,
    titleBlock: 52,
    captionMin: 34
  },
  type: {
    brand: 22,
    h1: 16,
    h2: 12,
    body: 9.5,
    small: 8,
    footer: 7.5
  },
  brand: {
    name: "ARVA",
    tagline: "\u0430\u0432\u0442\u043E\u0440\u0441\u043A\u0438\u0435 \u0443\u043A\u0440\u0430\u0448\u0435\u043D\u0438\u044F \u0440\u0443\u0447\u043D\u043E\u0439 \u0440\u0430\u0431\u043E\u0442\u044B",
    instagram: "@arva_jewelry"
  }
};

// src/modules/pdf/sellerProfile.js
var ARVA_SELLER_PROFILE = {
  isDemo: true,
  demoNotice: "\u0414\u0435\u043C\u043E\u043D\u0441\u0442\u0440\u0430\u0446\u0438\u043E\u043D\u043D\u044B\u0435 \u0440\u0435\u043A\u0432\u0438\u0437\u0438\u0442\u044B. \u041D\u0435 \u0434\u043B\u044F \u0440\u0435\u0430\u043B\u044C\u043D\u043E\u0433\u043E \u0432\u044B\u0441\u0442\u0430\u0432\u043B\u0435\u043D\u0438\u044F",
  legalName: "\u0418\u041F ARVA",
  /** Условное демонстрационное значение */
  iin: "000000000000",
  address: "\u0433. \u041F\u0430\u0432\u043B\u043E\u0434\u0430\u0440, \u0420\u0435\u0441\u043F\u0443\u0431\u043B\u0438\u043A\u0430 \u041A\u0430\u0437\u0430\u0445\u0441\u0442\u0430\u043D",
  bankName: "\u0414\u0435\u043C\u043E\u043D\u0441\u0442\u0440\u0430\u0446\u0438\u043E\u043D\u043D\u044B\u0439 \u0431\u0430\u043D\u043A",
  /** Условное демонстрационное значение */
  iik: "KZ00 0000 0000 0000 0000",
  /** Условное демонстрационное значение */
  bik: "DEMOKZKX",
  /**
   * Налоговый статус / НДС неизвестны — в документе поля остаются пустыми
   * для ручного заполнения. Не писать «Без НДС» автоматически.
   */
  vatMode: "unknown"
};
function getArvaSellerProfile() {
  return ARVA_SELLER_PROFILE;
}

// src/modules/pdf/format.js
function formatPdfPrice(value, currency) {
  const amount = Number(value) || 0;
  const formatted = new Intl.NumberFormat("ru-RU", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2
  }).format(amount);
  if (currency === "USD") return formatted + " $";
  if (currency === "KZT") return formatted + " \u20B8";
  return formatted + " \u20BD";
}
function formatPdfDate(date = /* @__PURE__ */ new Date()) {
  const value = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(value.getTime())) return "";
  return value.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

// src/modules/pdf/invoiceFormat.js
function invoiceNumberFromOrder(order) {
  const raw = String(order && order.number || "").trim();
  if (raw) return `\u0421\u0424-${raw}`;
  const id = String(order && order.id || "").trim().slice(0, 8);
  return id ? `\u0421\u0424-${id}` : "\u0421\u0424-ARVA";
}
function formatInvoiceIssueDate(date = /* @__PURE__ */ new Date()) {
  return formatPdfDate(date);
}
function formatBuyerPhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("7")) {
    return `+7 ${digits.slice(1, 4)} ${digits.slice(4, 7)} ${digits.slice(7, 9)} ${digits.slice(9)}`;
  }
  if (digits) return `+${digits}`;
  return "";
}
function formatBuyerDisplayName(name) {
  const value = String(name || "").trim();
  if (!value) return "";
  if (/^[?\uFFFD\s._\-–—]+$/u.test(value)) return "";
  if (!/[A-Za-zА-Яа-яЁё]/.test(value)) return "";
  return value;
}
function buildInvoiceLines(order) {
  const items = Array.isArray(order && order.items) ? order.items : [];
  return items.map((line, index) => {
    if (!line) return null;
    const qty = Math.max(1, Math.floor(Number(line.qty) || 1));
    const price = Number(line.price) || 0;
    const currency = String(line.currency || "KZT").trim() || "KZT";
    const sum = price * qty;
    const name = String(line.name || "\u0423\u043A\u0440\u0430\u0448\u0435\u043D\u0438\u0435").trim() || "\u0423\u043A\u0440\u0430\u0448\u0435\u043D\u0438\u0435";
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
  }).filter(Boolean);
}
function buildInvoiceTotals(lines, order) {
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
  const totalText = parts.map((part) => part.text).join(" \xB7 ") || String(order && order.totalText || "").trim() || formatPdfPrice(0, "KZT");
  return { byCurrency, parts, totalText };
}
var ONES = [
  "",
  "\u043E\u0434\u0438\u043D",
  "\u0434\u0432\u0430",
  "\u0442\u0440\u0438",
  "\u0447\u0435\u0442\u044B\u0440\u0435",
  "\u043F\u044F\u0442\u044C",
  "\u0448\u0435\u0441\u0442\u044C",
  "\u0441\u0435\u043C\u044C",
  "\u0432\u043E\u0441\u0435\u043C\u044C",
  "\u0434\u0435\u0432\u044F\u0442\u044C"
];
var ONES_FEM = [
  "",
  "\u043E\u0434\u043D\u0430",
  "\u0434\u0432\u0435",
  "\u0442\u0440\u0438",
  "\u0447\u0435\u0442\u044B\u0440\u0435",
  "\u043F\u044F\u0442\u044C",
  "\u0448\u0435\u0441\u0442\u044C",
  "\u0441\u0435\u043C\u044C",
  "\u0432\u043E\u0441\u0435\u043C\u044C",
  "\u0434\u0435\u0432\u044F\u0442\u044C"
];
var TEENS = [
  "\u0434\u0435\u0441\u044F\u0442\u044C",
  "\u043E\u0434\u0438\u043D\u043D\u0430\u0434\u0446\u0430\u0442\u044C",
  "\u0434\u0432\u0435\u043D\u0430\u0434\u0446\u0430\u0442\u044C",
  "\u0442\u0440\u0438\u043D\u0430\u0434\u0446\u0430\u0442\u044C",
  "\u0447\u0435\u0442\u044B\u0440\u043D\u0430\u0434\u0446\u0430\u0442\u044C",
  "\u043F\u044F\u0442\u043D\u0430\u0434\u0446\u0430\u0442\u044C",
  "\u0448\u0435\u0441\u0442\u043D\u0430\u0434\u0446\u0430\u0442\u044C",
  "\u0441\u0435\u043C\u043D\u0430\u0434\u0446\u0430\u0442\u044C",
  "\u0432\u043E\u0441\u0435\u043C\u043D\u0430\u0434\u0446\u0430\u0442\u044C",
  "\u0434\u0435\u0432\u044F\u0442\u043D\u0430\u0434\u0446\u0430\u0442\u044C"
];
var TENS = [
  "",
  "",
  "\u0434\u0432\u0430\u0434\u0446\u0430\u0442\u044C",
  "\u0442\u0440\u0438\u0434\u0446\u0430\u0442\u044C",
  "\u0441\u043E\u0440\u043E\u043A",
  "\u043F\u044F\u0442\u044C\u0434\u0435\u0441\u044F\u0442",
  "\u0448\u0435\u0441\u0442\u044C\u0434\u0435\u0441\u044F\u0442",
  "\u0441\u0435\u043C\u044C\u0434\u0435\u0441\u044F\u0442",
  "\u0432\u043E\u0441\u0435\u043C\u044C\u0434\u0435\u0441\u044F\u0442",
  "\u0434\u0435\u0432\u044F\u043D\u043E\u0441\u0442\u043E"
];
var HUNDREDS = [
  "",
  "\u0441\u0442\u043E",
  "\u0434\u0432\u0435\u0441\u0442\u0438",
  "\u0442\u0440\u0438\u0441\u0442\u0430",
  "\u0447\u0435\u0442\u044B\u0440\u0435\u0441\u0442\u0430",
  "\u043F\u044F\u0442\u044C\u0441\u043E\u0442",
  "\u0448\u0435\u0441\u0442\u044C\u0441\u043E\u0442",
  "\u0441\u0435\u043C\u044C\u0441\u043E\u0442",
  "\u0432\u043E\u0441\u0435\u043C\u044C\u0441\u043E\u0442",
  "\u0434\u0435\u0432\u044F\u0442\u044C\u0441\u043E\u0442"
];
function triadToWords(n, female) {
  const words = [];
  const h = Math.floor(n / 100);
  const t = Math.floor(n % 100 / 10);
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
function amountInWordsKzt(amount) {
  let n = Math.round(Math.abs(Number(amount) || 0));
  if (!Number.isFinite(n)) n = 0;
  if (n === 0) return "\u041D\u043E\u043B\u044C \u0442\u0435\u043D\u0433\u0435";
  const parts = [];
  const billions = Math.floor(n / 1e9);
  const millions = Math.floor(n % 1e9 / 1e6);
  const thousands = Math.floor(n % 1e6 / 1e3);
  const rest = n % 1e3;
  if (billions) {
    parts.push(...triadToWords(billions, false));
    parts.push(pluralForm(billions, "\u043C\u0438\u043B\u043B\u0438\u0430\u0440\u0434", "\u043C\u0438\u043B\u043B\u0438\u0430\u0440\u0434\u0430", "\u043C\u0438\u043B\u043B\u0438\u0430\u0440\u0434\u043E\u0432"));
  }
  if (millions) {
    parts.push(...triadToWords(millions, false));
    parts.push(pluralForm(millions, "\u043C\u0438\u043B\u043B\u0438\u043E\u043D", "\u043C\u0438\u043B\u043B\u0438\u043E\u043D\u0430", "\u043C\u0438\u043B\u043B\u0438\u043E\u043D\u043E\u0432"));
  }
  if (thousands) {
    parts.push(...triadToWords(thousands, true));
    parts.push(pluralForm(thousands, "\u0442\u044B\u0441\u044F\u0447\u0430", "\u0442\u044B\u0441\u044F\u0447\u0438", "\u0442\u044B\u0441\u044F\u0447"));
  }
  if (rest) {
    parts.push(...triadToWords(rest, false));
  }
  const text = parts.filter(Boolean).join(" ");
  const titled = text.charAt(0).toUpperCase() + text.slice(1);
  return `${titled} ${pluralForm(n, "\u0442\u0435\u043D\u0433\u0435", "\u0442\u0435\u043D\u0433\u0435", "\u0442\u0435\u043D\u0433\u0435")}`;
}
function invoiceAmountInWords(totals) {
  const entries = totals && totals.parts ? totals.parts : [];
  if (entries.length === 1 && entries[0].currency === "KZT") {
    return amountInWordsKzt(entries[0].amount);
  }
  if (entries.length === 1) {
    return `${entries[0].text} (\u043F\u0440\u043E\u043F\u0438\u0441\u044C\u044E \u2014 \u0437\u0430\u043F\u043E\u043B\u043D\u0438\u0442\u044C \u0432\u0440\u0443\u0447\u043D\u0443\u044E)`;
  }
  if (entries.length > 1) {
    return "\u0421\u0443\u043C\u043C\u044B \u0432 \u0440\u0430\u0437\u043D\u044B\u0445 \u0432\u0430\u043B\u044E\u0442\u0430\u0445 \u2014 \u043F\u0440\u043E\u043F\u0438\u0441\u044C \u0437\u0430\u043F\u043E\u043B\u043D\u0438\u0442\u044C \u0432\u0440\u0443\u0447\u043D\u0443\u044E";
  }
  return amountInWordsKzt(0);
}

// src/modules/pdf/components/PdfText.jsx
import { Text } from "@react-pdf/renderer";
import { jsx } from "react/jsx-runtime";
function pdfFontStack(variant = "body") {
  const primary = variant === "display" ? pdfTheme.fonts.display : pdfTheme.fonts.body;
  return [primary, pdfTheme.fonts.fallback];
}
function PdfText({ children, style, variant = "body", ...rest }) {
  const fontFamily = pdfFontStack(variant);
  return /* @__PURE__ */ jsx(Text, { style: [{ fontFamily }, style], ...rest, children });
}

// src/modules/pdf/InvoicePdf.jsx
import { jsx as jsx2, jsxs } from "react/jsx-runtime";
var MARGIN = pdfTheme.page.margin;
var styles = StyleSheet.create({
  page: {
    backgroundColor: pdfTheme.colors.bg,
    color: pdfTheme.colors.ink,
    paddingTop: MARGIN + 4,
    paddingBottom: MARGIN + 8,
    paddingHorizontal: MARGIN,
    fontSize: 9
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 14
  },
  brand: {
    fontSize: 18,
    fontWeight: 500,
    color: pdfTheme.colors.accent,
    letterSpacing: 1.5
  },
  brandSub: {
    fontSize: 8,
    color: pdfTheme.colors.mute,
    marginTop: 2
  },
  docTitle: {
    fontSize: 14,
    fontWeight: 500,
    textAlign: "right",
    marginBottom: 4
  },
  metaLine: {
    fontSize: 9,
    textAlign: "right",
    marginBottom: 2,
    color: pdfTheme.colors.ink
  },
  metaMute: {
    fontSize: 8,
    textAlign: "right",
    color: pdfTheme.colors.mute
  },
  section: {
    marginTop: 10,
    marginBottom: 4
  },
  sectionTitle: {
    fontSize: 9,
    fontWeight: 600,
    color: pdfTheme.colors.accent,
    letterSpacing: 0.6,
    marginBottom: 5,
    textTransform: "uppercase"
  },
  parties: {
    flexDirection: "row",
    gap: 10
  },
  partyBox: {
    flexGrow: 1,
    width: "48%",
    borderWidth: 1,
    borderColor: pdfTheme.colors.line,
    borderRadius: 4,
    padding: 8,
    backgroundColor: pdfTheme.colors.white
  },
  partyLabel: {
    fontSize: 8,
    fontWeight: 600,
    color: pdfTheme.colors.mute,
    marginBottom: 4
  },
  partyName: {
    fontSize: 10,
    fontWeight: 600,
    marginBottom: 5
  },
  fieldRow: {
    flexDirection: "row",
    marginBottom: 3,
    alignItems: "flex-end"
  },
  fieldLabel: {
    fontSize: 8,
    color: pdfTheme.colors.mute,
    width: 72
  },
  fieldValue: {
    fontSize: 8.5,
    color: pdfTheme.colors.ink,
    flexGrow: 1
  },
  blankLine: {
    flexGrow: 1,
    borderBottomWidth: 1,
    borderBottomColor: pdfTheme.colors.line,
    marginLeft: 4,
    minHeight: 11
  },
  table: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: pdfTheme.colors.line,
    borderRadius: 4,
    overflow: "hidden"
  },
  tableHead: {
    flexDirection: "row",
    backgroundColor: pdfTheme.colors.bgSoft,
    borderBottomWidth: 1,
    borderBottomColor: pdfTheme.colors.line,
    paddingVertical: 5,
    paddingHorizontal: 4
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: pdfTheme.colors.line,
    paddingVertical: 5,
    paddingHorizontal: 4,
    alignItems: "flex-start"
  },
  tableRowLast: {
    borderBottomWidth: 0
  },
  colNum: { width: "6%" },
  colName: { width: "38%" },
  colSku: { width: "14%" },
  colQty: { width: "10%", textAlign: "right" },
  colPrice: { width: "16%", textAlign: "right" },
  colSum: { width: "16%", textAlign: "right" },
  th: {
    fontSize: 7.5,
    fontWeight: 600,
    color: pdfTheme.colors.mute
  },
  td: {
    fontSize: 8.5,
    color: pdfTheme.colors.ink
  },
  tdMute: {
    fontSize: 7.5,
    color: pdfTheme.colors.mute,
    marginTop: 1
  },
  totalsBlock: {
    marginTop: 10,
    alignItems: "flex-end"
  },
  totalLine: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
    marginBottom: 3,
    minWidth: 220
  },
  totalLabel: {
    fontSize: 9,
    color: pdfTheme.colors.mute
  },
  totalValue: {
    fontSize: 10,
    fontWeight: 600,
    minWidth: 90,
    textAlign: "right"
  },
  vatBlank: {
    borderBottomWidth: 1,
    borderBottomColor: pdfTheme.colors.line,
    minWidth: 90,
    minHeight: 12
  },
  wordsBox: {
    marginTop: 10,
    padding: 8,
    backgroundColor: pdfTheme.colors.bgSoft,
    borderRadius: 4
  },
  wordsLabel: {
    fontSize: 8,
    color: pdfTheme.colors.mute,
    marginBottom: 3
  },
  wordsValue: {
    fontSize: 9.5,
    fontWeight: 500
  },
  signs: {
    marginTop: 28,
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 24
  },
  signCol: {
    width: "45%"
  },
  signTitle: {
    fontSize: 9,
    fontWeight: 600,
    marginBottom: 18
  },
  signLine: {
    borderBottomWidth: 1,
    borderBottomColor: pdfTheme.colors.ink,
    marginBottom: 4,
    minHeight: 16
  },
  signHint: {
    fontSize: 7.5,
    color: pdfTheme.colors.mute
  },
  footerNote: {
    position: "absolute",
    left: MARGIN,
    right: MARGIN,
    bottom: 16,
    fontSize: 7,
    color: pdfTheme.colors.mute,
    textAlign: "center",
    opacity: 0.85
  },
  sampleStamp: {
    marginTop: 6,
    alignSelf: "flex-end",
    borderWidth: 1.5,
    borderColor: pdfTheme.colors.accent,
    borderRadius: 3,
    paddingVertical: 3,
    paddingHorizontal: 8
  },
  sampleStampText: {
    fontSize: 10,
    fontWeight: 700,
    color: pdfTheme.colors.accent,
    letterSpacing: 1.5
  },
  watermark: {
    position: "absolute",
    top: 290,
    left: 40,
    right: 40,
    textAlign: "center",
    fontSize: 72,
    fontWeight: 700,
    color: pdfTheme.colors.accent,
    opacity: 0.11,
    letterSpacing: 10,
    transform: "rotate(-34deg)"
  }
});
function Field({ label, value, blank }) {
  return /* @__PURE__ */ jsxs(View, { style: styles.fieldRow, children: [
    /* @__PURE__ */ jsx2(PdfText, { style: styles.fieldLabel, children: label }),
    blank || !value ? /* @__PURE__ */ jsx2(View, { style: styles.blankLine }) : /* @__PURE__ */ jsx2(PdfText, { style: styles.fieldValue, children: value })
  ] });
}
function InvoicePdf({ order, issuedAt = /* @__PURE__ */ new Date(), seller }) {
  const profile = seller || getArvaSellerProfile();
  const lines = buildInvoiceLines(order);
  const totals = buildInvoiceTotals(lines, order);
  const invoiceNo = invoiceNumberFromOrder(order);
  const issueDate = formatInvoiceIssueDate(issuedAt);
  const buyerName = formatBuyerDisplayName(order && order.name);
  const buyerPhone = formatBuyerPhone(order && order.phone);
  const orderRef = String(order && order.number || "").trim();
  const words = invoiceAmountInWords(totals);
  return /* @__PURE__ */ jsx2(
    Document,
    {
      title: `${invoiceNo} \u2014 \u0441\u0447\u0451\u0442-\u0444\u0430\u043A\u0442\u0443\u0440\u0430`,
      author: "ARVA",
      subject: "\u0421\u0447\u0451\u0442-\u0444\u0430\u043A\u0442\u0443\u0440\u0430",
      language: "ru",
      children: /* @__PURE__ */ jsxs(Page, { size: "A4", style: styles.page, children: [
        /* @__PURE__ */ jsx2(
          PdfText,
          {
            variant: "display",
            style: styles.watermark,
            fixed: true,
            children: "\u041E\u0411\u0420\u0410\u0417\u0415\u0426"
          }
        ),
        /* @__PURE__ */ jsxs(View, { style: styles.topRow, children: [
          /* @__PURE__ */ jsxs(View, { children: [
            /* @__PURE__ */ jsx2(PdfText, { variant: "display", style: styles.brand, children: pdfTheme.brand.name }),
            /* @__PURE__ */ jsx2(PdfText, { style: styles.brandSub, children: pdfTheme.brand.tagline })
          ] }),
          /* @__PURE__ */ jsxs(View, { children: [
            /* @__PURE__ */ jsx2(PdfText, { variant: "display", style: styles.docTitle, children: "\u0421\u0447\u0451\u0442-\u0444\u0430\u043A\u0442\u0443\u0440\u0430" }),
            /* @__PURE__ */ jsxs(PdfText, { style: styles.metaLine, children: [
              "\u2116 ",
              invoiceNo
            ] }),
            /* @__PURE__ */ jsxs(PdfText, { style: styles.metaLine, children: [
              "\u043E\u0442 ",
              issueDate
            ] }),
            orderRef ? /* @__PURE__ */ jsxs(PdfText, { style: styles.metaMute, children: [
              "\u0417\u0430\u043A\u0430\u0437 ",
              orderRef
            ] }) : null,
            /* @__PURE__ */ jsx2(View, { style: styles.sampleStamp, children: /* @__PURE__ */ jsx2(PdfText, { style: styles.sampleStampText, children: "\u041E\u0411\u0420\u0410\u0417\u0415\u0426" }) })
          ] })
        ] }),
        /* @__PURE__ */ jsx2(View, { style: styles.section, children: /* @__PURE__ */ jsxs(View, { style: styles.parties, children: [
          /* @__PURE__ */ jsxs(View, { style: styles.partyBox, children: [
            /* @__PURE__ */ jsx2(PdfText, { style: styles.partyLabel, children: "\u041F\u043E\u0441\u0442\u0430\u0432\u0449\u0438\u043A (\u043F\u0440\u043E\u0434\u0430\u0432\u0435\u0446)" }),
            /* @__PURE__ */ jsx2(PdfText, { style: styles.partyName, children: profile.legalName }),
            /* @__PURE__ */ jsx2(Field, { label: "\u0418\u0418\u041D / \u0411\u0418\u041D", value: profile.iin }),
            /* @__PURE__ */ jsx2(Field, { label: "\u0410\u0434\u0440\u0435\u0441", value: profile.address }),
            /* @__PURE__ */ jsx2(Field, { label: "\u0411\u0430\u043D\u043A", value: profile.bankName }),
            /* @__PURE__ */ jsx2(Field, { label: "\u0418\u0418\u041A", value: profile.iik }),
            /* @__PURE__ */ jsx2(Field, { label: "\u0411\u0418\u041A", value: profile.bik })
          ] }),
          /* @__PURE__ */ jsxs(View, { style: styles.partyBox, children: [
            /* @__PURE__ */ jsx2(PdfText, { style: styles.partyLabel, children: "\u041F\u043E\u043A\u0443\u043F\u0430\u0442\u0435\u043B\u044C" }),
            buyerName ? /* @__PURE__ */ jsx2(PdfText, { style: styles.partyName, children: buyerName }) : /* @__PURE__ */ jsx2(Field, { label: "\u0424\u0418\u041E", blank: true }),
            /* @__PURE__ */ jsx2(Field, { label: "\u0422\u0435\u043B\u0435\u0444\u043E\u043D", value: buyerPhone }),
            /* @__PURE__ */ jsx2(Field, { label: "\u0418\u0418\u041D / \u0411\u0418\u041D", blank: true }),
            /* @__PURE__ */ jsx2(Field, { label: "\u0410\u0434\u0440\u0435\u0441", blank: true }),
            /* @__PURE__ */ jsx2(Field, { label: "\u0411\u0430\u043D\u043A", blank: true }),
            /* @__PURE__ */ jsx2(Field, { label: "\u0418\u0418\u041A", blank: true })
          ] })
        ] }) }),
        /* @__PURE__ */ jsxs(View, { style: styles.table, children: [
          /* @__PURE__ */ jsxs(View, { style: styles.tableHead, children: [
            /* @__PURE__ */ jsx2(PdfText, { style: [styles.th, styles.colNum], children: "\u2116" }),
            /* @__PURE__ */ jsx2(PdfText, { style: [styles.th, styles.colName], children: "\u041D\u0430\u0438\u043C\u0435\u043D\u043E\u0432\u0430\u043D\u0438\u0435" }),
            /* @__PURE__ */ jsx2(PdfText, { style: [styles.th, styles.colSku], children: "\u0410\u0440\u0442\u0438\u043A\u0443\u043B" }),
            /* @__PURE__ */ jsx2(PdfText, { style: [styles.th, styles.colQty], children: "\u041A\u043E\u043B-\u0432\u043E" }),
            /* @__PURE__ */ jsx2(PdfText, { style: [styles.th, styles.colPrice], children: "\u0426\u0435\u043D\u0430" }),
            /* @__PURE__ */ jsx2(PdfText, { style: [styles.th, styles.colSum], children: "\u0421\u0443\u043C\u043C\u0430" })
          ] }),
          lines.length ? lines.map((line, index) => /* @__PURE__ */ jsxs(
            View,
            {
              style: [styles.tableRow, index === lines.length - 1 ? styles.tableRowLast : null],
              wrap: false,
              children: [
                /* @__PURE__ */ jsx2(PdfText, { style: [styles.td, styles.colNum], children: line.index }),
                /* @__PURE__ */ jsxs(View, { style: styles.colName, children: [
                  /* @__PURE__ */ jsx2(PdfText, { style: styles.td, children: line.name }),
                  line.fit ? /* @__PURE__ */ jsxs(PdfText, { style: styles.tdMute, children: [
                    "\u0420\u0430\u0437\u043C\u0435\u0440: ",
                    line.fit
                  ] }) : null
                ] }),
                /* @__PURE__ */ jsx2(PdfText, { style: [styles.td, styles.colSku], children: line.sku || "\u2014" }),
                /* @__PURE__ */ jsx2(PdfText, { style: [styles.td, styles.colQty], children: line.qty }),
                /* @__PURE__ */ jsx2(PdfText, { style: [styles.td, styles.colPrice], children: line.priceText }),
                /* @__PURE__ */ jsx2(PdfText, { style: [styles.td, styles.colSum], children: line.sumText })
              ]
            },
            `line-${line.index}`
          )) : /* @__PURE__ */ jsx2(View, { style: [styles.tableRow, styles.tableRowLast], children: /* @__PURE__ */ jsx2(PdfText, { style: styles.td, children: "\u041D\u0435\u0442 \u043F\u043E\u0437\u0438\u0446\u0438\u0439 \u0432 \u0437\u0430\u043A\u0430\u0437\u0435" }) })
        ] }),
        /* @__PURE__ */ jsxs(View, { style: styles.totalsBlock, children: [
          /* @__PURE__ */ jsxs(View, { style: styles.totalLine, children: [
            /* @__PURE__ */ jsx2(PdfText, { style: styles.totalLabel, children: "\u0418\u0442\u043E\u0433\u043E" }),
            /* @__PURE__ */ jsx2(PdfText, { style: styles.totalValue, children: totals.totalText })
          ] }),
          /* @__PURE__ */ jsxs(View, { style: styles.totalLine, children: [
            /* @__PURE__ */ jsx2(PdfText, { style: styles.totalLabel, children: "\u041D\u0414\u0421" }),
            /* @__PURE__ */ jsx2(View, { style: styles.vatBlank })
          ] }),
          /* @__PURE__ */ jsxs(View, { style: styles.totalLine, children: [
            /* @__PURE__ */ jsx2(PdfText, { style: styles.totalLabel, children: "\u0412\u0441\u0435\u0433\u043E \u043A \u043E\u043F\u043B\u0430\u0442\u0435" }),
            /* @__PURE__ */ jsx2(PdfText, { style: styles.totalValue, children: totals.totalText })
          ] })
        ] }),
        /* @__PURE__ */ jsxs(View, { style: styles.wordsBox, children: [
          /* @__PURE__ */ jsx2(PdfText, { style: styles.wordsLabel, children: "\u0421\u0443\u043C\u043C\u0430 \u043F\u0440\u043E\u043F\u0438\u0441\u044C\u044E" }),
          /* @__PURE__ */ jsx2(PdfText, { style: styles.wordsValue, children: words })
        ] }),
        /* @__PURE__ */ jsxs(View, { style: styles.signs, children: [
          /* @__PURE__ */ jsxs(View, { style: styles.signCol, children: [
            /* @__PURE__ */ jsx2(PdfText, { style: styles.signTitle, children: "\u041F\u043E\u0441\u0442\u0430\u0432\u0449\u0438\u043A" }),
            /* @__PURE__ */ jsx2(View, { style: styles.signLine }),
            /* @__PURE__ */ jsx2(PdfText, { style: styles.signHint, children: "\u043F\u043E\u0434\u043F\u0438\u0441\u044C / \u0440\u0430\u0441\u0448\u0438\u0444\u0440\u043E\u0432\u043A\u0430" })
          ] }),
          /* @__PURE__ */ jsxs(View, { style: styles.signCol, children: [
            /* @__PURE__ */ jsx2(PdfText, { style: styles.signTitle, children: "\u041F\u043E\u043A\u0443\u043F\u0430\u0442\u0435\u043B\u044C" }),
            /* @__PURE__ */ jsx2(View, { style: styles.signLine }),
            /* @__PURE__ */ jsx2(PdfText, { style: styles.signHint, children: "\u043F\u043E\u0434\u043F\u0438\u0441\u044C / \u0440\u0430\u0441\u0448\u0438\u0444\u0440\u043E\u0432\u043A\u0430" })
          ] })
        ] }),
        /* @__PURE__ */ jsx2(PdfText, { style: styles.footerNote, children: profile.demoNotice })
      ] })
    }
  );
}

// scripts/pdf-invoice-entry.jsx
import { jsx as jsx3 } from "react/jsx-runtime";
async function streamToBuffer(stream) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    stream.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    stream.on("end", () => resolve(Buffer.concat(chunks)));
    stream.on("error", reject);
    if (typeof stream.resume === "function") stream.resume();
  });
}
async function run(root) {
  registerPdfFonts(Font, path.join(root, "public", "fonts", "pdf"));
  let order = null;
  try {
    const res = await fetch("http://127.0.0.1:8765/api/products", { cache: "no-store" });
    const data = await res.json();
    const product = (data.products || []).find((p) => p && p.id) || null;
    const snapshotPath = path.join(root, "scripts", ".invoice-order-sample.json");
    if (fs.existsSync(snapshotPath)) {
      order = JSON.parse(fs.readFileSync(snapshotPath, "utf8"));
    } else if (product) {
      order = {
        id: "sample-check",
        number: "ARVA-009",
        created: "2026-11-02T16:12:44.6022982Z",
        name: "\u0422\u0435\u0441\u0442 \u0414\u0438\u0430\u0433\u043D\u043E\u0441\u0442\u0438\u043A\u0430",
        phone: "77001234567",
        channel: "whatsapp",
        status: "new",
        items: [{
          id: product.id,
          name: product.name,
          sku: product.sku || "",
          fit: product.fit || "",
          qty: 1,
          price: Number(product.price) || 0,
          currency: product.currency || "KZT"
        }],
        totals: { [product.currency || "KZT"]: Number(product.price) || 0 },
        totalText: ""
      };
    }
  } catch (error) {
    throw new Error("\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043F\u043E\u0434\u0433\u043E\u0442\u043E\u0432\u0438\u0442\u044C \u0437\u0430\u043A\u0430\u0437 \u0434\u043B\u044F \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0438: " + error.message);
  }
  if (!order || !Array.isArray(order.items) || !order.items.length) {
    throw new Error("\u041D\u0435\u0442 \u0437\u0430\u043A\u0430\u0437\u0430 \u0441 \u043F\u043E\u0437\u0438\u0446\u0438\u044F\u043C\u0438 \u0434\u043B\u044F \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0438");
  }
  const issuedAt = /* @__PURE__ */ new Date("2026-11-18T08:00:00Z");
  const seller = getArvaSellerProfile();
  const lines = buildInvoiceLines(order);
  const totals = buildInvoiceTotals(lines, order);
  const words = invoiceAmountInWords(totals);
  const element = /* @__PURE__ */ jsx3(InvoicePdf, { order, issuedAt, seller });
  const stream = await pdf(element).toBuffer();
  const buffer = await streamToBuffer(stream);
  const outDir = path.join(root, "_pdf_samples");
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, `ARVA_Invoice_${order.number || "sample"}.pdf`);
  fs.writeFileSync(outFile, buffer);
  return {
    outFile,
    bytes: buffer.length,
    invoiceNo: invoiceNumberFromOrder(order),
    orderNumber: order.number,
    buyer: order.name,
    lines: lines.length,
    totalText: totals.totalText,
    words,
    demoNotice: seller.demoNotice,
    sellerName: seller.legalName
  };
}
export {
  run
};
