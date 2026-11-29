import { useEffect, useRef, useState } from "react";
import { useCatalog } from "../context/CatalogContext.jsx";
import { useCart } from "../context/CartContext.jsx";
import { useUi } from "../context/UiContext.jsx";
import {
  arvaBuyLabel,
  arvaCanBuy,
  arvaCategoryOf,
  arvaFormatPrice,
  arvaLoadVideo,
  arvaProductImages,
  arvaProductStatus,
  arvaProductStockValue,
  arvaProductTitle,
  arvaStatusLabel
} from "../lib/catalog.js";

function productSlides(product) {
  const slides = arvaProductImages(product).map((src) => ({ type: "image", src }));
  const clip = String((product && product.video) || "").trim();
  const muted = Boolean(product && product.videoMuted);
  if (clip.startsWith("idb:")) slides.push({ type: "video", src: "", idb: clip.slice(4), muted });
  else if (clip) slides.push({ type: "video", src: clip, muted });
  return slides;
}

function fitKindFromCategory(text) {
  const value = String(text || "").trim().toLowerCase();
  if (value.includes("браслет")) return "bracelet";
  if (value.includes("чокер")) return "choker";
  if (value.includes("анклет")) return "anklet";
  return "";
}

function sizeText(product) {
  const raw = String((product && (product.fit || product.size)) || "").trim();
  if (!raw) return "";
  if (/см|cm/i.test(raw)) return raw;
  if (/^[\d.,\s–\-—/+]+$/.test(raw)) return raw.replace(/\s+/g, " ").trim() + " см";
  return raw;
}

const SPEC_ROWS = [
  ["materials", "Материалы"],
  ["fittings", "Фурнитура"],
  ["kit", "Комплектация"],
  ["extra", "Дополнительно"]
];

export default function ProductView() {
  const { products, ready } = useCatalog();
  const { isSaved, toggleSaved, addToCart } = useCart();
  const { productId, closeProduct, openFit } = useUi();

  const product = productId
    ? products.find((item) => String(item.id) === String(productId))
    : null;
  const open = Boolean(product);
  const mediaKey = product
    ? [
        product.id,
        arvaProductImages(product).join("|"),
        String(product.video || ""),
        product.videoMuted ? "1" : "0"
      ].join("::")
    : "";

  const [slides, setSlides] = useState([]);
  const [index, setIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [origin, setOrigin] = useState("");
  const [shareLabel, setShareLabel] = useState("Поделиться");
  const [fine] = useState(
    () => typeof window !== "undefined" && Boolean(window.matchMedia) && window.matchMedia("(hover: hover) and (pointer: fine)").matches
  );
  const photoRef = useRef(null);
  const videoRef = useRef(null);
  const lastProductId = useRef("");
  const productsRef = useRef(products);
  productsRef.current = products;

  // Если украшение исчезло из каталога — закрываем карточку (только после готовности).
  useEffect(() => {
    if (!ready || !productId || product) return;
    closeProduct();
  }, [ready, productId, product, closeProduct]);

  // Слайды только при смене id/медиа — обычный refresh каталога не сбрасывает зум и видео.
  useEffect(() => {
    if (!productId || !mediaKey) {
      lastProductId.current = "";
      setSlides([]);
      setIndex(0);
      setZoomed(false);
      setOrigin("");
      return undefined;
    }
    const current = productsRef.current.find((item) => String(item.id) === String(productId));
    if (!current) {
      lastProductId.current = "";
      setSlides([]);
      setIndex(0);
      setZoomed(false);
      setOrigin("");
      return undefined;
    }
    const switched = lastProductId.current !== current.id;
    lastProductId.current = current.id;
    const list = productSlides(current);
    setSlides(list);
    setIndex((value) => (switched ? 0 : Math.min(value, Math.max(0, list.length - 1))));
    setZoomed(false);
    setOrigin("");
    let cancelled = false;
    const clip = list.find((slide) => slide.idb);
    if (clip) {
      arvaLoadVideo(clip.idb)
        .then((src) => {
          if (cancelled) return;
          if (!src) {
            console.error("[ARVA] Не удалось открыть видео: пустой ответ");
            setSlides((value) =>
              value.map((slide) => (slide.idb === clip.idb ? { ...slide, error: true } : slide))
            );
            return;
          }
          setSlides((value) => value.map((slide) => (slide.idb === clip.idb ? { ...slide, src } : slide)));
        })
        .catch((error) => {
          console.error("[ARVA] Не удалось открыть видео", error);
          if (cancelled) return;
          setSlides((value) =>
            value.map((slide) => (slide.idb === clip.idb ? { ...slide, error: true } : slide))
          );
        });
    }
    return () => {
      cancelled = true;
    };
  }, [productId, mediaKey]);

  const slide = slides[index] || { type: "image", src: "" };
  const isVideo = slide.type === "video";
  const many = slides.length > 1;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (isVideo) {
      if (slide.src && video.getAttribute("src") !== slide.src) video.src = slide.src;
      video.muted = Boolean(slide.muted);
      video.volume = slide.muted ? 0 : 1;
    } else {
      video.pause();
      video.removeAttribute("src");
    }
  }, [isVideo, slide.src, slide.muted, productId]);

  useEffect(() => {
    setZoomed(false);
  }, [index]);

  const placeZoom = (event) => {
    const box = photoRef.current && photoRef.current.getBoundingClientRect();
    if (!box || !box.width || !box.height) return;
    const x = ((event.clientX - box.left) / box.width) * 100;
    const y = ((event.clientY - box.top) / box.height) * 100;
    setOrigin(x + "% " + y + "%");
  };

  const onPhotoClick = (event) => {
    if (!fine) return;
    if (event.target.closest(".shop-card__nav") || event.target.closest("video")) return;
    if (isVideo) return;
    placeZoom(event);
    setZoomed((value) => !value);
  };

  const onPhotoMove = (event) => {
    if (!fine || !zoomed) return;
    placeZoom(event);
  };

  const step = (delta) => {
    if (slides.length < 2) return;
    setIndex((current) => (current + delta + slides.length) % slides.length);
  };

  const onShare = () => {
    if (!product) return;
    const url = window.location.href.split("#")[0] + "#shop";
    const payload = { title: (product.name || "ARVA") + " — ARVA", text: product.name || "ARVA", url };
    const done = () => {
      setShareLabel("Ссылка скопирована");
      window.setTimeout(() => setShareLabel("Поделиться"), 1600);
    };
    const fail = () => {
      setShareLabel("Не удалось поделиться");
      window.setTimeout(() => setShareLabel("Поделиться"), 1600);
    };
    if (navigator.share) {
      navigator.share(payload).then(done).catch((error) => {
        if (error && error.name === "AbortError") return;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(done).catch(fail);
          return;
        }
        fail();
      });
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done).catch(fail);
      return;
    }
    fail();
  };

  const toggleZoom = (event) => {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    if (!fine || isVideo) return;
    if (event) placeZoom(event);
    setZoomed((value) => !value);
  };

  const category = product ? String(arvaCategoryOf(product) || "").trim() : "";
  const sku = product ? String(product.sku || "").trim() : "";
  const status = product ? arvaProductStatus(product) : "available";
  const gone = status === "sold" || status === "reserved";
  // Подпись уже «Наличие» — без повтора «В наличии», только количество или статус.
  const statusText =
    status === "available" && product
      ? arvaProductStockValue(product) + " шт."
      : arvaStatusLabel(status);
  const size = sizeText(product);
  const description = product ? String(product.description || product.note || "").trim() : "";
  const making = product ? String(product.making || "").trim() : "";
  const can = product ? arvaCanBuy(product) : false;
  const buyReady = ready && Boolean(product);
  const saved = product ? isSaved(product.id) : false;

  return (
    <div className="product-view" hidden={!open}>
      <button className="product-view__backdrop" type="button" aria-label="Закрыть украшение" onClick={closeProduct}></button>
      <div className="product-view__panel" role="dialog" aria-modal="true" aria-label="Украшение">
        <button className="product-view__close" type="button" aria-label="Закрыть" onClick={closeProduct}>×</button>
        <figure
          className={"product-view__photo" + (zoomed ? " is-zoomed" : "")}
          ref={photoRef}
          onClick={onPhotoClick}
          onMouseMove={onPhotoMove}
        >
          <img
            src={!isVideo && slide.src ? slide.src : undefined}
            alt={product ? product.name || "Украшение ARVA" : ""}
            hidden={isVideo}
            style={origin ? { transformOrigin: origin } : undefined}
            onTransitionEnd={(event) => {
              if (event.propertyName === "transform" && !zoomed) setOrigin("");
            }}
          />
          <video
            ref={videoRef}
            playsInline
            controls
            hidden={!isVideo || Boolean(slide.error)}
            onError={(event) => {
              console.error("[ARVA] Не удалось открыть видео", event);
              setSlides((value) =>
                value.map((item, i) => (i === index ? { ...item, error: true } : item))
              );
            }}
            onVolumeChange={(event) => {
              const video = event.currentTarget;
              if (!isVideo || !slide.muted) return;
              if (!video.muted || video.volume !== 0) {
                video.muted = true;
                video.volume = 0;
              }
            }}
          ></video>
          {isVideo && slide.error ? (
            <p className="product-view__video-fail" role="status">Видео не открылось</p>
          ) : null}
          <button
            className="shop-card__nav shop-card__nav--prev"
            type="button"
            aria-label="Предыдущее фото"
            hidden={!many}
            onClick={() => step(-1)}
          >
            ‹
          </button>
          <button
            className="shop-card__nav shop-card__nav--next"
            type="button"
            aria-label="Следующее фото"
            hidden={!many}
            onClick={() => step(1)}
          >
            ›
          </button>
          <button
            className="product-view__zoom"
            type="button"
            aria-label={zoomed ? "Уменьшить фото" : "Увеличить фото"}
            hidden={isVideo || !fine}
            onClick={toggleZoom}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="5.4" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <path d="M14.6 14.6L19 19" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              <path className="product-view__zoom-plus" d="M10.5 8.1v4.8M8.1 10.5h4.8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              <path className="product-view__zoom-minus" d="M8.1 10.5h4.8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </figure>
        <div className="product-view__info">
          <p className="product-view__category" hidden={!category}>{category}</p>
          <p className="product-view__kicker" hidden={!sku}>{sku ? "Арт. " + sku : ""}</p>
          <h2 className="product-view__name">{product ? arvaProductTitle(product) : ""}</h2>
          <p className="product-view__price">{product ? arvaFormatPrice(product.price, product.currency) : ""}</p>
          <div className="product-view__facts">
            <div className="product-view__fact">
              <p className="product-view__label">Размер</p>
              <p className="product-view__fact-value" hidden={!size}>{size}</p>
              <button
                className="product-view__size-help"
                type="button"
                onClick={() => openFit(fitKindFromCategory(category))}
              >
                Определить размер
              </button>
            </div>
            <div className="product-view__fact">
              <p className="product-view__label">Наличие</p>
              <p className={"product-view__fact-value" + (gone ? " is-gone" : "")}>{statusText}</p>
            </div>
          </div>
          <div className="product-view__desc" hidden={!description}>
            <p className="product-view__desc-text">{description}</p>
          </div>
          <dl className="product-specs">
            {SPEC_ROWS.map(([key, label]) => {
              const value = product ? String(product[key] || "").trim() : "";
              return (
                <div key={key} hidden={!value}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              );
            })}
          </dl>
          <p className="product-view__making" hidden={!making}>{making}</p>
          <div className="product-view__actions">
            <button
              className="btn btn--primary product-view__buy"
              type="button"
              disabled={!buyReady || !can}
              onClick={() => product && addToCart(product.id)}
            >
              {!buyReady
                ? "Загрузка…"
                : can
                  ? "Добавить в корзину"
                  : product
                    ? arvaBuyLabel(product)
                    : "Продано"}
            </button>
            <button
              className={"product-view__icon" + (saved ? " is-saved" : "")}
              type="button"
              aria-label={saved ? "Удалить из сохранённых" : "Сохранить"}
              aria-pressed={saved ? "true" : "false"}
              onClick={() => product && toggleSaved(product.id)}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 19.2s-6.4-3.9-6.4-8.1a3.55 3.55 0 0 1 6.4-2.1 3.55 3.55 0 0 1 6.4 2.1c0 4.2-6.4 8.1-6.4 8.1z" />
              </svg>
            </button>
            <button
              className="product-view__icon"
              type="button"
              aria-label={shareLabel}
              title={shareLabel}
              onClick={onShare}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M7 17 17 7M9 7h8v8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
          {shareLabel !== "Поделиться" ? (
            <p className="product-view__share-note" role="status">{shareLabel}</p>
          ) : null}
          <div className="product-view__ship">
            <div className="product-view__ship-row">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M3 7h11v10H3V7Zm11 3h4.2L21 13.2V17h-7V10Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                <circle cx="7" cy="18.2" r="1.4" stroke="currentColor" strokeWidth="1.5" />
                <circle cx="17" cy="18.2" r="1.4" stroke="currentColor" strokeWidth="1.5" />
              </svg>
              <div>
                <p className="product-view__ship-title">Доставка</p>
                <p>По Казахстану. Сроки и стоимость уточняются при оформлении заказа.</p>
              </div>
            </div>
            <div className="product-view__ship-row">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="3.5" y="6" width="17" height="12" rx="2" stroke="currentColor" strokeWidth="1.5" />
                <path d="M3.5 10h17" stroke="currentColor" strokeWidth="1.5" />
              </svg>
              <div>
                <p className="product-view__ship-title">Оплата</p>
                <p>Способы оплаты уточняются при оформлении заказа.</p>
              </div>
            </div>
          </div>
          <p className="product-view__brand">ARVA · украшения с характером</p>
        </div>
      </div>
    </div>
  );
}
