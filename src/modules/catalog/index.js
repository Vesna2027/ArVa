export const ARVA_PRODUCTS_KEY = "arva-products";
export const ARVA_CATALOG_CACHE_KEY = "arva-catalog-cache";
export const ARVA_CART_KEY = "arva-cart";
export const ARVA_SAVED_KEY = "arva-saved";
export const ARVA_SKU_KEY = "arva-sku-seq";

/* Категория → префикс артикула. Новая категория: строка слева в нижнем регистре, префикс справа. */
export const ARVA_SKU_PREFIX = {
  "чокер": "ЧК",
  "чокеры": "ЧК",
  "браслет": "БР",
  "браслеты": "БР",
  "комплект": "КМ",
  "комплекты": "КМ",
  "серьги": "СР",
  "серьга": "СР",
  "колье": "КЛ",
  "анклет": "АН",
  "анклеты": "АН"
};

export const ARVA_SKU_CATEGORY = {
  "ЧК": "Чокер",
  "БР": "Браслет",
  "СР": "Серьги",
  "КМ": "Комплект",
  "КЛ": "Колье",
  "АН": "Анклет"
};

let arvaProductsCache = [];
let arvaSkuCache = {};
let arvaHydrated = false;
let arvaFromServer = false;
let arvaCatalogCachedAt = "";
let arvaPersistChain = Promise.resolve();

export function arvaReadLocalProducts() {
  try {
    const list = JSON.parse(localStorage.getItem(ARVA_PRODUCTS_KEY) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function arvaReadProducts() {
  return arvaProductsCache.slice();
}

export function arvaCategoryOf(product) {
  const current = String(product && product.category || "").trim();
  if (current) return current;
  const parsed = arvaParseSku(product && product.sku);
  if (!parsed) return "";
  return ARVA_SKU_CATEGORY[parsed.prefix] || "";
}

export function arvaProductTitle(product) {
  const name = String(product && product.name || "").trim();
  const category = arvaCategoryOf(product);
  if (!name) return category;
  if (!category) return name;
  const lower = name.toLowerCase();
  const cat = category.toLowerCase();
  if (lower === cat || lower.startsWith(cat + " ")) return name;
  return category + " " + name;
}

export function arvaProductStockValue(product) {
  // Missing / empty / non-numeric stock → 0 (sold out). Do not invent "1 in stock".
  if (!product || product.stock === undefined || product.stock === null || product.stock === "") return 0;
  const n = Math.floor(Number(product.stock));
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(20, n));
}

export function arvaProductStatus(product) {
  const value = String(product && product.status || "").trim().toLowerCase();
  if (value === "sold" || value === "продано") return "sold";
  if (value === "reserved" || value === "бронь" || value === "reserve") return "reserved";
  if (arvaProductStockValue(product) <= 0) return "sold";
  return "available";
}

export function arvaProductStock(product) {
  if (arvaProductStatus(product) !== "available") return 0;
  return arvaProductStockValue(product);
}

/** Числовая цена или null, если пусто / не число. Честный 0 сохраняется. */
export function arvaPriceAmount(value) {
  if (value === undefined || value === null || value === "") return null;
  const amount = Number(value);
  if (!Number.isFinite(amount)) return null;
  return amount;
}

export function arvaHasValidPrice(product) {
  const amount = arvaPriceAmount(product && product.price);
  return amount !== null && amount > 0;
}

export function arvaCanBuy(product) {
  return (
    arvaProductStatus(product) === "available" &&
    arvaProductStock(product) > 0 &&
    arvaHasValidPrice(product)
  );
}

export function arvaStockLabel(product) {
  const status = arvaProductStatus(product);
  if (status === "sold") return "Нет в наличии";
  if (status === "reserved") return "Бронь";
  const n = arvaProductStock(product);
  if (n <= 0) return "Нет в наличии";
  if (n === 1) return "1 шт. в наличии";
  return n + " шт. в наличии";
}

export function arvaStockTitle(count) {
  const n = Number(count) || 0;
  if (n <= 0) return "Сейчас этого украшения нет в наличии.";
  if (n === 1) return "В наличии в одном экземпляре.";
  return "В наличии только " + n + " шт.";
}

export function arvaBuyLabel(product) {
  const status = arvaProductStatus(product);
  if (status === "sold") return "Нет в наличии";
  if (status === "reserved") return "В брони";
  return "Купить";
}

export function arvaStatusLabel(status) {
  if (status === "sold") return "Продано";
  if (status === "reserved") return "Бронь";
  return "В наличии";
}

export function arvaAdminToken() {
  try {
    return String(sessionStorage.getItem("arva-admin-token") || "").trim();
  } catch {
    return "";
  }
}

export function arvaPersistHeaders() {
  const headers = { "Content-Type": "application/json" };
  const token = arvaAdminToken();
  if (token) headers["X-Arva-Admin"] = token;
  return headers;
}

export function arvaCatalogFromServer() {
  return arvaFromServer;
}

/** ISO-время последнего успешного снимка каталога (для офлайн-баннера). */
export function arvaCatalogCachedAtIso() {
  return arvaCatalogCachedAt || "";
}

function arvaReadCatalogCache() {
  try {
    const data = JSON.parse(localStorage.getItem(ARVA_CATALOG_CACHE_KEY) || "null");
    if (!data || typeof data !== "object") return null;
    const products = Array.isArray(data.products) ? data.products : null;
    if (!products) return null;
    const sku =
      data.sku && typeof data.sku === "object" && !Array.isArray(data.sku)
        ? data.sku
        : {};
    const at = String(data.at || "").trim();
    return { products, sku, at };
  } catch {
    return null;
  }
}

function arvaWriteCatalogCache(products, sku) {
  const at = new Date().toISOString();
  try {
    localStorage.setItem(
      ARVA_CATALOG_CACHE_KEY,
      JSON.stringify({
        at,
        products: Array.isArray(products) ? products : [],
        sku: sku && typeof sku === "object" && !Array.isArray(sku) ? sku : {}
      })
    );
  } catch {
    /* private mode / quota */
  }
  arvaCatalogCachedAt = at;
  return at;
}

/** Полный PUT каталога отключён: случайный вызов мог стереть украшения.
 *  Пишите только через arvaWriteProduct / arvaDeleteProduct. */
export function arvaPersist() {
  return Promise.reject(new Error("full_replace_blocked"));
}

export function arvaWriteProducts() {
  return Promise.reject(new Error("full_replace_blocked"));
}

export function arvaWriteProduct(product, options) {
  if (!product || !product.id) return Promise.reject(new Error("bad_product"));
  if (!arvaHydrated) return Promise.reject(new Error("not_ready"));
  if (!arvaFromServer) return Promise.reject(new Error("catalog_offline"));
  const previousItemIndex = arvaProductsCache.findIndex((item) => String(item.id) === String(product.id));
  const previousItem = previousItemIndex >= 0 ? arvaProductsCache[previousItemIndex] : null;
  const sku = Object.assign({}, arvaSkuCache);
  const preserveStock = Boolean(options && options.preserveStock);
  const nextItem =
    previousItem && preserveStock
      ? {
          ...product,
          stock: previousItem.stock,
          status: previousItem.status
        }
      : product;
  if (previousItemIndex >= 0) {
    // Локально тоже не откатываем остаток, если его не меняли в форме.
    arvaProductsCache[previousItemIndex] = nextItem;
  } else {
    arvaProductsCache = [nextItem].concat(arvaProductsCache);
  }
  const payload = {
    product: nextItem,
    sku
  };
  if (preserveStock) payload.preserveStock = true;
  const job = arvaPersistChain.then(async () => {
    const response = await fetch("/api/products", {
      method: "PATCH",
      headers: arvaPersistHeaders(),
      body: JSON.stringify(payload)
    });
    if (response.status === 401) {
      const error = new Error("auth");
      error.code = "auth";
      throw error;
    }
    if (!response.ok) throw new Error("save");
  });
  arvaPersistChain = job.catch(() => {});
  return job.catch((error) => {
    // Откатываем только свой optimistic-слой: более поздняя правка другого
    // сохранения уже могла лежать в кэше — её затирать нельзя.
    const curIdx = arvaProductsCache.findIndex((item) => String(item.id) === String(nextItem.id));
    if (curIdx >= 0 && arvaProductsCache[curIdx] === nextItem) {
      if (previousItem) arvaProductsCache[curIdx] = previousItem;
      else arvaProductsCache = arvaProductsCache.filter((_, index) => index !== curIdx);
      window.dispatchEvent(new CustomEvent("arva-catalog"));
    }
    throw error;
  });
}

export function arvaDeleteProduct(id) {
  const wanted = String(id || "").trim();
  if (!wanted) return Promise.reject(new Error("bad_product"));
  if (!arvaHydrated) return Promise.reject(new Error("not_ready"));
  if (!arvaFromServer) return Promise.reject(new Error("catalog_offline"));
  const previousItem = arvaProductsCache.find((item) => String(item.id) === wanted) || null;
  const previousIndex = previousItem
    ? arvaProductsCache.findIndex((item) => String(item.id) === wanted)
    : -1;
  arvaProductsCache = arvaProductsCache.filter((item) => String(item.id) !== wanted);
  const job = arvaPersistChain.then(async () => {
    const response = await fetch("/api/products", {
      method: "DELETE",
      headers: arvaPersistHeaders(),
      body: JSON.stringify({ id: wanted })
    });
    if (response.status === 401) {
      const error = new Error("auth");
      error.code = "auth";
      throw error;
    }
    if (!response.ok) throw new Error("save");
  });
  arvaPersistChain = job.catch(() => {});
  return job.catch((error) => {
    const alreadyBack = arvaProductsCache.some((item) => String(item.id) === wanted);
    if (!alreadyBack && previousItem) {
      const next = arvaProductsCache.slice();
      const insertAt = Math.min(Math.max(previousIndex, 0), next.length);
      next.splice(insertAt, 0, previousItem);
      arvaProductsCache = next;
      window.dispatchEvent(new CustomEvent("arva-catalog"));
    }
    throw error;
  });
}

export function arvaIsReady() {
  return arvaHydrated;
}

export function arvaWhenReady() {
  return arvaReady;
}

export function arvaReadCart() {
  try {
    const list = JSON.parse(localStorage.getItem(ARVA_CART_KEY) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function arvaWriteCart(list) {
  try {
    localStorage.setItem(ARVA_CART_KEY, JSON.stringify(list));
  } catch {
    /* private mode / quota */
  }
}

export function arvaReadSaved() {
  try {
    const list = JSON.parse(localStorage.getItem(ARVA_SAVED_KEY) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function arvaWriteSaved(list) {
  try {
    localStorage.setItem(ARVA_SAVED_KEY, JSON.stringify(list));
  } catch {
    /* private mode / quota */
  }
}

export function arvaFormatPrice(value, currency) {
  const amount = arvaPriceAmount(value);
  if (amount === null) return "цена недоступна";
  const formatted = new Intl.NumberFormat("ru-RU", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2
  }).format(amount);
  if (currency === "USD") return formatted + " $";
  if (currency === "KZT") return formatted + " ₸";
  return formatted + " ₽";
}

export function arvaProductImages(product) {
  if (!product) return [];
  if (Array.isArray(product.images) && product.images.length) return product.images.filter(Boolean);
  if (product.image) return [product.image];
  return [];
}

export function arvaSkuPrefix(category, name) {
  const cat = String(category || "").trim().toLowerCase();
  const title = String(name || "").trim().toLowerCase();
  if (cat.includes("комплект") || title.includes("комплект")) return "КМ";
  return ARVA_SKU_PREFIX[cat] || "";
}

export function arvaParseSku(sku) {
  const match = String(sku || "").trim().match(/^([A-Za-zА-Яа-яЁё]+)-(\d+)$/);
  if (!match) return null;
  return { prefix: match[1].toLocaleUpperCase("ru-RU"), number: Number(match[2]) };
}

export function arvaFormatSku(prefix, number) {
  return prefix + "-" + String(number).padStart(3, "0");
}

export function arvaReadLocalSku() {
  try {
    const data = JSON.parse(localStorage.getItem(ARVA_SKU_KEY) || "{}");
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  } catch {
    return {};
  }
}

export function arvaReadSkuSeq() {
  return Object.assign({}, arvaSkuCache);
}

export function arvaWriteSkuSeq(seq) {
  // Только локальный счётчик. На сервер sku уходит вместе с PATCH/PUT товара —
  // отдельный полный PUT здесь мог перезаписать каталог устаревшим кэшем.
  arvaSkuCache = seq && typeof seq === "object" && !Array.isArray(seq) ? Object.assign({}, seq) : {};
  return Promise.resolve();
}

export function arvaNoteSku(sku) {
  const parsed = arvaParseSku(sku);
  if (!parsed || !parsed.number) return;
  const seq = arvaReadSkuSeq();
  const current = Number(seq[parsed.prefix]) || 0;
  if (parsed.number > current) {
    seq[parsed.prefix] = parsed.number;
    arvaWriteSkuSeq(seq);
  }
}

export function arvaSkuHighest(prefix, products) {
  const seq = arvaReadSkuSeq();
  let highest = Number(seq[prefix]) || 0;
  (products || arvaReadProducts()).forEach((product) => {
    const parsed = arvaParseSku(product.sku);
    if (parsed && parsed.prefix === prefix) highest = Math.max(highest, parsed.number);
  });
  return highest;
}

export function arvaNextSku(category, products, name) {
  const prefix = arvaSkuPrefix(category, name);
  if (!prefix) return "";
  const number = arvaSkuHighest(prefix, products) + 1;
  const seq = arvaReadSkuSeq();
  seq[prefix] = number;
  arvaWriteSkuSeq(seq);
  return arvaFormatSku(prefix, number);
}

export function arvaSkuIsLegacy(sku) {
  return /^(arva|арва)-/i.test(String(sku || "").trim());
}

export function arvaSkuKeep(product) {
  const current = String(product && product.sku || "").trim();
  if (!current || arvaSkuIsLegacy(current)) return false;
  return true;
}

export function arvaProposeSkus(products) {
  const list = products || arvaReadProducts();
  const highest = {};
  Object.entries(arvaReadSkuSeq()).forEach(([prefix, number]) => {
    highest[prefix] = Number(number) || 0;
  });
  list.forEach((product) => {
    const parsed = arvaParseSku(product.sku);
    if (!parsed) return;
    highest[parsed.prefix] = Math.max(highest[parsed.prefix] || 0, parsed.number);
  });
  return list.map((product) => {
    const current = String(product.sku || "").trim();
    if (arvaSkuKeep(product)) {
      return { id: product.id, name: product.name, category: product.category, sku: current, existing: true };
    }
    const prefix = arvaSkuPrefix(product.category, product.name);
    if (!prefix) {
      return { id: product.id, name: product.name, category: product.category, sku: "", existing: false };
    }
    const number = (highest[prefix] || 0) + 1;
    highest[prefix] = number;
    return { id: product.id, name: product.name, category: product.category, sku: arvaFormatSku(prefix, number), existing: false };
  });
}

export function arvaSkuTaken(sku, exceptId, products) {
  const wanted = String(sku || "").trim().toLocaleUpperCase("ru-RU");
  if (!wanted) return false;
  return (products || arvaReadProducts()).some((product) => {
    if (exceptId && product.id === exceptId) return false;
    return String(product.sku || "").trim().toLocaleUpperCase("ru-RU") === wanted;
  });
}

export function arvaVideoDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("arva-media", 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains("videos")) {
        request.result.createObjectStore("videos");
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function arvaPutVideo(id, dataUrl) {
  return arvaVideoDb().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction("videos", "readwrite");
    const store = tx.objectStore("videos");
    if (dataUrl) store.put(dataUrl, id);
    else store.delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  }));
}

export function arvaLoadVideo(id) {
  return arvaVideoDb().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction("videos", "readonly");
    const request = tx.objectStore("videos").get(id);
    request.onsuccess = () => {
      db.close();
      resolve(request.result || "");
    };
    request.onerror = () => {
      db.close();
      reject(request.error);
    };
  }));
}

export async function arvaInlineVideos(list) {
  const next = [];
  for (const product of list) {
    const copy = Object.assign({}, product);
    const clip = String(copy.video || "");
    if (clip.startsWith("idb:")) {
      try {
        copy.video = (await arvaLoadVideo(clip.slice(4))) || "";
      } catch {
        copy.video = "";
      }
    }
    next.push(copy);
  }
  return next;
}

export function arvaFinishHydrate() {
  arvaHydrated = true;
  window.dispatchEvent(new CustomEvent("arva-catalog"));
}

function arvaMigrationDone() {
  try {
    return localStorage.getItem("arva-migrated") === "1";
  } catch {
    return false;
  }
}

function arvaMarkMigrated() {
  try {
    localStorage.setItem("arva-migrated", "1");
    localStorage.removeItem(ARVA_PRODUCTS_KEY);
  } catch {
    /* private mode / quota */
  }
}

/** Локальные украшения, которых ещё нет на сервере — не выбрасываем при hydrate/refresh. */
async function arvaMergeLocalExtras(products) {
  if (arvaMigrationDone()) return { products, extras: [] };
  const local = arvaReadLocalProducts();
  if (!local.length) return { products, extras: [] };
  const withVideo = await arvaInlineVideos(local);
  const ids = new Set(products.map((item) => item.id));
  const extras = withVideo.filter((item) => item && item.id && !ids.has(item.id));
  if (!extras.length) return { products, extras: [] };
  return { products: products.concat(extras), extras };
}

function arvaMergeLocalSku(sku) {
  if (arvaMigrationDone()) return sku;
  const next = Object.assign({}, sku);
  Object.entries(arvaReadLocalSku()).forEach(([prefix, number]) => {
    const value = Number(number) || 0;
    if (value > (Number(next[prefix]) || 0)) next[prefix] = value;
  });
  return next;
}

async function arvaFetchProducts(timeoutMs = 12000) {
  const ctrl = typeof AbortController === "function" ? new AbortController() : null;
  const timer = ctrl ? window.setTimeout(() => ctrl.abort(), timeoutMs) : 0;
  try {
    const response = await fetch("/api/products", {
      cache: "no-store",
      signal: ctrl ? ctrl.signal : undefined
    });
    if (!response.ok) return null;
    const remote = await response.json();
    if (!remote || !Array.isArray(remote.products)) return null;
    return remote;
  } catch {
    return null;
  } finally {
    if (timer) window.clearTimeout(timer);
  }
}

let arvaHydrateJob = null;

async function arvaHydrateOnce() {
  const remote = await arvaFetchProducts();

  if (!remote || !Array.isArray(remote.products)) {
    // Не затираем каталог, если refresh уже успел подтянуть сервер.
    if (!arvaFromServer) {
      const cached = arvaReadCatalogCache();
      if (cached) {
        arvaProductsCache = cached.products.filter((item) => item && item.id);
        arvaSkuCache = cached.sku;
        arvaCatalogCachedAt = cached.at || "";
      } else {
        arvaProductsCache = arvaReadLocalProducts();
        arvaSkuCache = arvaReadLocalSku();
        arvaCatalogCachedAt = "";
      }
      arvaFromServer = false;
    }
    arvaFinishHydrate();
    return;
  }

  const migrated = arvaMigrationDone();
  let products = remote.products.filter((item) => item && item.id);
  const merged = await arvaMergeLocalExtras(products);
  products = merged.products;
  const sku = arvaMergeLocalSku(
    remote.sku && typeof remote.sku === "object" && !Array.isArray(remote.sku)
      ? Object.assign({}, remote.sku)
      : {}
  );

  arvaProductsCache = products;
  arvaSkuCache = sku;
  arvaFromServer = true;
  arvaHydrated = true;
  arvaWriteCatalogCache(products, sku);

  // Полный PUT здесь опасен (можно затереть чужие правки). Дописываем только локальные
  // «лишние» украшения через PATCH; иначе оставляем их в localStorage до ручного сохранения.
  if (merged.extras.length && arvaAdminToken()) {
    let saved = 0;
    for (const product of merged.extras) {
      try {
        await arvaWriteProduct(product, { preserveStock: true });
        saved += 1;
      } catch {
        break;
      }
    }
    if (saved === merged.extras.length) arvaMarkMigrated();
  } else if (!merged.extras.length && !migrated) {
    arvaMarkMigrated();
  }

  window.dispatchEvent(new CustomEvent("arva-catalog"));
}

export function arvaHydrate() {
  if (!arvaHydrateJob) {
    arvaHydrateJob = arvaHydrateOnce();
  }
  return arvaHydrateJob;
}

export const arvaReady = arvaHydrate();

export function arvaId() {
  try {
    if (window.crypto && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  } catch {
    /* file:// pages cannot use randomUUID */
  }
  return "arva-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
}

export const ARVA_CONTACT_KEY = "arva-checkout-contact";

export function arvaNormalizePhone(value) {
  let digits = String(value || "").replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("8")) digits = "7" + digits.slice(1);
  if (digits.length === 10) digits = "7" + digits;
  return digits;
}

export function arvaFormatPhone(value) {
  const digits = arvaNormalizePhone(value);
  if (digits.length === 11 && digits.startsWith("7")) {
    return "+7 " + digits.slice(1, 4) + " " + digits.slice(4, 7) + " " + digits.slice(7, 9) + " " + digits.slice(9, 11);
  }
  return digits ? "+" + digits : "";
}

export function arvaReadContact() {
  try {
    const data = JSON.parse(localStorage.getItem(ARVA_CONTACT_KEY) || "{}");
    if (!data || typeof data !== "object") return { name: "", phone: "" };
    return {
      name: String(data.name || "").trim(),
      phone: String(data.phone || "").trim()
    };
  } catch {
    return { name: "", phone: "" };
  }
}

export function arvaWriteContact(name, phone) {
  try {
    localStorage.setItem(ARVA_CONTACT_KEY, JSON.stringify({
      name: String(name || "").trim(),
      phone: String(phone || "").trim()
    }));
  } catch {
    /* private mode / quota */
  }
}

export async function arvaReadJson(path, options) {
  const response = await fetch(path, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const payloadMessage = String((data && data.message) || "").trim();
    const payloadError = String((data && data.error) || "").trim();
    const payloadCode = String((data && data.code) || "").trim();
    const message =
      payloadMessage ||
      (payloadError && !/^[a-z0-9_]+$/i.test(payloadError) ? payloadError : "") ||
      (response.status >= 500 ? "Не удалось загрузить данные, попробуйте позже." : "") ||
      "request";
    const error = new Error(message);
    error.code =
      response.status === 401
        ? "auth"
        : payloadCode || (/^[a-z0-9_]+$/i.test(payloadError) ? payloadError : "request");
    error.status = response.status;
    throw error;
  }
  return data;
}

export function arvaReadSettings() {
  return arvaReadJson("/api/settings", { cache: "no-store" });
}

export function arvaCreateOrder(payload) {
  return arvaReadJson("/api/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
}

export async function arvaRefreshCatalog() {
  // Ждём первый hydrate, чтобы два параллельных fetch не перетирали друг друга.
  if (arvaHydrateJob) {
    try {
      await arvaHydrateJob;
    } catch {
      /* hydrate уже обработал ошибку */
    }
  }
  const remote = await arvaFetchProducts();
  if (!remote) return false;
  let products = remote.products.filter((item) => item && item.id);
  const merged = await arvaMergeLocalExtras(products);
  products = merged.products;
  arvaProductsCache = products;
  arvaSkuCache = arvaMergeLocalSku(
    remote.sku && typeof remote.sku === "object" && !Array.isArray(remote.sku)
      ? Object.assign({}, remote.sku)
      : arvaSkuCache
  );
  arvaFromServer = true;
  arvaHydrated = true;
  arvaWriteCatalogCache(products, arvaSkuCache);
  if (!merged.extras.length && !arvaMigrationDone()) arvaMarkMigrated();
  window.dispatchEvent(new CustomEvent("arva-catalog"));
  return true;
}

/**
 * Каталог для консультанта: при онлайн — только серверные изделия (как у модели),
 * без локальных «extras», чтобы skills и OpenAI не расходились.
 * Офлайн — текущий кэш.
 * Не тянем полный /api/products на каждое сообщение: hydrate + soft refresh ≤1/мин.
 */
let arvaConsultantSnapshot = null;
let arvaConsultantFetchedAt = 0;
let arvaConsultantFetchJob = null;

export async function arvaConsultantCatalog() {
  try {
    await arvaWhenReady();
  } catch {
    /* берём то, что уже есть */
  }

  const now = Date.now();
  const hydrated = arvaFromServer
    ? arvaReadProducts().filter((item) => item && item.id)
    : [];

  if (arvaConsultantSnapshot && now - arvaConsultantFetchedAt < 60000) {
    return arvaConsultantSnapshot.slice();
  }

  if (hydrated.length) {
    if (!arvaConsultantFetchJob && now - arvaConsultantFetchedAt >= 60000) {
      arvaConsultantFetchJob = arvaFetchProducts(8000)
        .then((remote) => {
          if (remote && Array.isArray(remote.products)) {
            arvaConsultantSnapshot = remote.products.filter((item) => item && item.id);
            arvaConsultantFetchedAt = Date.now();
          }
        })
        .finally(() => {
          arvaConsultantFetchJob = null;
        });
    }
    if (!arvaConsultantSnapshot) {
      arvaConsultantSnapshot = hydrated;
      arvaConsultantFetchedAt = now;
    }
    return (arvaConsultantSnapshot || hydrated).slice();
  }

  if (!arvaConsultantFetchJob) {
    arvaConsultantFetchJob = arvaFetchProducts(8000)
      .then((remote) => {
        if (remote && Array.isArray(remote.products)) {
          arvaConsultantSnapshot = remote.products.filter((item) => item && item.id);
          arvaConsultantFetchedAt = Date.now();
          return arvaConsultantSnapshot;
        }
        return null;
      })
      .finally(() => {
        arvaConsultantFetchJob = null;
      });
  }
  const fetched = await arvaConsultantFetchJob;
  if (fetched) return fetched.slice();
  return arvaReadProducts().filter((item) => item && item.id);
}


