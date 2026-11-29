import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  ARVA_CART_KEY,
  ARVA_SAVED_KEY,
  arvaCanBuy,
  arvaFormatPrice,
  arvaProductStock,
  arvaReadCart,
  arvaReadSaved,
  arvaWriteCart,
  arvaWriteSaved
} from "../lib/catalog.js";
import { useCatalog } from "./CatalogContext.jsx";
import { useUi } from "./UiContext.jsx";

const CartContext = createContext(null);

function sameId(a, b) {
  return String(a) === String(b);
}

function findProduct(products, id) {
  return products.find((entry) => sameId(entry.id, id));
}

function pruneCart(cart, products) {
  return cart
    .filter((item) => {
      const product = findProduct(products, item.id);
      return product && arvaCanBuy(product);
    })
    .map((item) => {
      const product = findProduct(products, item.id);
      const stock = arvaProductStock(product);
      return { ...item, qty: Math.min(stock, 20, Math.max(1, Number(item.qty) || 1)) };
    });
}

function cartQty(cart) {
  return cart.reduce((sum, item) => sum + Math.max(1, Number(item.qty) || 1), 0);
}

function buildSnapshot(cartRaw, products, ready, fromServer) {
  // Prune и checkout-items — только когда каталог с сервера и не пустой.
  // Пустой ответ не должен обнулять отображение корзины.
  const canPrune = ready && fromServer && products.length > 0;
  const cart = canPrune ? pruneCart(cartRaw, products) : cartRaw;
  const items = [];
  const totals = {};
  cart.forEach((item) => {
    const product = findProduct(products, item.id);
    if (!product) return;
    const qty = Math.max(1, Number(item.qty) || 1);
    const price = Number(product.price);
    if (!Number.isFinite(price) || price <= 0) return;
    const currency = product.currency || "KZT";
    totals[currency] = (totals[currency] || 0) + price * qty;
    if (canPrune) {
      items.push({
        id: product.id,
        name: product.name,
        category: String(product.category || "").trim(),
        sku: String(product.sku || "").trim(),
        qty,
        price,
        currency
      });
    }
  });
  const totalText = Object.entries(totals)
    .map(([currency, amount]) => arvaFormatPrice(amount, currency))
    .join(" · ");
  return {
    cart,
    items,
    totals,
    totalText,
    count: canPrune ? items.reduce((sum, item) => sum + item.qty, 0) : cartQty(cart),
    pending: !canPrune
  };
}

export function CartProvider({ children }) {
  const { products, ready, fromServer } = useCatalog();
  const { openCart, openStock } = useUi();
  // Чистить корзину можно только когда каталог реально пришёл с сервера.
  const catalogTrusted = ready && fromServer;

  const [cart, setCartState] = useState(() => arvaReadCart());
  const [saved, setSavedState] = useState(() => arvaReadSaved());
  const cartRef = useRef(cart);
  const savedRef = useRef(saved);

  const commitCart = useCallback((next) => {
    cartRef.current = next;
    arvaWriteCart(next);
    setCartState(next);
  }, []);

  const commitSaved = useCallback((next) => {
    savedRef.current = next;
    arvaWriteSaved(next);
    setSavedState(next);
  }, []);

  useEffect(() => {
    if (!catalogTrusted) return;
    // Пустой ответ сервера не считаем поводом обнулить корзину и «сохранённые».
    if (!products.length) return;
    const nextCart = pruneCart(cartRef.current, products);
    if (JSON.stringify(nextCart) !== JSON.stringify(cartRef.current)) commitCart(nextCart);
    const nextSaved = savedRef.current.filter((id) => products.some((product) => sameId(product.id, id)));
    if (nextSaved.length !== savedRef.current.length) commitSaved(nextSaved);
  }, [catalogTrusted, products, commitCart, commitSaved]);

  // Другая вкладка пишет в localStorage — подхватываем без перезагрузки.
  useEffect(() => {
    function onStorage(event) {
      if (!event) return;
      if (event.key === ARVA_CART_KEY) {
        const next = arvaReadCart();
        cartRef.current = next;
        setCartState(next);
      } else if (event.key === ARVA_SAVED_KEY) {
        const next = arvaReadSaved();
        savedRef.current = next;
        setSavedState(next);
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const snapshot = useMemo(
    () => buildSnapshot(cart, products, ready, fromServer),
    [cart, products, ready, fromServer]
  );

  const savedIds = useMemo(
    () =>
      catalogTrusted && products.length
        ? saved.filter((id) => products.some((product) => sameId(product.id, id)))
        : saved,
    [saved, products, catalogTrusted]
  );

  const addToCart = useCallback(
    (id) => {
      const product = findProduct(products, id);
      if (!product || !arvaCanBuy(product)) return false;
      const stock = arvaProductStock(product);
      const current = cartRef.current;
      const line = current.find((item) => sameId(item.id, id));
      let next;
      if (line) {
        if (line.qty >= stock) {
          openStock(product);
          return false;
        }
        next = current.map((item) => (sameId(item.id, id) ? { ...item, qty: item.qty + 1 } : item));
      } else {
        next = current.concat({ id: product.id, qty: 1 });
      }
      commitCart(next);
      openCart({ keep: true });
      return true;
    },
    [products, commitCart, openCart, openStock]
  );

  const changeQty = useCallback(
    (id, delta) => {
      const product = findProduct(products, id);
      const stock = product ? arvaProductStock(product) : 20;
      const current = cartRef.current;
      const line = current.find((item) => sameId(item.id, id));
      if (!line) return;
      if (delta > 0 && line.qty >= stock) {
        if (product) openStock(product);
        return;
      }
      const next = current
        .map((item) => (sameId(item.id, id) ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0);
      commitCart(next);
    },
    [products, commitCart, openStock]
  );

  const clearCart = useCallback(() => commitCart([]), [commitCart]);

  const toggleSaved = useCallback(
    (id) => {
      const current = savedRef.current;
      const next = current.some((item) => sameId(item, id))
        ? current.filter((item) => !sameId(item, id))
        : current.concat(id);
      commitSaved(next);
    },
    [commitSaved]
  );

  const isSaved = useCallback((id) => savedIds.some((item) => String(item) === String(id)), [savedIds]);

  const value = useMemo(
    () => ({
      cart: snapshot.cart,
      snapshot,
      cartCount: snapshot.count,
      saved: savedIds,
      savedCount: savedIds.length,
      isSaved,
      addToCart,
      changeQty,
      clearCart,
      toggleSaved
    }),
    [snapshot, savedIds, isSaved, addToCart, changeQty, clearCart, toggleSaved]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart must be used inside CartProvider");
  return value;
}
