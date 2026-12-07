
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

import { onAuthStateChanged } from "firebase/auth";
import type { User } from "firebase/auth";

import {
  ArrowDown,
  CalendarDays,
  Check,
  MapPin,
  Plus,
  Trash2,
  Ticket,
  Volume2,
  VolumeX,
  LoaderCircle,
} from "lucide-react";

import confetti from "canvas-confetti";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import { auth } from "./config/firebase";
import { EVENT } from "./config/event";

import {
  signInWithGoogle,
  logout,
} from "./services/auth.service";

import {
  getRSVP,
  saveRSVP,
} from "./services/rsvp.service";

import type {
  AttendanceStatus,
  RSVPInput,
} from "./types/rsvp";

import styles from "./App.module.css";

gsap.registerPlugin(ScrollTrigger);

function getRemainingTime() {
  const remaining = Math.max(
    0,
    new Date(EVENT.date).getTime() - Date.now()
  );

  return {
    days: Math.floor(remaining / 86400000),
    hours: Math.floor(remaining / 3600000) % 24,
    minutes: Math.floor(remaining / 60000) % 60,
    seconds: Math.floor(remaining / 1000) % 60,
    finished: remaining === 0,
  };
}

function Countdown() {
  const [time, setTime] = useState(getRemainingTime);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTime(getRemainingTime());
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  const units = [
    { value: time.days, label: "DÍAS" },
    { value: time.hours, label: "HORAS" },
    { value: time.minutes, label: "MIN" },
    { value: time.seconds, label: "SEG" },
  ];

  return (
    <section className={styles.countdown}>
      <p className={styles.eyebrow}>
        THE COUNTDOWN IS ON
      </p>

      <h2>
        {time.finished
          ? "¡EL FEST YA EMPEZÓ!"
          : "FALTA CADA VEZ MENOS"}
      </h2>

      <div className={styles.countdownGrid}>
        {units.map(({ value, label }) => (
          <div
            key={label}
            className={styles.countdownUnit}
          >
            <strong>
              {String(value).padStart(2, "0")}
            </strong>
            <span>{label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function DigitalTicket({ name }: { name: string }) {
  return (
    <article className={styles.ticket}>
      <div className={styles.ticketHeader}>
        GENERAL ADMISSION · 2026
        <Ticket size={18} />
      </div>

      <div className={styles.ticketBrand}>
        <span>ARIEL</span>
        <strong>60th FEST</strong>
      </div>

      <div className={styles.ticketBody}>
        <small>INVITADO</small>
        <h3>{name}</h3>

        <div className={styles.ticketDivider} />

        <div className={styles.ticketDetails}>
          <div>
            <small>FECHA</small>
            <strong>23 DIC</strong>
          </div>

          <div>
            <small>APERTURA</small>
            <strong>20:30</strong>
          </div>
        </div>

        <p>{EVENT.venue}</p>
        <small>{EVENT.address}</small>

        <div className={styles.ticketStamp}>
          <Check size={16} />
          ASISTENCIA CONFIRMADA
        </div>

        <div
          className={styles.barcode}
          aria-hidden="true"
        />

        <small>
          SOUVENIR DIGITAL · NO REQUERIDO PARA INGRESAR
        </small>
      </div>
    </article>
  );
}

function App() {
  const [started, setStarted] = useState(false);
  const [muted, setMuted] = useState(true);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [loading, setLoading] = useState(false);
  const [hydrating, setHydrating] = useState(false);

  const [fullName, setFullName] = useState("");
  const [status, setStatus] =
    useState<AttendanceStatus>("confirmed");

  const [companions, setCompanions] =
    useState<string[]>([]);

  const [saved, setSaved] =
    useState<RSVPInput | null>(null);

  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");

  const audioRef = useRef<HTMLAudioElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const rsvpRef = useRef<HTMLElement>(null);

  useEffect(() => {
    let revision = 0;

    const unsubscribe = onAuthStateChanged(
      auth,
      async (currentUser) => {
        const currentRevision = ++revision;

        setUser(currentUser);
        setAuthReady(true);
        setSaved(null);
        setEditing(false);
        setError("");
        setCompanions([]);
        setStatus("confirmed");
        setFullName(currentUser?.displayName ?? "");

        if (!currentUser) {
          setHydrating(false);
          return;
        }

        setHydrating(true);

        try {
          const result = await getRSVP();

          if (currentRevision !== revision) return;

          if (result) {
            setSaved(result);
            setFullName(result.fullName);
            setStatus(result.status);
            setCompanions(result.companions);
          }
        } catch {
          if (currentRevision !== revision) return;

          setError(
            "No pudimos recuperar tu confirmación. Recargá la página para reintentar."
          );
        } finally {
          if (currentRevision === revision) {
            setHydrating(false);
          }
        }
      }
    );

    return () => {
      revision++;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!started) return;

    if (
      window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches
    ) return;

    const context = gsap.context(() => {
      gsap.fromTo(
        "[data-hero-title]",
        { y: 0, scale: 1 },
        {
          y: -100,
          scale: 0.85,
          ease: "none",
          scrollTrigger: {
            trigger: "[data-hero]",
            start: "top top",
            end: "bottom top",
            scrub: true,
          },
        }
      );

      gsap.utils.toArray<HTMLElement>(
        "[data-reveal]"
      ).forEach((element, index) => {
        gsap.fromTo(
          element,
          {
            x: index % 2 === 0 ? -50 : 50,
            opacity: 0,
            rotationY: index % 2 === 0 ? 12 : -12,
          },
          {
            x: 0,
            opacity: 1,
            rotationY: 0,
            duration: 0.8,
            ease: "power3.out",
            scrollTrigger: {
              trigger: element,
              start: "top 90%",
              once: true,
            },
          }
        );
      });
    }, rootRef);

    return () => context.revert();
  }, [started]);

  function startExperience() {
    setStarted(true);

    if (audioRef.current) {
      audioRef.current.volume = 0.55;

      void audioRef.current.play()
        .then(() => setMuted(false))
        .catch(() => setMuted(true));
    }
  }

  async function toggleAudio() {
    const audio = audioRef.current;

    if (!audio) return;

    if (audio.paused) {
      try {
        await audio.play();
        setMuted(false);
      } catch {
        setMuted(true);
      }
    } else {
      audio.pause();
      setMuted(true);
    }
  }

  async function handleLogin() {
    setLoading(true);
    setError("");

    try {
      await signInWithGoogle();
    } catch {
      setError(
        "No pudimos iniciar sesión. Si estás en WhatsApp, abrí la invitación en Chrome o Safari e intentá nuevamente."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    setError("");

    try {
      await logout();
    } catch {
      setError("No pudimos cerrar la sesión.");
    }
  }

  function celebrate() {
    if (
      window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches
    ) return;

    const colors = [
      "#ff0875",
      "#ff5408",
      "#d0e900",
      "#f9e6b0",
    ];

    void confetti({
      particleCount: 140,
      spread: 100,
      origin: { y: 0.65 },
      colors,
      disableForReducedMotion: true,
    });

    if ("vibrate" in navigator) {
      navigator.vibrate(100);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    if (loading || hydrating || !user) return;

    const cleanName = fullName.trim();

    const cleanCompanions =
      status === "confirmed"
        ? companions.map((name) => name.trim())
        : [];

    if (
      cleanName.length < 2 ||
      cleanCompanions.some((name) => name.length < 2)
    ) {
      setError(
        "Completá correctamente todos los nombres."
      );
      return;
    }

    const payload: RSVPInput = {
      fullName: cleanName,
      status,
      companions: cleanCompanions,
    };

    setLoading(true);
    setError("");

    try {
      await saveRSVP(payload);

      setSaved(payload);
      setEditing(false);

      if (payload.status === "confirmed") {
        celebrate();
      }

      requestAnimationFrame(() => {
        rsvpRef.current?.scrollIntoView({
          block: "start",
        });
      });
    } catch (error) {
      console.error(error);

      setError(
        "No pudimos guardar tu respuesta. Verificá tu conexión e intentá nuevamente."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div ref={rootRef} className={styles.app}>
      <audio
        ref={audioRef}
        src="/audio/Boogie.mp3"
        loop
        preload="none"
      />

      {!started && (
        <div className={styles.opening}>
          <div className={styles.openingContent}>
            <span>23.12.2026</span>

            <button
              className={styles.powerButton}
              onClick={startExperience}
              aria-label="Encender la fiesta"
            >
              <span>60</span>
            </button>

            <h2>TODO ESTÁ POR EMPEZAR</h2>
            <p>Tocá para encender la fiesta</p>

            <button
              className={styles.skipButton}
              onClick={() => setStarted(true)}
            >
              Continuar sin música
            </button>
          </div>
        </div>
      )}

      <div inert={!started}>
        {started && (
          <button
            className={styles.audioControl}
            onClick={toggleAudio}
            aria-label={
              muted ? "Activar música" : "Silenciar música"
            }
          >
            {muted
              ? <VolumeX size={21} />
              : <Volume2 size={21} />}
          </button>
        )}

        <main>
          <section
            data-hero
            className={`${styles.hero} ${
              started ? styles.heroActive : ""
            }`}
          >
            <div className={styles.spotlightLeft} />
            <div className={styles.spotlightRight} />

            <div className={styles.discoBall}>
              <div />
            </div>

            <span className={styles.starOne}>✦</span>
            <span className={styles.starTwo}>✦</span>
            <span className={styles.starThree}>✦</span>

            <div
              data-hero-title
              className={styles.heroTitle}
            >
              <p className={styles.eyebrow}>
                CÓRDOBA · 2026 EDITION
              </p>

              <h1>
                <span>ARIEL</span>
                <strong>60<sup>th</sup></strong>
                <span>FEST</span>
              </h1>

              <p className={styles.heroDate}>
                23 DIC · 20:30 HS
              </p>
            </div>

            <a
              href="#experiencia"
              className={styles.scrollIndicator}
            >
              DESCUBRÍ EL FEST
              <ArrowDown size={25} />
            </a>
          </section>

          <section
            id="experiencia"
            className={styles.story}
          >
            <div data-reveal>
              <strong>60</strong>
              <h2>SEGUNDOS</h2>
              <p>SON 1 MINUTO.</p>
            </div>

            <div data-reveal>
              <strong>60</strong>
              <h2>MINUTOS</h2>
              <p>SON 1 HORA.</p>
            </div>

            <h2
              data-reveal
              className={styles.storyFinal}
            >
              ¡Y LA MEJOR HORA ES LA HORA
              DE COMPARTIR!
            </h2>
          </section>

          <Countdown />

          <section
            className={styles.eventInfo}
            id="evento"
          >
            <p className={styles.eyebrow}>
              SAVE THE DATE
            </p>

            <h2>EL ENCUENTRO</h2>

            <div className={styles.eventRow}>
              <CalendarDays size={28} />

              <div>
                <h3>{EVENT.dateLabel}</h3>
                <p>{EVENT.timeLabel}</p>
              </div>
            </div>

            <div className={styles.eventRow}>
              <MapPin size={28} />

              <div>
                <h3>{EVENT.venue}</h3>
                <p>{EVENT.address}</p>
                <p>{EVENT.city}</p>
              </div>
            </div>

            <a
              className={styles.outlineButton}
              href={EVENT.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MapPin size={18} />
              CÓMO LLEGAR
            </a>

            <div className={styles.dressCode}>
              <small>DRESS CODE</small>
              <h3>{EVENT.dressCode}</h3>
            </div>

            <a
              className={styles.primaryButton}
              href="#confirmacion"
            >
              <Ticket size={21} />
              CONSEGUÍ TU ENTRADA
            </a>
          </section>

          <section
            id="confirmacion"
            ref={rsvpRef}
            className={styles.rsvp}
          >
            <p className={styles.eyebrow}>
              THE GUEST LIST
            </p>

            {error && (
              <p role="alert" className={styles.error}>
                {error}
              </p>
            )}

            {!authReady || hydrating ? (
              <div
                className={styles.loading}
                role="status"
              >
                <LoaderCircle size={30} />
                Cargando tu invitación...
              </div>
            ) : !user ? (
              <>
                <h2>¿NOS VEMOS EN LA PISTA?</h2>

                <p>
                  Confirmá tu asistencia y la de tus
                  acompañantes con una sola cuenta.
                </p>

                <button
                  className={styles.googleButton}
                  onClick={handleLogin}
                  disabled={loading}
                >
                  {loading
                    ? "Conectando..."
                    : "Continuar con Google"}
                </button>
              </>
            ) : saved && !editing ? (
              <div className={styles.success}>
                <Check size={45} />

                <h2>
                  {saved.status === "confirmed"
                    ? "¡NOS VEMOS EN LA PISTA!"
                    : "¡GRACIAS POR AVISAR!"}
                </h2>

                <p>
                  {saved.status === "confirmed"
                    ? `${1 + saved.companions.length} asistentes confirmados.`
                    : "Tu respuesta quedó registrada."}
                </p>

                {saved.status === "confirmed" && (
                  <div className={styles.ticketList}>
                    {[
                      saved.fullName,
                      ...saved.companions,
                    ].map((name, index) => (
                      <DigitalTicket
                        key={`${name}-${index}`}
                        name={name}
                      />
                    ))}
                  </div>
                )}

                <button
                  className={styles.outlineButton}
                  onClick={() => setEditing(true)}
                >
                  MODIFICAR RESPUESTA
                </button>
              </div>
            ) : (
              <form
                className={styles.form}
                onSubmit={handleSubmit}
              >
                <h2>¿NOS ACOMPAÑÁS?</h2>

                <label htmlFor="fullName">
                  Tu nombre y apellido
                </label>

                <input
                  id="fullName"
                  value={fullName}
                  onChange={(event) =>
                    setFullName(event.target.value)
                  }
                  required
                  minLength={2}
                  maxLength={100}
                  autoComplete="name"
                  disabled={loading}
                />

                <div className={styles.options}>
                  <button
                    type="button"
                    aria-pressed={status === "confirmed"}
                    data-selected={
                      status === "confirmed"
                    }
                    onClick={() => setStatus("confirmed")}
                    disabled={loading}
                  >
                    ¡NO ME LO PIERDO!
                  </button>

                  <button
                    type="button"
                    aria-pressed={status === "declined"}
                    data-selected={status === "declined"}
                    onClick={() => setStatus("declined")}
                    disabled={loading}
                  >
                    NO VOY A PODER
                  </button>
                </div>

                {status === "confirmed" && (
                  <>
                    {companions.map((name, index) => (
                      <div
                        key={index}
                        className={styles.companion}
                      >
                        <label htmlFor={`guest-${index}`}>
                          Acompañante {index + 1}
                        </label>

                        <div>
                          <input
                            id={`guest-${index}`}
                            value={name}
                            placeholder="Nombre y apellido"
                            required
                            minLength={2}
                            maxLength={100}
                            disabled={loading}
                            onChange={(event) =>
                              setCompanions((previous) =>
                                previous.map((item, i) =>
                                  i === index
                                    ? event.target.value
                                    : item
                                )
                              )
                            }
                          />

                          <button
                            type="button"
                            aria-label={`Eliminar acompañante ${index + 1}`}
                            disabled={loading}
                            onClick={() =>
                              setCompanions((previous) =>
                                previous.filter(
                                  (_, i) => i !== index
                                )
                              )
                            }
                          >
                            <Trash2 size={19} />
                          </button>
                        </div>
                      </div>
                    ))}

                    <button
                      type="button"
                      className={styles.outlineButton}
                      disabled={
                        loading ||
                        companions.length >=
                          EVENT.maxCompanions
                      }
                      onClick={() =>
                        setCompanions((previous) => [
                          ...previous,
                          "",
                        ])
                      }
                    >
                      <Plus size={20} />
                      AGREGAR ACOMPAÑANTE
                    </button>

                    <p className={styles.attendeeCount}>
                      TOTAL: {1 + companions.length}
                      {" "}ASISTENTES
                    </p>
                  </>
                )}

                <button
                  type="submit"
                  className={styles.primaryButton}
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <LoaderCircle size={20} />
                      GUARDANDO...
                    </>
                  ) : (
                    "CONFIRMAR MI RESPUESTA"
                  )}
                </button>
              </form>
            )}

            {user && (
              <button
                className={styles.skipButton}
                disabled={loading || hydrating}
                onClick={handleLogout}
              >
                Cerrar sesión
              </button>
            )}
          </section>
        </main>

        <footer className={styles.footer}>
          <h2>ARIEL 60th FEST</h2>
          <p>LA MEJOR HORA ES LA HORA DE COMPARTIR.</p>
        </footer>
      </div>
    </div>
  );
}

export default App;
