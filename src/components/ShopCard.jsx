import { arvaCategoryOf, arvaFormatPrice, arvaProductImages, arvaProductStatus } from "../lib/catalog.js";

function cardStatus(product) {
  const status = arvaProductStatus(product);
  if (status === "sold") return { sold: true, label: "Нет в наличии" };
  if (status === "reserved") return { sold: true, label: "Бронь" };
  return { sold: false, label: "В наличии" };
}

export default function ShopCard({ product, saved, onToggleSave, onOpen }) {
  const images = arvaProductImages(product);
  const availability = cardStatus(product);
  const category = String(arvaCategoryOf(product) || "").trim();

  const open = () => onOpen(product.id);

  return (
    <article className="shop-card">
      <div className="shop-card__inner">
        <figure className="shop-card__photo" onClick={open}>
          <img src={images[0] || undefined} alt={product.name || "Украшение ARVA"} />
          <button
            className={"shop-card__save" + (saved ? " is-saved" : "")}
            type="button"
            aria-pressed={saved ? "true" : "false"}
            aria-label={saved ? "Удалить из сохранённых" : "Сохранить"}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onToggleSave(product.id);
            }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M12 19.2s-6.4-3.9-6.4-8.1a3.55 3.55 0 0 1 6.4-2.1 3.55 3.55 0 0 1 6.4 2.1c0 4.2-6.4 8.1-6.4 8.1z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
            </svg>
          </button>
        </figure>
        <div className="shop-card__body">
          <p className={"shop-card__status" + (availability.sold ? " is-sold" : "")}>
            <span className="shop-card__status-dot" aria-hidden="true"></span>
            <span className="shop-card__status-text">{availability.label}</span>
          </p>
          <p className="shop-card__category" hidden={!category}>{category}</p>
          <h3 className="shop-card__name" onClick={open}>{product.name || ""}</h3>
          <p className="shop-card__price">{arvaFormatPrice(product.price, product.currency)}</p>
        </div>
      </div>
    </article>
  );
}
