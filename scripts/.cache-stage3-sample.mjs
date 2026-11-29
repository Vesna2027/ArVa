var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/modules/pdf/images.js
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
var JPEG_OK, PNG_OK;
var init_images = __esm({
  "src/modules/pdf/images.js"() {
    JPEG_OK = /^data:image\/jpeg/i;
    PNG_OK = /^data:image\/png/i;
  }
});

// src/modules/pdf/photos.js
var photos_exports = {};
__export(photos_exports, {
  collectProductPhotoSrcs: () => collectProductPhotoSrcs,
  prepareCatalogProducts: () => prepareCatalogProducts,
  prepareProductPhotos: () => prepareProductPhotos,
  storefrontProductImages: () => storefrontProductImages
});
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
var init_photos = __esm({
  "src/modules/pdf/photos.js"() {
    init_images();
  }
});

// scripts/pdf-stage3-entry.jsx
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

// scripts/pdf-stage3-entry.jsx
init_photos();

// src/modules/pdf/CatalogPdf.jsx
import { Document, Page, View as View5, StyleSheet as StyleSheet5 } from "@react-pdf/renderer";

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
    /** Запас под absolute-шапку / подвал, чтобы контент не наезжал */
    headerBand: 36,
    footerBand: 28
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
  if (value === "reserved" || value === "\u0431\u0440\u043E\u043D\u044C" || value === "reserve") return "\u0417\u0430\u0431\u0440\u043E\u043D\u0438\u0440\u043E\u0432\u0430\u043D\u043E";
  if (!value) return "";
  return "\u0412 \u043D\u0430\u043B\u0438\u0447\u0438\u0438";
}

// src/modules/pdf/components/PdfHeader.jsx
import { View, StyleSheet } from "@react-pdf/renderer";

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

// src/modules/pdf/components/PdfHeader.jsx
import { jsx as jsx2, jsxs } from "react/jsx-runtime";
var styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    top: 16,
    left: pdfTheme.page.margin,
    right: pdfTheme.page.margin,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: pdfTheme.colors.line
  },
  brand: {
    fontSize: 14,
    fontWeight: 500,
    color: pdfTheme.colors.accent,
    letterSpacing: 1.2
  },
  side: {
    fontSize: pdfTheme.type.small,
    color: pdfTheme.colors.mute,
    textAlign: "right"
  }
});
function PdfHeader({ rightText = "" }) {
  return /* @__PURE__ */ jsxs(View, { style: styles.wrap, fixed: true, children: [
    /* @__PURE__ */ jsx2(PdfText, { variant: "display", style: styles.brand, children: pdfTheme.brand.name }),
    rightText ? /* @__PURE__ */ jsx2(PdfText, { style: styles.side, children: rightText }) : null
  ] });
}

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

// src/modules/pdf/components/ProductCard.jsx
import { View as View4, StyleSheet as StyleSheet4 } from "@react-pdf/renderer";

// src/modules/pdf/components/PdfImageFrame.jsx
import { Image as Image2, View as View3, StyleSheet as StyleSheet3 } from "@react-pdf/renderer";
import { jsx as jsx4 } from "react/jsx-runtime";
var styles3 = StyleSheet3.create({
  frame: {
    width: "100%",
    backgroundColor: pdfTheme.colors.bgSoft,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden"
  },
  image: {
    width: "100%",
    height: "100%",
    objectFit: "contain"
  },
  placeholder: {
    fontSize: 18,
    fontWeight: 500,
    color: pdfTheme.colors.accent,
    letterSpacing: 1.5
  }
});
function PdfImageFrame({ src, height = 280, style }) {
  return /* @__PURE__ */ jsx4(View3, { style: [styles3.frame, { height }, style], children: src ? /* @__PURE__ */ jsx4(Image2, { src, style: styles3.image }) : /* @__PURE__ */ jsx4(PdfText, { variant: "display", style: styles3.placeholder, children: pdfTheme.brand.name }) });
}

// src/modules/pdf/components/ProductCard.jsx
import { jsx as jsx5, jsxs as jsxs3 } from "react/jsx-runtime";
var SPEC_FIELDS = [
  ["materials", "\u041C\u0430\u0442\u0435\u0440\u0438\u0430\u043B\u044B"],
  ["fittings", "\u0424\u0443\u0440\u043D\u0438\u0442\u0443\u0440\u0430"],
  ["kit", "\u041A\u043E\u043C\u043F\u043B\u0435\u043A\u0442\u0430\u0446\u0438\u044F"],
  ["making", "\u0418\u0437\u0433\u043E\u0442\u043E\u0432\u043B\u0435\u043D\u0438\u0435"]
];
var styles4 = StyleSheet4.create({
  card: {
    borderWidth: 1,
    borderColor: pdfTheme.colors.line,
    borderRadius: 8,
    padding: 10,
    backgroundColor: pdfTheme.colors.bg,
    marginBottom: 10
  },
  cardCompact: {
    padding: 7,
    marginBottom: 8,
    borderRadius: 7
  },
  name: {
    fontSize: 12,
    fontWeight: 500,
    marginTop: 8,
    marginBottom: 3
  },
  nameCompact: {
    fontSize: 10,
    marginTop: 5,
    marginBottom: 2
  },
  meta: {
    fontSize: pdfTheme.type.small,
    color: pdfTheme.colors.mute,
    marginBottom: 2
  },
  metaCompact: {
    fontSize: 7.5,
    marginBottom: 1
  },
  fit: {
    fontSize: 9,
    color: pdfTheme.colors.ink,
    marginTop: 4,
    marginBottom: 4
  },
  fitCompact: {
    fontSize: 7.5,
    marginTop: 2,
    marginBottom: 2
  },
  specLabel: {
    fontSize: 8,
    fontWeight: 600,
    color: pdfTheme.colors.accent,
    marginTop: 4,
    marginBottom: 1
  },
  specLabelCompact: {
    fontSize: 7,
    marginTop: 2
  },
  specValue: {
    fontSize: 9,
    color: pdfTheme.colors.ink,
    marginBottom: 1
  },
  specValueCompact: {
    fontSize: 7.5
  },
  priceRow: {
    marginTop: 6,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center"
  },
  priceRowCompact: {
    marginTop: 4
  },
  price: {
    fontSize: 11,
    fontWeight: 600,
    color: pdfTheme.colors.ink
  },
  priceCompact: {
    fontSize: 9
  },
  status: {
    fontSize: 8,
    color: pdfTheme.colors.mute
  },
  statusCompact: {
    fontSize: 7
  },
  gallery: {
    marginTop: 8,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6
  },
  galleryCompact: {
    marginTop: 5,
    gap: 4
  },
  galleryItem: {
    width: "31%"
  }
});
function textOrEmpty(value) {
  const text = String(value || "").trim();
  return text || "";
}
function ProductCard({
  product,
  showPrices = true,
  showStatus = true,
  photoHeight = 220,
  compact = false
}) {
  const item = product || {};
  const photos = Array.isArray(item.pdfPhotos) ? item.pdfPhotos : [];
  const main = photos[0] || "";
  const extras = photos.slice(1);
  const sku = textOrEmpty(item.sku);
  const fit = textOrEmpty(item.fit);
  const extra = textOrEmpty(item.extra);
  const note = textOrEmpty(item.note);
  const price = showPrices ? formatPdfPrice(item.price, item.currency) : "";
  const status = showStatus ? formatPdfStatus(item.status) : "";
  const mainHeight = compact ? Math.min(photoHeight, 92) : photoHeight;
  return /* @__PURE__ */ jsxs3(View4, { style: [styles4.card, compact ? styles4.cardCompact : null], wrap: false, children: [
    /* @__PURE__ */ jsx5(PdfImageFrame, { src: main, height: mainHeight }),
    /* @__PURE__ */ jsx5(PdfText, { variant: "display", style: [styles4.name, compact ? styles4.nameCompact : null], children: textOrEmpty(item.name) || "\u0423\u043A\u0440\u0430\u0448\u0435\u043D\u0438\u0435" }),
    sku ? /* @__PURE__ */ jsxs3(PdfText, { style: [styles4.meta, compact ? styles4.metaCompact : null], children: [
      "\u0410\u0440\u0442\u0438\u043A\u0443\u043B ",
      sku
    ] }) : null,
    fit ? /* @__PURE__ */ jsxs3(PdfText, { style: [styles4.fit, compact ? styles4.fitCompact : null], children: [
      "\u0420\u0430\u0437\u043C\u0435\u0440: ",
      fit
    ] }) : null,
    SPEC_FIELDS.map(([key, label]) => {
      const value = textOrEmpty(item[key]);
      if (!value) return null;
      return /* @__PURE__ */ jsxs3(View4, { children: [
        /* @__PURE__ */ jsx5(PdfText, { style: [styles4.specLabel, compact ? styles4.specLabelCompact : null], children: label }),
        /* @__PURE__ */ jsx5(PdfText, { style: [styles4.specValue, compact ? styles4.specValueCompact : null], children: value })
      ] }, key);
    }),
    extra ? /* @__PURE__ */ jsx5(PdfText, { style: [styles4.specValue, compact ? styles4.specValueCompact : null, { marginTop: compact ? 2 : 4 }], children: extra }) : null,
    note ? /* @__PURE__ */ jsx5(
      PdfText,
      {
        style: [
          styles4.specValue,
          compact ? styles4.specValueCompact : null,
          { color: pdfTheme.colors.mute }
        ],
        children: note
      }
    ) : null,
    price || status ? /* @__PURE__ */ jsxs3(View4, { style: [styles4.priceRow, compact ? styles4.priceRowCompact : null], children: [
      price ? /* @__PURE__ */ jsx5(PdfText, { style: [styles4.price, compact ? styles4.priceCompact : null], children: price }) : /* @__PURE__ */ jsx5(View4, {}),
      status ? /* @__PURE__ */ jsx5(PdfText, { style: [styles4.status, compact ? styles4.statusCompact : null], children: status }) : null
    ] }) : null,
    extras.length ? /* @__PURE__ */ jsx5(View4, { style: [styles4.gallery, compact ? styles4.galleryCompact : null], children: extras.map((src, index) => /* @__PURE__ */ jsx5(View4, { style: styles4.galleryItem, wrap: false, children: /* @__PURE__ */ jsx5(PdfImageFrame, { src, height: compact ? 42 : 72 }) }, `g-${index}`)) }) : null
  ] });
}

// src/modules/pdf/CatalogPdf.jsx
import { jsx as jsx6, jsxs as jsxs4 } from "react/jsx-runtime";
var pagePadTop = pdfTheme.page.margin + pdfTheme.page.headerBand;
var pagePadBottom = pdfTheme.page.margin + pdfTheme.page.footerBand;
var styles5 = StyleSheet5.create({
  cover: {
    backgroundColor: pdfTheme.colors.bg,
    color: pdfTheme.colors.ink,
    padding: pdfTheme.page.margin,
    justifyContent: "center"
  },
  coverBrand: {
    fontSize: 28,
    fontWeight: 500,
    color: pdfTheme.colors.accent,
    letterSpacing: 2,
    marginBottom: 18
  },
  coverTitle: {
    fontSize: 20,
    fontWeight: 500,
    marginBottom: 8
  },
  coverLead: {
    fontSize: 11,
    color: pdfTheme.colors.mute,
    marginBottom: 18
  },
  coverMeta: {
    fontSize: 10,
    color: pdfTheme.colors.ink,
    marginBottom: 4
  },
  coverIg: {
    marginTop: 28,
    fontSize: 10,
    color: pdfTheme.colors.accent
  },
  page: {
    backgroundColor: pdfTheme.colors.bg,
    color: pdfTheme.colors.ink,
    fontSize: pdfTheme.type.body,
    paddingTop: pagePadTop,
    paddingBottom: pagePadBottom,
    paddingHorizontal: pdfTheme.page.margin
  }
});
function chunkPairs(list) {
  const pairs = [];
  for (let i = 0; i < list.length; i += 2) {
    pairs.push(list.slice(i, i + 2));
  }
  return pairs;
}
function CoverPage({ title, count, formedAt }) {
  return /* @__PURE__ */ jsxs4(Page, { size: pdfTheme.page.size, style: styles5.cover, children: [
    /* @__PURE__ */ jsx6(PdfText, { variant: "display", style: styles5.coverBrand, children: pdfTheme.brand.name }),
    /* @__PURE__ */ jsx6(PdfText, { variant: "display", style: styles5.coverTitle, children: title }),
    /* @__PURE__ */ jsx6(PdfText, { style: styles5.coverLead, children: pdfTheme.brand.tagline }),
    /* @__PURE__ */ jsx6(PdfText, { style: styles5.coverMeta, children: formatPdfDate(formedAt) }),
    /* @__PURE__ */ jsx6(PdfText, { style: styles5.coverMeta, children: count === 1 ? "1 \u0438\u0437\u0434\u0435\u043B\u0438\u0435" : `\u0418\u0437\u0434\u0435\u043B\u0438\u0439: ${count}` }),
    /* @__PURE__ */ jsx6(PdfText, { style: styles5.coverIg, children: pdfTheme.brand.instagram })
  ] });
}
function CatalogPdf({
  title = "\u041A\u0430\u0442\u0430\u043B\u043E\u0433 ARVA",
  products = [],
  formedAt = /* @__PURE__ */ new Date(),
  showPrices = true,
  showStatus = true,
  layout = "A"
}) {
  const list = Array.isArray(products) ? products : [];
  const usePair = layout === "B";
  return /* @__PURE__ */ jsxs4(
    Document,
    {
      title,
      author: "ARVA",
      subject: "\u041A\u0430\u0442\u0430\u043B\u043E\u0433 \u0443\u043A\u0440\u0430\u0448\u0435\u043D\u0438\u0439",
      language: "ru",
      children: [
        /* @__PURE__ */ jsx6(CoverPage, { title, count: list.length, formedAt }),
        usePair ? chunkPairs(list).map((pair, pageIndex) => /* @__PURE__ */ jsxs4(Page, { size: pdfTheme.page.size, style: styles5.page, children: [
          /* @__PURE__ */ jsx6(PdfHeader, {}),
          pair.map((product) => /* @__PURE__ */ jsx6(
            ProductCard,
            {
              product,
              showPrices,
              showStatus,
              photoHeight: 92,
              compact: true
            },
            String(product && product.id)
          )),
          /* @__PURE__ */ jsx6(PdfFooter, { formedAt })
        ] }, `b-${pageIndex}`)) : list.map((product, index) => /* @__PURE__ */ jsxs4(Page, { size: pdfTheme.page.size, style: styles5.page, children: [
          /* @__PURE__ */ jsx6(PdfHeader, {}),
          /* @__PURE__ */ jsx6(
            ProductCard,
            {
              product,
              showPrices,
              showStatus,
              photoHeight: 280
            }
          ),
          /* @__PURE__ */ jsx6(PdfFooter, { formedAt })
        ] }, `a-${String(product && product.id)}-${index}`))
      ]
    }
  );
}

// scripts/pdf-stage3-entry.jsx
import { jsx as jsx7 } from "react/jsx-runtime";
async function streamToBuffer(stream) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    stream.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    stream.on("end", () => resolve(Buffer.concat(chunks)));
    stream.on("error", reject);
    if (typeof stream.resume === "function") stream.resume();
  });
}
async function writeCatalog(root, products, layout, photoMode, suffix) {
  const prepared = await prepareCatalogProducts(products, photoMode);
  const formedAt = /* @__PURE__ */ new Date();
  const element = /* @__PURE__ */ jsx7(
    CatalogPdf,
    {
      title: "\u041A\u0430\u0442\u0430\u043B\u043E\u0433 ARVA",
      products: prepared,
      formedAt,
      showPrices: true,
      showStatus: true,
      layout
    }
  );
  const stream = await pdf(element).toBuffer();
  const buffer = await streamToBuffer(stream);
  const outDir = path.join(root, "_pdf_samples");
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, `ARVA_Katalog_Stage3_${suffix}.pdf`);
  fs.writeFileSync(outFile, buffer);
  return { outFile, bytes: buffer.length, pagesHint: layout, photoMode, count: prepared.length };
}
async function run(root) {
  registerPdfFonts(Font, path.join(root, "public", "fonts", "pdf"));
  const res = await fetch("http://127.0.0.1:8765/api/products", { cache: "no-store" });
  if (!res.ok) throw new Error("GET /api/products failed: " + res.status);
  const data = await res.json();
  const products = Array.isArray(data.products) ? data.products.filter((item) => item && item.id) : [];
  if (!products.length) throw new Error("\u041A\u0430\u0442\u0430\u043B\u043E\u0433 \u043F\u0443\u0441\u0442 \u2014 \u043D\u0435\u0442 \u0442\u043E\u0432\u0430\u0440\u043E\u0432 \u0434\u043B\u044F \u043E\u0431\u0440\u0430\u0437\u0446\u0430.");
  const { collectProductPhotoSrcs: collectProductPhotoSrcs2 } = await Promise.resolve().then(() => (init_photos(), photos_exports));
  const checks = products.filter((p) => /Богема|Энергия солнца/i.test(String(p.name || ""))).map((p) => ({
    name: p.name,
    main: collectProductPhotoSrcs2(p, "main").length,
    all: collectProductPhotoSrcs2(p, "all").length,
    imagesLen: Array.isArray(p.images) ? p.images.length : 0
  }));
  const aMain = await writeCatalog(root, products, "A", "main", "A_main");
  const bMain = await writeCatalog(root, products, "B", "main", "B_main");
  const aAll = await writeCatalog(root, products, "A", "all", "A_all");
  const bAll = await writeCatalog(root, products, "B", "all", "B_all");
  return { productCount: products.length, checks, files: [aMain, bMain, aAll, bAll] };
}
export {
  run
};
