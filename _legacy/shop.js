const shopGrid = document.querySelector("[data-shop-grid]");
const shopEmpty = document.querySelector("[data-shop-empty]");
const shopGroups = document.querySelector("[data-shop-groups]");
const shopTitle = document.querySelector("[data-shop-title]");
const shopMore = document.querySelector("[data-shop-more]");
const cartButton = document.querySelector("[data-cart-open]");
const cartCount = document.querySelector("[data-cart-count]");
const cartDrawer = document.querySelector("[data-cart]");
const cartList = document.querySelector("[data-cart-list]");
const cartTotal = document.querySelector("[data-cart-total]");
const cartEmpty = document.querySelector("[data-cart-empty]");
const cartOrder = document.querySelector("[data-cart-order]");

function shopProducts() {
  return arvaReadProducts();
}

const SHOP_GROUPS = [
  { title: "Чокеры", keys: ["чокер", "чокеры"] },
  { title: "Браслеты", keys: ["браслет", "браслеты"] },
  { title: "Серьги", keys: ["серьги", "серьга"] },
  { title: "Комплекты", keys: ["комплект", "комплекты"] },
  { title: "Колье", keys: ["колье"] },
  { title: "Анклеты", keys: ["анклет", "анклеты"] }
];

const SHOP_PAGE = 8;
let shopGroup = "";
let shopShown = SHOP_PAGE;
let shopQuery = "";
let shopInStockOnly = false;
const shopSearchInput = document.querySelector("[data-shop-search]");
const shopStockInput = document.querySelector("[data-shop-stock]");

function shopPlain(value) {
  return String(value || "").toLowerCase().replace(/ё/g, "е").replace(/[«»"'`]/g, " ").replace(/\s+/g, " ").trim();
}

function productsInGroup(title) {
  const group = SHOP_GROUPS.find((item) => item.title === title);
  if (!group) return [];
  return shopProducts().filter((product) => {
    const category = typeof arvaCategoryOf === "function"
      ? arvaCategoryOf(product)
      : String(product.category || "");
    return group.keys.includes(category.trim().toLowerCase());
  });
}

function productsForFilter(title) {
  return title ? productsInGroup(title) : shopProducts();
}

function shopSearchHay(product) {
  const category = typeof arvaCategoryOf === "function" ? arvaCategoryOf(product) : product.category;
  return shopPlain([
    product.name,
    category,
    product.sku,
    product.materials,
    product.fittings,
    product.kit,
    product.note,
    product.extra
  ].join(" "));
}

function productsForShop() {
  let list = productsForFilter(shopGroup);
  if (shopInStockOnly) {
    list = list.filter((product) => (typeof arvaCanBuy === "function" ? arvaCanBuy(product) : true));
  }
  const query = shopPlain(shopQuery);
  if (!query) return list;
  const words = query.split(" ").filter(Boolean);
  return list.filter((product) => {
    const hay = shopSearchHay(product);
    return words.every((word) => hay.includes(word));
  });
}

function shopCardStatus(product) {
  const status = typeof arvaProductStatus === "function" ? arvaProductStatus(product) : "available";
  if (status === "sold") return { sold: true, label: "Продано" };
  if (status === "reserved") return { sold: true, label: "Бронь" };
  return { sold: false, label: "В наличии" };
}

function paintShopGroups() {
  if (shopGroup === "Колье" && productsInGroup("Колье").length === 0) shopGroup = "";
  document.querySelectorAll("[data-shop-group]").forEach((button) => {
    const title = button.getAttribute("data-shop-group") || "";
    if (title === "Колье") button.hidden = productsInGroup("Колье").length === 0;
    const active = title === shopGroup;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", active ? "true" : "false");
  });
}

function paintShopSaves() {
  const saved = arvaReadSaved().map((item) => String(item));
  document.querySelectorAll("[data-shop-save]").forEach((button) => {
    const on = saved.includes(String(button.getAttribute("data-shop-save") || ""));
    button.classList.toggle("is-saved", on);
    button.setAttribute("aria-pressed", on ? "true" : "false");
    button.setAttribute("aria-label", on ? "Удалить из сохранённых" : "Сохранить");
  });
}

function showShopHome() {
  shopGroup = "";
  shopShown = SHOP_PAGE;
  if (shopTitle) shopTitle.innerHTML = "<span class=\"shop-title__word\">Коллекция</span> <span class=\"shop-title__brand\">ARVA</span>";
  paintShopGroups();
  renderShop();
}

function showShopGroup(title) {
  shopGroup = title || "";
  shopShown = SHOP_PAGE;
  if (shopTitle) shopTitle.innerHTML = "<span class=\"shop-title__word\">Коллекция</span> <span class=\"shop-title__brand\">ARVA</span>";
  paintShopGroups();
  renderShop();
}

function renderShopCard(product) {
  const card = document.createElement("article");
  card.className = "shop-card";
  const images = arvaProductImages(product);
  const saved = arvaReadSaved().some((item) => String(item) === String(product.id));
  card.innerHTML = `
      <div class="shop-card__inner">
        <figure class="shop-card__photo">
          <img alt="" />
          <button class="shop-card__save" type="button" data-shop-save aria-label="Сохранить">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M12 19.2s-6.4-3.9-6.4-8.1a3.55 3.55 0 0 1 6.4-2.1 3.55 3.55 0 0 1 6.4 2.1c0 4.2-6.4 8.1-6.4 8.1z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
            </svg>
          </button>
        </figure>
        <div class="shop-card__body">
          <p class="shop-card__status">
            <span class="shop-card__status-dot" aria-hidden="true"></span>
            <span class="shop-card__status-text"></span>
          </p>
          <p class="shop-card__category" hidden></p>
          <h3 class="shop-card__name"></h3>
          <p class="shop-card__price"></p>
        </div>
      </div>
    `;
  const image = card.querySelector(".shop-card__photo img");
  image.src = images[0] || "";
  image.alt = product.name || "Украшение ARVA";
  const availability = shopCardStatus(product);
  const statusLine = card.querySelector(".shop-card__status");
  statusLine.classList.toggle("is-sold", availability.sold);
  card.querySelector(".shop-card__status-text").textContent = availability.label;
  const category = typeof arvaCategoryOf === "function"
    ? String(arvaCategoryOf(product) || "").trim()
    : String(product.category || "").trim();
  const categoryLine = card.querySelector(".shop-card__category");
  if (categoryLine) {
    categoryLine.textContent = category;
    categoryLine.hidden = !category;
  }
  card.querySelector(".shop-card__name").textContent = product.name || "";
  card.querySelector(".shop-card__price").textContent = arvaFormatPrice(product.price, product.currency);
  const save = card.querySelector("[data-shop-save]");
  save.setAttribute("data-shop-save", product.id);
  save.classList.toggle("is-saved", saved);
  save.setAttribute("aria-pressed", saved ? "true" : "false");
  if (saved) save.setAttribute("aria-label", "Удалить из сохранённых");
  save.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    toggleSaved(product.id);
  });
  const open = (event) => {
    if (event.target.closest("[data-shop-save]")) return;
    openProduct(product.id);
  };
  card.querySelector(".shop-card__photo").addEventListener("click", open);
  card.querySelector(".shop-card__name").addEventListener("click", open);
  return card;
}

function shopEmptyText(total) {
  if (total > 0) return "";
  if (shopQuery.trim() || shopInStockOnly) {
    return "Такого сейчас нет. Посмотрите другую категорию или напишите мне — подскажу.";
  }
  return "Пока здесь пусто. Новые украшения появятся совсем скоро.";
}

function renderShop() {
  if (!shopGrid) return;
  if (typeof arvaIsReady === "function" && !arvaIsReady()) {
    if (shopEmpty) shopEmpty.hidden = true;
    if (shopMore) shopMore.hidden = true;
    return;
  }
  paintShopGroups();
  const products = productsForShop();
  shopGrid.hidden = false;
  shopGrid.innerHTML = "";
  if (shopEmpty) {
    shopEmpty.textContent = shopEmptyText(products.length);
    shopEmpty.hidden = products.length > 0;
  }
  products.slice(0, shopShown).forEach((product) => {
    shopGrid.appendChild(renderShopCard(product));
  });
  if (shopMore) shopMore.hidden = products.length <= shopShown;
  matchShopPhotoSizes();
}

function matchShopPhotoSizes() {
  if (!shopGrid) return;
  shopGrid.classList.remove("is-uniform");
  shopGrid.style.removeProperty("--shop-photo-w");
  shopGrid.style.removeProperty("--shop-photo-h");
  const firstPhoto = shopGrid.querySelector(".shop-card__photo");
  const firstImg = firstPhoto && firstPhoto.querySelector("img");
  if (!firstPhoto || !firstImg) return;
  const apply = () => {
    const box = firstPhoto.getBoundingClientRect();
    if (box.width < 1 || box.height < 1) return;
    shopGrid.style.setProperty("--shop-photo-w", Math.round(box.width) + "px");
    shopGrid.style.setProperty("--shop-photo-h", Math.round(box.height) + "px");
    shopGrid.classList.add("is-uniform");
  };
  if (firstImg.complete && firstImg.naturalWidth) {
    window.requestAnimationFrame(apply);
    return;
  }
  firstImg.addEventListener("load", () => window.requestAnimationFrame(apply), { once: true });
}

function buyProduct(id) {
  const product = shopProducts().find((item) => item.id === id);
  if (!product) return;
  if (typeof arvaCanBuy === "function" && !arvaCanBuy(product)) return;
  const stock = typeof arvaProductStock === "function" ? arvaProductStock(product) : 20;
  const cart = arvaReadCart();
  const line = cart.find((item) => item.id === id);
  if (!line) cart.push({ id, qty: 1 });
  else if (line.qty > stock) line.qty = stock;
  arvaWriteCart(cart);
  renderCart();
  closeSaved();
  closeProduct();
  hideCartDrawer();
  openCheckout();
}

function toggleSaved(id) {
  const saved = arvaReadSaved();
  const next = saved.includes(id) ? saved.filter((item) => item !== id) : saved.concat(id);
  arvaWriteSaved(next);
  paintProductSave();
  paintShopSaves();
  renderSaved();
}

const productView = document.querySelector("[data-product-view]");
const productImage = document.querySelector("[data-product-image]");
const productVideo = document.querySelector("[data-product-video]");
const productPhoto = document.querySelector(".product-view__photo");
const productPrev = document.querySelector("[data-product-prev]");
const productNext = document.querySelector("[data-product-next]");
const productSave = document.querySelector("[data-product-save]");
let productId = "";
let productPhotos = [];
let productPhotoIndex = 0;

function paintProductSave() {
  if (!productSave || !productId) return;
  const saved = arvaReadSaved().includes(productId);
  productSave.classList.toggle("is-saved", saved);
  productSave.setAttribute("aria-pressed", saved ? "true" : "false");
}

function resetProductZoom() {
  if (productPhoto) productPhoto.classList.remove("is-zoomed");
  if (productImage) productImage.style.transformOrigin = "";
  const zoom = document.querySelector("[data-product-zoom]");
  if (zoom) zoom.setAttribute("aria-label", "Увеличить фото");
}

function productSlides(product) {
  const slides = arvaProductImages(product).map((src) => ({ type: "image", src }));
  const clip = String(product && product.video || "").trim();
  const muted = Boolean(product && product.videoMuted);
  if (clip.startsWith("idb:")) slides.push({ type: "video", src: "", idb: clip.slice(4), muted });
  else if (clip) slides.push({ type: "video", src: clip, muted });
  return slides;
}

function showProductPhoto() {
  if (!productImage) return;
  resetProductZoom();
  const slide = productPhotos[productPhotoIndex] || { type: "image", src: "" };
  const isVideo = slide.type === "video";
  const zoom = document.querySelector("[data-product-zoom]");
  if (productVideo) {
    if (isVideo) {
      productVideo.src = slide.src;
      productVideo.muted = Boolean(slide.muted);
      productVideo.volume = slide.muted ? 0 : 1;
      productVideo.hidden = false;
    } else {
      productVideo.pause();
      productVideo.removeAttribute("src");
      productVideo.hidden = true;
    }
  }
  productImage.hidden = isVideo;
  if (!isVideo) productImage.src = slide.src || "";
  if (zoom) zoom.hidden = isVideo;
  const many = productPhotos.length > 1;
  if (productPrev) productPrev.hidden = !many;
  if (productNext) productNext.hidden = !many;
}

function openProduct(id) {
  const product = shopProducts().find((item) => item.id === id);
  if (!product || !productView) return;
  productId = id;
  productPhotos = productSlides(product);
  productPhotoIndex = 0;
  showProductPhoto();
  const clip = productPhotos.find((slide) => slide.idb);
  if (clip) {
    arvaLoadVideo(clip.idb).then((src) => {
      if (productId !== id || !src) return;
      clip.src = src;
      if (productPhotos[productPhotoIndex] === clip) showProductPhoto();
    }).catch(() => {});
  }
  productImage.alt = product.name || "Украшение ARVA";
  const category = typeof arvaCategoryOf === "function"
    ? String(arvaCategoryOf(product) || "").trim()
    : String(product.category || "").trim();
  const sku = String(product.sku || "").trim();
  const categoryBox = document.querySelector("[data-product-category]");
  if (categoryBox) {
    categoryBox.textContent = category;
    categoryBox.hidden = !category;
  }
  const kicker = document.querySelector("[data-product-kicker]");
  if (kicker) {
    kicker.textContent = sku ? "Арт. " + sku : "";
    kicker.hidden = !sku;
  }
  document.querySelector("[data-product-name]").textContent = typeof arvaProductTitle === "function"
    ? arvaProductTitle(product)
    : (product.name || "");
  const sizeRaw = String(product.fit || product.size || "").trim();
  const fit = document.querySelector("[data-product-fit]");
  if (fit) {
    const sizeText = sizeRaw
      ? (/см|cm/i.test(sizeRaw) ? sizeRaw : (/^[\d.,\s–\-—/+]+$/.test(sizeRaw) ? sizeRaw.replace(/\s+/g, " ").trim() + " см" : sizeRaw))
      : "";
    fit.textContent = sizeText;
    fit.hidden = !sizeText;
  }
  const sizeBlock = document.querySelector("[data-product-size-block]");
  if (sizeBlock) sizeBlock.hidden = false;
  const description = String(product.description || product.note || "").trim();
  const descBlock = document.querySelector("[data-product-desc-block]");
  const descText = document.querySelector("[data-product-desc]");
  if (descText) descText.textContent = description;
  if (descBlock) descBlock.hidden = !description;
  ["materials", "fittings", "kit", "extra"].forEach((key) => {
    const row = document.querySelector(`[data-spec="${key}"]`);
    if (!row) return;
    const value = String(product[key] || "").trim();
    row.hidden = !value;
    const cell = row.querySelector("dd");
    if (cell) cell.textContent = value;
  });
  const makingRow = document.querySelector('[data-spec="making"]');
  if (makingRow) {
    const makingValue = String(product.making || "ручная работа").trim();
    const makingCell = makingRow.querySelector("[data-product-making]") || makingRow.querySelector("dd");
    if (makingCell) makingCell.textContent = makingValue;
    makingRow.hidden = !makingValue;
  }
  document.querySelector("[data-product-price]").textContent = arvaFormatPrice(product.price, product.currency);
  const status = typeof arvaProductStatus === "function" ? arvaProductStatus(product) : "available";
  const statusBox = document.querySelector("[data-product-status]");
  if (statusBox) {
    const label = typeof arvaStatusLabel === "function" ? arvaStatusLabel(status) : "";
    const n = typeof arvaProductStockValue === "function" ? arvaProductStockValue(product) : 1;
    statusBox.textContent = status === "available" ? label + " " + n + " шт." : label;
    statusBox.classList.toggle("is-gone", status === "sold" || status === "reserved");
  }
  const buy = document.querySelector("[data-product-buy]");
  if (buy) {
    const can = typeof arvaCanBuy !== "function" || arvaCanBuy(product);
    buy.disabled = !can;
    buy.textContent = can ? "Добавить в корзину" : (typeof arvaBuyLabel === "function" ? arvaBuyLabel(product) : "Продано");
  }
  paintProductSave();
  closeCart();
  closeSaved();
  productView.hidden = false;
}

function closeProduct() {
  if (!productView) return;
  productView.hidden = true;
  productId = "";
  if (productVideo) {
    productVideo.pause();
    productVideo.removeAttribute("src");
    productVideo.hidden = true;
  }
  resetProductZoom();
}

if (productVideo) {
  productVideo.addEventListener("volumechange", () => {
    const slide = productPhotos[productPhotoIndex];
    if (!slide || slide.type !== "video" || !slide.muted) return;
    if (!productVideo.muted || productVideo.volume !== 0) {
      productVideo.muted = true;
      productVideo.volume = 0;
    }
  });
}

if (productPhoto && productImage && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
  const placeZoom = (event) => {
    const rect = productPhoto.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    productImage.style.transformOrigin = x + "% " + y + "%";
  };
  productPhoto.addEventListener("click", (event) => {
    if (event.target.closest(".shop-card__nav") || event.target.closest("video")) return;
    const slide = productPhotos[productPhotoIndex];
    if (slide && slide.type === "video") return;
    placeZoom(event);
    const zoomed = productPhoto.classList.toggle("is-zoomed");
    const zoom = document.querySelector("[data-product-zoom]");
    if (zoom) zoom.setAttribute("aria-label", zoomed ? "Уменьшить фото" : "Увеличить фото");
  });
  productPhoto.addEventListener("mousemove", (event) => {
    if (!productPhoto.classList.contains("is-zoomed")) return;
    placeZoom(event);
  });
  productImage.addEventListener("transitionend", (event) => {
    if (event.propertyName !== "transform" || productPhoto.classList.contains("is-zoomed")) return;
    productImage.style.transformOrigin = "";
  });
}

if (productPrev) {
  productPrev.addEventListener("click", () => {
    if (productPhotos.length < 2) return;
    productPhotoIndex = (productPhotoIndex - 1 + productPhotos.length) % productPhotos.length;
    showProductPhoto();
  });
}

if (productNext) {
  productNext.addEventListener("click", () => {
    if (productPhotos.length < 2) return;
    productPhotoIndex = (productPhotoIndex + 1) % productPhotos.length;
    showProductPhoto();
  });
}

document.querySelector("[data-product-buy]")?.addEventListener("click", () => {
  if (productId) addToCart(productId);
});

document.querySelector("[data-product-share]")?.addEventListener("click", () => {
  const product = shopProducts().find((item) => item.id === productId);
  if (!product) return;
  const url = location.href.split("#")[0] + "#shop";
  const payload = { title: (product.name || "ARVA") + " — ARVA", text: product.name || "ARVA", url };
  const button = document.querySelector("[data-product-share]");
  const done = () => {
    if (!button) return;
    button.setAttribute("aria-label", "Ссылка скопирована");
    window.setTimeout(() => button.setAttribute("aria-label", "Поделиться"), 1600);
  };
  if (navigator.share) {
    navigator.share(payload).then(done).catch(() => {});
    return;
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(done).catch(() => {});
  }
});

productSave?.addEventListener("click", () => {
  if (productId) toggleSaved(productId);
});

document.querySelectorAll("[data-product-close]").forEach((button) => {
  button.addEventListener("click", closeProduct);
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  const stockPop = document.querySelector("[data-stock-pop]");
  if (stockPop && !stockPop.hidden) {
    closeStockPop();
    return;
  }
  const fit = document.querySelector("[data-fit]");
  if (fit && !fit.hidden) return;
  const contact = document.querySelector("[data-contact]");
  if (contact && !contact.hidden) return;
  const checkout = document.querySelector("[data-checkout]");
  if (checkout && !checkout.hidden) {
    closeCheckout();
    return;
  }
  if (productView && !productView.hidden) closeProduct();
});

function addToCart(id) {
  const product = shopProducts().find((item) => item.id === id);
  if (!product || (typeof arvaCanBuy === "function" && !arvaCanBuy(product))) return;
  const stock = typeof arvaProductStock === "function" ? arvaProductStock(product) : 20;
  const cart = arvaReadCart();
  const line = cart.find((item) => item.id === id);
  if (line) {
    if (line.qty >= stock) {
      openStockPop(product);
      return;
    }
    line.qty += 1;
  } else {
    cart.push({ id, qty: 1 });
  }
  arvaWriteCart(cart);
  renderCart();
  openCart();
}

function changeQty(id, delta) {
  const product = shopProducts().find((item) => item.id === id);
  const stock = product && typeof arvaProductStock === "function" ? arvaProductStock(product) : 20;
  const cart = arvaReadCart();
  const line = cart.find((item) => item.id === id);
  if (!line) return;
  if (delta > 0 && line.qty >= stock) {
    if (product) openStockPop(product);
    return;
  }
  const next = cart
    .map((item) => (item.id === id ? { ...item, qty: item.qty + delta } : item))
    .filter((item) => item.qty > 0);
  arvaWriteCart(next);
  renderCart();
}

function cartSnapshot() {
  const raw = arvaReadCart();
  // Не трогаем localStorage, пока каталог не готов — иначе корзина обнуляется.
  if (typeof arvaIsReady === "function" && !arvaIsReady()) {
    const count = raw.reduce((sum, item) => sum + Math.max(1, Number(item.qty) || 1), 0);
    return { cart: raw, items: [], totals: {}, totalText: "", count, pending: true };
  }
  const products = shopProducts();
  const cart = raw.filter((item) => {
    const product = products.find((entry) => entry.id === item.id);
    if (!product) return false;
    return typeof arvaCanBuy !== "function" || arvaCanBuy(product);
  }).map((item) => {
    const product = products.find((entry) => entry.id === item.id);
    const stock = product && typeof arvaProductStock === "function" ? arvaProductStock(product) : 20;
    return { ...item, qty: Math.min(stock, 20, Math.max(1, Number(item.qty) || 1)) };
  });
  if (JSON.stringify(cart) !== JSON.stringify(arvaReadCart())) arvaWriteCart(cart);
  const items = [];
  const totals = {};
  cart.forEach((item) => {
    const product = products.find((entry) => entry.id === item.id);
    if (!product) return;
    const currency = product.currency || "KZT";
    const qty = item.qty;
    totals[currency] = (totals[currency] || 0) + Number(product.price) * qty;
    items.push({
      id: product.id,
      name: product.name,
      category: String(product.category || "").trim(),
      sku: String(product.sku || "").trim(),
      qty,
      price: Number(product.price) || 0,
      currency
    });
  });
  const totalText = Object.entries(totals)
    .map(([currency, amount]) => arvaFormatPrice(amount, currency))
    .join(" · ");
  return { cart, items, totals, totalText, count: items.reduce((sum, item) => sum + item.qty, 0) };
}

function renderCart() {
  const snapshot = cartSnapshot();
  if (cartCount) {
    cartCount.textContent = String(snapshot.count);
    cartCount.hidden = snapshot.count === 0;
  }
  if (!cartList) return;

  cartList.innerHTML = "";
  if (cartEmpty) cartEmpty.hidden = snapshot.cart.length > 0;
  if (cartOrder) cartOrder.hidden = snapshot.cart.length === 0;

  snapshot.cart.forEach((item) => {
    const product = shopProducts().find((entry) => entry.id === item.id);
    if (!product) return;
    const sku = String(product.sku || "").trim();

    const row = document.createElement("li");
    row.className = "cart-line";
    row.innerHTML = `
      <img alt="" />
      <div>
        <p class="cart-line__name"></p>
        <p class="cart-line__size"></p>
        <p class="cart-line__price"></p>
        <div class="cart-line__qty">
          <button type="button" data-minus aria-label="Меньше">−</button>
          <span></span>
          <button type="button" data-plus aria-label="Больше">+</button>
        </div>
      </div>
    `;
    const image = row.querySelector("img");
    image.src = arvaProductImages(product)[0] || "";
    image.alt = "";
    row.querySelector(".cart-line__name").textContent = product.name;
    const size = row.querySelector(".cart-line__size");
    const details = [sku ? `Арт. ${sku}` : "", product.fit || product.size || ""].filter(Boolean);
    size.textContent = details.join(" · ");
    size.hidden = details.length === 0;
    row.querySelector(".cart-line__price").textContent = arvaFormatPrice(product.price, product.currency);
    row.querySelector(".cart-line__qty span").textContent = String(item.qty);
    row.querySelector("[data-minus]").addEventListener("click", () => changeQty(product.id, -1));
    row.querySelector("[data-plus]").addEventListener("click", () => changeQty(product.id, 1));
    cartList.appendChild(row);
  });

  if (cartTotal) cartTotal.textContent = snapshot.totalText || arvaFormatPrice(0, "KZT");
}

function openCart() {
  if (!cartDrawer) return;
  closeSaved();
  cartDrawer.hidden = false;
  document.body.classList.add("cart-open");
}

function hideCartDrawer() {
  if (!cartDrawer) return;
  cartDrawer.hidden = true;
  document.body.classList.remove("cart-open");
}

function closeCart() {
  closeCheckout();
  hideCartDrawer();
}

if (cartButton) {
  cartButton.addEventListener("click", () => {
    if (cartDrawer && !cartDrawer.hidden) closeCart();
    else openCart();
  });
}

document.querySelectorAll("[data-cart-close]").forEach((button) => {
  button.addEventListener("click", closeCart);
});

const checkout = document.querySelector("[data-checkout]");
const checkoutForm = document.querySelector("[data-checkout-form]");
const checkoutStatus = document.querySelector("[data-checkout-status]");
const checkoutLines = document.querySelector("[data-checkout-lines]");
const checkoutTotal = document.querySelector("[data-checkout-total]");
const checkoutFormView = document.querySelector("[data-checkout-form-view]");
const checkoutDone = document.querySelector("[data-checkout-done]");
const checkoutDoneNumber = document.querySelector("[data-checkout-done-number]");
const checkoutDoneLines = document.querySelector("[data-checkout-done-lines]");
const checkoutDoneWa = document.querySelector("[data-checkout-done-wa]");
let checkoutBusy = false;

const checkoutLink = document.querySelector("[data-checkout-link]");

function showCheckoutStatus(message) {
  if (checkoutStatus) checkoutStatus.textContent = message || "";
}

function hideCheckoutLink() {
  if (!checkoutLink) return;
  checkoutLink.hidden = true;
  checkoutLink.removeAttribute("href");
}

function showCheckoutLink(url) {
  if (!checkoutLink || !url) return;
  checkoutLink.href = url;
  checkoutLink.textContent = "Открыть WhatsApp";
  checkoutLink.hidden = false;
}

function showCheckoutFormView() {
  if (checkoutFormView) checkoutFormView.hidden = false;
  if (checkoutDone) checkoutDone.hidden = true;
}

function showCheckoutSuccess(result, snapshot, redirect) {
  if (checkoutFormView) checkoutFormView.hidden = true;
  if (checkoutDone) checkoutDone.hidden = false;
  const number = String(result && result.number || "").trim();
  if (checkoutDoneNumber) {
    checkoutDoneNumber.textContent = number ? ("Номер заказа " + number) : "Заказ сохранён";
  }
  if (checkoutDoneLines) {
    checkoutDoneLines.innerHTML = "";
    (snapshot.items || []).forEach((item) => {
      const li = document.createElement("li");
      li.className = "checkout__line";
      li.textContent = `${item.name || "Украшение"} — ${item.qty || 1} шт.`;
      checkoutDoneLines.appendChild(li);
    });
  }
  if (checkoutDoneWa) {
    if (redirect) {
      checkoutDoneWa.href = redirect;
      checkoutDoneWa.hidden = false;
    } else {
      checkoutDoneWa.hidden = true;
      checkoutDoneWa.removeAttribute("href");
    }
  }
}

function paintCheckoutSummary(snapshot) {
  if (checkoutTotal) checkoutTotal.textContent = snapshot.totalText || "0 ₸";
  if (!checkoutLines) return;
  checkoutLines.innerHTML = "";
  (snapshot.items || []).forEach((item) => {
    const li = document.createElement("li");
    li.className = "checkout__line";

    const main = document.createElement("div");
    main.className = "checkout__line-main";

    const name = document.createElement("span");
    name.className = "checkout__line-name";
    const title = item.name || "Украшение ARVA";
    const category = String(item.category || "").trim();
    name.textContent = category ? category + " „" + title + "“" : title;

    const qty = document.createElement("span");
    qty.className = "checkout__line-qty";
    qty.textContent = item.qty + "\u00a0шт.";

    main.append(name, qty);

    const meta = document.createElement("span");
    meta.className = "checkout__line-meta";
    meta.textContent = arvaFormatPrice(item.price * item.qty, item.currency);

    li.append(main, meta);
    checkoutLines.appendChild(li);
  });
}

function buildWhatsAppMessage(name, phone, snapshot) {
  const lines = [
    "Здравствуйте! Хочу заказать.",
    "",
    "Имя: " + name,
    "Телефон: " + arvaFormatPhone(phone),
    ""
  ];
  (snapshot.items || []).forEach((item) => {
    const mark = [item.name || "Украшение ARVA", item.sku ? "(" + item.sku + ")" : ""]
      .filter(Boolean)
      .join(" ");
    lines.push(mark + " — " + item.qty + " шт., " + arvaFormatPrice(item.price * item.qty, item.currency));
  });
  lines.push("Итого: " + (snapshot.totalText || "0 ₸"));
  return lines.join("\n");
}

function openCheckout() {
  if (!checkout || !checkoutForm) return;
  const snapshot = cartSnapshot();
  if (!snapshot.items.length) return;
  showCheckoutFormView();
  paintCheckoutSummary(snapshot);
  const saved = arvaReadContact();
  checkoutForm.elements.name.value = saved.name;
  checkoutForm.elements.phone.value = saved.phone ? arvaFormatPhone(saved.phone) : "";
  showCheckoutStatus("");
  hideCheckoutLink();
  checkout.hidden = false;
  document.body.classList.add("checkout-open");
  window.setTimeout(() => {
    const field = saved.name ? checkoutForm.elements.phone : checkoutForm.elements.name;
    field.focus();
  }, 30);
}

function closeCheckout() {
  if (!checkout) return;
  checkout.hidden = true;
  document.body.classList.remove("checkout-open");
  showCheckoutFormView();
  showCheckoutStatus("");
  hideCheckoutLink();
}

document.querySelector("[data-checkout-open]")?.addEventListener("click", openCheckout);

document.querySelectorAll("[data-checkout-close]").forEach((button) => {
  button.addEventListener("click", closeCheckout);
});

if (checkoutForm) {
  checkoutForm.elements.phone?.addEventListener("blur", () => {
    const digits = arvaNormalizePhone(checkoutForm.elements.phone.value);
    if (digits.length >= 11) checkoutForm.elements.phone.value = arvaFormatPhone(digits);
  });

  checkoutForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (checkoutBusy) return;
    const channel = (event.submitter && event.submitter.value) || "whatsapp";
    if (channel !== "whatsapp") return;
    const name = String(checkoutForm.elements.name.value || "").trim();
    const phone = arvaNormalizePhone(checkoutForm.elements.phone.value);
    const snapshot = cartSnapshot();
    paintCheckoutSummary(snapshot);
    if (name.length < 2) {
      showCheckoutStatus("Напишите имя.");
      checkoutForm.elements.name.focus();
      return;
    }
    if (phone.length < 11 || phone.length > 15) {
      showCheckoutStatus("Проверьте номер телефона.");
      checkoutForm.elements.phone.focus();
      return;
    }
    if (!snapshot.items.length) {
      showCheckoutStatus("Корзина пустая.");
      return;
    }
    checkoutBusy = true;
    hideCheckoutLink();
    showCheckoutStatus("Проверяю WhatsApp…");
    checkoutForm.querySelectorAll("button[type=submit]").forEach((button) => {
      button.disabled = true;
    });
    try {
      const settings = typeof arvaReadSettings === "function" ? await arvaReadSettings() : {};
      const sellerWhatsApp = String(settings && settings.whatsapp || "").replace(/\D/g, "");
      if (!sellerWhatsApp) {
        showCheckoutStatus("Номер WhatsApp ещё не указан в админке. Добавьте его в настройках контактов.");
        return;
      }
      showCheckoutStatus("Сохраняю заказ…");
      const popup = window.open("about:blank", "arva-order");
      try {
        const result = await arvaCreateOrder({
          name,
          phone,
          channel: "whatsapp",
          items: snapshot.items.map((item) => ({ id: item.id, qty: item.qty }))
        });
        arvaWriteContact(name, phone);
        arvaWriteCart([]);
        renderCart();
        if (typeof arvaRefreshCatalog === "function") arvaRefreshCatalog();
        const message = String(result.message || buildWhatsAppMessage(name, phone, snapshot)).trim();
        const redirect = result.redirect
          || ("https://wa.me/" + sellerWhatsApp + "?text=" + encodeURIComponent(message));
        let opened = false;
        if (popup && !popup.closed) {
          try {
            popup.location.href = redirect;
            opened = true;
          } catch {
            popup.close();
          }
        } else if (popup) {
          popup.close();
        }
        showCheckoutSuccess(result, snapshot, redirect);
        if (!opened) showCheckoutLink(redirect);
      } catch (error) {
        if (popup) popup.close();
        throw error;
      }
    } catch (error) {
      showCheckoutStatus(error.message === "request" ? "Не получилось сохранить заказ. Попробуйте ещё раз." : error.message);
    } finally {
      checkoutBusy = false;
      checkoutForm.querySelectorAll("button[type=submit]").forEach((button) => {
        button.disabled = false;
      });
    }
  });
}

const savedButton = document.querySelector("[data-saved-open]");
const savedDrawer = document.querySelector("[data-saved]");
const savedList = document.querySelector("[data-saved-list]");
const savedEmpty = document.querySelector("[data-saved-empty]");
const savedCount = document.querySelector("[data-saved-count]");

function renderSaved() {
  const raw = arvaReadSaved();
  // Не чистим избранное до загрузки каталога.
  if (typeof arvaIsReady === "function" && !arvaIsReady()) {
    if (savedCount) {
      savedCount.textContent = String(raw.length);
      savedCount.hidden = raw.length === 0;
    }
    return;
  }
  const products = shopProducts();
  const saved = raw.filter((id) => products.some((product) => product.id === id));
  if (saved.length !== raw.length) arvaWriteSaved(saved);
  if (savedCount) {
    savedCount.textContent = String(saved.length);
    savedCount.hidden = saved.length === 0;
  }
  if (!savedList) return;
  savedList.innerHTML = "";
  if (savedEmpty) savedEmpty.hidden = saved.length > 0;

  saved.forEach((id) => {
    const product = products.find((entry) => entry.id === id);
    if (!product) return;
    const row = document.createElement("li");
    row.className = "cart-line";
    row.innerHTML = `
      <img alt="" />
      <div>
        <p class="cart-line__name"></p>
        <p class="cart-line__size"></p>
        <p class="cart-line__price"></p>
        <div class="saved-line__actions">
          <button class="btn btn--primary" type="button" data-buy>Смотреть</button>
          <button type="button" data-remove>Убрать</button>
        </div>
      </div>
    `;
    const image = row.querySelector("img");
    image.src = arvaProductImages(product)[0] || "";
    image.alt = "";
    row.querySelector(".cart-line__name").textContent = product.name;
    const size = row.querySelector(".cart-line__size");
    size.textContent = product.fit || product.size || "";
    size.hidden = !(product.fit || product.size);
    row.querySelector(".cart-line__price").textContent = arvaFormatPrice(product.price, product.currency);
    row.querySelector("[data-buy]").addEventListener("click", () => {
      closeSaved();
      openProduct(product.id);
    });
    row.querySelector("[data-remove]").addEventListener("click", () => toggleSaved(product.id));
    savedList.appendChild(row);
  });
}

function openSaved() {
  if (!savedDrawer) return;
  closeCart();
  savedDrawer.hidden = false;
  document.body.classList.add("cart-open");
}

function closeSaved() {
  if (!savedDrawer) return;
  savedDrawer.hidden = true;
  if (!cartDrawer || cartDrawer.hidden) document.body.classList.remove("cart-open");
}

if (savedButton) {
  savedButton.addEventListener("click", () => {
    if (savedDrawer && !savedDrawer.hidden) closeSaved();
    else openSaved();
  });
}

document.querySelectorAll("[data-saved-close]").forEach((button) => {
  button.addEventListener("click", closeSaved);
});

document.querySelectorAll("[data-shop-group]").forEach((button) => {
  button.addEventListener("click", () => showShopGroup(button.getAttribute("data-shop-group") || ""));
});

if (shopSearchInput) {
  shopSearchInput.addEventListener("input", () => {
    shopQuery = shopSearchInput.value || "";
    shopShown = SHOP_PAGE;
    renderShop();
  });
}

if (shopStockInput) {
  shopStockInput.addEventListener("change", () => {
    shopInStockOnly = !!shopStockInput.checked;
    shopShown = SHOP_PAGE;
    renderShop();
  });
}

document.querySelector("[data-checkout-done-stay]")?.addEventListener("click", closeCheckout);

if (shopMore) {
  shopMore.addEventListener("click", () => {
    shopShown += SHOP_PAGE;
    renderShop();
  });
}

document.querySelectorAll('a[href="#shop"]').forEach((link) => {
  link.addEventListener("click", showShopHome);
});

const stockPop = document.querySelector("[data-stock-pop]");
let stockPopProduct = null;

function closeStockPop() {
  if (!stockPop) return;
  stockPop.hidden = true;
  document.body.classList.remove("stock-open");
  stockPopProduct = null;
}

function openStockPop(product) {
  if (!stockPop || !product) return;
  stockPopProduct = product;
  const title = stockPop.querySelector("[data-stock-title]");
  const available = typeof arvaProductStock === "function" ? arvaProductStock(product) : 1;
  if (title) title.textContent = typeof arvaStockTitle === "function" ? arvaStockTitle(available) : "В наличии в одном экземпляре.";
  stockPop.hidden = false;
  document.body.classList.add("stock-open");
  window.setTimeout(() => {
    stockPop.querySelector("[data-stock-yes], [data-stock-close]")?.focus();
  }, 30);
}

document.querySelectorAll("[data-stock-close], [data-stock-no]").forEach((button) => {
  button.addEventListener("click", closeStockPop);
});

document.querySelector("[data-stock-yes]")?.addEventListener("click", () => {
  const product = stockPopProduct;
  closeStockPop();
  const name = product && product.name ? "«" + product.name + "»" : "это украшение";
  const title = document.getElementById("contact-pop-title");
  const lead = document.querySelector(".contact-pop__lead");
  if (title) title.textContent = "Возможен ли повтор";
  if (lead) lead.textContent = "Напишите мне — скажу, смогу ли собрать " + name + " ещё раз.";
  if (typeof openContact === "function") openContact();
});

showShopHome();
renderCart();
renderSaved();

window.addEventListener("arva-catalog", () => {
  renderShop();
  renderCart();
  renderSaved();
});

window.addEventListener("resize", () => {
  matchShopPhotoSizes();
});
