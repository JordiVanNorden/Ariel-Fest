import { useState } from "react";

import {
  signInWithGoogle,
  logout,
} from "./services/auth.service";

import {
  getRSVP,
  saveRSVP,
} from "./services/rsvp.service";

function App() {
  const [output, setOutput] = useState("");
  const [loading, setLoading] = useState(false);

  async function testFirebase() {
    setLoading(true);

    // try {
    //   const user = await signInWithGoogle();

    //   setOutput("Autenticación exitosa. Guardando...");

    //   await saveRSVP({
    //     fullName: user.displayName || "Invitado de prueba",
    //     status: "confirmed",
    //     companions: ["Acompañante de prueba"],
    //   });

    //   const result = await getRSVP();

    //   setOutput(
    //     JSON.stringify(
    //       {
    //         uid: user.uid,
    //         name: user.displayName,
    //         email: user.email,
    //         rsvp: result,
    //       },
    //       null,
    //       2
    //     )
    //   );
    // } catch (error) {
    //   setOutput(
    //     error instanceof Error
    //       ? error.message
    //       : String(error)
    //   );
    // } finally {
    //   setLoading(false);
    // }
    
    try {
      const user = await signInWithGoogle();

      setOutput("Autenticación exitosa. Guardando...");

      await saveRSVP({
        fullName: user.displayName || "Invitado de prueba",
        status: "confirmed",
        companions: ["Acompañante de prueba"],
      });

      const result = await getRSVP();

      setOutput(
        JSON.stringify(
          {
            uid: user.uid,
            name: user.displayName,
            email: user.email,
            rsvp: result,
          },
          null,
          2
        )
      );
    } catch (error) {
      setOutput(
        error instanceof Error
          ? error.message
          : String(error)
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={{ padding: "32px" }}>
      <h1>ARIEL 60th FEST</h1>

      <h2>Prueba de integración Firebase</h2>

      <button onClick={testFirebase} disabled={loading}>
        {loading
          ? "Procesando..."
          : "Iniciar sesión con Google"}
      </button>

      <button
        disabled={loading}
        onClick={async () => {
          try {
            await logout();
            setOutput("Sesión cerrada");
          } catch {
            setOutput("Error al cerrar sesión");
          }
        }}
      >
        Cerrar sesión
      </button>

      <pre style={{ whiteSpace: "pre-wrap" }}>
        {output}
      </pre>
    </main>
  );
}

export default App;