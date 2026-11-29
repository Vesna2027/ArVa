/**
 * Скачивание каталога. CatalogPdf / @react-pdf — только через import().
 */
import React from "react";
import { catalogPdfFilename } from "./format.js";
import { downloadPdfDocument } from "./download.js";
import { prepareCatalogProducts } from "./photos.js";

export { catalogPdfNeedsHeavyWarning } from "./format.js";

/**
 * @param {object[]} products
 * @param {{
 *   title?: string,
 *   showPrices?: boolean,
 *   showStatus?: boolean,
 *   columns?: 3 | 4,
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

  const columns = Number(options.columns) === 4 ? 4 : 3;
  // Сетка — только главное фото
  const prepared = await prepareCatalogProducts(list, "main");

  const [{ default: CatalogPdf }] = await Promise.all([
    import("./CatalogPdf.jsx")
  ]);

  const formedAt = options.formedAt || new Date();
  const title = String(options.title || "Каталог ARVA").trim() || "Каталог ARVA";
  const element = React.createElement(CatalogPdf, {
    title,
    products: prepared,
    formedAt,
    showPrices: options.showPrices !== false,
    showStatus: options.showStatus !== false,
    columns
  });

  return downloadPdfDocument(
    element,
    options.filename || catalogPdfFilename(formedAt),
    { fontBaseUrl: options.fontBaseUrl }
  );
}
