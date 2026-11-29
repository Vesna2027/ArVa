const gate = document.querySelector("[data-admin-gate]");
const panel = document.querySelector("[data-admin-panel]");
const form = document.querySelector("[data-product-form]");
const list = document.querySelector("[data-admin-list]");
const gateStatus = gate.querySelector("[data-admin-status]");
const panelStatus = panel.querySelector("[data-admin-status]");
const preview = document.querySelector("[data-photo-preview]");
const editing = document.querySelector("[data-editing]");

let photos = [];
let video = "";
let videoMuted = false;
let photoTask = Promise.resolve();

function showStatus(message, target) {
  const place = target === "gate" ? gateStatus : panelStatus;
  if (!place) return;
  place.textContent = message;
}

function openPanel() {
  sessionStorage.setItem("arva-admin", "1");
  if (gate) gate.hidden = true;
  if (panel) panel.hidden = false;
  renderAdminList();
  loadOrders();
  loadMessengerSettings();
}

function closePanel() {
  try {
    sessionStorage.removeItem("arva-admin");
    sessionStorage.removeItem("arva-admin-token");
  } catch { /* */ }
  if (gate) gate.hidden = false;
  if (panel) panel.hidden = true;
}

if (sessionStorage.getItem("arva-admin") === "1" && sessionStorage.getItem("arva-admin-token")) openPanel();

document.querySelector("[data-admin-login]")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const password = String(new FormData(event.currentTarget).get("password") || "");
  showStatus("Проверяю…", "gate");
  try {
    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password })
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload.token) {
      showStatus(payload.message || "Пароль не подошёл.", "gate");
      return;
    }
    sessionStorage.setItem("arva-admin-token", String(payload.token));
    openPanel();
  } catch {
    showStatus("Не получилось связаться с сервером.", "gate");
  }
});

function renderPreviews() {
  if (!preview) return;
  preview.innerHTML = "";
  photos.forEach((src, index) => {
    const item = document.createElement("div");
    item.className = "admin-preview";
    const image = document.createElement("img");
    image.src = src;
    image.alt = "";
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Убрать";
    remove.addEventListener("click", () => {
      photos.splice(index, 1);
      renderPreviews();
    });
    item.appendChild(image);
    item.appendChild(remove);
    preview.appendChild(item);
  });
}

function renderVideoPreview() {
  const box = document.querySelector("[data-video-preview]");
  if (!box) return;
  box.innerHTML = "";
  if (!video || String(video).startsWith("idb:")) {
    if (String(video).startsWith("idb:")) box.textContent = "Видео открывается…";
    return;
  }
  const player = document.createElement("video");
  player.src = video;
  player.controls = true;
  player.muted = videoMuted;
  if (videoMuted) player.volume = 0;
  const mute = document.createElement("label");
  mute.className = "admin-video__mute";
  const check = document.createElement("input");
  check.type = "checkbox";
  check.checked = videoMuted;
  check.addEventListener("change", () => {
    videoMuted = check.checked;
    player.muted = videoMuted;
    player.volume = videoMuted ? 0 : 1;
  });
  mute.appendChild(check);
  mute.appendChild(document.createTextNode(" Без звука"));
  const remove = document.createElement("button");
  remove.type = "button";
  remove.textContent = "Убрать видео";
  remove.addEventListener("click", () => {
    video = "";
    videoMuted = false;
    renderVideoPreview();
  });
  box.appendChild(player);
  box.appendChild(mute);
  box.appendChild(remove);
}

function sizeAdminTextarea(field) {
  if (!field) return;
  field.style.height = "auto";
  if (!field.value) {
    field.style.height = "";
    return;
  }
  field.style.height = `${field.scrollHeight}px`;
}

function sizeAdminTextareas() {
  if (!form) return;
  form.querySelectorAll("textarea").forEach(sizeAdminTextarea);
}

function resetForm() {
  form.reset();
  photos = [];
  video = "";
  videoMuted = false;
  photoTask = Promise.resolve();
  editing.value = "";
  renderPreviews();
  renderVideoPreview();
  form.querySelector("[data-submit]").textContent = "Добавить украшение";
  const formTitle = document.querySelector("[data-form-title]");
  if (formTitle) formTitle.textContent = "Новое украшение";
  sizeAdminTextareas();
}

function shrinkImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("file"));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("image"));
      image.onload = () => {
        const maxSide = 1100;
        const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

form.querySelector("[name=photo]").addEventListener("change", (event) => {
  const files = Array.from(event.target.files || []);
  event.target.value = "";
  if (!files.length) return;
  const room = 8 - photos.length;
  if (room <= 0) {
    showStatus("Можно сохранить до 8 фотографий.");
    return;
  }
  const batch = files.slice(0, room);
  showStatus("Фото загружаются…");
  photoTask = Promise.all(batch.map((file) => shrinkImage(file)))
    .then((data) => {
      photos = photos.concat(data);
      renderPreviews();
      showStatus(files.length > room
        ? "Добавлены снимки до лимита в 8 фотографий."
        : "Фото готовы, можно добавлять украшение.");
    })
    .catch(() => {
      showStatus("Какое-то фото не открылось. Сохраните его как JPG и выберите снова.");
    });
});

form.querySelector("[name=video]").addEventListener("change", (event) => {
  const file = (event.target.files || [])[0];
  event.target.value = "";
  if (!file) return;
  if (file.size > 6 * 1024 * 1024) {
    showStatus("Видео больше 6 МБ. Сохрани его короче, в формате MP4.");
    return;
  }
  const reader = new FileReader();
  reader.onerror = () => showStatus("Видео не открылось. Сохрани его как MP4 и выбери снова.");
  reader.onload = () => {
    video = String(reader.result || "");
    renderVideoPreview();
    showStatus("Видео готово, можно сохранять украшение.");
  };
  reader.readAsDataURL(file);
});

function repairLegacySkus() {
  const products = arvaReadProducts();
  const proposals = arvaProposeSkus(products);
  let count = 0;
  products.forEach((product) => {
    if (arvaSkuKeep(product)) return;
    const proposal = proposals.find((item) => item.id === product.id);
    if (!proposal || !proposal.sku) return;
    product.sku = proposal.sku;
    arvaNoteSku(product.sku);
    count += 1;
  });
  if (!count) return false;
  arvaWriteProducts(products).catch(() => {});
  return true;
}

function repairEmptyCategories() {
  const products = arvaReadProducts();
  let count = 0;
  products.forEach((product) => {
    if (String(product.category || "").trim()) return;
    const inferred = typeof arvaCategoryOf === "function" ? arvaCategoryOf(product) : "";
    if (!inferred) return;
    product.category = inferred;
    count += 1;
  });
  if (!count) return false;
  arvaWriteProducts(products).catch(() => {});
  return true;
}

function renderAdminList() {
  if (typeof arvaIsReady === "function" && !arvaIsReady()) {
    list.innerHTML = "<p class=\"admin-empty\">Загружаю украшения…</p>";
    return;
  }
  const repaired = repairLegacySkus();
  const restored = repairEmptyCategories();
  const products = arvaReadProducts();
  list.innerHTML = "";
  if (!products.length) {
    list.innerHTML = "<p class=\"admin-empty\">Пока нет украшений. Добавьте первое — оно появится в магазине.</p>";
    renderSkuPlan();
    return;
  }

  products.forEach((product) => {
    const item = document.createElement("article");
    item.className = "admin-card";
    item.innerHTML = `
      <img alt="" />
      <div>
        <p class="admin-card__name"></p>
        <p class="admin-card__meta"></p>
        <div class="admin-card__actions">
          <button type="button" data-edit>Изменить</button>
          <button type="button" data-delete>Удалить</button>
        </div>
      </div>
    `;
    const image = item.querySelector("img");
    image.src = arvaProductImages(product)[0] || "";
    image.alt = "";
    item.querySelector(".admin-card__name").textContent = product.name;
    const sku = String(product.sku || "").trim();
    const status = typeof arvaProductStatus === "function" ? arvaProductStatus(product) : "available";
    const stock = typeof arvaProductStockValue === "function" ? arvaProductStockValue(product) : 1;
    const avail = status === "available" ? arvaStatusLabel(status) + " · " + stock + " шт." : arvaStatusLabel(status);
    item.querySelector(".admin-card__meta").textContent = `${sku ? sku + " · " : ""}${product.category} · ${avail} · ${arvaFormatPrice(product.price, product.currency)}`;
    item.querySelector("[data-edit]").addEventListener("click", () => startEdit(product.id));
    item.querySelector("[data-delete]").addEventListener("click", () => removeProduct(product.id));
    list.appendChild(item);
  });
  renderSkuPlan();
  if (repaired) showStatus("Старые артикулы заменены. Комплект получил КМ, чокер — ЧК.");
  else if (restored) showStatus("Категории восстановлены по артикулам, чтобы украшения снова были в магазине.");
}

function renderSkuPlan() {
  const box = document.querySelector("[data-sku-plan]");
  const planList = document.querySelector("[data-sku-plan-list]");
  if (!box || !planList) return;
  const pending = arvaProposeSkus().filter((item) => !item.existing);
  box.hidden = pending.length === 0;
  planList.innerHTML = "";
  pending.forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item.sku
      ? `${item.name} → ${item.sku}`
      : `${item.name} → нет префикса для категории «${item.category}»`;
    planList.appendChild(li);
  });
  const apply = document.querySelector("[data-sku-apply]");
  if (apply) apply.hidden = !pending.some((item) => item.sku);
}

async function applyProposedSkus() {
  await arvaWhenReady();
  const products = arvaReadProducts();
  const proposals = arvaProposeSkus(products);
  let count = 0;
  products.forEach((product) => {
    if (arvaSkuKeep(product)) return;
    const proposal = proposals.find((item) => item.id === product.id);
    if (!proposal || !proposal.sku) return;
    product.sku = proposal.sku;
    arvaNoteSku(product.sku);
    count += 1;
  });
  if (!count) return;
  try {
    await arvaWriteProducts(products);
  } catch {
    showStatus("Не удалось сохранить артикулы в базу.");
    return;
  }
  renderAdminList();
  showStatus("Артикулы сохранены и больше сами не изменятся.");
}

function startEdit(id) {
  const product = arvaReadProducts().find((item) => item.id === id);
  if (!product) return;
  editing.value = product.id;
  form.elements.name.value = product.name;
  form.elements.price.value = product.price;
  form.elements.currency.value = product.currency || "KZT";
  form.elements.category.value = (typeof arvaCategoryOf === "function" ? arvaCategoryOf(product) : product.category) || product.category;
  form.elements.status.value = (typeof arvaProductStatus === "function" ? arvaProductStatus(product) : product.status) || "available";
  form.elements.stock.value = typeof arvaProductStockValue === "function" ? arvaProductStockValue(product) : (product.stock || 1);
  form.elements.sku.value = product.sku || "";
  form.elements.materials.value = product.materials || "";
  form.elements.fittings.value = product.fittings || "";
  form.elements.kit.value = product.kit || "";
  form.elements.making.value = product.making || "ручная работа";
  form.elements.extra.value = product.extra || "";
  form.elements.note.value = product.note || "";
  form.elements.fit.value = product.fit || "";
  photos = arvaProductImages(product).slice();
  videoMuted = Boolean(product.videoMuted);
  const storedVideo = String(product.video || "");
  if (storedVideo.startsWith("idb:")) {
    video = storedVideo;
    renderVideoPreview();
    arvaLoadVideo(storedVideo.slice(4)).then((src) => {
      if (editing.value !== product.id || !String(video).startsWith("idb:")) return;
      video = src || "";
      renderVideoPreview();
    }).catch(() => {});
  } else {
    video = storedVideo;
    renderVideoPreview();
  }
  renderPreviews();
  form.querySelector("[data-submit]").textContent = "Сохранить";
  const formTitle = document.querySelector("[data-form-title]");
  if (formTitle) formTitle.textContent = "Изменить украшение";
  sizeAdminTextareas();
  const formWindow = form.closest(".admin-window");
  if (formWindow) formWindow.scrollIntoView({ behavior: "smooth", block: "start" });
  else form.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function removeProduct(id) {
  await arvaWhenReady();
  try {
    await arvaDeleteProduct(id);
  } catch {
    showStatus("Не получилось убрать украшение из базы. Попробуйте ещё раз.");
    renderAdminList();
    return;
  }
  arvaPutVideo(id, "").catch(() => {});
  if (editing.value === id) resetForm();
  renderAdminList();
  showStatus("Украшение убрано из магазина.");
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submitButton = form.querySelector("[data-submit]");
  submitButton.disabled = true;
  showStatus("Сохраняю…");
  try {
    await photoTask;
  } catch {
    /* снимок, который не открылся, просто не попадёт в список */
  }
  const data = new FormData(form);
  const name = String(data.get("name") || "").trim();
  const price = Number(String(data.get("price") || "").trim().replace(/\s/g, "").replace(",", "."));
  const currency = String(data.get("currency") || "KZT");
  const category = String(data.get("category") || "");
  let status = String(data.get("status") || "available").trim().toLowerCase();
  if (status !== "sold" && status !== "reserved") status = "available";
  let stock = Math.floor(Number(String(data.get("stock") || "1").trim()));
  if (!Number.isFinite(stock)) stock = 1;
  stock = Math.max(0, Math.min(20, stock));
  if (status === "available" && stock <= 0) status = "sold";
  let sku = String(data.get("sku") || "").trim();
  const materials = String(data.get("materials") || "").trim();
  const fittings = String(data.get("fittings") || "").trim();
  const kit = String(data.get("kit") || "").trim();
  const making = String(data.get("making") || "").trim();
  const extra = String(data.get("extra") || "").trim();
  const note = String(data.get("note") || "").trim();
  const fit = String(data.get("fit") || "").trim();
  if (!name || !price) {
    showStatus("Нужны название и цена.");
    submitButton.disabled = false;
    return;
  }
  if (!photos.length) {
    showStatus("Добавьте хотя бы одну фотографию. Если уже выбрали файлы, подождите, пока под ними появятся снимки.");
    submitButton.disabled = false;
    return;
  }

  await arvaWhenReady();
  const products = arvaReadProducts();
  const id = editing.value;
  const productId = id || arvaId();
  let videoField = "";
  if (video && String(video).startsWith("idb:")) {
    try {
      videoField = (await arvaLoadVideo(video.slice(4))) || "";
    } catch {
      videoField = "";
    }
  } else {
    videoField = video || "";
  }
  if (!video) {
    try { await arvaPutVideo(productId, ""); } catch { /* старого ролика нет */ }
  }
  let product;
  if (id) {
    const index = products.findIndex((item) => item.id === id);
    if (index < 0) {
      showStatus("Украшение не найдено. Обновите страницу.");
      submitButton.disabled = false;
      return;
    }
    const previous = String(products[index].sku || "").trim();
    if (!sku) sku = previous;
    if (sku && arvaSkuTaken(sku, id, products)) {
      showStatus("Такой артикул уже есть у другого украшения.");
      submitButton.disabled = false;
      return;
    }
    if (sku && sku !== previous) arvaNoteSku(sku);
    product = { ...products[index], name, price, currency, category, status, stock, sku, materials, fittings, kit, making, extra, note, fit, video: videoField, videoMuted, image: photos[0], images: photos.slice() };
  } else {
    if (!sku) sku = arvaNextSku(category, products, name);
    if (sku && arvaSkuTaken(sku, "", products)) {
      showStatus("Такой артикул уже есть у другого украшения.");
      submitButton.disabled = false;
      return;
    }
    if (sku) arvaNoteSku(sku);
    product = {
      id: productId,
      name,
      price,
      currency,
      category,
      status,
      stock,
      sku,
      materials,
      fittings,
      kit,
      making,
      extra,
      note,
      fit,
      video: videoField,
      videoMuted,
      image: photos[0],
      images: photos.slice()
    };
  }

  try {
    await arvaWriteProduct(product);
  } catch {
    showStatus("Не получилось записать украшение в базу. Попробуйте ещё раз.");
    submitButton.disabled = false;
    return;
  }

  const savedName = name;
  const savedSku = sku;
  const missingPrefix = !id && !savedSku;
  resetForm();
  renderAdminList();
  submitButton.disabled = false;
  if (missingPrefix) {
    showStatus(`«${savedName}» добавлено. Для категории «${category}» нет префикса артикула — его можно вписать в словарь ARVA_SKU_PREFIX.`);
  } else {
    showStatus(id ? "Изменения сохранены. Они уже в магазине." : `«${savedName}» добавлено. Артикул ${savedSku}.`);
  }
  const listWindow = list.closest(".admin-window");
  if (listWindow) listWindow.scrollTo({ top: 0, behavior: "smooth" });
});

document.querySelector("[data-cancel-edit]")?.addEventListener("click", () => {
  resetForm();
  showStatus("");
});

if (form) {
  form.querySelectorAll("textarea").forEach((field) => {
    field.addEventListener("input", () => sizeAdminTextarea(field));
  });
  sizeAdminTextareas();
}

document.querySelector("[data-sku-apply]")?.addEventListener("click", applyProposedSkus);

window.addEventListener("arva-catalog", () => {
  if (panel && !panel.hidden) renderAdminList();
});

const ORDER_STATUS = {
  new: "Новый",
  progress: "В работе",
  done: "Готово",
  cancelled: "Отменён"
};

let adminTab = "shop";
let ordersCache = [];
let orderFilter = "all";

function adminHeaders() {
  const headers = { "Content-Type": "application/json" };
  try {
    const token = String(sessionStorage.getItem("arva-admin-token") || "").trim();
    if (token) headers["X-Arva-Admin"] = token;
  } catch { /* */ }
  return headers;
}

function showAdminTab(tab) {
  if (tab === "orders") adminTab = "orders";
  else if (tab === "clients") adminTab = "clients";
  else adminTab = "shop";
  const shopBox = document.querySelector("[data-admin-shop]");
  const ordersBox = document.querySelector("[data-admin-orders]");
  const clientsBox = document.querySelector("[data-admin-clients]");
  const heading = document.querySelector("[data-admin-heading]");
  if (shopBox) shopBox.hidden = adminTab !== "shop";
  if (ordersBox) ordersBox.hidden = adminTab !== "orders";
  if (clientsBox) clientsBox.hidden = adminTab !== "clients";
  if (heading) {
    heading.textContent = adminTab === "orders"
      ? "Заказы"
      : adminTab === "clients"
        ? "Клиенты"
        : "Украшения в магазине";
  }
  document.querySelectorAll("[data-admin-tab]").forEach((button) => {
    button.classList.toggle("is-on", button.getAttribute("data-admin-tab") === adminTab);
  });
  if (adminTab === "orders") loadOrders();
  if (adminTab === "clients") loadClients();
}

document.querySelectorAll("[data-admin-tab]").forEach((button) => {
  button.addEventListener("click", () => showAdminTab(button.getAttribute("data-admin-tab")));
});

document.querySelector("[data-order-filters]")?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-order-filter]");
  if (!button) return;
  orderFilter = button.getAttribute("data-order-filter") || "all";
  renderOrders();
});

function paintOrderCount() {
  const badge = document.querySelector("[data-order-count]");
  if (!badge) return;
  const fresh = ordersCache.filter((order) => order.status === "new").length;
  badge.textContent = String(fresh);
  badge.hidden = fresh === 0;
}

function formatOrderTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function orderChannelLabel(channel) {
  if (channel === "telegram") return "Telegram";
  return "WhatsApp";
}

function personHello(name) {
  const value = String(name || "").trim();
  return /[A-Za-zА-Яа-яЁё]/.test(value) ? `Здравствуйте, ${value}!` : "Здравствуйте!";
}

function orderWriteMessage(order) {
  const names = (Array.isArray(order.items) ? order.items : [])
    .map((line) => String(line.name || "").trim())
    .filter((name) => /[A-Za-zА-Яа-яЁё]/.test(name));
  let what = "украшение";
  if (names.length === 1) what = names[0];
  else if (names.length === 2) what = names[0] + " и " + names[1];
  else if (names.length > 2) what = names.slice(0, -1).join(", ") + " и " + names[names.length - 1];
  return `${personHello(order.name)} Вы хотели заказать у нас ${what}.`;
}

function clientWriteMessage(client) {
  const raw = String(client.lastItem || "").trim();
  const what = /[A-Za-zА-Яа-яЁё]/.test(raw) ? raw : "украшение";
  return `${personHello(client.name)} Вы хотели заказать у нас ${what}.`;
}

function ordersLabel(count) {
  const n = Number(count) || 0;
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return n + " заказ";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return n + " заказа";
  return n + " заказов";
}

function orderStatusValue(order) {
  return ORDER_STATUS[order.status] ? order.status : "new";
}

function orderMatchesFilter(order, filter) {
  const status = orderStatusValue(order);
  if (filter === "new") return status === "new" || status === "progress";
  if (filter === "done") return status === "done";
  if (filter === "cancelled") return status === "cancelled";
  return true;
}

function paintOrderFilters() {
  document.querySelectorAll("[data-order-filter]").forEach((button) => {
    button.classList.toggle("is-on", button.getAttribute("data-order-filter") === orderFilter);
  });
}

function ordersEmptyText() {
  if (orderFilter === "new") return "Новых заказов пока нет.";
  if (orderFilter === "done") return "Готовых заказов пока нет.";
  if (orderFilter === "cancelled") return "Отменённых заказов пока нет.";
  return "Пока нет заказов. Они появятся здесь, когда кто-то оформит покупку на сайте.";
}

async function loadOrders() {
  const box = document.querySelector("[data-orders-list]");
  if (!box) return;
  if (!ordersCache.length) box.innerHTML = "<p class=\"admin-empty\">Загружаю заказы…</p>";
  try {
    const data = await arvaReadJson("/api/orders", {
      cache: "no-store",
      headers: adminHeaders()
    });
    ordersCache = Array.isArray(data.orders) ? data.orders : [];
    renderOrders();
  } catch {
    if (!ordersCache.length) box.innerHTML = "<p class=\"admin-empty\">Не получилось загрузить заказы. Откройте админку через сайт, не как файл.</p>";
  }
}

function renderOrders() {
  const box = document.querySelector("[data-orders-list]");
  if (!box) return;
  paintOrderCount();
  paintOrderFilters();
  box.innerHTML = "";
  const visible = ordersCache.filter((order) => orderMatchesFilter(order, orderFilter));
  if (!visible.length) {
    box.innerHTML = `<p class="admin-empty">${ordersEmptyText()}</p>`;
    return;
  }
  visible.forEach((order) => {
    const item = document.createElement("article");
    item.className = "admin-order";
    const status = orderStatusValue(order);
    const phone = arvaFormatPhone(order.phone) || order.phone || "";
    const items = Array.isArray(order.items) ? order.items : [];
    item.innerHTML = `
      <div class="admin-order__head">
        <p class="admin-order__number"></p>
        <p class="admin-order__time"></p>
      </div>
      <p class="admin-order__client"></p>
      <ul class="admin-order__items"></ul>
      <p class="admin-order__total"></p>
      <div class="admin-order__bar">
        <label>
          Статус
          <select data-order-status></select>
        </label>
        <a class="admin-order__call" data-call hidden>Позвонить</a>
        <a class="admin-order__call" data-write hidden target="_blank" rel="noopener noreferrer">Написать</a>
      </div>
    `;
    item.querySelector(".admin-order__number").textContent = `${order.number || "Заказ"} · ${orderChannelLabel(order.channel)}`;
    item.querySelector(".admin-order__time").textContent = formatOrderTime(order.created);
    const displayName = /[A-Za-zА-Яа-яЁё]/.test(String(order.name || "")) ? order.name : "Клиент";
    item.querySelector(".admin-order__client").textContent = [displayName, phone].filter(Boolean).join(" · ");
    const list = item.querySelector(".admin-order__items");
    items.forEach((line) => {
      const li = document.createElement("li");
      const sku = String(line.sku || "").trim();
      li.textContent = `${line.name || "Украшение"}${sku ? ` (${sku})` : ""} — ${line.qty || 1} шт., ${arvaFormatPrice(line.price, line.currency)}`;
      list.appendChild(li);
    });
    item.querySelector(".admin-order__total").textContent = "Итого: " + (order.totalText || arvaFormatPrice(0));
    const select = item.querySelector("[data-order-status]");
    Object.entries(ORDER_STATUS).forEach(([value, label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      if (value === status) option.selected = true;
      select.appendChild(option);
    });
    select.addEventListener("change", () => changeOrderStatus(order.id, select.value, select));
    const call = item.querySelector("[data-call]");
    if (order.phone) {
      call.href = "tel:+" + String(order.phone).replace(/\D/g, "");
      call.hidden = false;
    }
    const write = item.querySelector("[data-write]");
    const digits = String(order.phone || "").replace(/\D/g, "");
    if (digits) {
      write.href = "https://wa.me/" + digits + "?text=" + encodeURIComponent(orderWriteMessage(order));
      write.hidden = false;
    }
    box.appendChild(item);
  });
}

let clientsCache = [];
let selectedClientPhone = "";

function clientPhoneKey(value) {
  return typeof arvaNormalizePhone === "function"
    ? arvaNormalizePhone(value)
    : String(value || "").replace(/\D/g, "");
}

function ordersForClient(phone) {
  const key = clientPhoneKey(phone);
  if (!key) return [];
  return ordersCache
    .filter((order) => clientPhoneKey(order.phone) === key)
    .slice()
    .sort((a, b) => String(b.created || "").localeCompare(String(a.created || "")));
}

async function ensureOrdersForClients() {
  if (ordersCache.length) return;
  try {
    const data = await arvaReadJson("/api/orders", {
      cache: "no-store",
      headers: adminHeaders()
    });
    ordersCache = Array.isArray(data.orders) ? data.orders : [];
  } catch {
    /* список клиентов всё равно покажем */
  }
}

async function loadClients() {
  const box = document.querySelector("[data-clients-list]");
  if (!box) return;
  if (!clientsCache.length) box.innerHTML = "<p class=\"admin-empty\">Загружаю клиентов…</p>";
  try {
    await ensureOrdersForClients();
    const data = await arvaReadJson("/api/clients", {
      cache: "no-store",
      headers: adminHeaders()
    });
    clientsCache = Array.isArray(data.clients) ? data.clients : [];
    renderClients();
  } catch {
    if (!clientsCache.length) {
      box.innerHTML = "<p class=\"admin-empty\">Не получилось загрузить клиентов. Откройте админку через сайт, не как файл.</p>";
    }
  }
}

function renderClientOrders(box, phone) {
  box.innerHTML = "";
  const list = ordersForClient(phone);
  if (!list.length) {
    box.innerHTML = "<p class=\"admin-empty\">Заказов по этому номеру пока не видно.</p>";
    return;
  }
  list.forEach((order) => {
    const card = document.createElement("div");
    card.className = "admin-client__order";
    const status = orderStatusValue(order);
    const items = Array.isArray(order.items) ? order.items : [];
    card.innerHTML = `
      <div class="admin-client__order-head">
        <p data-number></p>
        <p data-time></p>
      </div>
      <ul class="admin-client__order-items"></ul>
      <p class="admin-client__order-total" data-total></p>
      <div class="admin-client__order-bar">
        <label>
          Статус
          <select data-order-status></select>
        </label>
      </div>
    `;
    card.querySelector("[data-number]").textContent = `${order.number || "Заказ"} · ${orderChannelLabel(order.channel)}`;
    card.querySelector("[data-time]").textContent = formatOrderTime(order.created);
    card.querySelector("[data-total]").textContent = "Итого: " + (order.totalText || arvaFormatPrice(0));
    const ul = card.querySelector(".admin-client__order-items");
    items.forEach((line) => {
      const li = document.createElement("li");
      const sku = String(line.sku || "").trim();
      li.textContent = `${line.name || "Украшение"}${sku ? ` (${sku})` : ""} — ${line.qty || 1} шт.`;
      ul.appendChild(li);
    });
    const select = card.querySelector("[data-order-status]");
    Object.entries(ORDER_STATUS).forEach(([value, label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      if (value === status) option.selected = true;
      select.appendChild(option);
    });
    select.addEventListener("change", () => changeOrderStatus(order.id, select.value, select));
    box.appendChild(card);
  });
}

function renderClients() {
  const box = document.querySelector("[data-clients-list]");
  if (!box) return;
  box.innerHTML = "";
  const people = clientsCache.slice().sort((a, b) => String(b.updated || b.created || "").localeCompare(String(a.updated || a.created || "")));
  if (!people.length) {
    box.innerHTML = "<p class=\"admin-empty\">Пока нет клиентов. Они появятся здесь после первого заказа — один человек на один номер.</p>";
    return;
  }
  people.forEach((client) => {
    const item = document.createElement("article");
    const digits = clientPhoneKey(client.phone);
    const open = selectedClientPhone && selectedClientPhone === digits;
    item.className = "admin-client" + (open ? " is-open" : "");
    const phone = arvaFormatPhone(client.phone) || client.phone || "";
    const name = /[A-Za-zА-Яа-яЁё]/.test(String(client.name || "")) ? client.name : "Клиент";
    item.innerHTML = `
      <p class="admin-client__name"></p>
      <p class="admin-client__phone"></p>
      <p class="admin-client__meta"></p>
      <div class="admin-client__bar">
        <button class="admin-client__toggle" type="button" data-client-orders></button>
        <a class="admin-order__call" data-call hidden>Позвонить</a>
        <a class="admin-order__call" data-write hidden target="_blank" rel="noopener noreferrer">Написать</a>
      </div>
      <div class="admin-client__orders" data-client-order-list hidden></div>
    `;
    item.querySelector(".admin-client__name").textContent = name;
    item.querySelector(".admin-client__phone").textContent = phone;
    const bits = [ordersLabel(client.orders)];
    if (client.lastOrder) bits.push(client.lastOrder);
    const when = formatOrderTime(client.updated || client.created);
    if (when) bits.push(when);
    item.querySelector(".admin-client__meta").textContent = bits.join(" · ");
    const toggle = item.querySelector("[data-client-orders]");
    const orderBox = item.querySelector("[data-client-order-list]");
    toggle.textContent = open ? "Скрыть заказы" : "Показать заказы";
    if (open) {
      orderBox.hidden = false;
      renderClientOrders(orderBox, digits);
    }
    toggle.addEventListener("click", () => {
      selectedClientPhone = open ? "" : digits;
      renderClients();
    });
    const call = item.querySelector("[data-call]");
    if (digits) {
      call.href = "tel:+" + digits;
      call.hidden = false;
    }
    const write = item.querySelector("[data-write]");
    if (digits) {
      write.href = "https://wa.me/" + digits + "?text=" + encodeURIComponent(clientWriteMessage(client));
      write.hidden = false;
    }
    box.appendChild(item);
  });
}

async function changeOrderStatus(id, status, select) {
  const previous = ordersCache.find((item) => item.id === id);
  const fallback = previous && previous.status ? previous.status : "new";
  try {
    await arvaReadJson("/api/orders", {
      method: "PATCH",
      headers: adminHeaders(),
      body: JSON.stringify({ id, status })
    });
    await loadOrders();
    if (adminTab === "clients") {
      await ensureOrdersForClients();
      renderClients();
    }
  } catch (error) {
    select.value = fallback;
    showStatus(error && error.message ? error.message : "Не получилось обновить статус заказа.");
  }
}

async function loadMessengerSettings() {
  const form = document.querySelector("[data-messenger-form]");
  if (!form) return;
  try {
    const settings = await arvaReadSettings();
    form.elements.whatsapp.value = settings.whatsapp || "";
    form.elements.telegram.value = settings.telegram || "";
  } catch {
    /* контакты подставятся, когда сервер ответит */
  }
}

document.querySelector("[data-messenger-form]")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const status = document.querySelector("[data-messenger-status]");
  const whatsapp = arvaNormalizePhone(form.elements.whatsapp.value);
  const telegram = String(form.elements.telegram.value || "").trim().replace(/^@/, "");
  if (status) status.textContent = "Сохраняю…";
  try {
    const saved = await arvaReadJson("/api/settings", {
      method: "PUT",
      headers: adminHeaders(),
      body: JSON.stringify({ whatsapp, telegram })
    });
    form.elements.whatsapp.value = saved.whatsapp || "";
    form.elements.telegram.value = saved.telegram || "";
    if (status) status.textContent = "Контакты сохранены. Клиент уйдёт в этот WhatsApp и Telegram.";
  } catch (error) {
    if (status) status.textContent = error.message === "request" ? "Не получилось сохранить контакты." : error.message;
  }
});

window.setInterval(() => {
  if (!panel || panel.hidden) return;
  if (adminTab === "orders") loadOrders();
  if (adminTab === "clients") loadClients();
}, 20000);
