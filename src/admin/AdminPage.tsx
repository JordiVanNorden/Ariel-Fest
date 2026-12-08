import {
  ShieldCheck,
  Users,
  LoaderCircle,
  LogOut,
  CircleCheck,
  AlertCircle,
} from "lucide-react";

import { useAdminAuth } from "./hooks/useAdminAuth";

import styles from "./AdminPage.module.css";
import GuestOverview from "./components/GuestOverview";

export default function AdminPage() {
  const {
    user,
    status,
    loading,
    error,
    login,
    logout,
  } = useAdminAuth();

  if (status === "checking") {
    return (
      <main className={styles.page}>
        <section className={styles.loginCard}>
          <div className={styles.brand}>
            ARIEL <strong>60th FEST</strong>
          </div>

          <LoaderCircle
            className={styles.spinner}
            size={32}
          />

          <p role="status">
            Verificando sesión...
          </p>
        </section>
      </main>
    );
  }

  if (status === "authenticated" && user) {
    return (
        <main
            className={`${styles.page} ${styles.dashboardPage}`}
        >
            <div className={styles.dashboardContainer}>
            <header className={styles.dashboardHeader}>
                <div>
                <div className={styles.brand}>
                    ARIEL <strong>60th FEST</strong>
                </div>

                <p className={styles.description}>
                    Hola,{" "}
                    {user.displayName?.split(" ")[0] ||
                    "Administrador"}
                </p>
                </div>

                <button
                className={styles.logoutButton}
                onClick={logout}
                disabled={loading}
                >
                <LogOut size={18} />
                Cerrar sesión
                </button>
            </header>

            {error && (
                <div
                className={styles.error}
                role="alert"
                >
                <AlertCircle size={18} />
                {error}
                </div>
            )}

            <GuestOverview key={user.uid} />
            </div>
        </main>
        );
  }

  return (
    <main className={styles.page}>
      <section className={styles.loginCard}>
        <div className={styles.brand}>
          ARIEL <strong>60th FEST</strong>
        </div>

        <div className={styles.icon}>
          <Users size={32} strokeWidth={1.5} />
        </div>

        <p className={styles.eyebrow}>
          ADMINISTRACIÓN
        </p>

        <h1>Gestión de invitados</h1>

        <p className={styles.description}>
          Panel privado de administración y control
          de asistencia al evento.
        </p>

        <div className={styles.security}>
          <ShieldCheck size={18} />
          Acceso exclusivo para administradores.
        </div>

        {error && (
          <div
            className={styles.error}
            role="alert"
          >
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        <button
          className={styles.loginButton}
          onClick={login}
          disabled={loading}
        >
          {loading ? (
            <>
              <LoaderCircle
                size={20}
                className={styles.spinner}
              />

              Conectando...
            </>
          ) : (
            "Continuar con Google"
          )}
        </button>

        <span className={styles.version}>
          ARIEL FEST · ADMINISTRATION
        </span>
      </section>
    </main>
  );
}