/**
 * Генерация blob и скачивание. @react-pdf/renderer подгружается лениво.
 */

import { catalogPdfFilename } from "./format.js";
import { ensurePdfFonts } from "./fonts.js";

function triggerBrowserDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * @param {import("react").ReactElement} documentElement — <Document>...</Document>
 * @param {string} [filename]
 * @param {{ fontBaseUrl?: string }} [options]
 */
export async function downloadPdfDocument(documentElement, filename, options = {}) {
  if (!documentElement) {
    throw new Error("Нет документа для PDF.");
  }
  await ensurePdfFonts(options.fontBaseUrl);
  const { pdf } = await import("@react-pdf/renderer");
  const blob = await pdf(documentElement).toBlob();
  if (!blob || blob.size < 1) {
    throw new Error("PDF получился пустым. Попробуйте ещё раз.");
  }
  const name = filename || catalogPdfFilename();
  if (typeof document !== "undefined") {
    triggerBrowserDownload(blob, name);
  }
  return blob;
}
