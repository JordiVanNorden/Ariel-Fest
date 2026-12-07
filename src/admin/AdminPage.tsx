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
      <main className={styles.page}>
        <section className={styles.loginCard}>
          <div className={styles.brand}>
            ARIEL <strong>60th FEST</strong>
          </div>

          <div className={styles.icon}>
            <CircleCheck size={34} />
          </div>

          <p className={styles.eyebrow}>
            ACCESO AUTORIZADO
          </p>

          <h1>
            Hola {user.displayName ?? "Administradora"}!
          </h1>

          <div className={styles.account}>
            {user.photoURL && (
              <img
                src={user.photoURL}
                alt=""
                referrerPolicy="no-referrer"
              />
            )}

            <div>
              <strong>
                {user.displayName ?? "Administradora"}
              </strong>

              <span>{user.email}</span>
            </div>
          </div>

          <div className={styles.security}>
            <ShieldCheck size={18} />
            Sesión administrativa activa.
          </div>

          <p className={styles.description}>
            El panel de invitados estará disponible
            en la siguiente etapa.
          </p>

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
            className={styles.logoutButton}
            onClick={logout}
            disabled={loading}
          >
            {loading ? (
              <LoaderCircle
                size={18}
                className={styles.spinner}
              />
            ) : (
              <LogOut size={18} />
            )}

            Cerrar sesión
          </button>
        </section>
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