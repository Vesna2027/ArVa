/**
 * react-pdf принимает JPEG/PNG. WebP и прочее — в JPEG через canvas.
 * Исходные строки товара не мутируем: возвращаем новый data URL.
 */

const JPEG_OK = /^data:image\/jpeg/i;
const PNG_OK = /^data:image\/png/i;

export function isPdfReadyImage(src) {
  const value = String(src || "").trim();
  if (!value) return false;
  if (JPEG_OK.test(value) || PNG_OK.test(value)) return true;
  if (/^https?:\/\//i.test(value) && /\.(jpe?g|png)(\?|$)/i.test(value)) return true;
  return false;
}

/**
 * @param {string} src data URL или http(s)
 * @returns {Promise<string>} data:image/jpeg;base64,... или исходный JPEG/PNG data URL
 */
export async function toPdfImageSrc(src) {
  const value = String(src || "").trim();
  if (!value) return "";
  if (JPEG_OK.test(value) || PNG_OK.test(value)) return value;

  if (typeof document === "undefined") {
    throw new Error("Конвертация изображения в JPEG доступна только в браузере.");
  }

  const image = await loadHtmlImage(value);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, image.naturalWidth || image.width || 1);
  canvas.height = Math.max(1, image.naturalHeight || image.height || 1);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Не удалось подготовить фото для PDF.");
  ctx.fillStyle = "#F5F1EB";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0);
  return canvas.toDataURL("image/jpeg", 0.88);
}

function loadHtmlImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Не получилось прочитать фото для PDF."));
    image.src = src;
  });
}
