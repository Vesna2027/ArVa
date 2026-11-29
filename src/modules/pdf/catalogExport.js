/**
 * Скачивание каталога. CatalogPdf / EditorialCatalogPdf / @react-pdf — только через import().
 */
import React from "react";
import { catalogPdfFilename, formatPdfFileDate, pdfPriceAmount } from "./format.js";
import { downloadPdfDocument } from "./download.js";
import { prepareCatalogProducts } from "./photos.js";
import { toPdfImageSrc } from "./images.js";

function assertCatalogPrices(products) {
  const list = Array.isArray(products) ? products : [];
  for (const product of list) {
    if (!product) continue;
    const name = String(product.name || "Украшение").trim() || "Украшение";
    const amount = pdfPriceAmount(product.price);
    if (amount === null || amount <= 0) {
      throw new Error(`Нельзя сформировать каталог: у «${name}» нет корректной цены.`);
    }
  }
}

export { catalogPdfNeedsHeavyWarning } from "./format.js";

function editorialFilename(date = new Date()) {
  return `ARVA_Katalog_Journal_${formatPdfFileDate(date)}.pdf`;
}

function publicImageUrl(fileName) {
  if (typeof window === "undefined" || !window.location) return "";
  return `${window.location.origin}/images/${fileName}`;
}

async function loadPublicJpeg(fileName) {
  const url = publicImageUrl(fileName);
  if (!url) return "";
  try {
    return (await toPdfImageSrc(url)) || "";
  } catch {
    return "";
  }
}

async function loadEditorialSiteImages() {
  const [coverImageSrc, brandImageSrc, closingImageSrc] = await Promise.all([
    loadPublicJpeg("hero.jpg"),
    loadPublicJpeg("about.jpg"),
    loadPublicJpeg("arva-story.jpg")
  ]);
  return {
    coverImageSrc,
    brandImageSrc: brandImageSrc || (await loadPublicJpeg("process.jpg")),
    closingImageSrc: closingImageSrc || brandImageSrc || (await loadPublicJpeg("brand.jpg"))
  };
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

  if (showPrices) {
    assertCatalogPrices(list);
  }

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

  const [prepared, siteImages, contacts, editorialMod] = await Promise.all([
    prepareCatalogProducts(list, "main"),
    loadEditorialSiteImages(),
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
    coverImageSrc: siteImages.coverImageSrc,
    brandImageSrc: siteImages.brandImageSrc,
    closingImageSrc: siteImages.closingImageSrc,
    contacts
  });

  return downloadPdfDocument(
    element,
    options.filename || editorialFilename(formedAt),
    { fontBaseUrl: options.fontBaseUrl }
  );
}
