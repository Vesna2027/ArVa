/**
 * Подготовка фото товаров для PDF.
 * Порядок главного фото = как на витрине (логика arvaProductImages).
 * Режим «все» — без дублей image ↔ images[].
 *
 * Функцию каталога не импортируем: у modules/catalog побочная гидрация (fetch/window).
 */
import { toPdfImageSrc } from "./images.js";

/** Идентично arvaProductImages в modules/catalog/index.js */
export function storefrontProductImages(product) {
  if (!product) return [];
  if (Array.isArray(product.images) && product.images.length) return product.images.filter(Boolean);
  if (product.image) return [product.image];
  return [];
}

function dedupeSrcList(list) {
  const seen = new Set();
  const out = [];
  for (const raw of list) {
    const src = String(raw || "").trim();
    if (!src || seen.has(src)) continue;
    seen.add(src);
    out.push(src);
  }
  return out;
}

/**
 * @param {object} product
 * @param {"main" | "all"} photoMode
 */
export function collectProductPhotoSrcs(product, photoMode = "main") {
  const fromStorefront = storefrontProductImages(product);
  const single = String(product && product.image || "").trim();

  if (photoMode === "main") {
    const main = fromStorefront[0] || single;
    return main ? [main] : [];
  }

  const merged = [...fromStorefront];
  if (single) merged.push(single);
  return dedupeSrcList(merged);
}

/**
 * @param {object} product
 * @param {"main" | "all"} photoMode
 * @returns {Promise<string[]>}
 */
export async function prepareProductPhotos(product, photoMode = "main") {
  const name = String(product && product.name || "Украшение");
  const srcs = collectProductPhotoSrcs(product, photoMode);
  if (!srcs.length) {
    console.warn(`[ARVA PDF] Нет фото у «${name}» — в каталоге будет заглушка ARVA.`);
    return [""];
  }

  const ready = [];
  for (const src of srcs) {
    try {
      const converted = await toPdfImageSrc(src);
      if (converted) {
        ready.push(converted);
      } else {
        console.warn(`[ARVA PDF] Пустое фото у «${name}» — заглушка ARVA.`);
        ready.push("");
      }
    } catch (error) {
      const detail = error && error.message ? String(error.message) : "ошибка чтения";
      console.warn(`[ARVA PDF] Не удалось загрузить фото «${name}»: ${detail}. Ставлю заглушку ARVA.`);
      ready.push("");
    }
  }

  if (ready.every((item) => !item)) return [""];
  return ready;
}

/** Копии товаров с pdfPhotos[]; исходники не мутируем. */
export async function prepareCatalogProducts(products, photoMode = "main") {
  const list = Array.isArray(products) ? products.filter(Boolean) : [];
  const out = [];
  for (const product of list) {
    const pdfPhotos = await prepareProductPhotos(product, photoMode);
    out.push({ ...product, pdfPhotos });
  }
  return out;
}

/** Названия товаров без загруженного фото для PDF (пустые заглушки). */
export async function listProductsMissingPdfPhotos(products, photoMode = "main") {
  const prepared = await prepareCatalogProducts(products, photoMode);
  return prepared
    .filter((product) => {
      const photos = Array.isArray(product.pdfPhotos) ? product.pdfPhotos : [];
      return !photos.some((src) => Boolean(src));
    })
    .map((product) => String(product.name || "Украшение").trim() || "Украшение");
}
