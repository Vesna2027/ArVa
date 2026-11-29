import { clipText, fileMeta, matchExt, modelFileBlock, readAsArrayBuffer } from "./util.js";

let pdfjsPromise = null;

async function loadPdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import("pdfjs-dist").then(async (pdfjs) => {
      const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
      pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
      return pdfjs;
    });
  }
  return pdfjsPromise;
}

async function extractPdfText(file) {
  const buffer = await readAsArrayBuffer(file);
  if (!buffer) return "";
  const pdfjs = await loadPdfjs();
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const maxPages = Math.min(pdf.numPages || 0, 40);
  const chunks = [];
  for (let pageNo = 1; pageNo <= maxPages; pageNo += 1) {
    const page = await pdf.getPage(pageNo);
    const content = await page.getTextContent();
    const line = (content.items || [])
      .map((item) => (item && item.str ? String(item.str) : ""))
      .filter(Boolean)
      .join(" ");
    if (line.trim()) chunks.push("— стр. " + pageNo + " —\n" + line.trim());
    if (chunks.join("\n\n").length > 40000) break;
  }
  try {
    await pdf.destroy();
  } catch {
    /* ignore */
  }
  return clipText(chunks.join("\n\n"));
}

export const pdfParser = {
  id: "pdf",
  label: "PDF",
  match(file) {
    if (!file) return false;
    if (file.type === "application/pdf") return true;
    return matchExt(file, /\.pdf$/i);
  },
  async parse(file) {
    const meta = fileMeta(file);
    try {
      const extracted = await extractPdfText(file);
      if (!extracted) {
        return {
          ...meta,
          kind: "file",
          parser: "pdf",
          parsed: false,
          text: modelFileBlock(
            meta.name,
            "PDF",
            "Текст из PDF не извлечён (возможно, скан без текстового слоя)."
          )
        };
      }
      return {
        ...meta,
        kind: "file",
        parser: "pdf",
        parsed: true,
        text: modelFileBlock(meta.name, "PDF", extracted)
      };
    } catch (error) {
      return {
        ...meta,
        kind: "file",
        parser: "pdf",
        parsed: false,
        text: modelFileBlock(
          meta.name,
          "PDF",
          "Не удалось разобрать PDF: " + (error && error.message ? error.message : "ошибка чтения")
        )
      };
    }
  }
};
