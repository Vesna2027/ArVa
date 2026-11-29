import useHeaderScroll from "../hooks/useHeaderScroll.js";
import { useCart } from "../context/CartContext.jsx";
import { useUi } from "../context/UiContext.jsx";

export default function SiteHeader() {
  const scrolled = useHeaderScroll();
  const { cartCount, savedCount } = useCart();
  const { isOpen, toggle, openFit, openContact } = useUi();

  const onFit = (event) => {
    event.preventDefault();
    openFit();
  };

  const onContact = (event) => {
    event.preventDefault();
    openContact();
  };

  return (
    <header className={"site-header" + (scrolled ? " is-scrolled" : "")}>
      <a className="logo" href="#top">ARVA</a>
      <nav className="nav" aria-label="Основная навигация">
        <a href="#about">О бренде</a>
        <a href="#shop">Магазин</a>
        <button type="button" onClick={onFit}>Полезные советы</button>
        <a href="#contact" onClick={onContact}>Связаться</a>
      </nav>
      <div className="header-tools">
        <button className="header-fit" type="button" onClick={onFit}>Полезные советы</button>
        <button
          className="header-cart"
          type="button"
          aria-label="Сохранённые"
          aria-expanded={isOpen("saved")}
          onClick={() => toggle("saved")}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M12 19.2s-6.4-3.9-6.4-8.1a3.55 3.55 0 0 1 6.4-2.1 3.55 3.55 0 0 1 6.4 2.1c0 4.2-6.4 8.1-6.4 8.1z" stroke="#79523D" strokeWidth="2.5" strokeLinejoin="round" />
          </svg>
          <span className="header-cart__count" hidden={savedCount === 0}>{savedCount}</span>
        </button>
        <button
          className="header-cart"
          type="button"
          aria-label="Корзина"
          aria-expanded={isOpen("cart")}
          onClick={() => toggle("cart")}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M3.75 5.25h2.05l1.55 10.15a1.2 1.2 0 0 0 1.18.98h9.15" stroke="#79523D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M7.9 8.15h12.35l-1.55 6.15H8.85" stroke="#79523D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="10.15" cy="19.15" r="1.15" stroke="#79523D" strokeWidth="2.5" />
            <circle cx="16.55" cy="19.15" r="1.15" stroke="#79523D" strokeWidth="2.5" />
          </svg>
          <span className="header-cart__count" hidden={cartCount === 0}>{cartCount}</span>
        </button>
      </div>
    </header>
  );
}
