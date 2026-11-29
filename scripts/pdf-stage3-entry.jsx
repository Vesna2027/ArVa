import React from "react";
import fs from "fs";
import path from "path";
import { pdf, Font } from "@react-pdf/renderer";
import { registerPdfFonts } from "../src/modules/pdf/fonts.js";
import { prepareCatalogProducts } from "../src/modules/pdf/photos.js";
import CatalogPdf from "../src/modules/pdf/CatalogPdf.jsx";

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
  const formedAt = new Date();
  const element = (
    <CatalogPdf
      title="Каталог ARVA"
      products={prepared}
      formedAt={formedAt}
      showPrices
      showStatus
      layout={layout}
    />
  );
  const stream = await pdf(element).toBuffer();
  const buffer = await streamToBuffer(stream);
  const outDir = path.join(root, "_pdf_samples");
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, `ARVA_Katalog_Stage3_${suffix}.pdf`);
  fs.writeFileSync(outFile, buffer);
  return { outFile, bytes: buffer.length, pagesHint: layout, photoMode, count: prepared.length };
}

export async function run(root) {
  registerPdfFonts(Font, path.join(root, "public", "fonts", "pdf"));

  const res = await fetch("http://127.0.0.1:8765/api/products", { cache: "no-store" });
  if (!res.ok) throw new Error("GET /api/products failed: " + res.status);
  const data = await res.json();
  const products = Array.isArray(data.products) ? data.products.filter((item) => item && item.id) : [];
  if (!products.length) throw new Error("Каталог пуст — нет товаров для образца.");

  // Проверка dedupe для Богема / Энергия солнца
  const { collectProductPhotoSrcs } = await import("../src/modules/pdf/photos.js");
  const checks = products
    .filter((p) => /Богема|Энергия солнца/i.test(String(p.name || "")))
    .map((p) => ({
      name: p.name,
      main: collectProductPhotoSrcs(p, "main").length,
      all: collectProductPhotoSrcs(p, "all").length,
      imagesLen: Array.isArray(p.images) ? p.images.length : 0
    }));

  const aMain = await writeCatalog(root, products, "A", "main", "A_main");
  const bMain = await writeCatalog(root, products, "B", "main", "B_main");
  const aAll = await writeCatalog(root, products, "A", "all", "A_all");
  const bAll = await writeCatalog(root, products, "B", "all", "B_all");

  return { productCount: products.length, checks, files: [aMain, bMain, aAll, bAll] };
}
