/**
 * Скачивание каталога. CatalogPdf / EditorialCatalogPdf / @react-pdf — только через import().
 */
import React from "react";
import { catalogPdfFilename, formatPdfFileDate } from "./format.js";
import { downloadPdfDocument } from "./download.js";
import { prepareCatalogProducts } from "./photos.js";
import { toPdfImageSrc } from "./images.js";

export { catalogPdfNeedsHeavyWarning } from "./format.js";

function editorialFilename(date = new Date()) {
  return `ARVA_Katalog_Journal_${formatPdfFileDate(date)}.pdf`;
}

async function loadBrandImageSrc() {
  if (typeof window === "undefined" || !window.location) return "";
  const candidates = [
    `${window.location.origin}/images/about.jpg`,
    `${window.location.origin}/images/process.jpg`
  ];
  for (const src of candidates) {
    try {
      const ready = await toPdfImageSrc(src);
      if (ready) return ready;
    } catch {
      /* следующий кандидат */
    }
  }
  return "";
}

async function loadCheckoutContacts() {
  try {
    const response = await fetch("/api/settings", { cache: "no-store" });
    if (!response.ok) return {};
    const data = await response.json().catch(() => ({}));
    return {
      whatsapp: String(data && data.whatsapp || "").trim(),
      telegram: String(data && data.telegram || "").trim()
    };
  } catch {
    return {};
  }
}

/**
 * @param {object[]} products
 * @param {{
 *   title?: string,
 *   showPrices?: boolean,
 *   showStatus?: boolean,
 *   columns?: 3 | 4,
 *   design?: "classic" | "editorial",
 *   filename?: string,
 *   formedAt?: Date,
 *   fontBaseUrl?: string
 * }} [options]
 */
export async function downloadCatalogPdf(products, options = {}) {
  const list = Array.isArray(products) ? products.filter(Boolean) : [];
  if (!list.length) {
    throw new Error("Выберите хотя бы одно украшение.");
  }

  const design = options.design === "classic" ? "classic" : "editorial";
  const formedAt = options.formedAt || new Date();
  const title = String(options.title || "Каталог ARVA").trim() || "Каталог ARVA";
  const showPrices = options.showPrices !== false;
  const showStatus = options.showStatus !== false;

  if (design === "classic") {
    const columns = Number(options.columns) === 4 ? 4 : 3;
    const prepared = await prepareCatalogProducts(list, "main");
    const [{ default: CatalogPdf }] = await Promise.all([
      import("./CatalogPdf.jsx")
    ]);
    const element = React.createElement(CatalogPdf, {
      title,
      products: prepared,
      formedAt,
      showPrices,
      showStatus,
      columns
    });
    return downloadPdfDocument(
      element,
      options.filename || catalogPdfFilename(formedAt),
      { fontBaseUrl: options.fontBaseUrl }
    );
  }

  // Журнальный: главное + доп. фото только в памяти PDF, без записи в БД.
  const [prepared, brandImageSrc, contacts, editorialMod] = await Promise.all([
    prepareCatalogProducts(list, "all"),
    loadBrandImageSrc(),
    loadCheckoutContacts(),
    import("./EditorialCatalogPdf.jsx")
  ]);

  const editorialTitle =
    title === "Каталог ARVA" ? "Каталог украшений" : title;

  const element = React.createElement(editorialMod.default, {
    title: editorialTitle,
    products: prepared,
    formedAt,
    showPrices,
    showStatus,
    brandImageSrc,
    contacts
  });

  return downloadPdfDocument(
    element,
    options.filename || editorialFilename(formedAt),
    { fontBaseUrl: options.fontBaseUrl }
  );
}
