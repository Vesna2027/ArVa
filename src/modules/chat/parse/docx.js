import { clipText, fileMeta, matchExt, modelFileBlock, readAsArrayBuffer } from "./util.js";

export const docxParser = {
  id: "docx",
  label: "Word",
  match(file) {
    if (!file) return false;
    if (
      file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
      file.type === "application/msword"
    ) {
      return true;
    }
    return matchExt(file, /\.(docx|doc)$/i);
  },
  async parse(file) {
    const meta = fileMeta(file);
    // .doc (старый формат) mammoth не читает — только docx.
    if (matchExt(file, /\.doc$/i) && !matchExt(file, /\.docx$/i)) {
      return {
        ...meta,
        kind: "file",
        parser: "docx",
        parsed: false,
        text: modelFileBlock(
          meta.name,
          "Word (.doc)",
          "Старый формат .doc не разбираю. Сохраните как .docx или пришлите текст/PDF."
        )
      };
    }
    try {
      const buffer = await readAsArrayBuffer(file);
      if (!buffer) throw new Error("пустой буфер");
      const mammoth = await import("mammoth");
      const result = await mammoth.extractRawText({ arrayBuffer: buffer });
      const extracted = clipText(result && result.value);
      if (!extracted) {
        return {
          ...meta,
          kind: "file",
          parser: "docx",
          parsed: false,
          text: modelFileBlock(meta.name, "Word", "Текст из документа не найден.")
        };
      }
      return {
        ...meta,
        kind: "file",
        parser: "docx",
        parsed: true,
        text: modelFileBlock(meta.name, "Word", extracted)
      };
    } catch (error) {
      return {
        ...meta,
        kind: "file",
        parser: "docx",
        parsed: false,
        text: modelFileBlock(
          meta.name,
          "Word",
          "Не удалось разобрать документ: " + (error && error.message ? error.message : "ошибка")
        )
      };
    }
  }
};
