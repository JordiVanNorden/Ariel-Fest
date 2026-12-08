import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

import { flushSync } from "react-dom";

import { signInAnonymously } from "firebase/auth";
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
  getRSVP,
  saveRSVP,
  RSVPConflictError,
  RSVPReadAfterSaveError,
} from "./services/rsvp.service";

import type {
  AttendanceStatus,
  RSVPInput,
  RSVP,
} from "./types/rsvp";

import { rsvpSchema } from "./schemas/rsvp.schema";
import { formatWait, remainingWaitMs, sameRevision } from "./utils/rsvpRateLimit";

import styles from "./App.module.css";

gsap.registerPlugin(ScrollTrigger);

let anonymousSession: Promise<User> | null = null;

function ensureGuestSession(): Promise<User> {
  if (!anonymousSession) {
    anonymousSession = (async () => {
      await auth.authStateReady();
      // Keep existing Google sessions so earlier RSVPs remain accessible.
      return auth.currentUser ?? (await signInAnonymously(auth)).user;
    })().finally(() => { anonymousSession = null; });
  }
  return anonymousSession;
}

// Only timeout reads/authentication, never an in-flight write.
function withReadTimeout<T>(operation: Promise<T>, ms = 12000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("RSVP_READ_TIMEOUT")), ms);
    operation.then(
      (value) => { window.clearTimeout(timer); resolve(value); },
      (cause: unknown) => { window.clearTimeout(timer); reject(cause); }
    );
  });
}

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

  /* RSVP STATE */

  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(false);
  const [connectionNotice, setConnectionNotice] = useState("");
  const [reviewRequired, setReviewRequired] = useState(false);

  const [fullName, setFullName] = useState("");

  const [status, setStatus] =
    useState<AttendanceStatus>("confirmed");

  const [companions, setCompanions] =
    useState<string[]>([]);

  const [saved, setSaved] =
    useState<RSVP | null>(null);

  const [editing, setEditing] = useState(false);
  const [clock, setClock] = useState(() => Date.now());
  const waitMs = remainingWaitMs(saved, clock);

  useEffect(() => {
    if (!saved) return;
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [saved]);

  const [error, setError] = useState("");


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

  const transitionBallRef =
    useRef<HTMLDivElement | null>(null);

  const enteringRef = useRef(false);
  const savingRef = useRef(false);
  const submitVersion = useRef(0);
  const transitionFinishRef = useRef<(() => void) | null>(null);
  const draftTouched = useRef(false);
  const baseline = useRef<RSVP | null>(null);

  /* =========================================
     AUTHENTICATION AND RSVP RECOVERY
     ========================================= */

  // Recover existing sessions in the background, without creating a new user.
    useEffect(() => {
      if (!started) return;

      let active = true;
      const version = submitVersion.current;

      void (async () => {
        try {
          await withReadTimeout(auth.authStateReady());

          if (
            !active ||
            version !== submitVersion.current ||
            savingRef.current ||
            !auth.currentUser
          ) return;

          setChecking(true);
        const result = await withReadTimeout(getRSVP());
        if (!active || version !== submitVersion.current || savingRef.current || !result) return;
        setClock(Date.now());
        setSaved(result);
        if (draftTouched.current) {
          setEditing(true);
          setReviewRequired(true);
          setConnectionNotice("Ya existe una respuesta en este navegador. Revisala antes de modificarla.");
          return;
        }
        baseline.current = result;
        setFullName(result.fullName);
        setStatus(result.status);
        setCompanions([...result.companions]);
        setEditing(false);
      } catch (cause) {
        if (!active || version !== submitVersion.current || savingRef.current) return;
        console.error("[RSVP RECOVERY]", cause);
        setConnectionNotice("No pudimos consultar tu respuesta anterior. Podés completar el formulario y reintentar al confirmar.");
      } finally {
        if (active) setChecking(false);
      }
    })();
    return () => { active = false; };
  }, [started]);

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
    const audio = audioRef.current;
    return () => {
      transitionRef.current?.kill();

      transitionBallRef.current?.remove();
      transitionFinishRef.current = null;
      if (audio) gsap.killTweensOf(audio);
    };
  }, []);

  useEffect(() => {
    const onResize = () => transitionFinishRef.current?.();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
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
      gsap.utils
        .toArray<HTMLElement>("[data-reveal]")
        .forEach((element, index) => {
          gsap.fromTo(
            element,
            {
              x: index % 2 === 0 ? -16 : 16,
              y: 16,
              opacity: 0.72,
            },
            {
              x: 0,
              y: 0,
              opacity: 1,
              duration: 0.7,
              ease: "power2.out",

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
    if (enteringRef.current || started) return;
    enteringRef.current = true;

    const opening = openingRef.current;
    const source = openingBallRef.current;
    const destination = heroBallRef.current;
    const audio = audioRef.current;

    if (withMusic && audio) {
      audio.volume = 0.55;
      void audio.play().catch(() => setMuted(true));
    }

    const finish = () => {
      if (!enteringRef.current) return;
      enteringRef.current = false;
      transitionFinishRef.current = null;
      transitionRef.current?.kill();
      transitionRef.current = null;
      transitionBallRef.current?.remove();
      transitionBallRef.current = null;
      if (destination) destination.style.removeProperty("visibility");
      flushSync(() => {
        setStarted(true);
        setTransitioning(false);
      });
      requestAnimationFrame(() => ScrollTrigger.refresh());
    };

    if (!opening || !source || !destination ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finish();
      return;
    }

    // Read geometry once. No per-frame width, height, top or left writes.
    window.scrollTo({ top: 0, behavior: "instant" });
    const from = source.getBoundingClientRect();
    const to = destination.getBoundingClientRect();
    if (!from.width || !to.width) { finish(); return; }
    const cx = (r: DOMRect) => r.left + r.width / 2;
    const cy = (r: DOMRect) => r.top + r.height / 2;
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = window.innerHeight;
    const diameter = Math.hypot(viewportWidth, viewportHeight) * 1.12;
    const overlay = source.cloneNode(true) as HTMLDivElement;
    overlay.className = styles.transitionBall;
    overlay.setAttribute("aria-hidden", "true");
    // Use final size as the base so the final hand-off is pixel-aligned.
    Object.assign(overlay.style, {
      left: `${to.left}px`, top: `${to.top}px`,
      width: `${to.width}px`, height: `${to.height}px`,
    });
    document.body.appendChild(overlay);
    transitionBallRef.current = overlay;
    gsap.set(overlay, {
      x: cx(from) - cx(to), y: cy(from) - cy(to),
      scale: from.width / to.width, force3D: true,
    });
    source.style.visibility = "hidden";
    destination.style.visibility = "hidden";
    flushSync(() => setTransitioning(true));
    transitionFinishRef.current = finish;

    const timeline = gsap.timeline({ onComplete: finish });
    transitionRef.current = timeline;
    timeline
      .to(opening.querySelectorAll(
        `.${styles.openingContent}, .${styles.openingHeader}, .${styles.openingFooter}`
      ), { opacity: 0, y: 10, duration: 0.45, ease: "power2.out" }, 0)
      .to(overlay, {
        x: viewportWidth / 2 - cx(to),
        y: viewportHeight / 2 - cy(to),
        scale: diameter / to.width,
        duration: 0.95, ease: "power2.inOut",
      }, 0)
      .call(() => {
        flushSync(() => setStarted(true));
      })
      .to(overlay, {
        x: 0, y: 0, scale: 1,
        duration: 1.05, ease: "power2.inOut",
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
     RSVP FORM
     ========================================= */

  function handleEdit() {
    if (!saved) return;

    baseline.current = saved;
    draftTouched.current = true;
    setReviewRequired(false);
    setConnectionNotice("");
    setFullName(saved.fullName);
    setStatus(saved.status);
    setCompanions([...saved.companions]);

    setEditing(true);
    setError("");
  }

  function cancelEdit() {
    if (!saved) return;

    baseline.current = saved;
    draftTouched.current = true;
    setReviewRequired(false);
    setConnectionNotice("");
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
      savingRef.current ||
      loading ||
      reviewRequired
    ) {
      return;
    }

    const result = rsvpSchema.safeParse({
      fullName,
      status,
      companions: status === "confirmed" ? companions : [],
    });

    if (!result.success) {
      setError(result.error.issues[0]?.message ?? "Revisá los datos ingresados.");
      return;
    }

    const payload: RSVPInput = result.data;

    savingRef.current = true;
    submitVersion.current += 1;
    setChecking(false);
    setLoading(true);
    setConnectionNotice("");
    setError("");

    try {
      await withReadTimeout(ensureGuestSession());
      // Never interpret a failed read as a missing document.
      const existing = await withReadTimeout(getRSVP());
      if (existing && (!baseline.current || !sameRevision(existing, baseline.current))) {
        setClock(Date.now());
        setSaved(existing);
        setEditing(true);
        setReviewRequired(true);
        setConnectionNotice("Encontramos una respuesta previa. Revisala antes de guardar cambios. Tus datos siguen en el formulario.");
        return;
      }
      if (!existing && baseline.current) {
        setError("La respuesta anterior ya no está disponible. Recargá la página antes de modificarla.");
        return;
      }
      const committed = await saveRSVP(payload, existing);
      baseline.current = committed;
      setClock(Date.now());
      draftTouched.current = false;
      setReviewRequired(false);

      // Celebrate only after Firestore
      // successfully saves the confirmation.

      setSaved(committed);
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
      if (error instanceof RSVPConflictError) {
        if (error.latest) {
          setClock(Date.now());
          setSaved(error.latest);
          setEditing(true);
          setReviewRequired(true);
          setConnectionNotice("Tu respuesta cambió en otra pestaña. Revisala antes de guardar. Tus datos siguen en el formulario.");
        } else {
          setError("La respuesta anterior ya no está disponible. Recargá la página.");
        }
        return;
      }
      if (error instanceof RSVPReadAfterSaveError) {
        setError("Tu respuesta se guardó, pero no pudimos recuperar su estado. Volvé a intentar para consultarla sin duplicarla.");
        return;
      }
      if (error instanceof Error && "code" in error && error.code === "permission-denied") {
        // A rejection does not change the counter or the original timestamp.
        try {
          const latest = await withReadTimeout(getRSVP());
          if (latest) {
            setClock(Date.now());
            setSaved(latest);
            if (!baseline.current || !sameRevision(latest, baseline.current)) {
              setReviewRequired(true);
              setConnectionNotice("Revisá la respuesta más reciente antes de continuar.");
            }
            const remaining = remainingWaitMs(latest, Date.now());
            if (remaining > 0) {
              setError("Todavía no podés modificar tu respuesta. Esperá a que termine la cuenta regresiva.");
              return;
            }
          }
        } catch {
          // Keep the existing draft and show a safe fallback message.
        }
        setError("Firebase rechazó la modificación. Revisá los datos o esperá antes de reintentar. Tus datos siguen en el formulario.");
        return;
      }
      console.error("[RSVP SAVE]", error);

      setError(
        "No pudimos guardar tu respuesta. " +
          "Verificá tu conexión e intentá nuevamente. Tus datos siguen en el formulario."
      );
    } finally {
      savingRef.current = false;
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
          inert={transitioning}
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

      {transitioning && <div className={styles.transitionShield} aria-hidden="true" />}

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

            {checking && !saved && (
              <p role="status" className={styles.formDescription}>
                Consultando si ya tenés una respuesta. Podés completar tus datos mientras tanto.
              </p>
            )}
            {connectionNotice && (
              <p role="status" className={styles.formDescription}>{connectionNotice}</p>
            )}
            {reviewRequired && saved && (
              <button type="button" className={styles.outlineButton} onClick={handleEdit} disabled={loading}>
                CARGAR RESPUESTA ANTERIOR
              </button>
            )}
            {saved && (
              <p className={styles.formDescription}>
                {waitMs > 0 ? (
                  <>Por seguridad, podrás volver a modificar tu respuesta en <strong role="timer">{formatWait(waitMs)}</strong>.</>
                ) : saved.modificationCount < 3 ? (
                  <>Modificaciones libres disponibles: {3 - saved.modificationCount}.</>
                ) : (
                  <>Ya podés modificar tu respuesta.</>
                )}
              </p>
            )}
            {saved && !editing ? (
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
                  disabled={waitMs > 0 || loading}
                >
                  MODIFICAR RESPUESTA
                </button>
              </div>
            ) : (
              <form
                className={styles.form}
                onSubmit={handleSubmit}
                onChange={() => { draftTouched.current = true; }}
                onClickCapture={() => { draftTouched.current = true; }}
              >
                <h2>¿NOS ACOMPAÑÁS?</h2>

                <p className={styles.formDescription}>
                  Completá tus datos y agregá a las
                  personas que vienen con vos. Guardá tus entradas en este navegador.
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
                  placeholder="Nombre y apellido"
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
                  disabled={loading || reviewRequired || waitMs > 0}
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

                {saved && editing && !reviewRequired && (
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
