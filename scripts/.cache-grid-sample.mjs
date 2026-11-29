// scripts/pdf-grid-entry.jsx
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

// src/modules/pdf/CatalogPdf.jsx
import { Document, Page, View as View3, StyleSheet as StyleSheet3 } from "@react-pdf/renderer";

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

// src/modules/pdf/components/PdfFooter.jsx
import { View, StyleSheet } from "@react-pdf/renderer";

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

// src/modules/pdf/components/PdfFooter.jsx
import { jsx as jsx2, jsxs } from "react/jsx-runtime";
var styles = StyleSheet.create({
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
  return /* @__PURE__ */ jsxs(View, { style: styles.wrap, fixed: true, children: [
    /* @__PURE__ */ jsx2(PdfText, { style: styles.text, children: dateLabel }),
    /* @__PURE__ */ jsx2(PdfText, { style: styles.text, children: pdfTheme.brand.instagram }),
    /* @__PURE__ */ jsx2(
      PdfText,
      {
        style: styles.text,
        render: ({ pageNumber, totalPages }) => `\u0441\u0442\u0440. ${pageNumber} \u0438\u0437 ${totalPages}`
      }
    )
  ] });
}

// src/modules/pdf/components/ProductTile.jsx
import { View as View2, Image as Image2, StyleSheet as StyleSheet2 } from "@react-pdf/renderer";
import { jsx as jsx3, jsxs as jsxs2 } from "react/jsx-runtime";
var styles2 = StyleSheet2.create({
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
  return /* @__PURE__ */ jsxs2(View2, { style: styles2.tile, wrap: false, children: [
    /* @__PURE__ */ jsx3(View2, { style: [styles2.photo, { height: photoHeight }], children: src ? /* @__PURE__ */ jsx3(Image2, { src, style: styles2.image }) : /* @__PURE__ */ jsx3(PdfText, { variant: "display", style: styles2.placeholder, children: pdfTheme.brand.name }) }),
    /* @__PURE__ */ jsxs2(View2, { style: styles2.caption, children: [
      /* @__PURE__ */ jsx3(PdfText, { variant: "display", style: [styles2.name, compact ? styles2.nameCompact : null], children: title }),
      price ? /* @__PURE__ */ jsx3(PdfText, { style: [styles2.price, compact ? styles2.priceCompact : null], children: price }) : null,
      status ? /* @__PURE__ */ jsx3(PdfText, { style: styles2.status, children: status }) : null
    ] })
  ] });
}

// src/modules/pdf/CatalogPdf.jsx
import { jsx as jsx4, jsxs as jsxs3 } from "react/jsx-runtime";
var PAGE_W = 595.28;
var PAGE_H = 841.89;
function pageMetrics(columns) {
  const cols = columns === 4 ? 4 : 3;
  const margin = pdfTheme.page.margin;
  const gap = pdfTheme.grid.gap;
  const footerBand = pdfTheme.page.footerBand;
  const titleBlock = pdfTheme.grid.titleBlock;
  const usableW = PAGE_W - margin * 2;
  const tileW = (usableW - gap * (cols - 1)) / cols;
  const photoH = Math.round(tileW / pdfTheme.grid.photoAspect);
  const captionH = cols === 4 ? 32 : pdfTheme.grid.captionMin;
  const tileH = photoH + captionH;
  const rowsPerPage = pdfTheme.grid.rowsPerPage;
  const contentTop = margin;
  const contentBottom = margin + footerBand;
  const usableFirst = PAGE_H - contentTop - contentBottom - titleBlock;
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
var styles3 = StyleSheet3.create({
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
  return /* @__PURE__ */ jsxs3(View3, { children: [
    /* @__PURE__ */ jsxs3(View3, { style: styles3.titleRow, children: [
      /* @__PURE__ */ jsx4(View3, { style: styles3.titleLine }),
      /* @__PURE__ */ jsx4(PdfText, { variant: "display", style: styles3.titleText, children: title }),
      /* @__PURE__ */ jsx4(View3, { style: styles3.titleLine })
    ] }),
    /* @__PURE__ */ jsx4(PdfText, { style: styles3.tagline, children: pdfTheme.brand.tagline })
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
  return /* @__PURE__ */ jsx4(
    Document,
    {
      title,
      author: "ARVA",
      subject: "\u041A\u0430\u0442\u0430\u043B\u043E\u0433 \u0443\u043A\u0440\u0430\u0448\u0435\u043D\u0438\u0439",
      language: "ru",
      children: pages.map((pageItems, pageIndex) => {
        const isFirst = pageIndex === 0;
        const rows = chunkRows(pageItems, m.cols);
        return /* @__PURE__ */ jsxs3(
          Page,
          {
            size: pdfTheme.page.size,
            style: [
              styles3.page,
              {
                paddingTop: m.contentTop,
                paddingBottom: m.contentBottom,
                paddingHorizontal: m.margin
              }
            ],
            children: [
              isFirst ? /* @__PURE__ */ jsx4(CatalogTitle, { title }) : null,
              rows.map((row, rowIndex) => /* @__PURE__ */ jsxs3(View3, { style: styles3.row, wrap: false, children: [
                row.map((product, colIndex) => /* @__PURE__ */ jsx4(
                  View3,
                  {
                    style: {
                      width: m.tileW,
                      marginRight: colIndex < row.length - 1 ? m.gap : 0
                    },
                    wrap: false,
                    children: /* @__PURE__ */ jsx4(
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
                row.length < m.cols ? Array.from({ length: m.cols - row.length }).map((_, i) => /* @__PURE__ */ jsx4(
                  View3,
                  {
                    style: { width: m.tileW, marginRight: i < m.cols - row.length - 1 ? m.gap : 0 }
                  },
                  `pad-${i}`
                )) : null
              ] }, `r-${pageIndex}-${rowIndex}`)),
              /* @__PURE__ */ jsx4(PdfFooter, { formedAt })
            ]
          },
          `p-${pageIndex}`
        );
      })
    }
  );
}
function catalogGridPerPage(columns = 3) {
  return pageMetrics(columns).perPage;
}

// scripts/pdf-grid-entry.jsx
import { jsx as jsx5 } from "react/jsx-runtime";
async function streamToBuffer(stream) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    stream.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    stream.on("end", () => resolve(Buffer.concat(chunks)));
    stream.on("error", reject);
    if (typeof stream.resume === "function") stream.resume();
  });
}
async function writePdf(root, products, opts, filename) {
  const prepared = await prepareCatalogProducts(products, "main");
  const element = /* @__PURE__ */ jsx5(
    CatalogPdf,
    {
      title: opts.title || "\u041A\u0430\u0442\u0430\u043B\u043E\u0433 ARVA",
      products: prepared,
      formedAt: /* @__PURE__ */ new Date(),
      showPrices: opts.showPrices !== false,
      showStatus: Boolean(opts.showStatus),
      columns: opts.columns || 3
    }
  );
  const stream = await pdf(element).toBuffer();
  const buffer = await streamToBuffer(stream);
  const outDir = path.join(root, "_pdf_samples");
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, filename);
  fs.writeFileSync(outFile, buffer);
  return { outFile, bytes: buffer.length, count: prepared.length };
}
function cloneMany(products, target) {
  const out = [];
  let n = 0;
  while (out.length < target) {
    for (const p of products) {
      if (out.length >= target) break;
      n += 1;
      const status = n % 11 === 0 ? "sold" : n % 17 === 0 ? "reserved" : p.status;
      out.push({
        ...p,
        id: `${p.id}-copy-${n}`,
        name: p.name,
        status
      });
    }
  }
  return out;
}
async function run(root) {
  registerPdfFonts(Font, path.join(root, "public", "fonts", "pdf"));
  const res = await fetch("http://127.0.0.1:8765/api/products", { cache: "no-store" });
  if (!res.ok) throw new Error("API " + res.status);
  const data = await res.json();
  const products = (data.products || []).filter((p) => p && p.id);
  const titles = products.map((p) => ({
    category: p.category,
    name: p.name,
    pdfTitle: formatPdfProductTitle(p)
  }));
  const threePrices = await writePdf(root, products, { columns: 3, showPrices: true, showStatus: false }, "ARVA_Katalog_Grid_3_prices.pdf");
  const fourPrices = await writePdf(root, products, { columns: 4, showPrices: true, showStatus: false }, "ARVA_Katalog_Grid_4_prices.pdf");
  const threeStatus = await writePdf(
    root,
    products.map((p, i) => ({ ...p, status: i === 0 ? "sold" : i === 1 ? "reserved" : p.status })),
    { columns: 3, showPrices: false, showStatus: true },
    "ARVA_Katalog_Grid_3_status.pdf"
  );
  const stress = cloneMany(products, 36);
  const stressPdf = await writePdf(root, stress, { columns: 3, showPrices: true, showStatus: true }, "ARVA_Katalog_Grid_3_stress36.pdf");
  return {
    titles,
    perPage3: catalogGridPerPage(3),
    perPage4: catalogGridPerPage(4),
    files: [threePrices, fourPrices, threeStatus, stressPdf],
    stressCount: stress.length
  };
}
export {
  run
};
