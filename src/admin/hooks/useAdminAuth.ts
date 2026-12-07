import {
  useEffect,
  useRef,
  useState,
} from "react";

import { onAuthStateChanged } from "firebase/auth";
import type { User } from "firebase/auth";

import { adminAuth } from "../services/admin.firebase";

import {
  isAuthorizedAdmin,
  signInAdmin,
  signOutAdmin,
} from "../services/admin.auth.service";

type AuthStatus =
  | "checking"
  | "unauthenticated"
  | "authenticated";

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    if (error.message === "ADMIN_ACCESS_DENIED") {
      return "Esta cuenta no tiene permisos administrativos.";
    }

    if (error.message.includes("popup-closed-by-user")) {
      return "Se canceló el inicio de sesión.";
    }

    if (error.message.includes("popup-blocked")) {
      return "El navegador bloqueó la ventana de Google.";
    }

    if (error.message.includes("unauthorized-domain")) {
      return "El dominio no está autorizado en Firebase.";
    }

    if (error.message.includes("network-request-failed")) {
      return "Verificá tu conexión a Internet.";
    }
  }

  return "No pudimos completar la autenticación. Reintentá.";
}

export function useAdminAuth() {
  const [user, setUser] = useState<User | null>(null);

  const [status, setStatus] =
    useState<AuthStatus>("checking");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const busyRef = useRef(false);

  useEffect(() => {
    let active = true;
    let revision = 0;

    const unsubscribe = onAuthStateChanged(
      adminAuth,
      async (currentUser) => {
        const currentRevision = ++revision;

        if (!currentUser) {
          if (!active) return;

          setUser(null);
          setStatus("unauthenticated");

          return;
        }

        try {
          const authorized =
            await isAuthorizedAdmin(currentUser);

          if (
            !active ||
            revision !== currentRevision
          ) return;

          if (!authorized) {
            setUser(null);
            setStatus("unauthenticated");
            setError(
              "Esta cuenta no tiene permisos administrativos."
            );

            await signOutAdmin();
            return;
          }

          setUser(currentUser);
          setStatus("authenticated");
        } catch (error) {
          if (
            !active ||
            revision !== currentRevision
          ) return;

          console.error("[ADMIN AUTH]", error);

          setUser(null);
          setStatus("unauthenticated");
          setError(getErrorMessage(error));
        }
      }
    );

    return () => {
      active = false;
      revision++;
      unsubscribe();
    };
  }, []);

  async function login() {
    if (busyRef.current) return;

    busyRef.current = true;

    setLoading(true);
    setError("");

    try {
      const authenticatedUser =
        await signInAdmin();

      setUser(authenticatedUser);
      setStatus("authenticated");
    } catch (error) {
      console.error("[ADMIN LOGIN]", error);

      setUser(null);
      setStatus("unauthenticated");
      setError(getErrorMessage(error));
    } finally {
      busyRef.current = false;
      setLoading(false);
    }
  }

  async function logout() {
    if (busyRef.current) return;

    busyRef.current = true;

    setLoading(true);
    setError("");

    try {
      await signOutAdmin();

      setUser(null);
      setStatus("unauthenticated");
    } catch (error) {
      setError(getErrorMessage(error));
    } finally {
      busyRef.current = false;
      setLoading(false);
    }
  }

  return {
    user,
    status,
    loading,
    error,
    login,
    logout,
  };
}