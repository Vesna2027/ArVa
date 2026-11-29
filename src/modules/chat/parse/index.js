import { findAttachmentParser } from "./registry.js";

export { ATTACHMENT_PARSERS, findAttachmentParser } from "./registry.js";
export { CHAT_TEXT_LIMIT, formatBytes, modelFileBlock } from "./util.js";

export const CHAT_MAX_FILES = 4;
export const CHAT_MAX_BYTES = 6 * 1024 * 1024;

/**
 * Единая точка ядра: разобрать вложение для консультанта.
 * Результат всегда готов к передаче в askModel (data и/или text).
 */
export async function parseAttachment(file) {
  if (!file) return null;
  const parser = findAttachmentParser(file);
  try {
    return await parser.parse(file);
  } catch (error) {
    return {
      name: file.name || "файл",
      mime: file.type || "application/octet-stream",
      size: file.size || 0,
      kind: "file",
      parser: parser.id,
      parsed: false,
      text:
        "Клиент приложил файл «" +
        (file.name || "файл") +
        "». Не удалось обработать: " +
        (error && error.message ? error.message : "ошибка") +
        "."
    };
  }
}

/** Совместимое имя для UI. */
export async function readAttachment(file) {
  return parseAttachment(file);
}
