/** Форматирование для PDF. Логика цен совпадает с arvaFormatPrice (catalog), без импорта модуля каталога — у него побочные эффекты гидрации. */

export function pdfPriceAmount(value) {
  if (value === undefined || value === null || value === "") return null;
  const amount = Number(value);
  if (!Number.isFinite(amount)) return null;
  return amount;
}

export function formatPdfPrice(value, currency) {
  const amount = pdfPriceAmount(value);
  if (amount === null) return "цена недоступна";
  const formatted = new Intl.NumberFormat("ru-RU", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2
  }).format(amount);
  if (currency === "USD") return formatted + " $";
  if (currency === "KZT") return formatted + " ₸";
  return formatted + " ₽";
}

/** Дата формирования: «12 ноября 2026» */
export function formatPdfDate(date = new Date()) {
  const value = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(value.getTime())) return "";
  return value.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

/** Для имени файла: ГГГГ-ММ-ДД */
export function formatPdfFileDate(date = new Date()) {
  const value = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(value.getTime())) return "0000-00-00";
  const y = value.getFullYear();
  const m = String(value.getMonth() + 1).padStart(2, "0");
  const d = String(value.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function catalogPdfFilename(date = new Date()) {
  return `ARVA_Katalog_${formatPdfFileDate(date)}.pdf`;
}

/** Предупреждение при большом каталоге. */
export function catalogPdfNeedsHeavyWarning(productCount) {
  return Number(productCount) > 30;
}

/** Статусы для PDF: в сетке «В наличии» не пишем. */
export function formatPdfStatus(status) {
  const value = String(status || "").trim().toLowerCase();
  if (value === "sold" || value === "продано") return "Продано";
  if (value === "reserved" || value === "бронь" || value === "reserve") return "Бронь";
  if (!value) return "";
  return "В наличии";
}

/** Только «Продано» / «Бронь»; пусто для available. */
export function formatPdfStatusMark(status) {
  const label = formatPdfStatus(status);
  if (label === "Продано" || label === "Бронь") return label;
  return "";
}

/**
 * Словарь «категория → тип» для подписи в PDF.
 * Предложен по живым данным; БД не меняем.
 */
export const PDF_CATEGORY_TYPE = {
  чокер: "Чокер",
  чокеры: "Чокер",
  браслет: "Браслет",
  браслеты: "Браслет",
  серьги: "Серьги",
  комплект: "Комплект",
  комплекты: "Комплект",
  колье: "Колье",
  анклет: "Анклет",
  анклеты: "Анклет",
  другое: ""
};

/**
 * «Серьги Парижский шарм» — тип перед названием, если название ещё не начинается с него.
 */
export function formatPdfProductTitle(product) {
  const name = String(product && product.name || "").trim();
  const category = String(product && product.category || "").trim();
  const type = PDF_CATEGORY_TYPE[category.toLowerCase()];
  if (!type) return name || "Украшение";
  if (!name) return type;
  const nameLower = name.toLocaleLowerCase("ru-RU");
  const typeLower = type.toLocaleLowerCase("ru-RU");
  if (nameLower === typeLower || nameLower.startsWith(typeLower + " ")) return name;
  return `${type} ${name}`;
}
