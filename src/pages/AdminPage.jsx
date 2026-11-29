import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import useAdminAuth from "../hooks/useAdminAuth.js";
import { arvaPersistHeaders, arvaReadJson } from "../lib/catalog.js";
import AdminGate from "../components/admin/AdminGate.jsx";
import AdminShop from "../components/admin/AdminShop.jsx";
import AdminOrders from "../components/admin/AdminOrders.jsx";
import AdminClients from "../components/admin/AdminClients.jsx";
import { authLostMessage, isAuthError } from "../components/admin/adminUtils.js";

const POLL_MS = 20000;
const ADMIN_TITLE = "ARVA · Админка";

function playNewOrderChime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const now = ctx.currentTime;
    const tones = [880, 1174];
    tones.forEach((freq, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.05, now + 0.02 + index * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22 + index * 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + index * 0.08);
      osc.stop(now + 0.28 + index * 0.08);
    });
    window.setTimeout(() => {
      try {
        ctx.close();
      } catch {
        /* ignore */
      }
    }, 600);
  } catch {
    /* autoplay / unsupported */
  }
}

const HEADINGS = {
  shop: "Украшения в магазине",
  orders: "Заказы",
  clients: "Клиенты"
};

function AdminPanel({ onAuthLost, active }) {
  const [tab, setTab] = useState("shop");
  const [orders, setOrders] = useState([]);
  const [ordersLoaded, setOrdersLoaded] = useState(false);
  const [ordersFailed, setOrdersFailed] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [clientsTick, setClientsTick] = useState(0);
  const alive = useRef(true);
  const ordersReq = useRef(0);
  const prevFresh = useRef(null);
  const titleBase = useRef(typeof document !== "undefined" ? document.title || ADMIN_TITLE : ADMIN_TITLE);

  const loadOrders = useCallback(async () => {
    if (!active) return;
    const req = ++ordersReq.current;
    try {
      const data = await arvaReadJson("/api/orders", {
        cache: "no-store",
        headers: arvaPersistHeaders()
      });
      if (!alive.current || req !== ordersReq.current) return;
      setOrders(Array.isArray(data.orders) ? data.orders : []);
      setOrdersLoaded(true);
      setOrdersFailed(false);
      setOrderError("");
    } catch (error) {
      if (!alive.current || req !== ordersReq.current) return;
      if (error && error.code === "auth") {
        onAuthLost?.();
        return;
      }
      setOrdersFailed(true);
      const status = error && error.status;
      const code = error && error.code;
      const raw = error && error.message ? String(error.message) : "";
      let reason = "Не удалось загрузить заказы, попробуйте позже.";
      if (status === 401 || code === "auth") {
        reason = "Нет доступа. Войдите в админку снова.";
      } else if (
        !raw ||
        raw === "request" ||
        /failed to fetch|networkerror|load failed|abort|timeout/i.test(raw)
      ) {
        reason = "Нет связи с сервером. Проверьте, что сайт открыт через сервер.";
      } else if (status >= 500 || code === "db") {
        reason = "Ошибка сервера. Не удалось загрузить заказы, попробуйте позже.";
      } else if (raw && raw !== "request") {
        reason = raw;
      }
      setOrderError(reason);
    }
  }, [onAuthLost, active]);

  useEffect(() => {
    alive.current = true;
    if (!active) {
      return () => {
        alive.current = false;
      };
    }
    loadOrders();
    const timer = window.setInterval(() => {
      loadOrders();
    }, POLL_MS);
    return () => {
      alive.current = false;
      window.clearInterval(timer);
    };
  }, [loadOrders, active]);

  useEffect(() => {
    if (!active || tab !== "clients") return undefined;
    const timer = window.setInterval(() => setClientsTick((n) => n + 1), POLL_MS);
    return () => window.clearInterval(timer);
  }, [tab, active]);

  // При открытии вкладки сразу подтягиваем свежие данные, как в старой админке.
  function openTab(next) {
    setTab(next);
    if (next === "orders") loadOrders();
    if (next === "clients") {
      loadOrders();
      setClientsTick((n) => n + 1);
    }
  }

  async function changeOrderStatus(id, status) {
    setOrderError("");
    try {
      await arvaReadJson("/api/orders", {
        method: "PATCH",
        headers: arvaPersistHeaders(),
        body: JSON.stringify({ id, status })
      });
      await loadOrders();
      setClientsTick((n) => n + 1);
    } catch (error) {
      if (isAuthError(error)) {
        setOrderError(authLostMessage());
        onAuthLost?.();
        return;
      }
      setOrderError(error && error.message && error.message !== "request"
        ? error.message
        : "Не получилось обновить статус заказа.");
      loadOrders();
    }
  }

  const fresh = orders.filter((order) => order.status === "new").length;

  useEffect(() => {
    if (!active) {
      document.title = titleBase.current || ADMIN_TITLE;
      prevFresh.current = null;
      return undefined;
    }
    document.title = fresh > 0 ? `(${fresh}) ${ADMIN_TITLE}` : ADMIN_TITLE;
    if (prevFresh.current !== null && fresh > prevFresh.current) {
      playNewOrderChime();
    }
    prevFresh.current = fresh;
    return undefined;
  }, [fresh, active]);

  useEffect(() => {
    const base = titleBase.current || ADMIN_TITLE;
    return () => {
      document.title = base;
    };
  }, []);

  return (
    <div className="admin-panel">
      <p className="eyebrow">Админка</p>
      <h1>{HEADINGS[tab]}</h1>
      <nav className="admin-tabs">
        <button type="button" className={tab === "shop" ? "is-on" : ""} onClick={() => openTab("shop")}>
          Украшения
        </button>
        <button type="button" className={tab === "orders" ? "is-on" : ""} onClick={() => openTab("orders")}>
          Заказы
          {fresh > 0 ? <span className="admin-tab__count">{fresh}</span> : null}
        </button>
        <button type="button" className={tab === "clients" ? "is-on" : ""} onClick={() => openTab("clients")}>
          Клиенты
        </button>
      </nav>

      {/* Форма магазина остаётся смонтированной, чтобы не потерять введённое при смене вкладки. */}
      <div style={tab === "shop" ? undefined : { display: "none" }}>
        <AdminShop onAuthLost={onAuthLost} />
      </div>
      {tab === "orders" ? (
        <AdminOrders
          orders={orders}
          loaded={ordersLoaded}
          failed={ordersFailed}
          error={orderError}
          onStatus={changeOrderStatus}
          onAuthLost={onAuthLost}
        />
      ) : null}
      {tab === "clients" ? (
        <AdminClients
          orders={orders}
          error={orderError}
          refreshKey={clientsTick}
          onStatus={changeOrderStatus}
          onAuthLost={onAuthLost}
        />
      ) : null}
    </div>
  );
}

export default function AdminPage() {
  const { loggedIn, login, logout, notice } = useAdminAuth();
  // После первого входа панель остаётся смонтированной при истечении сессии,
  // чтобы не потерять несохранённые фото в форме украшения.
  const [sessionStarted, setSessionStarted] = useState(loggedIn);

  useEffect(() => {
    if (loggedIn) setSessionStarted(true);
  }, [loggedIn]);

  const onAuthLost = useCallback(() => logout(authLostMessage()), [logout]);

  const onLogout = useCallback(() => {
    setSessionStarted(false);
    logout();
  }, [logout]);

  return (
    <div className="admin-page">
      <header className="admin-top">
        <Link className="logo" to="/">ARVA</Link>
        <div className="admin-top__links">
          <a className="admin-top__link" href="/#shop">Смотреть магазин</a>
          {loggedIn ? (
            <button className="admin-top__link" type="button" onClick={onLogout}>
              Выйти
            </button>
          ) : null}
        </div>
      </header>
      <main className="admin-main">
        {sessionStarted ? (
          <>
            {!loggedIn ? (
              <div className="admin-reauth">
                <AdminGate onLogin={login} notice={notice || authLostMessage()} resume />
              </div>
            ) : null}
            <div hidden={!loggedIn}>
              <AdminPanel onAuthLost={onAuthLost} active={loggedIn} />
            </div>
          </>
        ) : (
          <AdminGate onLogin={login} notice={notice} />
        )}
      </main>
    </div>
  );
}
