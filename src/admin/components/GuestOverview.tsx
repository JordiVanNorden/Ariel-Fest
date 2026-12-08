import { useState } from "react";
import { RefreshCw, LoaderCircle, AlertCircle, Download, Printer, Copy, Search } from "lucide-react";
import { useAdminGuests } from "../hooks/useAdminGuests";
import { normalizeName } from "../utils/guest.utils";
import { confirmedGuests, downloadGuestCsv, guestNames } from "../utils/guestExport";
import type { GuestStatus, GuestSource } from "../types/guest";
import styles from "../AdminPage.module.css";

export default function GuestOverview() {
  const { data, loading, error, refresh } = useAdminGuests();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<GuestStatus | "all">("all");
  const [source, setSource] = useState<GuestSource | "all">("all");
  const [feedback, setFeedback] = useState("");
  const all = data?.guests ?? [];
  const confirmed = confirmedGuests(all);
  const search = normalizeName(query);
  const visible = all.filter(g => (status === "all" || g.status === status) &&
    (source === "all" || g.source === source) &&
    (normalizeName(g.fullName).includes(search) || normalizeName(g.groupName ?? "").includes(search)));
  const ready = Boolean(data) && !loading && !error;

  async function copyNames() {
    if (!ready || !confirmed.length) return;
    try {
      await navigator.clipboard.writeText(guestNames(all));
      setFeedback(`${confirmed.length} nombres copiados.`);
    } catch {
      setFeedback("No se pudo copiar. Usá la descarga CSV o habilitá el portapapeles.");
    }
  }

  return (
    <section className={styles.guestOverview}>
      <div className={styles.screenOnly}>
        <header className={styles.overviewHeader}>
          <div><h2>Resumen de invitados</h2>
            {data && <p>Actualizado: {data.fetchedAt.toLocaleString("es-AR")}</p>}
          </div>
          <button type="button" className={styles.refreshButton} onClick={() => { setFeedback(""); void refresh(); }} disabled={loading} aria-label="Actualizar invitados">
            <RefreshCw size={18} className={loading ? styles.spinner : undefined} />
          </button>
        </header>
        {error && <div className={styles.error} role="alert"><AlertCircle size={18} /><div>{error}{data && <p>Los datos pueden estar desactualizados. Actualizá antes de exportar.</p>}</div></div>}
        {loading && !data && <div className={styles.overviewLoading} role="status"><LoaderCircle size={24} className={styles.spinner} /> Recuperando invitados...</div>}
        {data && <>
          <div className={styles.overviewStats}>
            {[
              { label: "Asistentes confirmados (bruto)", value: data.stats.confirmedGuests },
              { label: "Respuestas recibidas", value: data.stats.totalResponses },
              { label: "No asistirán", value: data.stats.declinedGuests },
              { label: "Acompañantes", value: data.stats.companionGuests },
              { label: "Confirmados por web", value: data.stats.confirmedWebGuests },
              { label: "Confirmados manualmente", value: data.stats.confirmedManualGuests },
            ].map(stat => <article key={stat.label} className={styles.statCard}><strong>{stat.value}</strong><span>{stat.label}</span></article>)}
          </div>
          <div className={styles.exportPanel}>
            <div><h3>Exportar invitados</h3><p>Listado privado. Los conteos incluyen posibles duplicados todavía no revisados.</p></div>
            <div className={styles.exportActions}>
              <button type="button" data-primary="true" disabled={!ready || !confirmed.length} onClick={() => window.print()}><Printer size={19} /> Imprimir / PDF ({confirmed.length})</button>
              <button type="button" disabled={!ready || !visible.length} onClick={() => { downloadGuestCsv(visible); setFeedback("Descarga CSV iniciada."); }}><Download size={19} /> CSV filtrado ({visible.length})</button>
              <button type="button" disabled={!ready || !confirmed.length} onClick={() => void copyNames()}><Copy size={19} /> Copiar confirmados</button>
            </div>
            <p>PDF y texto: todos los confirmados. CSV: resultado de los filtros actuales.</p>
            {feedback && <p role="status" className={styles.exportFeedback}>{feedback}</p>}
          </div>
          <div className={styles.filters}>
            <label><span>Buscar invitado o grupo</span><div className={styles.searchField}><Search size={18} /><input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Nombre o apellido" /></div></label>
            <label><span>Asistencia</span><select value={status} onChange={e => setStatus(e.target.value as GuestStatus | "all")}><option value="all">Todos</option><option value="confirmed">Confirmados</option><option value="declined">No asisten</option></select></label>
            <label><span>Origen</span><select value={source} onChange={e => setSource(e.target.value as GuestSource | "all")}><option value="all">Todos</option><option value="web">Web</option><option value="manual">Manual</option></select></label>
            <button type="button" onClick={() => { setQuery(""); setStatus("all"); setSource("all"); }}>Limpiar filtros</button>
          </div>
          <div className={styles.overviewHeader}><h3>Invitados registrados</h3><p aria-live="polite">{visible.length} de {all.length}</p></div>
          {!visible.length ? <p className={styles.emptyGuests}>{all.length ? "No hay coincidencias con estos filtros." : "Todavía no hay invitados registrados."}</p> :
            <div className={styles.guestList}>{visible.map(guest => <article key={guest.id} className={styles.guestRow}><div><strong>{guest.fullName}</strong><small>{guest.role === "companion" ? `Acompañante de ${guest.groupName}` : guest.source === "manual" ? "Agregado manualmente" : "Titular"}</small></div><span className={styles.guestStatus} data-status={guest.status}>{guest.status === "confirmed" ? "Confirmado" : "No asiste"}</span></article>)}</div>}
        </>}
      </div>
      {ready && data && <section className={styles.printOnly}>
        <header className={styles.printHeader}><h1>ARIEL 60th FEST</h1><h2>Listado de recepción</h2><p>23/12/2026 · 20:30 hs · La Terminal · Ruin Bar</p><p>Confirmados: {confirmed.length} · Datos al {data.fetchedAt.toLocaleString("es-AR")}</p><p>Documento privado · Conteo bruto, posibles duplicados sin revisar.</p></header>
        <table className={styles.printTable}><thead><tr><th scope="col">N.º</th><th scope="col">Nombre y apellido</th><th scope="col">Ingreso</th></tr></thead><tbody>{confirmed.map((guest, index) => <tr key={guest.id}><td>{index + 1}</td><td>{guest.fullName}</td><td><span className={styles.printCheckbox} aria-label="Casilla de ingreso" /></td></tr>)}</tbody></table>
      </section>}
    </section>
  );
}
