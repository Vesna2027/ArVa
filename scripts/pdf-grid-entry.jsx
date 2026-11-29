import React from "react";
import fs from "fs";
import path from "path";
import { pdf, Font } from "@react-pdf/renderer";
import { registerPdfFonts } from "../src/modules/pdf/fonts.js";
import { prepareCatalogProducts } from "../src/modules/pdf/photos.js";
import CatalogPdf, { catalogGridPerPage } from "../src/modules/pdf/CatalogPdf.jsx";
import { formatPdfProductTitle } from "../src/modules/pdf/format.js";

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
  const element = (
    <CatalogPdf
      title={opts.title || "Каталог ARVA"}
      products={prepared}
      formedAt={new Date()}
      showPrices={opts.showPrices !== false}
      showStatus={Boolean(opts.showStatus)}
      columns={opts.columns || 3}
    />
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

export async function run(root) {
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
