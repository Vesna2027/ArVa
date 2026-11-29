import { useCatalog } from "../context/CatalogContext.jsx";
import { useCart } from "../context/CartContext.jsx";
import { useUi } from "../context/UiContext.jsx";
import { arvaFormatPrice, arvaProductImages } from "../lib/catalog.js";

export default function CartDrawer() {
  const { products, ready, fromServer, cachedAt } = useCatalog();
  const { snapshot, changeQty } = useCart();
  const { isOpen, closeCart, openCheckout } = useUi();

  const lines = snapshot.cart
    .map((item) => ({
      item,
      product: products.find((entry) => String(entry.id) === String(item.id))
    }))
    .filter((line) => line.product);

  const hasCart = snapshot.cart.length > 0;
  const canCheckout = Boolean(fromServer && snapshot.items.length);
  const waitingCatalog = hasCart && !canCheckout;
  const cacheLabel = (() => {
    if (!cachedAt) return "";
    const date = new Date(cachedAt);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleString("ru-RU", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit"
    });
  })();
  const waitingText = !ready
    ? "Каталог ещё загружается — оформление будет доступно через секунду."
    : !fromServer
      ? cacheLabel
        ? `Нет связи с сервером (данные от ${cacheLabel}). Оформление недоступно — обновите страницу позже.`
        : "Нет связи с сервером. Оформление недоступно — обновите страницу или зайдите чуть позже."
      : products.length === 0
        ? "Каталог временно пуст. Оформление недоступно — обновите страницу чуть позже."
        : "Каталог обновляется — оформление будет доступно через секунду.";
  const totalLabel = snapshot.totalText || (waitingCatalog ? "…" : arvaFormatPrice(0, "KZT"));

  return (
    <div className="cart" hidden={!isOpen("cart")}>
      <button className="cart__backdrop" type="button" aria-label="Закрыть корзину" onClick={closeCart}></button>
      <aside className="cart__panel" aria-label="Корзина">
        <div className="cart__head">
          <h2>Корзина</h2>
          <button type="button" aria-label="Закрыть" onClick={closeCart}>×</button>
        </div>
        <p className="cart__empty" hidden={hasCart}>Пока пусто. Украшения ждут в магазине.</p>
        <ul className="cart__list">
          {lines.map(({ item, product }) => {
            const sku = String(product.sku || "").trim();
            const details = [sku ? "Арт. " + sku : "", product.fit || product.size || ""].filter(Boolean);
            return (
              <li className="cart-line" key={product.id}>
                <img src={arvaProductImages(product)[0] || undefined} alt="" />
                <div>
                  <p className="cart-line__name">{product.name}</p>
                  <p className="cart-line__size" hidden={details.length === 0}>{details.join(" · ")}</p>
                  <p className="cart-line__price">{arvaFormatPrice(product.price, product.currency)}</p>
                  <div className="cart-line__qty">
                    <button type="button" aria-label="Меньше" onClick={() => changeQty(product.id, -1)}>−</button>
                    <span>{item.qty}</span>
                    <button type="button" aria-label="Больше" onClick={() => changeQty(product.id, 1)}>+</button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <div className="cart__order" hidden={!hasCart}>
          <p className="cart__total">Итого <span>{totalLabel}</span></p>
          {waitingCatalog ? (
            <p className="cart__empty" style={{ display: "block", margin: "0 0 0.75rem" }}>
              {waitingText}
            </p>
          ) : null}
          <button
            className="btn btn--primary"
            type="button"
            disabled={!canCheckout}
            onClick={() => {
              if (canCheckout) openCheckout();
            }}
          >
            Оформить заказ
          </button>
        </div>
      </aside>
    </div>
  );
}
