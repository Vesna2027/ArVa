import React from "react";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { pdf, Font } from "@react-pdf/renderer";
import { registerPdfFonts } from "../src/modules/pdf/fonts.js";
import Stage1SamplePdf from "../src/modules/pdf/Stage1SamplePdf.jsx";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

function readJpegDataUrl(filePath) {
  const buf = fs.readFileSync(filePath);
  return `data:image/jpeg;base64,${buf.toString("base64")}`;
}

function pickSampleImage() {
  const candidates = [
    path.join(root, "images", "about.jpg"),
    path.join(root, "images", "gallery-1.jpg"),
    path.join(root, "public", "images", "about.jpg"),
    path.join(root, "images", "hero.jpg")
  ];
  for (const file of candidates) {
    if (fs.existsSync(file)) return readJpegDataUrl(file);
  }
  return "";
}

export async function run() {
  const fontDir = path.join(root, "public", "fonts", "pdf");
  registerPdfFonts(Font, fontDir);

  const imageSrc = pickSampleImage();
  const outDir = path.join(root, "_pdf_samples");
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, "ARVA_PDF_Stage1_Sample.pdf");

  const element = <Stage1SamplePdf imageSrc={imageSrc} formedAt={new Date()} />;
  // В @react-pdf/renderer v4 toBuffer() резолвится в stream-подобный PDFDocument.
  const stream = await pdf(element).toBuffer();
  const buffer = await new Promise((resolve, reject) => {
    const chunks = [];
    stream.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    stream.on("end", () => resolve(Buffer.concat(chunks)));
    stream.on("error", reject);
    if (typeof stream.resume === "function") stream.resume();
  });
  fs.writeFileSync(outFile, buffer);
  return { outFile, bytes: buffer.length, hasImage: Boolean(imageSrc) };
}
