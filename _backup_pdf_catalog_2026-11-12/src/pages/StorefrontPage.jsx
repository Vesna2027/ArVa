import { useEffect } from "react";
import useReveal from "../hooks/useReveal.js";
import { useUi } from "../context/UiContext.jsx";
import SiteHeader from "../components/SiteHeader.jsx";
import Hero from "../components/Hero.jsx";
import About from "../components/About.jsx";
import Gallery from "../components/Gallery.jsx";
import Process from "../components/Process.jsx";
import Belief from "../components/Belief.jsx";
import ShopSection from "../components/ShopSection.jsx";
import ProductView from "../components/ProductView.jsx";
import Contact from "../components/Contact.jsx";
import SiteFooter from "../components/SiteFooter.jsx";
import SavedDrawer from "../components/SavedDrawer.jsx";
import CartDrawer from "../components/CartDrawer.jsx";
import ChatWidget from "../components/ChatWidget.jsx";
import FitPop from "../components/FitPop.jsx";
import ContactPop from "../components/ContactPop.jsx";
import StockPop from "../components/StockPop.jsx";
import CheckoutModal from "../components/CheckoutModal.jsx";

// Hash читаем один раз на загрузку модуля — StrictMode в dev дважды монтирует страницу
// и иначе успевает очистить location.hash до второго открытия оверлея.
let entryHash = typeof window !== "undefined" ? window.location.hash : "";

export default function StorefrontPage() {
  const { openContact, openFit, closeAll } = useUi();

  useReveal();

  useEffect(() => {
    const hash = entryHash;
    if (hash === "#contact") {
      openContact();
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    } else if (hash === "#fit" || hash === "#size") {
      openFit();
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    } else if (hash === "#shop") {
      window.requestAnimationFrame(() => {
        const shop = document.getElementById("shop");
        if (shop) shop.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
    // После пары remount в StrictMode hash больше не нужен.
    const clear = window.setTimeout(() => {
      entryHash = "";
    }, 120);
    return () => {
      window.clearTimeout(clear);
      closeAll();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <SiteHeader />
      <main id="top">
        <Hero />
        <About />
        <Gallery />
        <ShopSection />
        <ProductView />
        <Process />
        <Belief />
        <Contact />
      </main>
      <SiteFooter />
      <SavedDrawer />
      <CartDrawer />
      <ChatWidget />
      <FitPop />
      <ContactPop />
      <StockPop />
      <CheckoutModal />
    </>
  );
}
