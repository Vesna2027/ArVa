import { Navigate, Route, Routes } from "react-router-dom";
import { CatalogProvider } from "./context/CatalogContext.jsx";
import { UiProvider } from "./context/UiContext.jsx";
import { CartProvider } from "./context/CartContext.jsx";
import StorefrontPage from "./pages/StorefrontPage.jsx";
import AdminPage from "./pages/AdminPage.jsx";

export default function App() {
  return (
    <CatalogProvider>
      <UiProvider>
        <CartProvider>
          <Routes>
            <Route path="/" element={<StorefrontPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/admin.html" element={<Navigate to="/admin" replace />} />
            <Route path="*" element={<StorefrontPage />} />
          </Routes>
        </CartProvider>
      </UiProvider>
    </CatalogProvider>
  );
}
