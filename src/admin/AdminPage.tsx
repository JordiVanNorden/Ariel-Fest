import { ShieldCheck, Users } from "lucide-react";
import styles from "./AdminPage.module.css";

export default function AdminPage() {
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

        <button
          className={styles.loginButton}
          disabled
        >
          Continuar con Google
        </button>

        <span className={styles.version}>
          ARIEL FEST · ADMINISTRATION
        </span>
      </section>
    </main>
  );
}