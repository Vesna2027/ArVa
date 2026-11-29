import { fileMeta, formatBytes, modelFileBlock } from "./util.js";

export const fallbackParser = {
  id: "fallback",
  label: "файл",
  match() {
    return true;
  },
  async parse(file) {
    const meta = fileMeta(file);
    return {
      ...meta,
      kind: "file",
      parser: "fallback",
      parsed: false,
      text: modelFileBlock(
        meta.name,
        meta.mime || "файл",
        [
          "Тип файла пока не умею полностью разобрать.",
          "Размер: " + formatBytes(meta.size) + ".",
          "Не выдумывай содержимое — опирайся на имя файла и сообщение клиента."
        ].join(" ")
      )
    };
  }
};
