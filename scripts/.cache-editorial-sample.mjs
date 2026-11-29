// scripts/pdf-editorial-entry.jsx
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

// src/modules/pdf/images.js
var JPEG_OK = /^data:image\/jpeg/i;
var PNG_OK = /^data:image\/png/i;
async function toPdfImageSrc(src) {
  const value = String(src || "").trim();
  if (!value) return "";
  if (JPEG_OK.test(value) || PNG_OK.test(value)) return value;
  if (typeof document === "undefined") {
    throw new Error("\u041A\u043E\u043D\u0432\u0435\u0440\u0442\u0430\u0446\u0438\u044F \u0438\u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u0438\u044F \u0432 JPEG \u0434\u043E\u0441\u0442\u0443\u043F\u043D\u0430 \u0442\u043E\u043B\u044C\u043A\u043E \u0432 \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0435.");
  }
  const image = await loadHtmlImage(value);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, image.naturalWidth || image.width || 1);
  canvas.height = Math.max(1, image.naturalHeight || image.height || 1);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043F\u043E\u0434\u0433\u043E\u0442\u043E\u0432\u0438\u0442\u044C \u0444\u043E\u0442\u043E \u0434\u043B\u044F PDF.");
  ctx.fillStyle = "#F5F1EB";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0);
  return canvas.toDataURL("image/jpeg", 0.88);
}
function loadHtmlImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("\u041D\u0435 \u043F\u043E\u043B\u0443\u0447\u0438\u043B\u043E\u0441\u044C \u043F\u0440\u043E\u0447\u0438\u0442\u0430\u0442\u044C \u0444\u043E\u0442\u043E \u0434\u043B\u044F PDF."));
    image.src = src;
  });
}

// src/modules/pdf/photos.js
function storefrontProductImages(product) {
  if (!product) return [];
  if (Array.isArray(product.images) && product.images.length) return product.images.filter(Boolean);
  if (product.image) return [product.image];
  return [];
}
function dedupeSrcList(list) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const raw of list) {
    const src = String(raw || "").trim();
    if (!src || seen.has(src)) continue;
    seen.add(src);
    out.push(src);
  }
  return out;
}
function collectProductPhotoSrcs(product, photoMode = "main") {
  const fromStorefront = storefrontProductImages(product);
  const single = String(product && product.image || "").trim();
  if (photoMode === "main") {
    const main = fromStorefront[0] || single;
    return main ? [main] : [];
  }
  const merged = [...fromStorefront];
  if (single) merged.push(single);
  return dedupeSrcList(merged);
}
async function prepareProductPhotos(product, photoMode = "main") {
  const name = String(product && product.name || "\u0423\u043A\u0440\u0430\u0448\u0435\u043D\u0438\u0435");
  const srcs = collectProductPhotoSrcs(product, photoMode);
  if (!srcs.length) {
    console.warn(`[ARVA PDF] \u041D\u0435\u0442 \u0444\u043E\u0442\u043E \u0443 \xAB${name}\xBB \u2014 \u0432 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0435 \u0431\u0443\u0434\u0435\u0442 \u0437\u0430\u0433\u043B\u0443\u0448\u043A\u0430 ARVA.`);
    return [""];
  }
  const ready = [];
  for (const src of srcs) {
    try {
      const converted = await toPdfImageSrc(src);
      if (converted) {
        ready.push(converted);
      } else {
        console.warn(`[ARVA PDF] \u041F\u0443\u0441\u0442\u043E\u0435 \u0444\u043E\u0442\u043E \u0443 \xAB${name}\xBB \u2014 \u0437\u0430\u0433\u043B\u0443\u0448\u043A\u0430 ARVA.`);
        ready.push("");
      }
    } catch (error) {
      const detail = error && error.message ? String(error.message) : "\u043E\u0448\u0438\u0431\u043A\u0430 \u0447\u0442\u0435\u043D\u0438\u044F";
      console.warn(`[ARVA PDF] \u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0437\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044C \u0444\u043E\u0442\u043E \xAB${name}\xBB: ${detail}. \u0421\u0442\u0430\u0432\u043B\u044E \u0437\u0430\u0433\u043B\u0443\u0448\u043A\u0443 ARVA.`);
      ready.push("");
    }
  }
  if (ready.every((item) => !item)) return [""];
  return ready;
}
async function prepareCatalogProducts(products, photoMode = "main") {
  const list = Array.isArray(products) ? products.filter(Boolean) : [];
  const out = [];
  for (const product of list) {
    const pdfPhotos = await prepareProductPhotos(product, photoMode);
    out.push({ ...product, pdfPhotos });
  }
  return out;
}

// src/modules/pdf/EditorialCatalogPdf.jsx
import { Document, Page, View, Image as Image2, StyleSheet } from "@react-pdf/renderer";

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
function formatPdfStatus(status) {
  const value = String(status || "").trim().toLowerCase();
  if (value === "sold" || value === "\u043F\u0440\u043E\u0434\u0430\u043D\u043E") return "\u041F\u0440\u043E\u0434\u0430\u043D\u043E";
  if (value === "reserved" || value === "\u0431\u0440\u043E\u043D\u044C" || value === "reserve") return "\u0411\u0440\u043E\u043D\u044C";
  if (!value) return "";
  return "\u0412 \u043D\u0430\u043B\u0438\u0447\u0438\u0438";
}
function formatPdfStatusMark(status) {
  const label = formatPdfStatus(status);
  if (label === "\u041F\u0440\u043E\u0434\u0430\u043D\u043E" || label === "\u0411\u0440\u043E\u043D\u044C") return label;
  return "";
}
var PDF_CATEGORY_TYPE = {
  \u0447\u043E\u043A\u0435\u0440: "\u0427\u043E\u043A\u0435\u0440",
  \u0447\u043E\u043A\u0435\u0440\u044B: "\u0427\u043E\u043A\u0435\u0440",
  \u0431\u0440\u0430\u0441\u043B\u0435\u0442: "\u0411\u0440\u0430\u0441\u043B\u0435\u0442",
  \u0431\u0440\u0430\u0441\u043B\u0435\u0442\u044B: "\u0411\u0440\u0430\u0441\u043B\u0435\u0442",
  \u0441\u0435\u0440\u044C\u0433\u0438: "\u0421\u0435\u0440\u044C\u0433\u0438",
  \u043A\u043E\u043C\u043F\u043B\u0435\u043A\u0442: "\u041A\u043E\u043C\u043F\u043B\u0435\u043A\u0442",
  \u043A\u043E\u043C\u043F\u043B\u0435\u043A\u0442\u044B: "\u041A\u043E\u043C\u043F\u043B\u0435\u043A\u0442",
  \u043A\u043E\u043B\u044C\u0435: "\u041A\u043E\u043B\u044C\u0435",
  \u0430\u043D\u043A\u043B\u0435\u0442: "\u0410\u043D\u043A\u043B\u0435\u0442",
  \u0430\u043D\u043A\u043B\u0435\u0442\u044B: "\u0410\u043D\u043A\u043B\u0435\u0442",
  \u0434\u0440\u0443\u0433\u043E\u0435: ""
};
function formatPdfProductTitle(product) {
  const name = String(product && product.name || "").trim();
  const category = String(product && product.category || "").trim();
  const type = PDF_CATEGORY_TYPE[category.toLowerCase()];
  if (!type) return name || "\u0423\u043A\u0440\u0430\u0448\u0435\u043D\u0438\u0435";
  if (!name) return type;
  const nameLower = name.toLocaleLowerCase("ru-RU");
  const typeLower = type.toLocaleLowerCase("ru-RU");
  if (nameLower === typeLower || nameLower.startsWith(typeLower + " ")) return name;
  return `${type} ${name}`;
}

// src/modules/pdf/editorialLayout.js
var CATEGORY_ORDER = [
  "\u0447\u043E\u043A\u0435\u0440",
  "\u0447\u043E\u043A\u0435\u0440\u044B",
  "\u0431\u0440\u0430\u0441\u043B\u0435\u0442",
  "\u0431\u0440\u0430\u0441\u043B\u0435\u0442\u044B",
  "\u0441\u0435\u0440\u044C\u0433\u0438",
  "\u0441\u0435\u0440\u044C\u0433\u0430",
  "\u043A\u043E\u043B\u044C\u0435",
  "\u043A\u043E\u043C\u043F\u043B\u0435\u043A\u0442",
  "\u043A\u043E\u043C\u043F\u043B\u0435\u043A\u0442\u044B",
  "\u0430\u043D\u043A\u043B\u0435\u0442",
  "\u0430\u043D\u043A\u043B\u0435\u0442\u044B",
  "\u0434\u0440\u0443\u0433\u043E\u0435"
];
var CATEGORY_TITLE = {
  \u0447\u043E\u043A\u0435\u0440: "\u0427\u043E\u043A\u0435\u0440\u044B",
  \u0447\u043E\u043A\u0435\u0440\u044B: "\u0427\u043E\u043A\u0435\u0440\u044B",
  \u0431\u0440\u0430\u0441\u043B\u0435\u0442: "\u0411\u0440\u0430\u0441\u043B\u0435\u0442\u044B",
  \u0431\u0440\u0430\u0441\u043B\u0435\u0442\u044B: "\u0411\u0440\u0430\u0441\u043B\u0435\u0442\u044B",
  \u0441\u0435\u0440\u044C\u0433\u0438: "\u0421\u0435\u0440\u044C\u0433\u0438",
  \u0441\u0435\u0440\u044C\u0433\u0430: "\u0421\u0435\u0440\u044C\u0433\u0438",
  \u043A\u043E\u043B\u044C\u0435: "\u041A\u043E\u043B\u044C\u0435",
  \u043A\u043E\u043C\u043F\u043B\u0435\u043A\u0442: "\u041A\u043E\u043C\u043F\u043B\u0435\u043A\u0442\u044B",
  \u043A\u043E\u043C\u043F\u043B\u0435\u043A\u0442\u044B: "\u041A\u043E\u043C\u043F\u043B\u0435\u043A\u0442\u044B",
  \u0430\u043D\u043A\u043B\u0435\u0442: "\u0410\u043D\u043A\u043B\u0435\u0442\u044B",
  \u0430\u043D\u043A\u043B\u0435\u0442\u044B: "\u0410\u043D\u043A\u043B\u0435\u0442\u044B",
  \u0434\u0440\u0443\u0433\u043E\u0435: "\u041F\u043E\u0434\u0431\u043E\u0440\u043A\u0430"
};
function normalizeCategoryKey(category) {
  const value = String(category || "").trim().toLowerCase();
  return value || "\u0434\u0440\u0443\u0433\u043E\u0435";
}
function categoryPageTitle(category) {
  const key = normalizeCategoryKey(category);
  return CATEGORY_TITLE[key] || String(category || "").trim() || "\u041F\u043E\u0434\u0431\u043E\u0440\u043A\u0430";
}
function categorySortIndex(key) {
  const idx = CATEGORY_ORDER.indexOf(key);
  return idx >= 0 ? idx : CATEGORY_ORDER.length;
}
function groupProductsByCategory(products) {
  const list = Array.isArray(products) ? products.filter(Boolean) : [];
  const map = /* @__PURE__ */ new Map();
  for (const product of list) {
    const key = normalizeCategoryKey(product.category);
    if (!map.has(key)) {
      map.set(key, {
        key,
        title: categoryPageTitle(product.category),
        items: []
      });
    }
    map.get(key).items.push(product);
  }
  return Array.from(map.values()).sort(
    (a, b) => categorySortIndex(a.key) - categorySortIndex(b.key)
  );
}
function pageTitleForItems(items) {
  if (!items.length) return "\u041F\u043E\u0434\u0431\u043E\u0440\u043A\u0430";
  const keys = new Set(items.map((item) => normalizeCategoryKey(item.category)));
  if (keys.size === 1) return categoryPageTitle(items[0].category);
  return "\u041F\u043E\u0434\u0431\u043E\u0440\u043A\u0430";
}
function packEditorialProductPages(products) {
  const groups = groupProductsByCategory(products);
  const pages = [];
  const leftovers = [];
  for (const group of groups) {
    let i = 0;
    while (i + 3 <= group.items.length) {
      const slice = group.items.slice(i, i + 3);
      pages.push({
        title: group.title,
        categoryKey: group.key,
        items: slice
      });
      i += 3;
    }
    if (i < group.items.length) {
      leftovers.push(...group.items.slice(i));
    }
  }
  for (let i = 0; i < leftovers.length; i += 3) {
    const slice = leftovers.slice(i, i + 3);
    const title = pageTitleForItems(slice);
    pages.push({
      title,
      categoryKey: title === "\u041F\u043E\u0434\u0431\u043E\u0440\u043A\u0430" ? "mix" : normalizeCategoryKey(slice[0].category),
      items: slice
    });
  }
  return pages;
}
function buildEditorialToc(productPages) {
  const seen = /* @__PURE__ */ new Set();
  const toc = [];
  productPages.forEach((page, index) => {
    const key = page.categoryKey || page.title;
    if (seen.has(key)) return;
    seen.add(key);
    toc.push({
      title: page.title,
      pageNumber: index + 3
    });
  });
  return toc;
}
function productShortDescription(product) {
  const note = String(product && product.note || "").trim();
  if (note) return note;
  const extra = String(product && product.extra || "").trim();
  return extra;
}
function productMainPhoto(product) {
  const photos = Array.isArray(product && product.pdfPhotos) ? product.pdfPhotos : [];
  return photos.find(Boolean) || "";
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

// src/modules/pdf/EditorialCatalogPdf.jsx
import { jsx as jsx2, jsxs } from "react/jsx-runtime";
var PAGE_W = 595.28;
var PAGE_H = 841.89;
var MARGIN = pdfTheme.page.margin;
var CONTENT_W = PAGE_W - MARGIN * 2;
var SLOGAN = "\u0423\u043A\u0440\u0430\u0448\u0435\u043D\u0438\u044F \u0441 \u0445\u0430\u0440\u0430\u043A\u0442\u0435\u0440\u043E\u043C";
var BRAND_HEADLINE = "\u041F\u043E\u0442\u043E\u043C\u0443 \u0447\u0442\u043E \u0432 \u0443\u043A\u0440\u0430\u0448\u0435\u043D\u0438\u044F\u0445 \u2014 \u0442\u0432\u043E\u044F \u0438\u0441\u0442\u043E\u0440\u0438\u044F";
var BRAND_COPY = "ArVa \u2014 \u0430\u0432\u0442\u043E\u0440\u0441\u043A\u0438\u0435 \u0443\u043A\u0440\u0430\u0448\u0435\u043D\u0438\u044F \u0440\u0443\u0447\u043D\u043E\u0439 \u0440\u0430\u0431\u043E\u0442\u044B \u0438\u0437 \u043D\u0430\u0442\u0443\u0440\u0430\u043B\u044C\u043D\u043E\u0433\u043E \u0436\u0435\u043C\u0447\u0443\u0433\u0430 \u0438 \u043F\u0440\u0438\u0440\u043E\u0434\u043D\u044B\u0445 \u043A\u0430\u043C\u043D\u0435\u0439. \u041A\u0430\u0436\u0434\u043E\u0435 \u0443\u043A\u0440\u0430\u0448\u0435\u043D\u0438\u0435 \u0441\u043E\u0437\u0434\u0430\u0451\u0442\u0441\u044F \u0441 \u0432\u043D\u0438\u043C\u0430\u043D\u0438\u0435\u043C \u043A \u0434\u0435\u0442\u0430\u043B\u044F\u043C, \u0447\u0442\u043E\u0431\u044B \u043F\u043E\u0434\u0447\u0435\u0440\u043A\u043D\u0443\u0442\u044C \u0438\u043D\u0434\u0438\u0432\u0438\u0434\u0443\u0430\u043B\u044C\u043D\u043E\u0441\u0442\u044C \u0436\u0435\u043D\u0449\u0438\u043D\u044B.";
var CARE_TIPS = [
  "\u0418\u0437\u0431\u0435\u0433\u0430\u0439\u0442\u0435 \u043A\u043E\u043D\u0442\u0430\u043A\u0442\u0430 \u0441 \u0432\u043E\u0434\u043E\u0439, \u043A\u043E\u0441\u043C\u0435\u0442\u0438\u043A\u043E\u0439 \u0438 \u043F\u0430\u0440\u0444\u044E\u043C\u043E\u043C.",
  "\u0425\u0440\u0430\u043D\u0438\u0442\u0435 \u0443\u043A\u0440\u0430\u0448\u0435\u043D\u0438\u044F \u0432 \u043E\u0442\u0434\u0435\u043B\u044C\u043D\u043E\u0439 \u043A\u043E\u0440\u043E\u0431\u043E\u0447\u043A\u0435 \u0438\u043B\u0438 \u043C\u0435\u0448\u043E\u0447\u043A\u0435.",
  "\u0421\u043D\u0438\u043C\u0430\u0439\u0442\u0435 \u043F\u0435\u0440\u0435\u0434 \u0441\u043D\u043E\u043C \u0438 \u0430\u043A\u0442\u0438\u0432\u043D\u044B\u043C \u0441\u043F\u043E\u0440\u0442\u043E\u043C.",
  "\u041F\u0440\u043E\u0442\u0438\u0440\u0430\u0439\u0442\u0435 \u043C\u044F\u0433\u043A\u043E\u0439 \u0441\u0443\u0445\u043E\u0439 \u0442\u043A\u0430\u043D\u044C\u044E \u043F\u043E\u0441\u043B\u0435 \u043D\u043E\u0441\u043A\u0438."
];
var ROW_PHOTO = 188;
var ROW_GAP = 16;
var styles = StyleSheet.create({
  page: {
    backgroundColor: pdfTheme.colors.bg,
    color: pdfTheme.colors.ink
  },
  cover: {
    paddingTop: 36,
    paddingBottom: MARGIN,
    paddingHorizontal: MARGIN,
    height: PAGE_H
  },
  coverBrand: {
    fontSize: 48,
    fontWeight: 500,
    color: pdfTheme.colors.ink,
    letterSpacing: 1,
    marginBottom: 6
  },
  coverTitle: {
    fontSize: 11,
    fontWeight: 500,
    color: pdfTheme.colors.mute,
    letterSpacing: 2.4,
    textTransform: "uppercase",
    marginBottom: 18
  },
  coverPhoto: {
    height: 560,
    backgroundColor: pdfTheme.colors.bgSoft,
    borderRadius: 6,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center"
  },
  coverImage: {
    width: "100%",
    height: "100%",
    objectFit: "contain"
  },
  coverSloganBox: {
    marginTop: 16,
    alignSelf: "flex-start",
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: pdfTheme.colors.bgSoft,
    borderRadius: 4,
    borderLeftWidth: 2,
    borderLeftColor: pdfTheme.colors.accent
  },
  coverSlogan: {
    fontSize: 12,
    fontWeight: 500,
    color: pdfTheme.colors.ink
  },
  brandPage: {
    paddingTop: MARGIN,
    paddingBottom: MARGIN + 20,
    paddingHorizontal: MARGIN
  },
  brandHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 18,
    gap: 12
  },
  brandHeaderName: {
    fontSize: 16,
    fontWeight: 500,
    color: pdfTheme.colors.ink,
    letterSpacing: 1
  },
  brandHeaderLine: {
    flexGrow: 1,
    height: 1,
    backgroundColor: pdfTheme.colors.line
  },
  brandSplit: {
    flexDirection: "row",
    gap: 18
  },
  brandCopyCol: {
    width: CONTENT_W * 0.48,
    paddingRight: 4
  },
  brandPhotoCol: {
    width: CONTENT_W * 0.52 - 18
  },
  brandHeadline: {
    fontSize: 18,
    fontWeight: 500,
    lineHeight: 1.3,
    marginBottom: 12,
    color: pdfTheme.colors.ink
  },
  brandBody: {
    fontSize: 9.5,
    lineHeight: 1.45,
    color: pdfTheme.colors.ink,
    marginBottom: 18
  },
  tocLabel: {
    fontSize: 8,
    fontWeight: 600,
    color: pdfTheme.colors.accent,
    letterSpacing: 1.2,
    marginBottom: 8,
    textTransform: "uppercase"
  },
  tocRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginBottom: 8
  },
  tocNum: {
    fontSize: 11,
    fontWeight: 500,
    color: pdfTheme.colors.ink,
    width: 28
  },
  tocTitle: {
    fontSize: 11,
    color: pdfTheme.colors.ink,
    flexGrow: 1
  },
  tocDots: {
    flexGrow: 1,
    borderBottomWidth: 1,
    borderBottomColor: pdfTheme.colors.line,
    marginHorizontal: 6,
    marginBottom: 3
  },
  brandPhoto: {
    height: 420,
    backgroundColor: pdfTheme.colors.bgSoft,
    borderRadius: 6,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center"
  },
  brandFooterNote: {
    marginTop: 16,
    fontSize: 10,
    fontWeight: 500,
    color: pdfTheme.colors.accent
  },
  productPage: {
    paddingTop: MARGIN,
    paddingBottom: MARGIN + 24,
    paddingHorizontal: MARGIN
  },
  productHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
    gap: 10
  },
  productHeaderBrand: {
    fontSize: 12,
    fontWeight: 500,
    letterSpacing: 1.2,
    color: pdfTheme.colors.ink
  },
  productHeaderLine: {
    flexGrow: 1,
    height: 1,
    backgroundColor: pdfTheme.colors.line
  },
  productHeaderSection: {
    fontSize: 12,
    fontWeight: 500,
    color: pdfTheme.colors.ink
  },
  productRow: {
    flexDirection: "row",
    gap: 14,
    marginBottom: ROW_GAP,
    alignItems: "flex-start"
  },
  productPhoto: {
    width: ROW_PHOTO,
    height: ROW_PHOTO,
    backgroundColor: pdfTheme.colors.bgSoft,
    borderRadius: 6,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center"
  },
  productImage: {
    width: "100%",
    height: "100%",
    objectFit: "contain"
  },
  productInfo: {
    flexGrow: 1,
    width: CONTENT_W - ROW_PHOTO - 14,
    paddingTop: 4,
    paddingRight: 4
  },
  productName: {
    fontSize: 13,
    fontWeight: 500,
    marginBottom: 5,
    lineHeight: 1.25,
    color: pdfTheme.colors.ink
  },
  productCategory: {
    fontSize: 8,
    color: pdfTheme.colors.accent,
    letterSpacing: 0.8,
    marginBottom: 4,
    textTransform: "uppercase"
  },
  productDesc: {
    fontSize: 8.5,
    lineHeight: 1.35,
    color: pdfTheme.colors.mute,
    marginBottom: 6
  },
  productMeta: {
    fontSize: 8.5,
    color: pdfTheme.colors.ink,
    marginBottom: 2
  },
  productMetaLabel: {
    fontSize: 8,
    color: pdfTheme.colors.mute,
    marginBottom: 1
  },
  productPrice: {
    fontSize: 13,
    fontWeight: 600,
    color: pdfTheme.colors.ink,
    marginTop: 8
  },
  productStatus: {
    fontSize: 8,
    color: pdfTheme.colors.mute,
    marginTop: 3
  },
  pageNum: {
    position: "absolute",
    right: MARGIN,
    bottom: 16,
    fontSize: 10,
    color: pdfTheme.colors.mute
  },
  closing: {
    paddingTop: MARGIN + 8,
    paddingBottom: MARGIN,
    paddingHorizontal: MARGIN
  },
  closingHeader: {
    fontSize: 22,
    fontWeight: 500,
    marginBottom: 16,
    color: pdfTheme.colors.ink
  },
  closingSplit: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 20
  },
  closingTips: {
    width: CONTENT_W * 0.52,
    gap: 10
  },
  tipRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 8,
    alignItems: "flex-start"
  },
  tipMark: {
    width: 14,
    fontSize: 10,
    color: pdfTheme.colors.accent,
    fontWeight: 600
  },
  tipText: {
    flexGrow: 1,
    fontSize: 9.5,
    lineHeight: 1.4,
    color: pdfTheme.colors.ink
  },
  closingPhoto: {
    width: CONTENT_W * 0.48 - 16,
    height: 280,
    backgroundColor: pdfTheme.colors.bgSoft,
    borderRadius: 6,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center"
  },
  closingThanks: {
    fontSize: 12,
    fontWeight: 500,
    color: pdfTheme.colors.ink,
    marginBottom: 6
  },
  closingSign: {
    fontSize: 10,
    color: pdfTheme.colors.mute,
    marginBottom: 18
  },
  closingBrandRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    borderTopWidth: 1,
    borderTopColor: pdfTheme.colors.line,
    paddingTop: 14
  },
  closingBrand: {
    fontSize: 20,
    fontWeight: 500,
    color: pdfTheme.colors.ink,
    letterSpacing: 1
  },
  closingSlogan: {
    fontSize: 9,
    color: pdfTheme.colors.mute,
    marginTop: 4
  },
  closingIg: {
    fontSize: 11,
    fontWeight: 500,
    color: pdfTheme.colors.accent
  },
  closingExtra: {
    fontSize: 8.5,
    color: pdfTheme.colors.mute,
    marginTop: 4,
    textAlign: "right"
  },
  placeholder: {
    fontSize: 16,
    fontWeight: 500,
    color: pdfTheme.colors.accent,
    letterSpacing: 2
  }
});
function textOrEmpty(value) {
  return String(value || "").trim();
}
function clipText(value, max) {
  const text = textOrEmpty(value);
  if (!text) return "";
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(0, max - 1)).trim()}\u2026`;
}
function formatPageNum(n) {
  const value = Number(n) || 0;
  return String(value).padStart(2, "0");
}
function formatWhatsApp(digits) {
  const value = String(digits || "").replace(/\D/g, "");
  if (value.length === 11 && value.startsWith("7")) {
    return `+7 ${value.slice(1, 4)} ${value.slice(4, 7)} ${value.slice(7, 9)} ${value.slice(9)}`;
  }
  if (value) return `+${value}`;
  return "";
}
function CoverPage({ title, coverSrc }) {
  return /* @__PURE__ */ jsx2(Page, { size: pdfTheme.page.size, style: styles.page, children: /* @__PURE__ */ jsxs(View, { style: styles.cover, children: [
    /* @__PURE__ */ jsx2(PdfText, { variant: "display", style: styles.coverBrand, children: pdfTheme.brand.name }),
    /* @__PURE__ */ jsx2(PdfText, { style: styles.coverTitle, children: textOrEmpty(title) || "\u041A\u0430\u0442\u0430\u043B\u043E\u0433 \u0443\u043A\u0440\u0430\u0448\u0435\u043D\u0438\u0439" }),
    /* @__PURE__ */ jsx2(View, { style: styles.coverPhoto, children: coverSrc ? /* @__PURE__ */ jsx2(Image2, { src: coverSrc, style: styles.coverImage }) : /* @__PURE__ */ jsx2(PdfText, { variant: "display", style: styles.placeholder, children: pdfTheme.brand.name }) }),
    /* @__PURE__ */ jsx2(View, { style: styles.coverSloganBox, children: /* @__PURE__ */ jsx2(PdfText, { variant: "display", style: styles.coverSlogan, children: SLOGAN }) })
  ] }) });
}
function BrandPage({ brandSrc, toc }) {
  return /* @__PURE__ */ jsx2(Page, { size: pdfTheme.page.size, style: styles.page, children: /* @__PURE__ */ jsxs(View, { style: styles.brandPage, children: [
    /* @__PURE__ */ jsxs(View, { style: styles.brandHeader, children: [
      /* @__PURE__ */ jsx2(PdfText, { variant: "display", style: styles.brandHeaderName, children: pdfTheme.brand.name }),
      /* @__PURE__ */ jsx2(View, { style: styles.brandHeaderLine })
    ] }),
    /* @__PURE__ */ jsxs(View, { style: styles.brandSplit, children: [
      /* @__PURE__ */ jsxs(View, { style: styles.brandCopyCol, children: [
        /* @__PURE__ */ jsx2(PdfText, { variant: "display", style: styles.brandHeadline, children: BRAND_HEADLINE }),
        /* @__PURE__ */ jsx2(PdfText, { style: styles.brandBody, children: BRAND_COPY }),
        /* @__PURE__ */ jsx2(PdfText, { style: styles.tocLabel, children: "\u0421\u043E\u0434\u0435\u0440\u0436\u0430\u043D\u0438\u0435" }),
        (toc || []).map((item) => /* @__PURE__ */ jsxs(View, { style: styles.tocRow, wrap: false, children: [
          /* @__PURE__ */ jsx2(PdfText, { style: styles.tocNum, children: formatPageNum(item.pageNumber) }),
          /* @__PURE__ */ jsx2(PdfText, { style: styles.tocTitle, children: item.title })
        ] }, `${item.title}-${item.pageNumber}`)),
        /* @__PURE__ */ jsx2(PdfText, { style: styles.brandFooterNote, children: "\u041D\u043E\u0441\u0438 \u0442\u043E, \u0447\u0442\u043E \u0432\u0434\u043E\u0445\u043D\u043E\u0432\u043B\u044F\u0435\u0442" })
      ] }),
      /* @__PURE__ */ jsx2(View, { style: styles.brandPhotoCol, children: /* @__PURE__ */ jsx2(View, { style: styles.brandPhoto, children: brandSrc ? /* @__PURE__ */ jsx2(Image2, { src: brandSrc, style: styles.coverImage }) : /* @__PURE__ */ jsx2(PdfText, { variant: "display", style: styles.placeholder, children: pdfTheme.brand.name }) }) })
    ] })
  ] }) });
}
function ProductRow({ product, showPrices, showStatus, showCategory }) {
  const src = productMainPhoto(product);
  const materials = textOrEmpty(product.materials);
  const fit = textOrEmpty(product.fit);
  const blurb = clipText(productShortDescription(product), 160);
  const price = showPrices ? formatPdfPrice(product.price, product.currency || "KZT") : "";
  const status = showStatus ? formatPdfStatusMark(product.status) : "";
  const category = textOrEmpty(product.category);
  return /* @__PURE__ */ jsxs(View, { style: styles.productRow, wrap: false, children: [
    /* @__PURE__ */ jsx2(View, { style: styles.productPhoto, children: src ? /* @__PURE__ */ jsx2(Image2, { src, style: styles.productImage }) : /* @__PURE__ */ jsx2(PdfText, { variant: "display", style: styles.placeholder, children: pdfTheme.brand.name }) }),
    /* @__PURE__ */ jsxs(View, { style: styles.productInfo, children: [
      showCategory && category ? /* @__PURE__ */ jsx2(PdfText, { style: styles.productCategory, children: category }) : null,
      /* @__PURE__ */ jsx2(PdfText, { variant: "display", style: styles.productName, children: textOrEmpty(product.name) || formatPdfProductTitle(product) }),
      blurb ? /* @__PURE__ */ jsx2(PdfText, { style: styles.productDesc, children: blurb }) : null,
      fit ? /* @__PURE__ */ jsxs(View, { children: [
        /* @__PURE__ */ jsx2(PdfText, { style: styles.productMetaLabel, children: "\u0420\u0430\u0437\u043C\u0435\u0440" }),
        /* @__PURE__ */ jsx2(PdfText, { style: styles.productMeta, children: fit })
      ] }) : null,
      materials ? /* @__PURE__ */ jsxs(View, { children: [
        /* @__PURE__ */ jsx2(PdfText, { style: styles.productMetaLabel, children: "\u041C\u0430\u0442\u0435\u0440\u0438\u0430\u043B\u044B" }),
        /* @__PURE__ */ jsx2(PdfText, { style: styles.productMeta, children: clipText(materials, 90) })
      ] }) : null,
      price ? /* @__PURE__ */ jsx2(PdfText, { style: styles.productPrice, children: price }) : null,
      status ? /* @__PURE__ */ jsx2(PdfText, { style: styles.productStatus, children: status }) : null
    ] })
  ] });
}
function CategoryProductPage({ title, items, showPrices, showStatus, pageNumber }) {
  const mixed = title === "\u041F\u043E\u0434\u0431\u043E\u0440\u043A\u0430";
  return /* @__PURE__ */ jsxs(Page, { size: pdfTheme.page.size, style: styles.page, wrap: false, children: [
    /* @__PURE__ */ jsxs(View, { style: styles.productPage, wrap: false, children: [
      /* @__PURE__ */ jsxs(View, { style: styles.productHeader, children: [
        /* @__PURE__ */ jsx2(PdfText, { variant: "display", style: styles.productHeaderBrand, children: pdfTheme.brand.name }),
        /* @__PURE__ */ jsx2(View, { style: styles.productHeaderLine }),
        /* @__PURE__ */ jsx2(PdfText, { variant: "display", style: styles.productHeaderSection, children: title })
      ] }),
      items.map((product, index) => /* @__PURE__ */ jsx2(
        ProductRow,
        {
          product,
          showPrices,
          showStatus,
          showCategory: mixed
        },
        String(product && product.id || index)
      ))
    ] }),
    /* @__PURE__ */ jsx2(PdfText, { style: styles.pageNum, children: formatPageNum(pageNumber) })
  ] });
}
function ClosingPage({ contacts, closingSrc }) {
  const whatsapp = formatWhatsApp(contacts && contacts.whatsapp);
  const telegram = String(contacts && contacts.telegram || "").trim().replace(/^@/, "");
  return /* @__PURE__ */ jsx2(Page, { size: pdfTheme.page.size, style: styles.page, children: /* @__PURE__ */ jsxs(View, { style: styles.closing, children: [
    /* @__PURE__ */ jsx2(PdfText, { variant: "display", style: styles.closingHeader, children: "\u0423\u0445\u043E\u0434 \u0437\u0430 \u0443\u043A\u0440\u0430\u0448\u0435\u043D\u0438\u044F\u043C\u0438" }),
    /* @__PURE__ */ jsxs(View, { style: styles.closingSplit, children: [
      /* @__PURE__ */ jsxs(View, { style: styles.closingTips, children: [
        CARE_TIPS.map((tip, index) => /* @__PURE__ */ jsxs(View, { style: styles.tipRow, wrap: false, children: [
          /* @__PURE__ */ jsx2(PdfText, { style: styles.tipMark, children: String(index + 1).padStart(2, "0") }),
          /* @__PURE__ */ jsx2(PdfText, { style: styles.tipText, children: tip })
        ] }, tip)),
        /* @__PURE__ */ jsx2(PdfText, { style: [styles.closingThanks, { marginTop: 18 }], children: "\u0421\u043F\u0430\u0441\u0438\u0431\u043E, \u0447\u0442\u043E \u0432\u044B\u0431\u0438\u0440\u0430\u0435\u0442\u0435 ArVa" }),
        /* @__PURE__ */ jsx2(PdfText, { style: styles.closingSign, children: "\u0421 \u043B\u044E\u0431\u043E\u0432\u044C\u044E, \u0432\u0430\u0448 ArVa" })
      ] }),
      /* @__PURE__ */ jsx2(View, { style: styles.closingPhoto, children: closingSrc ? /* @__PURE__ */ jsx2(Image2, { src: closingSrc, style: styles.coverImage }) : /* @__PURE__ */ jsx2(PdfText, { variant: "display", style: styles.placeholder, children: pdfTheme.brand.name }) })
    ] }),
    /* @__PURE__ */ jsxs(View, { style: styles.closingBrandRow, children: [
      /* @__PURE__ */ jsxs(View, { children: [
        /* @__PURE__ */ jsx2(PdfText, { variant: "display", style: styles.closingBrand, children: pdfTheme.brand.name }),
        /* @__PURE__ */ jsx2(PdfText, { style: styles.closingSlogan, children: SLOGAN })
      ] }),
      /* @__PURE__ */ jsxs(View, { children: [
        /* @__PURE__ */ jsx2(PdfText, { style: styles.closingIg, children: pdfTheme.brand.instagram }),
        whatsapp ? /* @__PURE__ */ jsxs(PdfText, { style: styles.closingExtra, children: [
          "WhatsApp ",
          whatsapp
        ] }) : null,
        telegram ? /* @__PURE__ */ jsxs(PdfText, { style: styles.closingExtra, children: [
          "Telegram @",
          telegram
        ] }) : null
      ] })
    ] })
  ] }) });
}
function EditorialCatalogPdf({
  title = "\u041A\u0430\u0442\u0430\u043B\u043E\u0433 \u0443\u043A\u0440\u0430\u0448\u0435\u043D\u0438\u0439",
  products = [],
  showPrices = true,
  showStatus = true,
  coverImageSrc = "",
  brandImageSrc = "",
  closingImageSrc = "",
  contacts = {}
}) {
  const list = Array.isArray(products) ? products.filter(Boolean) : [];
  const productPages = packEditorialProductPages(list);
  const toc = buildEditorialToc(productPages);
  const coverSrc = coverImageSrc || "";
  const brandSrc = brandImageSrc || closingImageSrc || productMainPhoto(list[0]) || "";
  const closingSrc = closingImageSrc || brandImageSrc || productMainPhoto(list[list.length - 1]) || "";
  return /* @__PURE__ */ jsxs(
    Document,
    {
      title: textOrEmpty(title) || "\u041A\u0430\u0442\u0430\u043B\u043E\u0433 \u0443\u043A\u0440\u0430\u0448\u0435\u043D\u0438\u0439",
      author: "ARVA",
      subject: "\u0416\u0443\u0440\u043D\u0430\u043B\u044C\u043D\u044B\u0439 \u043A\u0430\u0442\u0430\u043B\u043E\u0433 \u0443\u043A\u0440\u0430\u0448\u0435\u043D\u0438\u0439",
      language: "ru",
      children: [
        /* @__PURE__ */ jsx2(CoverPage, { title, coverSrc }),
        /* @__PURE__ */ jsx2(BrandPage, { brandSrc, toc }),
        productPages.map((page, index) => /* @__PURE__ */ jsx2(
          CategoryProductPage,
          {
            title: page.title,
            items: page.items,
            showPrices,
            showStatus,
            pageNumber: index + 3
          },
          `cat-${index}-${page.title}`
        )),
        /* @__PURE__ */ jsx2(ClosingPage, { contacts, closingSrc })
      ]
    }
  );
}

// src/modules/pdf/CatalogPdf.jsx
import { Document as Document2, Page as Page2, View as View4, StyleSheet as StyleSheet4 } from "@react-pdf/renderer";

// src/modules/pdf/components/PdfFooter.jsx
import { View as View2, StyleSheet as StyleSheet2 } from "@react-pdf/renderer";
import { jsx as jsx3, jsxs as jsxs2 } from "react/jsx-runtime";
var styles2 = StyleSheet2.create({
  wrap: {
    position: "absolute",
    left: pdfTheme.page.margin,
    right: pdfTheme.page.margin,
    bottom: 18,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: pdfTheme.colors.line
  },
  text: {
    fontSize: pdfTheme.type.footer,
    color: pdfTheme.colors.mute
  }
});
function PdfFooter({ formedAt }) {
  const dateLabel = formatPdfDate(formedAt || /* @__PURE__ */ new Date());
  return /* @__PURE__ */ jsxs2(View2, { style: styles2.wrap, fixed: true, children: [
    /* @__PURE__ */ jsx3(PdfText, { style: styles2.text, children: dateLabel }),
    /* @__PURE__ */ jsx3(PdfText, { style: styles2.text, children: pdfTheme.brand.instagram }),
    /* @__PURE__ */ jsx3(
      PdfText,
      {
        style: styles2.text,
        render: ({ pageNumber, totalPages }) => `\u0441\u0442\u0440. ${pageNumber} \u0438\u0437 ${totalPages}`
      }
    )
  ] });
}

// src/modules/pdf/components/ProductTile.jsx
import { View as View3, Image as Image3, StyleSheet as StyleSheet3 } from "@react-pdf/renderer";
import { jsx as jsx4, jsxs as jsxs3 } from "react/jsx-runtime";
var styles3 = StyleSheet3.create({
  tile: {
    width: "100%"
  },
  photo: {
    width: "100%",
    backgroundColor: pdfTheme.colors.bgSoft,
    borderRadius: 4,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center"
  },
  image: {
    width: "100%",
    height: "100%",
    objectFit: "contain"
  },
  placeholder: {
    fontSize: 11,
    fontWeight: 500,
    color: pdfTheme.colors.accent,
    letterSpacing: 1.2
  },
  caption: {
    marginTop: 5,
    alignItems: "center",
    paddingHorizontal: 2
  },
  name: {
    fontSize: 7.5,
    fontWeight: 500,
    color: pdfTheme.colors.ink,
    textAlign: "center",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    maxHeight: 20,
    overflow: "hidden"
  },
  nameCompact: {
    fontSize: 6.5,
    letterSpacing: 0.4,
    maxHeight: 18
  },
  price: {
    marginTop: 2,
    fontSize: 8,
    fontWeight: 600,
    color: pdfTheme.colors.ink,
    textAlign: "center"
  },
  priceCompact: {
    fontSize: 7
  },
  status: {
    marginTop: 1,
    fontSize: 6.5,
    color: pdfTheme.colors.mute,
    textAlign: "center"
  }
});
function ProductTile({
  product,
  photoHeight,
  showPrices = true,
  showStatus = true,
  compact = false
}) {
  const item = product || {};
  const photos = Array.isArray(item.pdfPhotos) ? item.pdfPhotos : [];
  const src = photos[0] || "";
  const title = formatPdfProductTitle(item);
  const price = showPrices ? formatPdfPrice(item.price, item.currency) : "";
  const status = showStatus ? formatPdfStatusMark(item.status) : "";
  return /* @__PURE__ */ jsxs3(View3, { style: styles3.tile, wrap: false, children: [
    /* @__PURE__ */ jsx4(View3, { style: [styles3.photo, { height: photoHeight }], children: src ? /* @__PURE__ */ jsx4(Image3, { src, style: styles3.image }) : /* @__PURE__ */ jsx4(PdfText, { variant: "display", style: styles3.placeholder, children: pdfTheme.brand.name }) }),
    /* @__PURE__ */ jsxs3(View3, { style: styles3.caption, children: [
      /* @__PURE__ */ jsx4(PdfText, { variant: "display", style: [styles3.name, compact ? styles3.nameCompact : null], children: title }),
      price ? /* @__PURE__ */ jsx4(PdfText, { style: [styles3.price, compact ? styles3.priceCompact : null], children: price }) : null,
      status ? /* @__PURE__ */ jsx4(PdfText, { style: styles3.status, children: status }) : null
    ] })
  ] });
}

// src/modules/pdf/CatalogPdf.jsx
import { jsx as jsx5, jsxs as jsxs4 } from "react/jsx-runtime";
var PAGE_W2 = 595.28;
var PAGE_H2 = 841.89;
function pageMetrics(columns) {
  const cols = columns === 4 ? 4 : 3;
  const margin = pdfTheme.page.margin;
  const gap = pdfTheme.grid.gap;
  const footerBand = pdfTheme.page.footerBand;
  const titleBlock = pdfTheme.grid.titleBlock;
  const usableW = PAGE_W2 - margin * 2;
  const tileW = (usableW - gap * (cols - 1)) / cols;
  const photoH = Math.round(tileW / pdfTheme.grid.photoAspect);
  const captionH = cols === 4 ? 32 : pdfTheme.grid.captionMin;
  const tileH = photoH + captionH;
  const rowsPerPage = pdfTheme.grid.rowsPerPage;
  const contentTop = margin;
  const contentBottom = margin + footerBand;
  const usableFirst = PAGE_H2 - contentTop - contentBottom - titleBlock;
  const rowsFirst = Math.max(1, Math.floor((usableFirst + gap) / (tileH + gap)));
  return {
    cols,
    margin,
    gap,
    tileW,
    photoH,
    tileH,
    rowsPerPage,
    rowsFirst: Math.min(rowsPerPage, rowsFirst),
    perPage: cols * rowsPerPage,
    perPageFirst: cols * Math.min(rowsPerPage, rowsFirst),
    contentTop,
    contentBottom,
    compact: cols === 4
  };
}
function chunkRows(list, cols) {
  const rows = [];
  for (let i = 0; i < list.length; i += cols) {
    rows.push(list.slice(i, i + cols));
  }
  return rows;
}
var styles4 = StyleSheet4.create({
  page: {
    backgroundColor: pdfTheme.colors.bg,
    color: pdfTheme.colors.ink
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
    gap: 10
  },
  titleLine: {
    flexGrow: 1,
    height: 1,
    backgroundColor: pdfTheme.colors.accent,
    maxWidth: 72
  },
  titleText: {
    fontSize: 13,
    fontWeight: 500,
    color: pdfTheme.colors.ink,
    letterSpacing: 0.8,
    textAlign: "center"
  },
  tagline: {
    fontSize: 8,
    color: pdfTheme.colors.mute,
    textAlign: "center",
    marginBottom: 12
  },
  row: {
    flexDirection: "row",
    marginBottom: pdfTheme.grid.gap
  }
});
function CatalogTitle({ title }) {
  return /* @__PURE__ */ jsxs4(View4, { children: [
    /* @__PURE__ */ jsxs4(View4, { style: styles4.titleRow, children: [
      /* @__PURE__ */ jsx5(View4, { style: styles4.titleLine }),
      /* @__PURE__ */ jsx5(PdfText, { variant: "display", style: styles4.titleText, children: title }),
      /* @__PURE__ */ jsx5(View4, { style: styles4.titleLine })
    ] }),
    /* @__PURE__ */ jsx5(PdfText, { style: styles4.tagline, children: pdfTheme.brand.tagline })
  ] });
}
function CatalogPdf({
  title = "\u041A\u0430\u0442\u0430\u043B\u043E\u0433 ARVA",
  products = [],
  formedAt = /* @__PURE__ */ new Date(),
  showPrices = true,
  showStatus = true,
  columns = 3
}) {
  const m = pageMetrics(columns);
  const list = Array.isArray(products) ? products : [];
  const pages = [];
  if (!list.length) {
    pages.push([]);
  } else {
    const first = list.slice(0, m.perPageFirst);
    pages.push(first);
    for (let i = first.length; i < list.length; i += m.perPage) {
      pages.push(list.slice(i, i + m.perPage));
    }
  }
  return /* @__PURE__ */ jsx5(
    Document2,
    {
      title,
      author: "ARVA",
      subject: "\u041A\u0430\u0442\u0430\u043B\u043E\u0433 \u0443\u043A\u0440\u0430\u0448\u0435\u043D\u0438\u0439",
      language: "ru",
      children: pages.map((pageItems, pageIndex) => {
        const isFirst = pageIndex === 0;
        const rows = chunkRows(pageItems, m.cols);
        return /* @__PURE__ */ jsxs4(
          Page2,
          {
            size: pdfTheme.page.size,
            style: [
              styles4.page,
              {
                paddingTop: m.contentTop,
                paddingBottom: m.contentBottom,
                paddingHorizontal: m.margin
              }
            ],
            children: [
              isFirst ? /* @__PURE__ */ jsx5(CatalogTitle, { title }) : null,
              rows.map((row, rowIndex) => /* @__PURE__ */ jsxs4(View4, { style: styles4.row, wrap: false, children: [
                row.map((product, colIndex) => /* @__PURE__ */ jsx5(
                  View4,
                  {
                    style: {
                      width: m.tileW,
                      marginRight: colIndex < row.length - 1 ? m.gap : 0
                    },
                    wrap: false,
                    children: /* @__PURE__ */ jsx5(
                      ProductTile,
                      {
                        product,
                        photoHeight: m.photoH,
                        showPrices,
                        showStatus,
                        compact: m.compact
                      }
                    )
                  },
                  String(product && product.id || colIndex)
                )),
                row.length < m.cols ? Array.from({ length: m.cols - row.length }).map((_, i) => /* @__PURE__ */ jsx5(
                  View4,
                  {
                    style: { width: m.tileW, marginRight: i < m.cols - row.length - 1 ? m.gap : 0 }
                  },
                  `pad-${i}`
                )) : null
              ] }, `r-${pageIndex}-${rowIndex}`)),
              /* @__PURE__ */ jsx5(PdfFooter, { formedAt })
            ]
          },
          `p-${pageIndex}`
        );
      })
    }
  );
}

// scripts/pdf-editorial-entry.jsx
import { jsx as jsx6 } from "react/jsx-runtime";
async function streamToBuffer(stream) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    stream.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    stream.on("end", () => resolve(Buffer.concat(chunks)));
    stream.on("error", reject);
    if (typeof stream.resume === "function") stream.resume();
  });
}
async function writePdf(root, element, filename) {
  const stream = await pdf(element).toBuffer();
  const buffer = await streamToBuffer(stream);
  const outDir = path.join(root, "_pdf_samples");
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, filename);
  fs.writeFileSync(outFile, buffer);
  return { outFile, bytes: buffer.length };
}
function fileDataUrl(root, rel) {
  const file = path.join(root, rel);
  if (!fs.existsSync(file)) return "";
  return "data:image/jpeg;base64," + fs.readFileSync(file).toString("base64");
}
async function run(root) {
  registerPdfFonts(Font, path.join(root, "public", "fonts", "pdf"));
  const res = await fetch("http://127.0.0.1:8765/api/products", { cache: "no-store" });
  if (!res.ok) throw new Error("GET /api/products failed: " + res.status);
  const data = await res.json();
  const products = (data.products || []).filter((p) => p && p.id);
  if (!products.length) throw new Error("\u041A\u0430\u0442\u0430\u043B\u043E\u0433 \u043F\u0443\u0441\u0442");
  const coverImageSrc = fileDataUrl(root, "public/images/hero.jpg");
  const brandImageSrc = fileDataUrl(root, "public/images/about.jpg");
  const closingImageSrc = fileDataUrl(root, "public/images/arva-story.jpg");
  if (!coverImageSrc) throw new Error("hero.jpg \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D");
  const prepared = await prepareCatalogProducts(products, "main");
  const pages = packEditorialProductPages(prepared);
  const toc = buildEditorialToc(pages);
  const files = [];
  files.push(await writePdf(
    root,
    /* @__PURE__ */ jsx6(
      EditorialCatalogPdf,
      {
        title: "\u041A\u0430\u0442\u0430\u043B\u043E\u0433 \u0443\u043A\u0440\u0430\u0448\u0435\u043D\u0438\u0439",
        products: prepared,
        showPrices: true,
        showStatus: true,
        coverImageSrc,
        brandImageSrc,
        closingImageSrc,
        contacts: {}
      }
    ),
    "ARVA_Editorial_6_redesign.pdf"
  ));
  files.push(await writePdf(
    root,
    /* @__PURE__ */ jsx6(
      EditorialCatalogPdf,
      {
        title: "\u041A\u0430\u0442\u0430\u043B\u043E\u0433 \u0443\u043A\u0440\u0430\u0448\u0435\u043D\u0438\u0439",
        products: prepared,
        showPrices: false,
        showStatus: true,
        coverImageSrc,
        brandImageSrc,
        closingImageSrc
      }
    ),
    "ARVA_Editorial_6_no_prices.pdf"
  ));
  const preparedMain = await prepareCatalogProducts(products, "main");
  files.push(await writePdf(
    root,
    /* @__PURE__ */ jsx6(CatalogPdf, { title: "\u041A\u0430\u0442\u0430\u043B\u043E\u0433 ARVA", products: preparedMain, showPrices: true, showStatus: true, columns: 3 }),
    "ARVA_Classic_control_after_redesign.pdf"
  ));
  return {
    productCount: products.length,
    pages: pages.map((p) => ({ title: p.title, count: p.items.length, names: p.items.map((i) => i.name) })),
    toc,
    expectedPages: 2 + pages.length + 1,
    coverIsHero: Boolean(coverImageSrc),
    files: files.map((f) => ({ file: path.basename(f.outFile), bytes: f.bytes, path: f.outFile }))
  };
}
export {
  run
};
