import React from "react";
import fs from "fs";
import path from "path";
import { pdf, Font } from "@react-pdf/renderer";
import { registerPdfFonts } from "../src/modules/pdf/fonts.js";
import { prepareCatalogProducts } from "../src/modules/pdf/photos.js";
import EditorialCatalogPdf from "../src/modules/pdf/EditorialCatalogPdf.jsx";
import CatalogPdf from "../src/modules/pdf/CatalogPdf.jsx";
import { packEditorialProductPages } from "../src/modules/pdf/editorialLayout.js";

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

function brandDataUrl(root) {
  const file = path.join(root, "public", "images", "about.jpg");
  if (!fs.existsSync(file)) return "";
  return "data:image/jpeg;base64," + fs.readFileSync(file).toString("base64");
}

function withLongName(product) {
  return {
    ...product,
    id: String(product.id) + "-long",
    name: "Очень длинное название для проверки переноса строк в журнальном каталоге"
  };
}

function stripOptional(product) {
  return {
    ...product,
    id: String(product.id) + "-sparse",
    materials: "",
    fittings: "",
    kit: "",
    fit: "",
    note: "",
    extra: "",
    images: product.images && product.images[0] ? [product.images[0]] : product.images
  };
}

export async function run(root) {
  registerPdfFonts(Font, path.join(root, "public", "fonts", "pdf"));
  const res = await fetch("http://127.0.0.1:8765/api/products", { cache: "no-store" });
  if (!res.ok) throw new Error("GET /api/products failed: " + res.status);
  const data = await res.json();
  const products = (data.products || []).filter((p) => p && p.id);
  if (!products.length) throw new Error("Каталог пуст");

  const brandImageSrc = brandDataUrl(root);
  const preparedAll = await prepareCatalogProducts(products, "all");
  const preparedMain = await prepareCatalogProducts(products, "main");
  const formedAt = new Date("2026-11-17T12:00:00Z");

  const files = [];

  // 1) Один товар
  const one = await prepareCatalogProducts([products[0]], "all");
  files.push(await writePdf(
    root,
    <EditorialCatalogPdf title="Каталог украшений" products={one} formedAt={formedAt} brandImageSrc={brandImageSrc} contacts={{}} />,
    "ARVA_Editorial_1_item.pdf"
  ));

  // 2) Все шесть
  files.push(await writePdf(
    root,
    <EditorialCatalogPdf title="Каталог украшений" products={preparedAll} formedAt={formedAt} showPrices showStatus brandImageSrc={brandImageSrc} contacts={{ whatsapp: "77001234567", telegram: "arva_test" }} />,
    "ARVA_Editorial_6_items.pdf"
  ));

  // 3) Длинное название
  const longPrep = await prepareCatalogProducts([withLongName(products[0])], "all");
  files.push(await writePdf(
    root,
    <EditorialCatalogPdf title="Каталог украшений" products={longPrep} formedAt={formedAt} brandImageSrc={brandImageSrc} />,
    "ARVA_Editorial_long_name.pdf"
  ));

  // 4) Без доп. фото / без опциональных полей
  const sparsePrep = await prepareCatalogProducts([stripOptional(products[2] || products[0])], "all");
  files.push(await writePdf(
    root,
    <EditorialCatalogPdf title="Каталог украшений" products={sparsePrep} formedAt={formedAt} brandImageSrc={brandImageSrc} />,
    "ARVA_Editorial_sparse.pdf"
  ));

  // 5) Цены выкл / статусы вкл
  files.push(await writePdf(
    root,
    <EditorialCatalogPdf title="Каталог украшений" products={preparedAll} formedAt={formedAt} showPrices={false} showStatus brandImageSrc={brandImageSrc} />,
    "ARVA_Editorial_no_prices.pdf"
  ));

  // 6) Цены вкл / статусы выкл
  files.push(await writePdf(
    root,
    <EditorialCatalogPdf title="Каталог украшений" products={preparedAll} formedAt={formedAt} showPrices showStatus={false} brandImageSrc={brandImageSrc} />,
    "ARVA_Editorial_no_status.pdf"
  ));

  // 7) Классический контроль — сетка 3
  files.push(await writePdf(
    root,
    <CatalogPdf title="Каталог ARVA" products={preparedMain} formedAt={formedAt} showPrices showStatus columns={3} />,
    "ARVA_Classic_control_3.pdf"
  ));

  const pack = packEditorialProductPages(preparedAll).map((p) => ({ kind: p.kind, ids: p.items.map((i) => i.name) }));

  return {
    productCount: products.length,
    pack,
    files: files.map((f) => ({ file: path.basename(f.outFile), bytes: f.bytes }))
  };
}
