/** Совместимый фасад: парсинг вложений живёт в ./parse (ядро чата). */
export {
  CHAT_MAX_BYTES,
  CHAT_MAX_FILES,
  parseAttachment,
  readAttachment
} from "./parse/index.js";
