/** Align with server Normalize-ChatContent text cap (4000 chars per part). */
export const CHAT_TEXT_LIMIT = 4000;

export function formatBytes(size) {
  const n = Number(size) || 0;
  if (n < 1024) return n + " Б";
  if (n < 1024 * 1024) return (n / 1024).toFixed(n < 10 * 1024 ? 1 : 0) + " КБ";
  return (n / (1024 * 1024)).toFixed(1) + " МБ";
}

export function clipText(value, limit = CHAT_TEXT_LIMIT) {
  const text = String(value || "").replace(/\u0000/g, "").trim();
  if (!text) return "";
  if (text.length <= limit) return text;
  return text.slice(0, limit) + "\n\n[…текст обрезан для консультанта…]";
}

export function fileMeta(file) {
  return {
    name: file.name || "файл",
    mime: file.type || "application/octet-stream",
    size: file.size || 0
  };
}

export function readAsDataUrl(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => resolve("");
    reader.readAsDataURL(file);
  });
}

export function readAsText(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => resolve("");
    reader.readAsText(file);
  });
}

export function readAsArrayBuffer(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result instanceof ArrayBuffer ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsArrayBuffer(file);
  });
}

export function matchExt(file, pattern) {
  return pattern.test(String(file && file.name || ""));
}

/** Текст для модели: единый формат вложения. */
export function modelFileBlock(name, kindLabel, body) {
  const content = clipText(body);
  if (!content) {
    return "Клиент приложил файл «" + name + "» (" + kindLabel + "), но извлечь текст не удалось.";
  }
  return [
    "=== Вложение для консультанта ===",
    "Файл: " + name,
    "Тип: " + kindLabel,
    "Извлечённый текст:",
    content,
    "=== Конец вложения ==="
  ].join("\n");
}
