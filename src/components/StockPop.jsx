import { useEffect, useRef } from "react";
import { useUi } from "../context/UiContext.jsx";
import { arvaProductStock, arvaStockTitle } from "../lib/catalog.js";

export default function StockPop() {
  const { isOpen, stockProduct, closeStock, openContact } = useUi();
  const open = isOpen("stock");
  const yesRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const timer = window.setTimeout(() => {
      if (yesRef.current) yesRef.current.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [open]);

  const title = stockProduct ? arvaStockTitle(arvaProductStock(stockProduct)) : "В наличии в одном экземпляре.";

  const onYes = () => {
    const product = stockProduct;
    const name = product && product.name ? "«" + product.name + "»" : "это украшение";
    openContact({
      title: "Возможен ли повтор",
      lead: "Напишите мне — скажу, смогу ли собрать " + name + " ещё раз."
    });
  };

  return (
    <div className="stock-pop" hidden={!open}>
      <button className="stock-pop__backdrop" type="button" aria-label="Закрыть" onClick={closeStock}></button>
      <div className="stock-pop__panel" role="dialog" aria-modal="true" aria-labelledby="stock-pop-title">
        <button className="stock-pop__close" type="button" aria-label="Закрыть" onClick={closeStock}>×</button>
        <p className="eyebrow">Наличие</p>
        <h2 id="stock-pop-title">{title}</h2>
        <p className="stock-pop__lead">Хотите узнать, возможен ли повтор?</p>
        <div className="stock-pop__actions">
          <button className="btn btn--primary" type="button" ref={yesRef} onClick={onYes}>Да</button>
          <button className="btn btn--ghost" type="button" onClick={closeStock}>Нет</button>
        </div>
      </div>
    </div>
  );
}
