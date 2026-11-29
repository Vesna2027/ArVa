import React from "react";
import fs from "fs";
import path from "path";
import { pdf, Font } from "@react-pdf/renderer";
import { registerPdfFonts } from "../src/modules/pdf/fonts.js";
import { prepareCatalogProducts } from "../src/modules/pdf/photos.js";
import EditorialCatalogPdf from "../src/modules/pdf/EditorialCatalogPdf.jsx";
import CatalogPdf from "../src/modules/pdf/CatalogPdf.jsx";
import { packEditorialProductPages, buildEditorialToc } from "../src/modules/pdf/editorialLayout.js";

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

export async function run(root) {
  registerPdfFonts(Font, path.join(root, "public", "fonts", "pdf"));
  const res = await fetch("http://127.0.0.1:8765/api/products", { cache: "no-store" });
  if (!res.ok) throw new Error("GET /api/products failed: " + res.status);
  const data = await res.json();
  const products = (data.products || []).filter((p) => p && p.id);
  if (!products.length) throw new Error("Каталог пуст");

  const coverImageSrc = fileDataUrl(root, "public/images/hero.jpg");
  const brandImageSrc = fileDataUrl(root, "public/images/about.jpg");
  const closingImageSrc = fileDataUrl(root, "public/images/arva-story.jpg");
  if (!coverImageSrc) throw new Error("hero.jpg не найден");

  const prepared = await prepareCatalogProducts(products, "main");
  const pages = packEditorialProductPages(prepared);
  const toc = buildEditorialToc(pages);

  const files = [];
  files.push(await writePdf(
    root,
    <EditorialCatalogPdf
      title="Каталог украшений"
      products={prepared}
      showPrices
      showStatus
      coverImageSrc={coverImageSrc}
      brandImageSrc={brandImageSrc}
      closingImageSrc={closingImageSrc}
      contacts={{}}
    />,
    "ARVA_Editorial_6_redesign.pdf"
  ));

  files.push(await writePdf(
    root,
    <EditorialCatalogPdf
      title="Каталог украшений"
      products={prepared}
      showPrices={false}
      showStatus
      coverImageSrc={coverImageSrc}
      brandImageSrc={brandImageSrc}
      closingImageSrc={closingImageSrc}
    />,
    "ARVA_Editorial_6_no_prices.pdf"
  ));

  const preparedMain = await prepareCatalogProducts(products, "main");
  files.push(await writePdf(
    root,
    <CatalogPdf title="Каталог ARVA" products={preparedMain} showPrices showStatus columns={3} />,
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
