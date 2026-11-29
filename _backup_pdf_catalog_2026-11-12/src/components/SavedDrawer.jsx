import { useCatalog } from "../context/CatalogContext.jsx";
import { useCart } from "../context/CartContext.jsx";
import { useUi } from "../context/UiContext.jsx";
import { arvaFormatPrice, arvaProductImages } from "../lib/catalog.js";

export default function SavedDrawer() {
  const { products, ready } = useCatalog();
  const { saved, toggleSaved } = useCart();
  const { isOpen, closeSaved, openProduct } = useUi();

  const lines = saved
    .map((id) => products.find((entry) => String(entry.id) === String(id)))
    .filter(Boolean);
  const empty = saved.length === 0;
  const waiting = !empty && lines.length === 0 && !ready;
  const unresolved = !empty && lines.length === 0 && ready;

  return (
    <div className="cart" hidden={!isOpen("saved")}>
      <button className="cart__backdrop" type="button" aria-label="Закрыть сохранённые" onClick={closeSaved}></button>
      <aside className="cart__panel" aria-label="Сохранённые">
        <div className="cart__head">
          <h2>Сохранённые</h2>
          <button type="button" aria-label="Закрыть" onClick={closeSaved}>×</button>
        </div>
        <p className="cart__empty" hidden={!empty}>Пока ничего не сохранено.</p>
        {waiting ? <p className="cart__empty" style={{ display: "block" }}>Загружаю украшения…</p> : null}
        {unresolved ? (
          <p className="cart__empty" style={{ display: "block" }}>
            Сейчас не удалось показать сохранённые украшения. Обновите страницу чуть позже.
          </p>
        ) : null}
        <ul className="cart__list">
          {lines.map((product) => {
            const size = product.fit || product.size || "";
            return (
              <li className="cart-line" key={product.id}>
                <img src={arvaProductImages(product)[0] || undefined} alt="" />
                <div>
                  <p className="cart-line__name">{product.name}</p>
                  <p className="cart-line__size" hidden={!size}>{size}</p>
                  <p className="cart-line__price">{arvaFormatPrice(product.price, product.currency)}</p>
                  <div className="saved-line__actions">
                    <button className="btn btn--primary" type="button" onClick={() => openProduct(product.id)}>Смотреть</button>
                    <button type="button" data-remove onClick={() => toggleSaved(product.id)}>Убрать</button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </aside>
    </div>
  );
}
