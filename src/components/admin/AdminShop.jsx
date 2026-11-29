import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useCatalog } from "../../context/CatalogContext.jsx";
import {
  arvaCategoryOf,
  arvaDeleteProduct,
  arvaFormatPrice,
  arvaId,
  arvaLoadVideo,
  arvaNextSku,
  arvaNoteSku,
  arvaProductImages,
  arvaProductStatus,
  arvaProductStockValue,
  arvaProposeSkus,
  arvaPutVideo,
  arvaReadProducts,
  arvaRefreshCatalog,
  arvaSkuKeep,
  arvaSkuTaken,
  arvaStatusLabel,
  arvaCatalogFromServer,
  arvaWriteProduct
} from "../../lib/catalog.js";
import { authLostMessage, isAuthError } from "./adminUtils.js";
import AdminCatalogPdfModal from "./AdminCatalogPdfModal.jsx";

const MAX_PHOTOS = 8;
const MAX_SIDE = 1100;
const MAX_VIDEO = 6 * 1024 * 1024;

const EMPTY_FORM = {
  name: "",
  price: "",
  currency: "KZT",
  category: "Чокер",
  status: "available",
  stock: "1",
  sku: "",
  note: "",
  materials: "",
  fittings: "",
  kit: "",
  making: "ручная работа",
  extra: "",
  fit: ""
};

function shrinkImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("file"));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("image"));
      image.onload = () => {
        const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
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

function AutoTextarea({ value, ...rest }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const field = ref.current;
    if (!field) return;
    field.style.height = "auto";
    field.style.height = value ? `${field.scrollHeight}px` : "";
  }, [value]);
  return <textarea ref={ref} rows={1} value={value} {...rest} />;
}

function VideoPreview({ video, muted, onMuted, onRemove, failed }) {
  const playerRef = useRef(null);
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    player.muted = muted;
    player.volume = muted ? 0 : 1;
  }, [muted, video]);

  if (failed) {
    return <p className="admin-video__fail" role="status">Видео не открылось</p>;
  }
  if (!video) return null;
  if (String(video).startsWith("idb:")) return <>Видео открывается…</>;
  return (
    <>
      <video
        ref={playerRef}
        src={video}
        controls
        onError={(event) => {
          console.error("[ARVA] Не удалось открыть видео", event);
          onRemove({ failed: true });
        }}
      />
      <label className="admin-video__mute">
        <input type="checkbox" checked={muted} onChange={(event) => onMuted(event.target.checked)} />
        {" Без звука"}
      </label>
      <button type="button" onClick={() => onRemove()}>Убрать видео</button>
    </>
  );
}

export default function AdminShop({ onAuthLost }) {
  const { products, ready, fromServer, syncCatalog } = useCatalog();

  function failWrite(error, fallback) {
    if (isAuthError(error)) {
      setStatus(authLostMessage());
      onAuthLost?.();
      return;
    }
    setStatus(fallback);
  }

  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState("");
  const [photos, setPhotos] = useState([]);
  const [video, setVideo] = useState("");
  const [videoMuted, setVideoMuted] = useState(false);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [pdfMissing, setPdfMissing] = useState(null);
  const [videoFailed, setVideoFailed] = useState(false);

  const photoTask = useRef(Promise.resolve());
  const photosRef = useRef([]);
  const editingRef = useRef("");
  const videoRef = useRef("");
  const stockBaselineRef = useRef("1");
  const statusBaselineRef = useRef("available");
  const formWindow = useRef(null);
  const listWindow = useRef(null);
  const photoInput = useRef(null);
  const videoInput = useRef(null);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);
  useEffect(() => {
    editingRef.current = editingId;
  }, [editingId]);
  useEffect(() => {
    videoRef.current = video;
  }, [video]);

  const skuPlan = useMemo(
    () => (ready ? arvaProposeSkus(products).filter((item) => !item.existing) : []),
    [products, ready]
  );

  const productIdsKey = useMemo(
    () => products.map((item) => String(item && item.id || "")).filter(Boolean).join("|"),
    [products]
  );

  useEffect(() => {
    setSelectedIds((prev) => {
      if (!prev.size) return prev;
      const alive = new Set(products.map((item) => String(item && item.id || "")).filter(Boolean));
      let changed = false;
      const next = new Set();
      prev.forEach((id) => {
        if (alive.has(id)) next.add(id);
        else changed = true;
      });
      return changed ? next : prev;
    });
  }, [productIdsKey, products]);

  const selectedCount = selectedIds.size;

  function toggleSelected(id) {
    const key = String(id || "");
    if (!key) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function selectAllProducts() {
    setSelectedIds(new Set(products.map((item) => String(item.id)).filter(Boolean)));
  }

  function selectInStockProducts() {
    setSelectedIds(new Set(
      products
        .filter((item) => arvaProductStatus(item) === "available")
        .map((item) => String(item.id))
        .filter(Boolean)
    ));
  }

  function clearSelectedProducts() {
    setSelectedIds(new Set());
  }

  function openCatalogPdfModal() {
    if (pdfBusy || selectedCount < 1) return;
    setPdfError("");
    setPdfMissing(null);
    setPdfModalOpen(true);
  }

  async function confirmCatalogPdf(options, { forceMissingPhotos = false } = {}) {
    if (pdfBusy || selectedCount < 1) return;
    setPdfError("");
    setPdfBusy(true);
    try {
      const selected = products.filter((item) => selectedIds.has(String(item.id)));
      if (!selected.length) {
        setPdfError("Выберите хотя бы одно украшение.");
        setPdfModalOpen(false);
        setPdfMissing(null);
        return;
      }
      if (!forceMissingPhotos) {
        const { listProductsMissingPdfPhotos } = await import("../../modules/pdf/photos.js");
        const missing = await listProductsMissingPdfPhotos(selected);
        if (missing.length) {
          setPdfMissing({ names: missing, options });
          setPdfModalOpen(false);
          return;
        }
      }
      const { downloadCatalogPdf } = await import("../../modules/pdf/catalogExport.js");
      await downloadCatalogPdf(selected, options);
      setPdfMissing(null);
      setPdfModalOpen(false);
      const designLabel = options.design === "classic" ? "классический" : "журнальный";
      const gridNote = options.design === "classic" ? ` · ${options.columns || 3} в ряд` : "";
      setStatus(`Каталог PDF готов · ${designLabel} · ${selected.length} изд.${gridNote}`);
    } catch (error) {
      const message = error && error.message
        ? String(error.message)
        : "Не получилось сформировать PDF. Попробуйте ещё раз.";
      setPdfError(message);
    } finally {
      setPdfBusy(false);
    }
  }

  const setField = (name) => (event) => {
    const value = event.target.value;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const resetForm = useCallback(() => {
    setForm(EMPTY_FORM);
    setPhotos([]);
    photosRef.current = [];
    setVideo("");
    videoRef.current = "";
    setVideoMuted(false);
    setVideoFailed(false);
    setEditingId("");
    editingRef.current = "";
    stockBaselineRef.current = "1";
    statusBaselineRef.current = "available";
    photoTask.current = Promise.resolve();
    if (photoInput.current) photoInput.current.value = "";
    if (videoInput.current) videoInput.current.value = "";
  }, []);

  function onPhotoChange(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length) return;
    const room = MAX_PHOTOS - photosRef.current.length;
    if (room <= 0) {
      setStatus("Можно сохранить до 8 фотографий.");
      return;
    }
    const batch = files.slice(0, room);
    setStatus("Фото загружаются…");
    photoTask.current = Promise.all(batch.map((file) => shrinkImage(file)))
      .then((data) => {
        const next = photosRef.current.concat(data).slice(0, MAX_PHOTOS);
        photosRef.current = next;
        setPhotos(next);
        setStatus(files.length > room
          ? "Добавлены снимки до лимита в 8 фотографий."
          : "Фото готовы, можно добавлять украшение.");
      })
      .catch(() => {
        setStatus("Какое-то фото не открылось. Сохраните его как JPG и выберите снова.");
      });
  }

  function removePhoto(index) {
    const next = photosRef.current.filter((_, i) => i !== index);
    photosRef.current = next;
    setPhotos(next);
  }

  function onVideoChange(event) {
    const file = (event.target.files || [])[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > MAX_VIDEO) {
      setStatus("Видео больше 6 МБ. Сохрани его короче, в формате MP4.");
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => {
      console.error("[ARVA] Не удалось открыть видео");
      setVideoFailed(true);
      setStatus("Видео не открылось. Сохрани его как MP4 и выбери снова.");
    };
    reader.onload = () => {
      const data = String(reader.result || "");
      videoRef.current = data;
      setVideo(data);
      setVideoFailed(false);
      setStatus("Видео готово, можно сохранять украшение.");
    };
    reader.readAsDataURL(file);
  }

  async function applyProposedSkus() {
    if (!ready || busy) return;
    if (!fromServer && !arvaCatalogFromServer()) {
      setStatus("Нет связи с базой. Сохранение сейчас небезопасно — обновите страницу.");
      return;
    }
    setBusy(true);
    setStatus("Обновляю каталог…");
    try {
      const refreshed = await arvaRefreshCatalog();
      syncCatalog();
      if (!refreshed) {
        setStatus("Не удалось обновить каталог. Артикулы не сохранены — попробуйте ещё раз.");
        return;
      }
      // Копии с актуального серверного списка — сохраняем по одному PATCH, без полной замены каталога.
      const current = arvaReadProducts().map((product) => ({ ...product }));
      const proposals = arvaProposeSkus(current);
      const changed = [];
      current.forEach((product) => {
        if (arvaSkuKeep(product)) return;
        const proposal = proposals.find((item) => String(item.id) === String(product.id));
        if (!proposal || !proposal.sku) return;
        product.sku = proposal.sku;
        changed.push(product);
      });
      if (!changed.length) {
        setStatus("Новых артикулов нет.");
        return;
      }
      try {
        for (const product of changed) {
          arvaNoteSku(product.sku);
          await arvaWriteProduct(product, { preserveStock: true });
        }
      } catch (error) {
        failWrite(error, "Не удалось сохранить артикулы в базу.");
        syncCatalog();
        return;
      }
      syncCatalog();
      setStatus("Артикулы сохранены и больше сами не изменятся.");
    } finally {
      setBusy(false);
    }
  }

  async function startEdit(id) {
    if (busy) return;
    const refreshed = await arvaRefreshCatalog();
    syncCatalog();
    if (!refreshed) {
      setStatus("Не удалось обновить каталог. Правка сейчас небезопасна — попробуйте ещё раз.");
      return;
    }
    const product = arvaReadProducts().find((item) => String(item.id) === String(id));
    if (!product) return;
    const nextStatus = arvaProductStatus(product) || "available";
    const nextStock = String(arvaProductStockValue(product));
    setEditingId(product.id);
    editingRef.current = product.id;
    stockBaselineRef.current = nextStock;
    statusBaselineRef.current = nextStatus;
    setForm({
      name: product.name || "",
      price: String(product.price ?? ""),
      currency: product.currency || "KZT",
      category: arvaCategoryOf(product) || product.category || "Другое",
      status: nextStatus,
      stock: nextStock,
      sku: product.sku || "",
      note: product.note || "",
      materials: product.materials || "",
      fittings: product.fittings || "",
      kit: product.kit || "",
      making: product.making || "ручная работа",
      extra: product.extra || "",
      fit: product.fit || ""
    });
    const images = arvaProductImages(product).slice();
    photosRef.current = images;
    setPhotos(images);
    setVideoMuted(Boolean(product.videoMuted));
    setVideoFailed(false);
    const stored = String(product.video || "");
    videoRef.current = stored;
    setVideo(stored);
    if (stored.startsWith("idb:")) {
      arvaLoadVideo(stored.slice(4)).then((src) => {
        if (editingRef.current !== product.id || !String(videoRef.current).startsWith("idb:")) return;
        if (!src) {
          console.error("[ARVA] Не удалось открыть видео: пустой ответ");
          videoRef.current = "";
          setVideo("");
          setVideoFailed(true);
          return;
        }
        videoRef.current = src;
        setVideo(src);
        setVideoFailed(false);
      }).catch((error) => {
        console.error("[ARVA] Не удалось открыть видео", error);
        if (editingRef.current !== product.id) return;
        videoRef.current = "";
        setVideo("");
        setVideoFailed(true);
      });
    }
    if (formWindow.current) formWindow.current.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function removeProduct(id) {
    if (!ready || busy) return;
    if (!window.confirm("Убрать это украшение из магазина?")) return;
    setBusy(true);
    try {
      await arvaDeleteProduct(id);
    } catch (error) {
      failWrite(error, "Не получилось убрать украшение из базы. Попробуйте ещё раз.");
      syncCatalog();
      setBusy(false);
      return;
    }
    arvaPutVideo(id, "").catch(() => {});
    if (editingRef.current === id) resetForm();
    syncCatalog();
    setStatus("Украшение убрано из магазина.");
    setBusy(false);
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    // Снимок до await — иначе «Изменить»/«Очистить» могут сменить цель сохранения.
    const id = editingRef.current;
    const productId = id || arvaId();
    const currentVideo = videoRef.current;
    const stockBaseline = stockBaselineRef.current;
    const statusBaseline = statusBaselineRef.current;
    const formSnapshot = { ...form };
    const videoMutedSnapshot = videoMuted;

    setBusy(true);
    setStatus("Сохраняю…");
    try {
      await photoTask.current;
    } catch {
      /* снимок, который не открылся, просто не попадёт в список */
    }

    try {
      const name = formSnapshot.name.trim();
      const price = Number(formSnapshot.price.trim().replace(/\s/g, "").replace(",", "."));
      const { currency, category } = formSnapshot;
      let state = String(formSnapshot.status || "available").trim().toLowerCase();
      if (state !== "sold" && state !== "reserved") state = "available";
      let stock = Math.floor(Number(String(formSnapshot.stock || "1").trim()));
      if (!Number.isFinite(stock)) stock = 1;
      stock = Math.max(0, Math.min(20, stock));
      if (state === "available" && stock <= 0) state = "sold";
      let sku = formSnapshot.sku.trim();
      const fields = {
        materials: formSnapshot.materials.trim(),
        fittings: formSnapshot.fittings.trim(),
        kit: formSnapshot.kit.trim(),
        making: formSnapshot.making.trim(),
        extra: formSnapshot.extra.trim(),
        note: formSnapshot.note.trim(),
        fit: formSnapshot.fit.trim()
      };
      const images = photosRef.current.slice();

      if (!name || !price) {
        setStatus("Нужны название и цена.");
        return;
      }
      if (!images.length) {
        setStatus("Добавьте хотя бы одну фотографию. Если уже выбрали файлы, подождите, пока под ними появятся снимки.");
        return;
      }
      if (!ready) {
        setStatus("Каталог ещё загружается. Подождите секунду.");
        return;
      }
      const refreshed = await arvaRefreshCatalog();
      syncCatalog();
      if (!refreshed || !arvaCatalogFromServer()) {
        setStatus("Нет связи с базой. Сохранение сейчас небезопасно — обновите страницу.");
        return;
      }
      const live = arvaReadProducts();

      let videoField = "";
      if (currentVideo && String(currentVideo).startsWith("idb:")) {
        try {
          videoField = (await arvaLoadVideo(currentVideo.slice(4))) || "";
        } catch {
          videoField = "";
        }
      } else {
        videoField = currentVideo || "";
      }

      let product;
      let preserveStock = false;
      if (id) {
        const previousProduct = live.find((item) => String(item.id) === String(id));
        if (!previousProduct) {
          setStatus("Украшение не найдено. Обновите страницу.");
          return;
        }
        const liveStatus = arvaProductStatus(previousProduct) || "available";
        const liveStock = arvaProductStockValue(previousProduct);
        const stockUntouched =
          String(formSnapshot.stock) === String(stockBaseline) &&
          String(formSnapshot.status) === String(statusBaseline);
        // Если остаток/статус в форме не трогали — сервер сохранит актуальные значения.
        if (stockUntouched) {
          preserveStock = true;
          state = liveStatus;
          stock = liveStock;
          if (state === "available" && stock <= 0) state = "sold";
        } else if (
          String(liveStock) !== String(stockBaseline) ||
          String(liveStatus) !== String(statusBaseline)
        ) {
          // Между открытием формы и Save пришёл заказ / другая правка.
          stockBaselineRef.current = String(liveStock);
          statusBaselineRef.current = liveStatus;
          setForm((prev) => ({ ...prev, stock: String(liveStock), status: liveStatus }));
          setStatus("Остаток уже изменился (новый заказ или другая вкладка). Проверьте наличие и сохраните снова.");
          return;
        }
        // Ролик из IndexedDB не читается — не затираем то, что уже в базе.
        if (!videoField && String(currentVideo).startsWith("idb:")) {
          videoField = String(previousProduct.video || "");
        }
        const previous = String(previousProduct.sku || "").trim();
        if (!sku) sku = previous;
        if (sku && arvaSkuTaken(sku, id, live)) {
          setStatus("Такой артикул уже есть у другого украшения.");
          return;
        }
        if (sku && sku !== previous) arvaNoteSku(sku);
        product = {
          ...previousProduct,
          name, price, currency, category, status: state, stock, sku, ...fields,
          video: videoField, videoMuted: videoMutedSnapshot, image: images[0], images
        };
      } else {
        if (!sku) sku = arvaNextSku(category, live, name);
        if (sku && arvaSkuTaken(sku, "", live)) {
          setStatus("Такой артикул уже есть у другого украшения.");
          return;
        }
        if (sku) arvaNoteSku(sku);
        product = {
          id: productId,
          name, price, currency, category, status: state, stock, sku, ...fields,
          video: videoField, videoMuted: videoMutedSnapshot, image: images[0], images
        };
      }

      try {
        await arvaWriteProduct(product, { preserveStock });
      } catch (error) {
        if (isAuthError(error)) {
          failWrite(error);
        } else {
          setStatus(error && error.message === "catalog_offline"
            ? "Нет связи с базой. Сохранение сейчас небезопасно — обновите страницу."
            : "Не получилось записать украшение в базу. Попробуйте ещё раз.");
        }
        syncCatalog();
        return;
      }

      // IndexedDB чистим только после успешной записи в базу.
      if (!currentVideo) {
        try { await arvaPutVideo(productId, ""); } catch { /* старого ролика нет */ }
      }

      resetForm();
      syncCatalog();
      if (!id && !sku) {
        setStatus(`«${name}» добавлено. Для категории «${category}» нет префикса артикула — его можно вписать в словарь ARVA_SKU_PREFIX.`);
      } else {
        setStatus(id ? "Изменения сохранены. Они уже в магазине." : `«${name}» добавлено. Артикул ${sku}.`);
      }
      if (listWindow.current) listWindow.current.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setBusy(false);
    }
  }

  function cancelEdit() {
    if (busy) return;
    resetForm();
    setStatus("");
  }

  let list;
  if (!ready) {
    list = <p className="admin-empty">Загружаю украшения…</p>;
  } else if (!products.length) {
    list = <p className="admin-empty">Пока нет украшений. Добавьте первое — оно появится в магазине.</p>;
  } else {
    list = products.map((product) => {
      const id = String(product.id);
      const sku = String(product.sku || "").trim();
      const state = arvaProductStatus(product);
      const stock = arvaProductStockValue(product);
      const avail = state === "available" ? arvaStatusLabel(state) + " · " + stock + " шт." : arvaStatusLabel(state);
      const checked = selectedIds.has(id);
      return (
        <article className={"admin-card" + (checked ? " is-selected" : "")} key={id}>
          <label className="admin-card__check">
            <input
              type="checkbox"
              checked={checked}
              onChange={() => toggleSelected(id)}
              aria-label={`Выбрать «${product.name || "украшение"}»`}
            />
          </label>
          <img src={arvaProductImages(product)[0] || ""} alt="" />
          <div>
            <p className="admin-card__name">{product.name}</p>
            <p className="admin-card__meta">
              {`${sku ? sku + " · " : ""}${product.category} · ${avail} · ${arvaFormatPrice(product.price, product.currency)}`}
            </p>
            <div className="admin-card__actions">
              <button type="button" disabled={busy} onClick={() => startEdit(product.id)}>Изменить</button>
              <button type="button" disabled={busy} onClick={() => removeProduct(product.id)}>Удалить</button>
            </div>
          </div>
        </article>
      );
    });
  }

  const editing = Boolean(editingId);

  return (
    <div className="admin-shop">
      <section className="admin-window" aria-label="Добавить украшение" ref={formWindow}>
        <p className="admin-window__title">{editing ? "Изменить украшение" : "Новое украшение"}</p>
        <form className="admin-form" onSubmit={submit}>
          <label>
            Название
            <input type="text" name="name" required maxLength={160} placeholder="Чокер с гранатом" value={form.name} onChange={setField("name")} />
          </label>
          <label>
            Цена
            <input type="text" name="price" required inputMode="decimal" placeholder="11250" autoComplete="off" value={form.price} onChange={setField("price")} />
          </label>
          <label>
            Валюта
            <select name="currency" value={form.currency} onChange={setField("currency")}>
              <option value="KZT">Тенге</option>
              <option value="USD">Доллар</option>
              <option value="RUB">Рубли</option>
            </select>
          </label>
          <label>
            Категория
            <select name="category" value={form.category} onChange={setField("category")}>
              <option>Чокер</option>
              <option>Браслет</option>
              <option>Серьги</option>
              <option>Комплект</option>
              <option>Колье</option>
              <option>Анклет</option>
              <option>Другое</option>
            </select>
          </label>
          <div className="admin-form__row">
            <label>
              Статус
              <select name="status" value={form.status} onChange={setField("status")}>
                <option value="available">В наличии</option>
                <option value="sold">Продано</option>
                <option value="reserved">Бронь</option>
              </select>
            </label>
            <label>
              Количество
              <input type="number" name="stock" min={0} max={20} step={1} inputMode="numeric" value={form.stock} onChange={setField("stock")} />
            </label>
          </div>
          <p className="admin-photo-hint">Сколько штук можно купить, если статус «в наличии». Для единственной вещи — 1.</p>
          <label>
            Артикул
            <input type="text" name="sku" maxLength={20} placeholder="ЧК-003" autoComplete="off" value={form.sku} onChange={setField("sku")} />
          </label>
          <p className="admin-photo-hint">
            {form.sku.trim()
              ? "Артикул уже есть. При новом украшении, если поле пустое, подставится сам по категории."
              : "Если оставить пустым — подставится сам при сохранении (по категории: ЧК, БР, СР…). Можно вписать вручную."}
          </p>
          <label>
            Описание
            <AutoTextarea name="note" maxLength={800} placeholder="необязательно" value={form.note} onChange={setField("note")} />
          </label>
          <fieldset className="admin-specs">
            <legend>Характеристики</legend>
            <label>
              Материалы
              <AutoTextarea name="materials" maxLength={300} placeholder="натуральный тигровый глаз, пресноводный жемчуг, японский бисер" value={form.materials} onChange={setField("materials")} />
            </label>
            <label>
              Фурнитура
              <AutoTextarea name="fittings" maxLength={300} placeholder="карабин и подвеска-пчела из ювелирного сплава с золотистым покрытием" value={form.fittings} onChange={setField("fittings")} />
            </label>
            <label>
              Комплектация
              <AutoTextarea name="kit" maxLength={300} placeholder="чокер, 1 шт.; серьги, 1 пара" value={form.kit} onChange={setField("kit")} />
            </label>
            <label>
              Изготовление
              <input type="text" name="making" maxLength={120} value={form.making} onChange={setField("making")} />
            </label>
            <label>
              Дополнительно
              <AutoTextarea name="extra" maxLength={300} placeholder="необязательно" value={form.extra} onChange={setField("extra")} />
            </label>
            <label>
              Размер
              <input type="text" name="fit" maxLength={40} placeholder="18 см" value={form.fit} onChange={setField("fit")} />
            </label>
            <p className="admin-photo-hint">Размер появится в карточке товара. Ссылка «Определить размер» откроет подсказку.</p>
          </fieldset>
          <label>
            Фотографии
            <input type="file" name="photo" accept="image/*" multiple ref={photoInput} onChange={onPhotoChange} />
          </label>
          <p className="admin-photo-hint">Можно выбрать несколько снимков сразу. Если нужно ещё — выберите их ещё раз, они добавятся.</p>
          <div className="admin-previews">
            {photos.map((src, index) => (
              <div className="admin-preview" key={index + src.slice(-24)}>
                <img src={src} alt="" />
                <button type="button" onClick={() => removePhoto(index)}>Убрать</button>
              </div>
            ))}
          </div>
          <label>
            Видео
            <input type="file" name="video" accept="video/mp4,video/webm,video/quicktime" ref={videoInput} onChange={onVideoChange} />
          </label>
          <p className="admin-photo-hint">Необязательно. Одно короткое видео MP4, до 6 МБ. В карточке оно идёт после фото, переключается теми же стрелками.</p>
          <div className="admin-video">
            <VideoPreview
              video={video}
              muted={videoMuted}
              failed={videoFailed}
              onMuted={setVideoMuted}
              onRemove={(opts) => {
                videoRef.current = "";
                setVideo("");
                setVideoMuted(false);
                setVideoFailed(Boolean(opts && opts.failed));
              }}
            />
          </div>
          <div className="admin-form__actions">
            <button className="btn btn--primary" type="submit" disabled={busy}>
              {editing ? "Сохранить" : "Добавить украшение"}
            </button>
            <button className="btn btn--ghost" type="button" disabled={busy} onClick={cancelEdit}>Очистить</button>
          </div>
          <p className="admin-status">{status}</p>
        </form>
      </section>

      <section className="admin-window admin-window--list" aria-label="Список украшений" ref={listWindow}>
        <div className="admin-window__top">
          <p className="admin-window__title">В магазине</p>
          <p className="admin-pdf-count" aria-live="polite">Выбрано: {selectedCount}</p>
        </div>
        <div className="admin-pdf-bar" role="group" aria-label="Каталог PDF">
          <button type="button" className="btn btn--ghost" disabled={busy || pdfBusy || !products.length} onClick={selectAllProducts}>
            Выбрать все
          </button>
          <button type="button" className="btn btn--ghost" disabled={busy || pdfBusy || !products.length} onClick={selectInStockProducts}>
            Все в наличии
          </button>
          <button type="button" className="btn btn--ghost" disabled={busy || pdfBusy || selectedCount < 1} onClick={clearSelectedProducts}>
            Снять выбор
          </button>
          <button
            type="button"
            className="btn btn--primary"
            disabled={busy || pdfBusy || selectedCount < 1}
            onClick={openCatalogPdfModal}
          >
            {pdfBusy ? "Формирую PDF…" : "Скачать каталог PDF"}
          </button>
        </div>
        {pdfError ? <p className="admin-status admin-pdf-error">{pdfError}</p> : null}
        {pdfMissing ? (
          <div className="admin-pdf-missing" role="dialog" aria-label="Предупреждение о фото">
            <p className="admin-pdf-missing__text">
              {"Без фото: " + pdfMissing.names.join(", ")}
            </p>
            <div className="admin-pdf-missing__actions">
              <button
                type="button"
                className="btn btn--primary"
                disabled={pdfBusy}
                onClick={() => confirmCatalogPdf(pdfMissing.options, { forceMissingPhotos: true })}
              >
                Скачать всё равно
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                disabled={pdfBusy}
                onClick={() => setPdfMissing(null)}
              >
                Отмена
              </button>
            </div>
          </div>
        ) : null}
        <AdminCatalogPdfModal
          open={pdfModalOpen}
          selectedCount={selectedCount}
          busy={pdfBusy}
          onClose={() => {
            if (!pdfBusy) setPdfModalOpen(false);
          }}
          onConfirm={confirmCatalogPdf}
        />
        {skuPlan.length ? (
          <div className="admin-sku-plan">
            <p className="admin-sku-plan__title">Артикулы для уже добавленных украшений</p>
            <p className="admin-sku-plan__note">Пока не сохранены. Номер идёт по порядку в каждой категории, как украшения стоят в списке. Проверь и сохрани, только если всё верно.</p>
            <ul>
              {skuPlan.map((item) => (
                <li key={item.id}>
                  {item.sku
                    ? `${item.name} → ${item.sku}`
                    : `${item.name} → нет префикса для категории «${item.category}»`}
                </li>
              ))}
            </ul>
            {skuPlan.some((item) => item.sku) ? (
              <button className="btn btn--ghost" type="button" disabled={busy} onClick={applyProposedSkus}>Присвоить эти артикулы</button>
            ) : null}
          </div>
        ) : null}
        <div className="admin-list">{list}</div>
      </section>
    </div>
  );
}
