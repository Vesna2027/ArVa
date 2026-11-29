const shopGrid = document.querySelector("[data-shop-grid]");
const shopEmpty = document.querySelector("[data-shop-empty]");
const shopGroups = document.querySelector("[data-shop-groups]");
const shopTitle = document.querySelector("[data-shop-title]");
const shopBack = document.querySelector("[data-shop-back]");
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

let shopGroup = "";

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

function paintShopGroups() {
  document.querySelectorAll("[data-shop-group]").forEach((button) => {
    const title = button.getAttribute("data-shop-group");
    const extra = title === "Колье" || title === "Анклеты";
    button.hidden = extra && productsInGroup(title).length === 0;
  });
}

function showShopHome() {
  shopGroup = "";
  if (shopTitle) shopTitle.textContent = "Украшения в наличии";
  if (shopBack) shopBack.hidden = true;
  if (shopGroups) shopGroups.hidden = false;
  paintShopGroups();
  if (shopGrid) {
    shopGrid.hidden = true;
    shopGrid.innerHTML = "";
  }
  if (shopEmpty) shopEmpty.hidden = true;
}

function showShopGroup(title) {
  shopGroup = title;
  if (shopTitle) shopTitle.textContent = title;
  if (shopBack) shopBack.hidden = false;
  if (shopGroups) shopGroups.hidden = true;
  renderShop();
  const shop = document.getElementById("shop");
  if (shop) shop.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderShop() {
  if (!shopGrid) return;
  if (typeof arvaIsReady === "function" && !arvaIsReady()) {
    if (shopEmpty) shopEmpty.hidden = true;
    return;
  }
  if (!shopGroup) {
    showShopHome();
    return;
  }
  const products = productsInGroup(shopGroup);
  shopGrid.hidden = false;
  shopGrid.innerHTML = "";
  if (shopEmpty) shopEmpty.hidden = products.length > 0;

  products.forEach((product, index) => {
    const card = document.createElement("article");
    card.className = "shop-card";
    const images = arvaProductImages(product);
    card.innerHTML = `
      <figure class="shop-card__photo">
        <img alt="" />
      </figure>
      <div class="shop-card__body">
        <h3 class="shop-card__name"></h3>
        <p class="shop-card__price"></p>
        <button class="shop-card__view" type="button" aria-label="Смотреть">
          <img src="images/view-button.png?v=3" alt="" />
        </button>
      </div>
    `;
    const image = card.querySelector(".shop-card__photo img");
    image.src = images[0] || "";
    image.alt = product.name || "Украшение ARVA";
    card.querySelector(".shop-card__name").textContent = product.name || "";
    card.querySelector(".shop-card__price").textContent = arvaFormatPrice(product.price, product.currency);
    const stockLine = document.createElement("p");
    stockLine.className = "shop-card__stock";
    const status = typeof arvaProductStatus === "function" ? arvaProductStatus(product) : "available";
    stockLine.textContent = typeof arvaStockLabel === "function" ? arvaStockLabel(product) : "";
    if (status === "sold" || status === "reserved") {
      stockLine.classList.add("is-gone");
      card.classList.add("is-gone");
    }
    card.querySelector(".shop-card__body").insertBefore(stockLine, card.querySelector(".shop-card__view"));
    const open = () => openProduct(product.id);
    card.querySelector(".shop-card__photo").addEventListener("click", open);
    card.querySelector(".shop-card__name").addEventListener("click", open);
    card.querySelector(".shop-card__view").addEventListener("click", open);
    shopGrid.appendChild(card);
  });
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
  const category = String(product.category || "").trim();
  const sku = String(product.sku || "").trim();
  const categoryBox = document.querySelector("[data-product-category]");
  if (categoryBox) categoryBox.textContent = category;
  const kicker = document.querySelector("[data-product-kicker]");
  if (kicker) kicker.textContent = [category, sku ? "Арт. " + sku : ""].filter(Boolean).join(" · ");
  document.querySelector("[data-product-name]").textContent = product.name || "";
  const fitValue = String(product.fit || "").trim();
  const fit = document.querySelector("[data-product-fit]");
  if (fit) {
    fit.textContent = fitValue;
    fit.hidden = !fitValue;
  }
  const sizeBlock = document.querySelector("[data-product-size-block]");
  if (sizeBlock) sizeBlock.hidden = false;
  ["materials", "note", "fittings", "kit", "making", "extra"].forEach((key) => {
    const row = document.querySelector(`[data-spec="${key}"]`);
    if (!row) return;
    const value = String(product[key] || "").trim();
    row.hidden = !value;
    const cell = row.querySelector("dd");
    if (cell) cell.textContent = value;
  });
  document.querySelector("[data-product-price]").textContent = arvaFormatPrice(product.price, product.currency);
  const status = typeof arvaProductStatus === "function" ? arvaProductStatus(product) : "available";
  const statusBox = document.querySelector("[data-product-status]");
  if (statusBox) {
    statusBox.textContent = typeof arvaStatusLabel === "function" ? arvaStatusLabel(status) : "";
    statusBox.classList.toggle("is-gone", status === "sold" || status === "reserved");
  }
  const qtyBox = document.querySelector("[data-product-qty]");
  if (qtyBox) {
    const n = typeof arvaProductStockValue === "function" ? arvaProductStockValue(product) : 1;
    qtyBox.textContent = status === "available" ? n + " шт." : "";
    qtyBox.hidden = status !== "available";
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
  const products = shopProducts();
  const cart = arvaReadCart().filter((item) => {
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

function showCheckoutLink(url, channel) {
  if (!checkoutLink || !url) return;
  checkoutLink.href = url;
  checkoutLink.textContent = channel === "telegram" ? "Открыть Telegram" : "Открыть WhatsApp";
  checkoutLink.hidden = false;
}

function openCheckout() {
  if (!checkout || !checkoutForm) return;
  const snapshot = cartSnapshot();
  if (!snapshot.items.length) return;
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
    const channel = event.submitter && event.submitter.value;
    if (channel !== "whatsapp" && channel !== "telegram") return;
    const name = String(checkoutForm.elements.name.value || "").trim();
    const phone = arvaNormalizePhone(checkoutForm.elements.phone.value);
    const snapshot = cartSnapshot();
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
    showCheckoutStatus("Сохраняю заказ…");
    checkoutForm.querySelectorAll("button[type=submit]").forEach((button) => {
      button.disabled = true;
    });
    const popup = window.open("about:blank", "arva-order");
    try {
      const result = await arvaCreateOrder({
        name,
        phone,
        channel,
        items: snapshot.items.map((item) => ({ id: item.id, qty: item.qty }))
      });
      arvaWriteContact(name, phone);
      arvaWriteCart([]);
      renderCart();
      if (typeof arvaRefreshCatalog === "function") arvaRefreshCatalog();
      if (result.message && (result.copy || channel === "telegram")) {
        try { await navigator.clipboard.writeText(result.message); } catch { /* откроется чат без вставки */ }
      }
      if (result.redirect) {
        let opened = false;
        if (popup && !popup.closed) {
          try {
            popup.location.href = result.redirect;
            opened = true;
          } catch {
            popup.close();
          }
        }
        showCheckoutStatus(channel === "telegram"
          ? "Заказ сохранён. Текст скопирован — вставьте его в чат."
          : "Заказ сохранён. Открываю WhatsApp.");
        if (opened) window.setTimeout(closeCheckout, 700);
        else showCheckoutLink(result.redirect, channel);
      } else {
        if (popup) popup.close();
        showCheckoutStatus("Заказ я уже получила. Этот мессенджер ещё не подключен в админке.");
        window.setTimeout(closeCheckout, 1800);
      }
    } catch (error) {
      if (popup) popup.close();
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
  const products = shopProducts();
  const saved = arvaReadSaved().filter((id) => products.some((product) => product.id === id));
  if (saved.length !== arvaReadSaved().length) arvaWriteSaved(saved);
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
  button.addEventListener("click", () => showShopGroup(button.getAttribute("data-shop-group")));
});

if (shopBack) shopBack.addEventListener("click", showShopHome);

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
  if (shopGroup) renderShop();
  else paintShopGroups();
  renderCart();
  renderSaved();
});
