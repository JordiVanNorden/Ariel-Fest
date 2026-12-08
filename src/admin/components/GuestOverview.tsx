import {
  RefreshCw,
  LoaderCircle,
  AlertCircle,
} from "lucide-react";

import { useAdminGuests } from
  "../hooks/useAdminGuests";

import styles from "../AdminPage.module.css";

export default function GuestOverview() {
  const {
    data,
    loading,
    error,
    refresh,
  } = useAdminGuests();

  return (
    <section className={styles.guestOverview}>
      <header className={styles.overviewHeader}>
        <div>
          <h2>Resumen de invitados</h2>

          {data && (
            <p>
              Actualizado:{" "}
              {data.fetchedAt.toLocaleTimeString(
                "es-AR"
              )}
            </p>
          )}
        </div>

        <button
          className={styles.refreshButton}
          onClick={() => void refresh()}
          disabled={loading}
          aria-label="Actualizar invitados"
        >
          <RefreshCw
            size={18}
            className={
              loading ? styles.spinner : undefined
            }
          />
        </button>
      </header>

      {error && (
        <div
          className={styles.error}
          role="alert"
        >
          <AlertCircle size={18} />
          {error}

          {data && (
            <span>
              Los datos mostrados pueden estar desactualizados.
            </span>
          )}
        </div>
      )}

      {loading && !data && (
        <div
          className={styles.overviewLoading}
          role="status"
        >
          <LoaderCircle
            size={24}
            className={styles.spinner}
          />

          Recuperando invitados...
        </div>
      )}

      {data && (
        <>
          <div className={styles.overviewStats}>
            {[
              {
                label: "Asistentes confirmados",
                value: data.stats.confirmedGuests,
              },
              {
                label: "Respuestas recibidas",
                value: data.stats.totalResponses,
              },
              {
                label: "No asistirán",
                value: data.stats.declinedGuests,
              },
              {
                label: "Acompañantes",
                value: data.stats.companionGuests,
              },
              {
                label: "Confirmados por web",
                value: data.stats.confirmedWebGuests,
              },
              {
                label: "Confirmados manualmente",
                value: data.stats.confirmedManualGuests,
              },
            ].map((stat) => (
              <article
                key={stat.label}
                className={styles.statCard}
              >
                <strong>{stat.value}</strong>
                <span>{stat.label}</span>
              </article>
            ))}
          </div>

          <h3>Invitados registrados</h3>

          {data.guests.length === 0 ? (
            <p className={styles.emptyGuests}>
              Todavía no hay invitados registrados.
            </p>
          ) : (
            <div className={styles.guestList}>
              {data.guests.map((guest) => (
                <article
                  key={guest.id}
                  className={styles.guestRow}
                >
                  <div>
                    <strong>{guest.fullName}</strong>

                    <small>
                      {guest.role === "companion"
                        ? `Acompañante de ${guest.groupName}`
                        : guest.source === "manual"
                          ? "Agregado manualmente"
                          : "Titular"}
                    </small>
                  </div>

                  <span
                    className={styles.guestStatus}
                    data-status={guest.status}
                  >
                    {guest.status === "confirmed"
                      ? "Confirmado"
                      : "No asiste"}
                  </span>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}