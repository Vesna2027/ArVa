/**
 * Журнальная раскладка: группы по категориям, до 3 изделий на страницу.
 * Полные тройки категории — отдельные полосы; хвосты собираются в «Подборку».
 */

const CATEGORY_ORDER = [
  "чокер",
  "чокеры",
  "браслет",
  "браслеты",
  "серьги",
  "серьга",
  "колье",
  "комплект",
  "комплекты",
  "анклет",
  "анклеты",
  "другое"
];

const CATEGORY_TITLE = {
  чокер: "Чокеры",
  чокеры: "Чокеры",
  браслет: "Браслеты",
  браслеты: "Браслеты",
  серьги: "Серьги",
  серьга: "Серьги",
  колье: "Колье",
  комплект: "Комплекты",
  комплекты: "Комплекты",
  анклет: "Анклеты",
  анклеты: "Анклеты",
  другое: "Подборка"
};

export function normalizeCategoryKey(category) {
  const value = String(category || "").trim().toLowerCase();
  return value || "другое";
}

export function categoryPageTitle(category) {
  const key = normalizeCategoryKey(category);
  return CATEGORY_TITLE[key] || String(category || "").trim() || "Подборка";
}

function categorySortIndex(key) {
  const idx = CATEGORY_ORDER.indexOf(key);
  return idx >= 0 ? idx : CATEGORY_ORDER.length;
}

/**
 * @param {object[]} products
 * @returns {{ key: string, title: string, items: object[] }[]}
 */
export function groupProductsByCategory(products) {
  const list = Array.isArray(products) ? products.filter(Boolean) : [];
  const map = new Map();
  for (const product of list) {
    const key = normalizeCategoryKey(product.category);
    if (!map.has(key)) {
      map.set(key, {
        key,
        title: categoryPageTitle(product.category),
        items: []
      });
    }
    map.get(key).items.push(product);
  }
  return Array.from(map.values()).sort(
    (a, b) => categorySortIndex(a.key) - categorySortIndex(b.key)
  );
}

function pageTitleForItems(items) {
  if (!items.length) return "Подборка";
  const keys = new Set(items.map((item) => normalizeCategoryKey(item.category)));
  if (keys.size === 1) return categoryPageTitle(items[0].category);
  return "Подборка";
}

/**
 * @param {object[]} products
 * @returns {{ title: string, items: object[], categoryKey: string }[]}
 */
export function packEditorialProductPages(products) {
  const groups = groupProductsByCategory(products);
  const pages = [];
  const leftovers = [];

  for (const group of groups) {
    let i = 0;
    while (i + 3 <= group.items.length) {
      const slice = group.items.slice(i, i + 3);
      pages.push({
        title: group.title,
        categoryKey: group.key,
        items: slice
      });
      i += 3;
    }
    if (i < group.items.length) {
      leftovers.push(...group.items.slice(i));
    }
  }

  for (let i = 0; i < leftovers.length; i += 3) {
    const slice = leftovers.slice(i, i + 3);
    const title = pageTitleForItems(slice);
    pages.push({
      title,
      categoryKey: title === "Подборка" ? "mix" : normalizeCategoryKey(slice[0].category),
      items: slice
    });
  }

  return pages;
}

/**
 * Оглавление по первой странице каждой секции.
 * Товары начинаются со стр. 3 (1 — обложка, 2 — бренд).
 */
export function buildEditorialToc(productPages) {
  const seen = new Set();
  const toc = [];
  productPages.forEach((page, index) => {
    const key = page.categoryKey || page.title;
    if (seen.has(key)) return;
    seen.add(key);
    toc.push({
      title: page.title,
      pageNumber: index + 3
    });
  });
  return toc;
}

export function productShortDescription(product) {
  const note = String(product && product.note || "").trim();
  if (note) return note;
  const extra = String(product && product.extra || "").trim();
  return extra;
}

export function productMainPhoto(product) {
  const photos = Array.isArray(product && product.pdfPhotos) ? product.pdfPhotos : [];
  return photos.find(Boolean) || "";
}

export function productExtraPhotos(product) {
  const photos = Array.isArray(product && product.pdfPhotos) ? product.pdfPhotos : [];
  return photos.filter(Boolean).slice(1);
}

/** Совместимость: соло-страницы в категорийной вёрстке не используются. */
export function prefersSoloPage() {
  return false;
}
