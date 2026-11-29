import { useEffect, useMemo, useRef, useState } from "react";
import { useCatalog } from "../context/CatalogContext.jsx";
import { useCart } from "../context/CartContext.jsx";
import { useUi } from "../context/UiContext.jsx";
import ShopCard from "./ShopCard.jsx";

const SHOP_GROUPS = [
  { title: "Чокеры", keys: ["чокер", "чокеры"] },
  { title: "Браслеты", keys: ["браслет", "браслеты"] },
  { title: "Серьги", keys: ["серьги", "серьга"] },
  { title: "Комплекты", keys: ["комплект", "комплекты"] },
  { title: "Колье", keys: ["колье"] },
  { title: "Анклеты", keys: ["анклет", "анклеты"] }
];

const SHOP_PAGE = 8;

function plain(value) {
  return String(value || "").toLowerCase().replace(/ё/g, "е").replace(/[«»"'`]/g, " ").replace(/\s+/g, " ").trim();
}

export default function ShopSection() {
  const { products, ready, fromServer, cachedAt, refreshCatalog, arvaCategoryOf, arvaCanBuy } = useCatalog();
  const [retrying, setRetrying] = useState(false);
  const { isSaved, toggleSaved } = useCart();
  const { openProduct } = useUi();

  const [group, setGroup] = useState("");
  const [shown, setShown] = useState(SHOP_PAGE);
  const [query, setQuery] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);
  const gridRef = useRef(null);

  const inGroup = (title) => {
    const found = SHOP_GROUPS.find((item) => item.title === title);
    if (!found) return [];
    return products.filter((product) => found.keys.includes(String(arvaCategoryOf(product) || "").trim().toLowerCase()));
  };

  const hasNecklaces = useMemo(
    () => {
      const found = SHOP_GROUPS.find((item) => item.title === "Колье");
      return products.some((product) => found.keys.includes(String(arvaCategoryOf(product) || "").trim().toLowerCase()));
    },
    [products, arvaCategoryOf]
  );

  const activeGroup = group === "Колье" && !hasNecklaces ? "" : group;

  const list = useMemo(() => {
    let items = activeGroup ? inGroup(activeGroup) : products;
    if (inStockOnly) items = items.filter((product) => arvaCanBuy(product));
    const text = plain(query);
    if (!text) return items;
    const words = text.split(" ").filter(Boolean);
    return items.filter((product) => {
      const hay = plain(
        [
          product.name,
          arvaCategoryOf(product),
          product.sku,
          product.materials,
          product.fittings,
          product.kit,
          product.note,
          product.extra
        ].join(" ")
      );
      return words.every((word) => hay.includes(word));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, activeGroup, inStockOnly, query]);

  const visible = list.slice(0, shown);
  const visibleKey = visible.map((product) => product.id).join("|");

  // Все карточки получают размер фото первой — как в старой витрине.
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || !ready) return undefined;
    let cancelled = false;
    let cleanup = () => {};

    const measure = () => {
      grid.classList.remove("is-uniform");
      grid.style.removeProperty("--shop-photo-w");
      grid.style.removeProperty("--shop-photo-h");
      const firstPhoto = grid.querySelector(".shop-card__photo");
      const firstImg = firstPhoto && firstPhoto.querySelector("img");
      if (!firstPhoto || !firstImg) return;
      const apply = () => {
        if (cancelled) return;
        const box = firstPhoto.getBoundingClientRect();
        if (box.width < 1 || box.height < 1) return;
        grid.style.setProperty("--shop-photo-w", Math.round(box.width) + "px");
        grid.style.setProperty("--shop-photo-h", Math.round(box.height) + "px");
        grid.classList.add("is-uniform");
      };
      if (firstImg.complete && firstImg.naturalWidth) {
        window.requestAnimationFrame(apply);
        return;
      }
      const onLoad = () => window.requestAnimationFrame(apply);
      firstImg.addEventListener("load", onLoad, { once: true });
      cleanup = () => firstImg.removeEventListener("load", onLoad);
    };

    measure();
    const onResize = () => {
      cleanup();
      measure();
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelled = true;
      cleanup();
      window.removeEventListener("resize", onResize);
    };
  }, [ready, visibleKey]);

  // Ссылки на #shop возвращают витрину к началу.
  useEffect(() => {
    const onClick = (event) => {
      const link = event.target instanceof Element ? event.target.closest('a[href="#shop"]') : null;
      if (!link) return;
      setGroup("");
      setShown(SHOP_PAGE);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  const pickGroup = (title) => {
    setGroup(title || "");
    setShown(SHOP_PAGE);
  };

  const offlineMode = ready && !fromServer;
  const offlineEmpty = offlineMode && list.length === 0 && !(query.trim() || inStockOnly);
  let emptyText = "";
  if (ready && list.length === 0) {
    if (offlineEmpty) {
      emptyText = "Нет связи с сервером. Сохранённых украшений пока нет — зайдите чуть позже.";
    } else {
      emptyText =
        query.trim() || inStockOnly
          ? "Такого сейчас нет. Посмотрите другую категорию или напишите мне — подскажу."
          : "Пока здесь пусто. Новые украшения появятся совсем скоро.";
    }
  }

  const offlineBannerDate = (() => {
    if (!cachedAt) return "";
    const date = new Date(cachedAt);
    if (Number.isNaN(date.getTime())) return cachedAt;
    return date.toLocaleString("ru-RU", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  })();

  async function retryCatalog() {
    if (retrying) return;
    setRetrying(true);
    try {
      await refreshCatalog();
    } finally {
      setRetrying(false);
    }
  }

  return (
    <section className="section shop" id="shop">
      <div className="section__inner">
        <p className="eyebrow">Магазин</p>
        <h2 className="section__title">
          <span className="shop-title__word">Коллекция</span> <span className="shop-title__brand">ARVA</span>
        </h2>
        <p className="section__lead">Украшения, в которых можно узнать себя</p>
        {offlineMode ? (
          <div className="shop-offline" role="status">
            <p className="shop-offline__text">
              {offlineBannerDate
                ? `Нет связи с сервером. Показаны сохранённые данные от ${offlineBannerDate}. Цены и наличие могут быть неактуальны.`
                : "Нет связи с сервером. Показаны сохранённые данные. Цены и наличие могут быть неактуальны."}
            </p>
            <button className="btn btn--ghost" type="button" disabled={retrying} onClick={retryCatalog}>
              {retrying ? "Пробую…" : "Обновить"}
            </button>
          </div>
        ) : null}
        <button className="shop-back" type="button" hidden onClick={() => pickGroup("")}>Все разделы</button>
        <div className="shop-tools">
          <label className="shop-search">
            <input
              type="search"
              placeholder="Название, камень, артикул…"
              aria-label="Поиск украшений"
              autoComplete="off"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setShown(SHOP_PAGE);
              }}
            />
          </label>
          <label className="shop-stock">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(event) => {
                setInStockOnly(event.target.checked);
                setShown(SHOP_PAGE);
              }}
            />
            <span>Только в наличии</span>
          </label>
        </div>
        <div className="shop-groups" aria-label="Категории магазина">
          <button
            type="button"
            className={!activeGroup ? "is-active" : undefined}
            aria-pressed={!activeGroup ? "true" : "false"}
            onClick={() => pickGroup("")}
          >
            Все
          </button>
          {SHOP_GROUPS.map((item) => {
            const active = item.title === activeGroup;
            return (
              <button
                type="button"
                key={item.title}
                className={active ? "is-active" : undefined}
                aria-pressed={active ? "true" : "false"}
                hidden={item.title === "Колье" && !hasNecklaces}
                onClick={() => pickGroup(item.title)}
              >
                {item.title}
              </button>
            );
          })}
        </div>
        <p className="shop-empty" hidden={ready || Boolean(emptyText)}>Загружаю украшения…</p>
        <p className="shop-empty" hidden={!emptyText}>{emptyText}</p>
        {offlineEmpty ? (
          <p style={{ marginTop: "0.75rem" }}>
            <button className="btn btn--ghost" type="button" disabled={retrying} onClick={retryCatalog}>
              {retrying ? "Пробую…" : "Попробовать снова"}
            </button>
          </p>
        ) : null}
        <div className="shop-grid" ref={gridRef} hidden={!ready}>
          {visible.map((product) => (
            <ShopCard
              key={product.id}
              product={product}
              saved={isSaved(product.id)}
              onToggleSave={toggleSaved}
              onOpen={openProduct}
            />
          ))}
        </div>
        <button
          className="shop-more"
          type="button"
          hidden={!ready || list.length <= shown}
          onClick={() => setShown((count) => count + SHOP_PAGE)}
        >
          Показать ещё
        </button>
      </div>
    </section>
  );
}
