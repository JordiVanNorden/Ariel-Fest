import { lazy, Suspense } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router";

import App from "./App";

const AdminPage = lazy(
  () => import("./admin/AdminPage")
);

export default function AppRouter() {
  return (
    <BrowserRouter>
      <Suspense
        fallback={
          <main
            role="status"
            style={{
              minHeight: "100svh",
              display: "grid",
              placeItems: "center",
              background: "#120910",
              color: "#f9e6b0",
            }}
          >
            Cargando...
          </main>
        }
      >
        <Routes>
          <Route path="/" element={<App />} />

          <Route
            path="/admin"
            element={<AdminPage />}
          />

          <Route
            path="*"
            element={<Navigate to="/" replace />}
          />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}