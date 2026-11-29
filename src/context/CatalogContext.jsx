import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import * as catalog from "../lib/catalog.js";

const CatalogContext = createContext(null);

function readState() {
  return {
    products: catalog.arvaReadProducts(),
    ready: catalog.arvaIsReady(),
    fromServer: catalog.arvaCatalogFromServer(),
    cachedAt: catalog.arvaCatalogCachedAtIso()
  };
}

export function CatalogProvider({ children }) {
  const [state, setState] = useState(readState);

  const sync = useCallback(() => setState(readState()), []);

  const refreshCatalog = useCallback(async () => {
    const ok = await catalog.arvaRefreshCatalog();
    sync();
    return ok;
  }, [sync]);

  useEffect(() => {
    let alive = true;
    const onCatalog = () => {
      if (alive) sync();
    };
    window.addEventListener("arva-catalog", onCatalog);
    onCatalog();
    Promise.resolve(catalog.arvaReady).then(onCatalog, onCatalog);
    return () => {
      alive = false;
      window.removeEventListener("arva-catalog", onCatalog);
    };
  }, [sync]);

  // Если первый запрос не дошёл, пробуем снова при возврате на вкладку / появлении сети.
  useEffect(() => {
    if (state.fromServer) return undefined;
    let busy = false;
    const retry = () => {
      if (busy || catalog.arvaCatalogFromServer()) return;
      busy = true;
      refreshCatalog().finally(() => {
        busy = false;
      });
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") retry();
    };
    window.addEventListener("online", retry);
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setTimeout(retry, 2500);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("online", retry);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [state.fromServer, refreshCatalog]);

  const value = useMemo(
    () => ({
      ...catalog,
      products: state.products,
      ready: state.ready,
      fromServer: state.fromServer,
      cachedAt: state.cachedAt,
      syncCatalog: sync,
      refreshCatalog
    }),
    [state, sync, refreshCatalog]
  );

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog() {
  const value = useContext(CatalogContext);
  if (!value) throw new Error("useCatalog must be used inside CatalogProvider");
  return value;
}
