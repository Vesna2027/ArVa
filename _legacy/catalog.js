const ARVA_PRODUCTS_KEY = "arva-products";
const ARVA_CART_KEY = "arva-cart";
const ARVA_SAVED_KEY = "arva-saved";
const ARVA_SKU_KEY = "arva-sku-seq";

/* Категория → префикс артикула. Новая категория: строка слева в нижнем регистре, префикс справа. */
const ARVA_SKU_PREFIX = {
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

const ARVA_SKU_CATEGORY = {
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
let arvaPersistChain = Promise.resolve();

function arvaReadLocalProducts() {
  try {
    const list = JSON.parse(localStorage.getItem(ARVA_PRODUCTS_KEY) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function arvaReadProducts() {
  return arvaProductsCache.slice();
}

function arvaCategoryOf(product) {
  const current = String(product && product.category || "").trim();
  if (current) return current;
  const parsed = arvaParseSku(product && product.sku);
  if (!parsed) return "";
  return ARVA_SKU_CATEGORY[parsed.prefix] || "";
}

function arvaProductTitle(product) {
  const name = String(product && product.name || "").trim();
  const category = arvaCategoryOf(product);
  if (!name) return category;
  if (!category) return name;
  const lower = name.toLowerCase();
  const cat = category.toLowerCase();
  if (lower === cat || lower.startsWith(cat + " ")) return name;
  return category + " " + name;
}

function arvaProductStockValue(product) {
  if (!product || product.stock === undefined || product.stock === null || product.stock === "") return 1;
  const n = Math.floor(Number(product.stock));
  if (!Number.isFinite(n)) return 1;
  return Math.max(0, Math.min(20, n));
}

function arvaProductStatus(product) {
  const value = String(product && product.status || "").trim().toLowerCase();
  if (value === "sold" || value === "продано") return "sold";
  if (value === "reserved" || value === "бронь" || value === "reserve") return "reserved";
  if (arvaProductStockValue(product) <= 0) return "sold";
  return "available";
}

function arvaProductStock(product) {
  if (arvaProductStatus(product) !== "available") return 0;
  return arvaProductStockValue(product);
}

function arvaCanBuy(product) {
  return arvaProductStatus(product) === "available" && arvaProductStock(product) > 0;
}

function arvaStockLabel(product) {
  const status = arvaProductStatus(product);
  if (status === "sold") return "Продано";
  if (status === "reserved") return "Бронь";
  const n = arvaProductStock(product);
  if (n <= 0) return "Продано";
  if (n === 1) return "1 шт. в наличии";
  return n + " шт. в наличии";
}

function arvaStockTitle(count) {
  const n = Number(count) || 0;
  if (n <= 0) return "Сейчас этого украшения нет в наличии.";
  if (n === 1) return "В наличии в одном экземпляре.";
  return "В наличии только " + n + " шт.";
}

function arvaBuyLabel(product) {
  const status = arvaProductStatus(product);
  if (status === "sold") return "Продано";
  if (status === "reserved") return "В брони";
  return "Купить";
}

function arvaStatusLabel(status) {
  if (status === "sold") return "Продано";
  if (status === "reserved") return "Бронь";
  return "В наличии";
}

function arvaAdminToken() {
  try {
    return String(sessionStorage.getItem("arva-admin-token") || "").trim();
  } catch {
    return "";
  }
}

function arvaPersistHeaders() {
  const headers = { "Content-Type": "application/json" };
  const token = arvaAdminToken();
  if (token) headers["X-Arva-Admin"] = token;
  return headers;
}

function arvaPersist(options) {
  if (!arvaHydrated) return Promise.resolve();
  const products = arvaProductsCache.slice();
  const sku = Object.assign({}, arvaSkuCache);
  const confirmEmpty = options && options.confirmEmpty === true;
  if (!products.length && !confirmEmpty) {
    return Promise.reject(new Error("empty_catalog"));
  }
  const job = arvaPersistChain.then(async () => {
    const body = { products, sku };
    if (confirmEmpty) body.confirmEmpty = true;
    const response = await fetch("/api/products", {
      method: "PUT",
      headers: arvaPersistHeaders(),
      body: JSON.stringify(body)
    });
    if (!response.ok) throw new Error("save");
  });
  arvaPersistChain = job.catch(() => {});
  return job;
}

function arvaWriteProducts(list, options) {
  const next = Array.isArray(list) ? list.slice() : [];
  const previous = arvaProductsCache.slice();
  if (!next.length && previous.length && !(options && options.confirmEmpty)) {
    return Promise.reject(new Error("empty_catalog"));
  }
  arvaProductsCache = next;
  return arvaPersist(options).catch((error) => {
    if (arvaProductsCache === next) arvaProductsCache = previous;
    throw error;
  });
}

function arvaWriteProduct(product) {
  if (!product || !product.id) return Promise.reject(new Error("bad_product"));
  if (!arvaHydrated) return Promise.reject(new Error("not_ready"));
  const previous = arvaProductsCache.slice();
  const sku = Object.assign({}, arvaSkuCache);
  const index = arvaProductsCache.findIndex((item) => item.id === product.id);
  if (index >= 0) arvaProductsCache[index] = product;
  else arvaProductsCache = [product].concat(arvaProductsCache);
  const job = arvaPersistChain.then(async () => {
    const response = await fetch("/api/products", {
      method: "PATCH",
      headers: arvaPersistHeaders(),
      body: JSON.stringify({ product, sku })
    });
    if (!response.ok) throw new Error("save");
  });
  arvaPersistChain = job.catch(() => {});
  return job.catch((error) => {
    arvaProductsCache = previous;
    throw error;
  });
}

function arvaDeleteProduct(id) {
  const wanted = String(id || "").trim();
  if (!wanted) return Promise.reject(new Error("bad_product"));
  if (!arvaHydrated) return Promise.reject(new Error("not_ready"));
  const previous = arvaProductsCache.slice();
  arvaProductsCache = arvaProductsCache.filter((item) => item.id !== wanted);
  const job = arvaPersistChain.then(async () => {
    const response = await fetch("/api/products", {
      method: "DELETE",
      headers: arvaPersistHeaders(),
      body: JSON.stringify({ id: wanted })
    });
    if (!response.ok) throw new Error("save");
  });
  arvaPersistChain = job.catch(() => {});
  return job.catch((error) => {
    arvaProductsCache = previous;
    throw error;
  });
}

function arvaIsReady() {
  return arvaHydrated;
}

function arvaWhenReady() {
  return arvaReady;
}

function arvaReadCart() {
  try {
    const list = JSON.parse(localStorage.getItem(ARVA_CART_KEY) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function arvaWriteCart(list) {
  localStorage.setItem(ARVA_CART_KEY, JSON.stringify(list));
}

function arvaReadSaved() {
  try {
    const list = JSON.parse(localStorage.getItem(ARVA_SAVED_KEY) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function arvaWriteSaved(list) {
  localStorage.setItem(ARVA_SAVED_KEY, JSON.stringify(list));
}

function arvaFormatPrice(value, currency) {
  const amount = Number(value) || 0;
  const formatted = new Intl.NumberFormat("ru-RU", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2
  }).format(amount);
  if (currency === "USD") return formatted + " $";
  if (currency === "KZT") return formatted + " ₸";
  return formatted + " ₽";
}

function arvaProductImages(product) {
  if (!product) return [];
  if (Array.isArray(product.images) && product.images.length) return product.images.filter(Boolean);
  if (product.image) return [product.image];
  return [];
}

function arvaSkuPrefix(category, name) {
  const cat = String(category || "").trim().toLowerCase();
  const title = String(name || "").trim().toLowerCase();
  if (cat.includes("комплект") || title.includes("комплект")) return "КМ";
  return ARVA_SKU_PREFIX[cat] || "";
}

function arvaParseSku(sku) {
  const match = String(sku || "").trim().match(/^([A-Za-zА-Яа-яЁё]+)-(\d+)$/);
  if (!match) return null;
  return { prefix: match[1].toLocaleUpperCase("ru-RU"), number: Number(match[2]) };
}

function arvaFormatSku(prefix, number) {
  return prefix + "-" + String(number).padStart(3, "0");
}

function arvaReadLocalSku() {
  try {
    const data = JSON.parse(localStorage.getItem(ARVA_SKU_KEY) || "{}");
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  } catch {
    return {};
  }
}

function arvaReadSkuSeq() {
  return Object.assign({}, arvaSkuCache);
}

function arvaWriteSkuSeq(seq) {
  arvaSkuCache = seq && typeof seq === "object" && !Array.isArray(seq) ? Object.assign({}, seq) : {};
  return arvaPersist();
}

function arvaNoteSku(sku) {
  const parsed = arvaParseSku(sku);
  if (!parsed || !parsed.number) return;
  const seq = arvaReadSkuSeq();
  const current = Number(seq[parsed.prefix]) || 0;
  if (parsed.number > current) {
    seq[parsed.prefix] = parsed.number;
    arvaWriteSkuSeq(seq);
  }
}

function arvaSkuHighest(prefix, products) {
  const seq = arvaReadSkuSeq();
  let highest = Number(seq[prefix]) || 0;
  (products || arvaReadProducts()).forEach((product) => {
    const parsed = arvaParseSku(product.sku);
    if (parsed && parsed.prefix === prefix) highest = Math.max(highest, parsed.number);
  });
  return highest;
}

function arvaNextSku(category, products, name) {
  const prefix = arvaSkuPrefix(category, name);
  if (!prefix) return "";
  const number = arvaSkuHighest(prefix, products) + 1;
  const seq = arvaReadSkuSeq();
  seq[prefix] = number;
  arvaWriteSkuSeq(seq);
  return arvaFormatSku(prefix, number);
}

function arvaSkuIsLegacy(sku) {
  return /^(arva|арва)-/i.test(String(sku || "").trim());
}

function arvaSkuKeep(product) {
  const current = String(product && product.sku || "").trim();
  if (!current || arvaSkuIsLegacy(current)) return false;
  return true;
}

function arvaProposeSkus(products) {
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

function arvaSkuTaken(sku, exceptId, products) {
  const wanted = String(sku || "").trim().toLocaleUpperCase("ru-RU");
  if (!wanted) return false;
  return (products || arvaReadProducts()).some((product) => {
    if (exceptId && product.id === exceptId) return false;
    return String(product.sku || "").trim().toLocaleUpperCase("ru-RU") === wanted;
  });
}

function arvaVideoDb() {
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

function arvaPutVideo(id, dataUrl) {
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

function arvaLoadVideo(id) {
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

async function arvaInlineVideos(list) {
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

function arvaFinishHydrate() {
  arvaHydrated = true;
  window.dispatchEvent(new CustomEvent("arva-catalog"));
}

async function arvaHydrate() {
  let remote = null;
  try {
    const response = await fetch("/api/products", { cache: "no-store" });
    if (response.ok) remote = await response.json();
  } catch {
    remote = null;
  }

  if (!remote || !Array.isArray(remote.products)) {
    arvaProductsCache = arvaReadLocalProducts();
    arvaSkuCache = arvaReadLocalSku();
    arvaFinishHydrate();
    return;
  }

  const migrated = localStorage.getItem("arva-migrated") === "1";
  const local = migrated ? [] : arvaReadLocalProducts();
  const localSku = migrated ? {} : arvaReadLocalSku();
  let products = remote.products.filter((item) => item && item.id);
  const sku = remote.sku && typeof remote.sku === "object" && !Array.isArray(remote.sku) ? Object.assign({}, remote.sku) : {};
  let needSave = false;

  if (local.length) {
    const withVideo = await arvaInlineVideos(local);
    const ids = new Set(products.map((item) => item.id));
    const extra = withVideo.filter((item) => item && item.id && !ids.has(item.id));
    if (extra.length) {
      products = products.concat(extra);
      needSave = true;
    }
  }

  Object.entries(localSku).forEach(([prefix, number]) => {
    const value = Number(number) || 0;
    if (value > (Number(sku[prefix]) || 0)) {
      sku[prefix] = value;
      needSave = true;
    }
  });

  arvaProductsCache = products;
  arvaSkuCache = sku;
  arvaHydrated = true;

  if (needSave && products.length) {
    try {
      await arvaPersist();
      localStorage.setItem("arva-migrated", "1");
      localStorage.removeItem(ARVA_PRODUCTS_KEY);
    } catch {
      /* база не записалась, украшения остаются в памяти браузера до следующей попытки */
    }
  } else if (!migrated) {
    localStorage.setItem("arva-migrated", "1");
    localStorage.removeItem(ARVA_PRODUCTS_KEY);
  }

  window.dispatchEvent(new CustomEvent("arva-catalog"));
}

const arvaReady = arvaHydrate();

function arvaId() {
  try {
    if (window.crypto && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  } catch {
    /* file:// pages cannot use randomUUID */
  }
  return "arva-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
}

const ARVA_CONTACT_KEY = "arva-checkout-contact";

function arvaNormalizePhone(value) {
  let digits = String(value || "").replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("8")) digits = "7" + digits.slice(1);
  if (digits.length === 10) digits = "7" + digits;
  return digits;
}

function arvaFormatPhone(value) {
  const digits = arvaNormalizePhone(value);
  if (digits.length === 11 && digits.startsWith("7")) {
    return "+7 " + digits.slice(1, 4) + " " + digits.slice(4, 7) + " " + digits.slice(7, 9) + " " + digits.slice(9, 11);
  }
  return digits ? "+" + digits : "";
}

function arvaReadContact() {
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

function arvaWriteContact(name, phone) {
  localStorage.setItem(ARVA_CONTACT_KEY, JSON.stringify({
    name: String(name || "").trim(),
    phone: String(phone || "").trim()
  }));
}

async function arvaReadJson(path, options) {
  const response = await fetch(path, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || "request");
    error.code = data.error || "request";
    throw error;
  }
  return data;
}

function arvaReadSettings() {
  return arvaReadJson("/api/settings", { cache: "no-store" });
}

function arvaCreateOrder(payload) {
  return arvaReadJson("/api/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
}

async function arvaRefreshCatalog() {
  try {
    const remote = await fetch("/api/products", { cache: "no-store" }).then((response) => response.json());
    if (!remote || !Array.isArray(remote.products)) return;
    arvaProductsCache = remote.products.filter((item) => item && item.id);
    window.dispatchEvent(new CustomEvent("arva-catalog"));
  } catch {
    /* витрина обновится при следующей загрузке */
  }
}
