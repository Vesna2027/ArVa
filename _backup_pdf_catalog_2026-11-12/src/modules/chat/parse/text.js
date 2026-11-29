import { clipText, fileMeta, matchExt, modelFileBlock, readAsText } from "./util.js";

export const textParser = {
  id: "text",
  label: "текст",
  match(file) {
    if (!file) return false;
    if (file.type && file.type.startsWith("text/")) return true;
    if (file.type === "image/svg+xml" || file.type === "application/json") return true;
    return matchExt(file, /\.(txt|csv|json|md|log|xml|html|htm|css|js|ts|tsx|jsx|svg|rtf)$/i);
  },
  async parse(file) {
    const meta = fileMeta(file);
    const raw = clipText(await readAsText(file));
    if (!raw) {
      return {
        ...meta,
        kind: "file",
        parser: "text",
        parsed: false,
        text: modelFileBlock(meta.name, "текст", "")
      };
    }
    return {
      ...meta,
      kind: "text",
      parser: "text",
      parsed: true,
      text: modelFileBlock(meta.name, "текст", raw)
    };
  }
};
