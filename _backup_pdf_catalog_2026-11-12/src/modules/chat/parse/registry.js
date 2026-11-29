import { docxParser } from "./docx.js";
import { fallbackParser } from "./fallback.js";
import { imageParser } from "./image.js";
import { pdfParser } from "./pdf.js";
import { textParser } from "./text.js";

/**
 * Порядок важен: первый совпавший парсер обрабатывает файл.
 * Новый тип: файл в parse/ + строка здесь.
 */
export const ATTACHMENT_PARSERS = [imageParser, pdfParser, docxParser, textParser, fallbackParser];

export function findAttachmentParser(file) {
  for (let index = 0; index < ATTACHMENT_PARSERS.length; index += 1) {
    const parser = ATTACHMENT_PARSERS[index];
    if (parser.match(file)) return parser;
  }
  return fallbackParser;
}
