import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { getAdminGuests } from
  "../services/admin.guest.service";

import type { GuestDataset } from "../types/guest";

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    if (
      error.message.includes("permission-denied") ||
      error.message.includes("ADMIN_ACCESS_DENIED") ||
      error.message.includes("Missing or insufficient permissions")
    ) {
      return "No tenés permisos para consultar los invitados.";
    }

    if (
      error.message.includes("INVALID_RSVP_DOCUMENT") ||
      error.message.includes("INVALID_MANUAL_GUEST")
    ) {
      return "Se detectaron registros inconsistentes. Revisá los datos de Firestore.";
    }

    if (
      error.message.includes("unavailable") ||
      error.message.includes("network")
    ) {
      return "No se pudo establecer conexión con Firebase.";
    }
  }

  return "No pudimos recuperar la lista de invitados.";
}

export function useAdminGuests() {
  const [data, setData] =
    useState<GuestDataset | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const revisionRef = useRef(0);

  const refresh = useCallback(async () => {
    const revision = ++revisionRef.current;

    setLoading(true);
    setError("");

    try {
      const result = await getAdminGuests();

      if (revision !== revisionRef.current) {
        return;
      }

      setData(result);
    } catch (error) {
      if (revision !== revisionRef.current) {
        return;
      }

      console.error("[ADMIN GUESTS]", error);

      setError(getErrorMessage(error));
    } finally {
      if (revision === revisionRef.current) {
        setLoading(false);
      }
    }
  }, []);

    useEffect(() => {
    const revision = revisionRef;

    const timer = window.setTimeout(() => {
        void refresh();
    }, 0);

    return () => {
        window.clearTimeout(timer);
        revision.current++;
    };
    }, [refresh]);

  return {
    data,
    loading,
    error,
    refresh,
  };
}