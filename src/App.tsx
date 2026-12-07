
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

import { flushSync } from "react-dom";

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
import { Flip } from "gsap/Flip";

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

gsap.registerPlugin(ScrollTrigger, Flip);

/* =========================================
   COUNTDOWN
   ========================================= */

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
          : "QUE EMPIECE LA CUENTA REGRESIVA"}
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

      <p className={styles.countdownDate}>
        23 DE DICIEMBRE · 20:30 HS
      </p>
    </section>
  );
}

/* =========================================
   DIGITAL TICKET
   ========================================= */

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

/* =========================================
   MAIN APPLICATION
   ========================================= */

function App() {
  /* EXPERIENCE STATE */

  const [started, setStarted] = useState(false);
  const [transitioning, setTransitioning] =
    useState(false);

  const [muted, setMuted] = useState(true);

  /* AUTHENTICATION STATE */

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  /* RSVP STATE */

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
  const [recoveryError, setRecoveryError] =
    useState(false);

  /* REFERENCES */

  const audioRef = useRef<HTMLAudioElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const openingRef = useRef<HTMLDivElement>(null);
  const openingBallRef =
    useRef<HTMLDivElement>(null);

  const heroBallRef = useRef<HTMLDivElement>(null);

  const rsvpRef = useRef<HTMLElement>(null);

  const transitionRef =
    useRef<gsap.core.Timeline | null>(null);

  const flipRef =
    useRef<gsap.core.Timeline | null>(null);

  const transitionBallRef =
    useRef<HTMLDivElement | null>(null);

  const enteringRef = useRef(false);

  /* =========================================
     AUTHENTICATION AND RSVP RECOVERY
     ========================================= */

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
        setRecoveryError(false);

        setCompanions([]);
        setStatus("confirmed");

        setFullName(
          currentUser?.displayName ?? ""
        );

        if (!currentUser) {
          setHydrating(false);
          return;
        }

        setHydrating(true);

        try {
          const result = await getRSVP();

          if (currentRevision !== revision) {
            return;
          }

          if (result) {
            setSaved(result);

            setFullName(result.fullName);
            setStatus(result.status);
            setCompanions(result.companions);

            setEditing(false);
          } else {
            // First login:
            // open the form without writing to Firestore.

            setSaved(null);
            setEditing(true);
          }
        } catch (error) {
          if (currentRevision !== revision) {
            return;
          }

          console.error(
            "[RSVP RECOVERY]",
            error
          );

          setRecoveryError(true);

          setError(
            "No pudimos recuperar tu confirmación. " +
              "Recargá la página para reintentar."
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

  /* =========================================
     SCROLL LOCK
     ========================================= */

  useEffect(() => {
    const previousOverflow =
      document.body.style.overflow;

    if (!started || transitioning) {
      document.body.style.overflow = "hidden";
    }

    if (!started) {
      window.scrollTo(0, 0);
    }

    return () => {
      document.body.style.overflow =
        previousOverflow;
    };
  }, [started, transitioning]);

  /* =========================================
     ANIMATION CLEANUP
     ========================================= */

  useEffect(() => {
    return () => {
      transitionRef.current?.kill();
      flipRef.current?.kill();

      transitionBallRef.current?.remove();
    };
  }, []);

  /* =========================================
     SCROLL STORYTELLING
     ========================================= */

  useEffect(() => {
    if (!started || transitioning) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (reducedMotion) return;

    const context = gsap.context(() => {
      gsap.fromTo(
        "[data-hero-title]",
        {
          y: 0,
          scale: 1,
        },
        {
          y: -80,
          scale: 0.9,
          ease: "none",

          scrollTrigger: {
            trigger: "[data-hero]",
            start: "top top",
            end: "bottom top",
            scrub: true,
          },
        }
      );

      gsap.utils
        .toArray<HTMLElement>("[data-reveal]")
        .forEach((element, index) => {
          gsap.fromTo(
            element,
            {
              x: index % 2 === 0 ? -60 : 60,
              opacity: 0,
              rotationY:
                index % 2 === 0 ? 12 : -12,
            },
            {
              x: 0,
              opacity: 1,
              rotationY: 0,
              duration: 0.85,
              ease: "power3.out",

              scrollTrigger: {
                trigger: element,
                start: "top 88%",
                once: true,
              },
            }
          );
        });
    }, rootRef);

    ScrollTrigger.refresh();

    return () => context.revert();
  }, [started, transitioning]);

  /* =========================================
     CINEMATIC OPENING
     ========================================= */

  function startExperience(withMusic = true) {
    if (enteringRef.current || started) {
      return;
    }

    enteringRef.current = true;

    const opening = openingRef.current;
    const sourceBall = openingBallRef.current;
    const destinationBall = heroBallRef.current;
    const audio = audioRef.current;

    /*
     * The audio is started directly from the
     * user's gesture to comply with mobile
     * autoplay restrictions.
     */

    if (withMusic && audio) {
      audio.volume = 0;

      void audio
        .play()
        .then(() => {
          setMuted(false);

          gsap.to(audio, {
            volume: 0.55,
            duration: 2,
            delay: 0.8,
            ease: "power2.out",
          });
        })
        .catch(() => {
          setMuted(true);
        });
    }

    const finish = () => {
      transitionBallRef.current?.remove();
      transitionBallRef.current = null;

      if (destinationBall) {
        gsap.set(destinationBall, {
          clearProps: "visibility,opacity",
        });
      }

      enteringRef.current = false;

      setStarted(true);
      setTransitioning(false);

      requestAnimationFrame(() => {
        ScrollTrigger.refresh();
      });
    };

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (
      !opening ||
      !sourceBall ||
      !destinationBall ||
      reducedMotion
    ) {
      finish();
      return;
    }

    setTransitioning(true);

    window.scrollTo(0, 0);

    const sourceRect =
      sourceBall.getBoundingClientRect();

    /*
     * Create a temporary ball above the entire
     * application. This avoids clipping and
     * positioning conflicts during the zoom.
     */

    const floatingBall =
      sourceBall.cloneNode(true) as HTMLDivElement;

    floatingBall.className =
      styles.transitionBall;

    floatingBall.setAttribute(
      "aria-hidden",
      "true"
    );

    Object.assign(floatingBall.style, {
      position: "fixed",
      top: `${sourceRect.top}px`,
      left: `${sourceRect.left}px`,
      width: `${sourceRect.width}px`,
      height: `${sourceRect.height}px`,
      margin: "0",
      zIndex: "9999",
      pointerEvents: "none",
    });

    document.body.appendChild(floatingBall);

    transitionBallRef.current = floatingBall;

    gsap.set(sourceBall, {
      visibility: "hidden",
    });

    const targetDiameter =
      Math.hypot(
        window.innerWidth,
        window.innerHeight
      ) * 1.05;
    const timeline = gsap.timeline();

    transitionRef.current = timeline;

    timeline
      .to(
        opening.querySelectorAll(
          `.${styles.openingContent},
           .${styles.openingHeader},
           .${styles.openingFooter}`
        ),
        {
          opacity: 0,
          y: 18,
          duration: 0.35,
        },
        0
      )
      .to(
        floatingBall,
        {
          width: targetDiameter,
          height: targetDiameter,
          top:
            (window.innerHeight - targetDiameter) / 2,
          left:
            (window.innerWidth - targetDiameter) / 2,
          duration: 1.15,
          ease: "power2.inOut",
        },
        0
      )
      .call(() => {
        const state =
          Flip.getState(floatingBall);

        /*
         * Reveal the next scene while the
         * disco ball still covers the screen.
         */

        flushSync(() => {
          setStarted(true);
        });

        gsap.set(destinationBall, {
          visibility: "hidden",
        });

        const destinationRect =
          destinationBall.getBoundingClientRect();

        gsap.set(floatingBall, {
          top: destinationRect.top,
          left: destinationRect.left,
          width: destinationRect.width,
          height: destinationRect.height,
        });

        flipRef.current = Flip.from(state, {
          targets: floatingBall,
          scale: true,
          duration: 1.3,
          ease: "power2.inOut",
          onComplete: finish,
        });
      });
  }

  /* =========================================
     AUDIO CONTROL
     ========================================= */

  async function toggleAudio() {
    const audio = audioRef.current;

    if (!audio) return;

    gsap.killTweensOf(audio);

    if (audio.paused) {
      try {
        audio.volume = 0.55;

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

  /* =========================================
     GOOGLE AUTHENTICATION
     ========================================= */

  async function handleLogin() {
    setLoading(true);
    setError("");

    try {
      // Authentication only.
      // Never save an RSVP here.

      await signInWithGoogle();
    } catch (error) {
      console.error("[AUTH]", error);

      setError(
        "No pudimos iniciar sesión. " +
          "Si estás en WhatsApp, abrí la " +
          "invitación en Chrome o Safari " +
          "e intentá nuevamente."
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
      setError(
        "No pudimos cerrar la sesión."
      );
    }
  }

  /* =========================================
     RSVP FORM
     ========================================= */

  function handleEdit() {
    if (!saved) return;

    setFullName(saved.fullName);
    setStatus(saved.status);
    setCompanions([...saved.companions]);

    setEditing(true);
    setError("");
  }

  function cancelEdit() {
    if (!saved) return;

    setFullName(saved.fullName);
    setStatus(saved.status);
    setCompanions([...saved.companions]);

    setEditing(false);
    setError("");
  }

  function addCompanion() {
    setCompanions((previous) => {
      if (
        previous.length >= EVENT.maxCompanions
      ) {
        return previous;
      }

      return [...previous, ""];
    });
  }

  function updateCompanion(
    index: number,
    name: string
  ) {
    setCompanions((previous) =>
      previous.map((item, itemIndex) =>
        itemIndex === index ? name : item
      )
    );
  }

  function removeCompanion(index: number) {
    setCompanions((previous) =>
      previous.filter(
        (_, itemIndex) => itemIndex !== index
      )
    );
  }

  /* =========================================
     SUCCESS ANIMATION
     ========================================= */

  function celebrate() {
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (reducedMotion) return;

    const colors = [
      "#ff0875",
      "#ff5408",
      "#d0e900",
      "#f9e6b0",
    ];

    void confetti({
      particleCount: 100,
      angle: 60,
      spread: 75,
      origin: {
        x: 0,
        y: 0.65,
      },
      colors,
      disableForReducedMotion: true,
    });

    void confetti({
      particleCount: 100,
      angle: 120,
      spread: 75,
      origin: {
        x: 1,
        y: 0.65,
      },
      colors,
      disableForReducedMotion: true,
    });

    if ("vibrate" in navigator) {
      navigator.vibrate(100);
    }
  }

  /* =========================================
     SAVE RSVP
     ========================================= */

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      loading ||
      hydrating ||
      !user ||
      recoveryError
    ) {
      return;
    }

    const cleanName = fullName.trim();

    const cleanCompanions =
      status === "confirmed"
        ? companions.map((name) => name.trim())
        : [];

    const names = [
      cleanName,
      ...cleanCompanions,
    ];

    if (
      names.some(
        (name) =>
          name.length < 2 ||
          name.length > 100
      )
    ) {
      setError(
        "Completá correctamente todos los nombres."
      );

      return;
    }

    const normalizedNames = names.map((name) =>
      name
        .normalize("NFC")
        .replace(/\s+/g, " ")
        .toLocaleLowerCase("es-AR")
    );

    if (
      new Set(normalizedNames).size !==
      normalizedNames.length
    ) {
      setError(
        "Hay nombres repetidos en esta confirmación."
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

      // Celebrate only after Firestore
      // successfully saves the confirmation.

      setSaved(payload);
      setEditing(false);

      if (payload.status === "confirmed") {
        celebrate();
      }

      requestAnimationFrame(() => {
        ScrollTrigger.refresh();

        rsvpRef.current?.scrollIntoView({
          block: "start",
        });
      });
    } catch (error) {
      console.error("[RSVP SAVE]", error);

      setError(
        "No pudimos guardar tu respuesta. " +
          "Verificá tu conexión e intentá nuevamente."
      );
    } finally {
      setLoading(false);
    }
  }

  /* =========================================
     RENDER
     ========================================= */

  return (
    <div
      ref={rootRef}
      className={styles.app}
    >
      <audio
        ref={audioRef}
        src="/audio/Boogie.mp3"
        loop
        preload="none"
        onPlay={() => setMuted(false)}
        onPause={() => setMuted(true)}
      />

      {/* =====================================
          OPENING
          ===================================== */}

      {!started && (
        <div
          ref={openingRef}
          className={styles.opening}
          aria-busy={transitioning}
        >
          <div className={styles.openingBackdropGlow} />
          <div className={styles.openingGrain} />
          <div className={styles.openingFrame} />
          <div className={styles.openingAmbient} />

          <header className={styles.openingHeader}>
            <span>CÓRDOBA, ARGENTINA</span>
            <div className={styles.openingHeaderLine} />
            <span>23 — 12 — 2026</span>
          </header>

          <div
            className={styles.openingStage}
            aria-hidden="true"
          >
            <div className={styles.stageCable} />

            <div className={styles.stageLightLeft}>
              <span />
            </div>

            <div className={styles.stageLightRight}>
              <span />
            </div>

            <div
              ref={openingBallRef}
              className={styles.openingDiscoBall}
            >
              <div className={styles.ballShadow} />
              <div className={styles.ballCoreGlow} />
              <div className={styles.mirrorTiles} />
              <div className={styles.mirrorReflection} />
              <div className={styles.mirrorSpecular} />
              <div className={styles.mirrorSparkles}>
                <span />
                <span />
                <span />
                <span />
              </div>
            </div>

            <div className={styles.ballAura} />

            <span className={styles.stageStarOne}>✦</span>
            <span className={styles.stageStarTwo}>✦</span>
            <span className={styles.stageStarThree}>✦</span>
            <span className={styles.stageStarFour}>✦</span>

            <div className={styles.stageOrbit} />
          </div>

          <div className={styles.openingContent}>
            <div className={styles.openingEdition}>
              <span />
              ONE NIGHT ONLY
              <span />
            </div>

            <h2 className={styles.openingHeadline}>
              <span>¿ESTÁS LISTO</span>
              <strong>PARA EL FEST?</strong>
            </h2>

            <p className={styles.openingDescription}>
              60 años. Una noche. Muchas historias.
            </p>

            <button
              className={styles.enterButton}
              onClick={() => startExperience(true)}
              disabled={transitioning}
            >
              <span className={styles.playSymbol} />

              <span className={styles.enterButtonText}>
                <span>ENCENDÉ LA FIESTA</span>
                <small>TOCÁ PARA INGRESAR</small>
              </span>
            </button>

            <div className={styles.soundHint}>
              <Volume2 size={14} />
              <span>EXPERIENCIA CON SONIDO</span>
            </div>

            <button
              className={styles.silentEntry}
              onClick={() => startExperience(false)}
              disabled={transitioning}
            >
              Continuar sin música
            </button>
          </div>

          <footer className={styles.openingFooter}>
            <span>ARIEL FEST</span>
            <span>EST. 1966</span>
            <span>60th EDITION</span>
          </footer>
        </div>
      )}
      {/* =====================================
          MAIN EXPERIENCE
          ===================================== */}

      <div inert={!started || transitioning}>
        {started && !transitioning && (
          <button
            className={styles.audioControl}
            onClick={toggleAudio}
            aria-label={
              muted
                ? "Activar música"
                : "Silenciar música"
            }
          >
            {muted ? (
              <VolumeX size={21} />
            ) : (
              <Volume2 size={21} />
            )}
          </button>
        )}

        <main>
          {/* HERO */}

          <section
            data-hero
            className={`${styles.hero} ${
              started ? styles.heroActive : ""
            }`}
          >
            <div
              className={styles.spotlightLeft}
            />

            <div
              className={styles.spotlightRight}
            />

            <div
              ref={heroBallRef}
              className={styles.discoBall}
            >
              <div className={styles.mirrorTiles} />

              <div
                className={styles.mirrorReflection}
              />
            </div>

            <span className={styles.starOne}>
              ✦
            </span>

            <span className={styles.starTwo}>
              ✦
            </span>

            <span className={styles.starThree}>
              ✦
            </span>

            <div
              data-hero-title
              className={styles.heroTitle}
            >
              <p className={styles.eyebrow}>
                CÓRDOBA · 2026 EDITION
              </p>

              <h1>
                <span>ARIEL</span>

                <strong>
                  60<sup>th</sup>
                </strong>

                <span>FEST</span>
              </h1>

              <p className={styles.heroDate}>
                23 DIC · 20:30 HS
              </p>

              <a
                href="#confirmacion"
                className={styles.heroCTA}
              >
                <Ticket size={22} />

                {saved?.status === "confirmed"
                  ? "VER MIS ENTRADAS"
                  : saved?.status === "declined"
                    ? "VER MI RESPUESTA"
                    : "CONFIRMÁ TU ASISTENCIA"}
              </a>
            </div>

            <a
              href="#experiencia"
              className={styles.scrollIndicator}
            >
              DESCUBRÍ EL FEST

              <ArrowDown size={25} />
            </a>
          </section>

          {/* STORYTELLING */}

          <section
            id="experiencia"
            className={styles.story}
          >
            <div className={styles.storyChapter}>
              <div
                data-reveal
                className={styles.storyChapterInner}
              >
                <small>
                  THE MAIN EVENT · 1966—2026
                </small>

                <strong>60</strong>

                <h2>AÑOS BIEN VIVIDOS.</h2>
              </div>
            </div>

            <div className={styles.storyChapter}>
              <div
                data-reveal
                className={styles.storyChapterInner}
              >
                <strong>1</strong>

                <h2>NOCHE INOLVIDABLE.</h2>
              </div>
            </div>

            <div className={styles.storyChapter}>
              <div
                data-reveal
                className={styles.storyChapterInner}
              >
                <strong>∞</strong>

                <h2>MOTIVOS PARA FESTEJAR.</h2>
              </div>
            </div>

            <div className={styles.storyClosing}>
              <div data-reveal>
                <h2>
                  LA VIDA NO TIENE BIS.

                  <span>
                    ESTA NOCHE, SÍ.
                  </span>
                </h2>

                <p>ARIEL 60th FEST</p>
              </div>
            </div>
          </section>

          {/* COUNTDOWN */}

          <Countdown />

          {/* EVENT INFORMATION */}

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

              {saved?.status === "confirmed"
                ? "VER MIS ENTRADAS"
                : "CONFIRMÁ TU ASISTENCIA"}
            </a>
          </section>

          {/* RSVP */}

          <section
            id="confirmacion"
            ref={rsvpRef}
            className={styles.rsvp}
          >
            <p className={styles.eyebrow}>
              THE GUEST LIST
            </p>

            {error && (
              <p
                role="alert"
                className={styles.error}
              >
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
                <h2>
                  ¿NOS VEMOS EN LA PISTA?
                </h2>

                <p>
                  Confirmá tu asistencia y la de
                  tus acompañantes con una sola cuenta.
                </p>

                <button
                  className={styles.googleButton}
                  onClick={handleLogin}
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <LoaderCircle size={20} />

                      Conectando...
                    </>
                  ) : (
                    "Continuar con Google"
                  )}
                </button>
              </>
            ) : recoveryError ? (
              <button
                className={styles.outlineButton}
                onClick={() =>
                  window.location.reload()
                }
              >
                REINTENTAR
              </button>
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
                    ? `${
                        1 + saved.companions.length
                      } ${
                        saved.companions.length === 0
                          ? "asistente confirmado"
                          : "asistentes confirmados"
                      }.`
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
                  onClick={handleEdit}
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

                <p className={styles.formDescription}>
                  Completá tus datos y agregá a las
                  personas que vienen con vos.
                </p>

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
                    aria-pressed={
                      status === "confirmed"
                    }
                    data-selected={
                      status === "confirmed"
                    }
                    onClick={() =>
                      setStatus("confirmed")
                    }
                    disabled={loading}
                  >
                    ¡NO ME LO PIERDO!
                  </button>

                  <button
                    type="button"
                    aria-pressed={
                      status === "declined"
                    }
                    data-selected={
                      status === "declined"
                    }
                    onClick={() =>
                      setStatus("declined")
                    }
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
                              updateCompanion(
                                index,
                                event.target.value
                              )
                            }
                          />

                          <button
                            type="button"
                            aria-label={
                              `Eliminar acompañante ${index + 1}`
                            }
                            disabled={loading}
                            onClick={() =>
                              removeCompanion(index)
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
                      onClick={addCompanion}
                    >
                      <Plus size={20} />

                      AGREGAR ACOMPAÑANTE
                    </button>

                    <p className={styles.attendeeCount}>
                      TOTAL: {1 + companions.length}
                      {" "}
                      {companions.length === 0
                        ? "ASISTENTE"
                        : "ASISTENTES"}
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

                {saved && editing && (
                  <button
                    type="button"
                    className={styles.skipButton}
                    onClick={cancelEdit}
                    disabled={loading}
                  >
                    Cancelar modificación
                  </button>
                )}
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

          <p>
            60 AÑOS. UNA NOCHE. MUCHAS HISTORIAS.
          </p>
        </footer>
      </div>
    </div>
  );
}

export default App;
