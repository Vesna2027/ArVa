import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

/*
  Оверлеи: cart | saved | product | checkout | stock | fit | contact | chat.
  Основные (cart, saved, product, chat) взаимно исключают друг друга.
  Всплывающие поверх (checkout, stock, fit, contact) лежат выше основного
  (как в z-index стилей) и закрываются по одному, возвращая нижний слой.
*/
const TOP = ["checkout", "stock", "fit", "contact"];
const BODY_CLASSES = [
  ["cart-open", ["cart", "saved", "product"]],
  ["checkout-open", ["checkout"]],
  ["stock-open", ["stock"]],
  ["fit-open", ["fit"]],
  ["contact-open", ["contact"]]
];

const UiContext = createContext(null);

export function UiProvider({ children }) {
  const [stack, setStack] = useState([]);
  const [productId, setProductId] = useState("");
  const [stockProduct, setStockProduct] = useState(null);
  const [fitKind, setFitKindState] = useState("");
  const [contactNote, setContactNote] = useState(null);

  const open = useCallback((name, options) => {
    const keep = Boolean(options && options.keep);
    setStack((prev) => {
      if (TOP.includes(name)) {
        return prev.filter((item) => !TOP.includes(item)).concat(name);
      }
      const base = keep ? prev.filter((item) => item === "product" && name !== "product") : [];
      return base.concat(name);
    });
  }, []);

  const close = useCallback((name) => {
    setStack((prev) => prev.filter((item) => item !== name && !(name === "cart" && item === "checkout")));
  }, []);

  const closeAll = useCallback(() => setStack([]), []);

  const closeTop = useCallback(() => {
    setStack((prev) => prev.slice(0, -1));
  }, []);

  const openCart = useCallback((options) => open("cart", options), [open]);
  const openSaved = useCallback(() => open("saved"), [open]);
  const openCheckout = useCallback(() => open("checkout"), [open]);
  const openChat = useCallback(() => open("chat"), [open]);

  const openProduct = useCallback(
    (id) => {
      setProductId(String(id || ""));
      open("product");
    },
    [open]
  );

  const openStock = useCallback(
    (product) => {
      setStockProduct(product || null);
      open("stock");
    },
    [open]
  );

  const openFit = useCallback(
    (kind) => {
      setFitKindState(String(kind || ""));
      open("fit");
    },
    [open]
  );

  const openContact = useCallback(
    (note) => {
      setContactNote(note && typeof note === "object" && !("nativeEvent" in note) ? note : null);
      open("contact");
    },
    [open]
  );

  const setFitKind = useCallback((kind) => setFitKindState(String(kind || "")), []);

  const toggle = useCallback((name) => {
    setStack((prev) => {
      if (prev.includes(name)) {
        return prev.filter((item) => item !== name && !(name === "cart" && item === "checkout"));
      }
      return [name];
    });
  }, []);

  const isOpen = useCallback((name) => stack.includes(name), [stack]);

  // Сбрасываем данные оверлеев, когда они закрылись.
  useEffect(() => {
    if (!stack.includes("product")) setProductId("");
    if (!stack.includes("stock")) setStockProduct(null);
    if (!stack.includes("fit")) setFitKindState("");
    if (!stack.includes("contact")) setContactNote(null);
  }, [stack]);

  // Классы на body, как в старой версии.
  useEffect(() => {
    BODY_CLASSES.forEach(([className, names]) => {
      document.body.classList.toggle(className, names.some((name) => stack.includes(name)));
    });
  }, [stack]);

  useEffect(
    () => () => {
      BODY_CLASSES.forEach(([className]) => document.body.classList.remove(className));
    },
    []
  );

  // Escape закрывает верхний слой; в чтении советов сначала возвращает к списку.
  const live = useRef({ stack, fitKind });
  live.current = { stack, fitKind };
  useEffect(() => {
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      const { stack: current, fitKind: kind } = live.current;
      if (!current.length) return;
      const top = current[current.length - 1];
      if (top === "fit" && kind) {
        setFitKindState("");
        return;
      }
      setStack((prev) => prev.slice(0, -1));
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const value = useMemo(
    () => ({
      stack,
      overlay: stack.length ? stack[stack.length - 1] : null,
      isOpen,
      open,
      close,
      closeAll,
      closeTop,
      toggle,
      openCart,
      openSaved,
      openCheckout,
      openChat,
      openProduct,
      openStock,
      openFit,
      openContact,
      closeCart: () => close("cart"),
      closeSaved: () => close("saved"),
      closeCheckout: () => close("checkout"),
      closeChat: () => close("chat"),
      closeProduct: () => close("product"),
      closeStock: () => close("stock"),
      closeFit: () => close("fit"),
      closeContact: () => close("contact"),
      productId,
      stockProduct,
      fitKind,
      setFitKind,
      contactNote
    }),
    [
      stack,
      isOpen,
      open,
      close,
      closeAll,
      closeTop,
      toggle,
      openCart,
      openSaved,
      openCheckout,
      openChat,
      openProduct,
      openStock,
      openFit,
      openContact,
      productId,
      stockProduct,
      fitKind,
      setFitKind,
      contactNote
    ]
  );

  return <UiContext.Provider value={value}>{children}</UiContext.Provider>;
}

export function useUi() {
  const value = useContext(UiContext);
  if (!value) throw new Error("useUi must be used inside UiProvider");
  return value;
}
