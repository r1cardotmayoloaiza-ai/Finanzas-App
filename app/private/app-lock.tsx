"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Delete, Fingerprint, Grid3x3, KeyRound, Lock, ShieldCheck, Trash2, UserRound } from "lucide-react";

type LockConfig = {
  enabled: boolean;
  salt: string;
  patternHash: string;
  method?: "pattern" | "pin";
  biometricId?: string;
};

const STORAGE_KEY = "finanza:app_lock_v1";
const LOCK_SESSION_KEY = "finanza:app_unlocked";
const DOTS = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;

function toBase64Url(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let bin = "";
  bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str: string): ArrayBuffer {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

async function hashPattern(salt: string, pattern: number[]): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${pattern.join("-")}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return toBase64Url(digest);
}

async function hashPin(salt: string, pin: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: 210000 }, key, 256);
  return toBase64Url(bits);
}

function randomBytes(length: number): Uint8Array<ArrayBuffer> {
  const buf = new ArrayBuffer(length);
  const bytes = new Uint8Array(buf);
  crypto.getRandomValues(bytes);
  return bytes;
}

export function readLockConfig(): LockConfig | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LockConfig>;
    if (parsed && typeof parsed.enabled === "boolean" && parsed.salt && parsed.patternHash) {
      return parsed as LockConfig;
    }
  } catch {}
  return null;
}

function saveLockConfig(cfg: LockConfig | null) {
  try {
    if (!cfg) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {}
}

function dotCenter(index: number) {
  const col = index % 3;
  const row = Math.floor(index / 3);
  return { x: 40 + col * 80, y: 40 + row * 80 };
}

function PatternPad({
  onComplete,
  error,
  disabled,
}: {
  onComplete: (pattern: number[]) => void;
  error?: boolean;
  disabled?: boolean;
}) {
  const [selected, setSelected] = useState<number[]>([]);
  const [drawing, setDrawing] = useState(false);
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const selectedRef = useRef<number[]>([]);

  const pointFromEvent = (clientX: number, clientY: number) => {
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const x = ((clientX - rect.left) / rect.width) * 240;
    const y = ((clientY - rect.top) / rect.height) * 240;
    return { x, y };
  };

  const hitDot = (x: number, y: number): number | null => {
    for (const idx of DOTS) {
      const c = dotCenter(idx);
      if (Math.hypot(x - c.x, y - c.y) <= 28) return idx;
    }
    return null;
  };

  const pushDot = (idx: number | null) => {
    if (idx === null) return;
    if (!selectedRef.current.includes(idx)) {
      const next = [...selectedRef.current, idx];
      selectedRef.current = next;
      setSelected(next);
    }
  };

  const finish = () => {
    if (!drawing) return;
    setDrawing(false);
    setCursor(null);
    const pattern = selectedRef.current;
    selectedRef.current = [];
    setSelected([]);
    if (pattern.length > 0) onComplete(pattern);
  };

  return (
    <div
      ref={boardRef}
      className={`fin-pattern ${error ? "is-error" : ""}`}
      role="application"
      aria-label="Cuadrícula de patrón de 9 puntos"
      onPointerDown={(e) => {
        if (disabled) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const pt = pointFromEvent(e.clientX, e.clientY);
        if (!pt) return;
        setDrawing(true);
        setCursor(pt);
        selectedRef.current = [];
        setSelected([]);
        pushDot(hitDot(pt.x, pt.y));
      }}
      onPointerMove={(e) => {
        if (!drawing || disabled) return;
        const pt = pointFromEvent(e.clientX, e.clientY);
        if (!pt) return;
        setCursor(pt);
        pushDot(hitDot(pt.x, pt.y));
      }}
      onPointerUp={finish}
      onPointerCancel={finish}
    >
      <svg viewBox="0 0 240 240" aria-hidden="true">
        {selected.length > 1 &&
          selected.slice(1).map((dot, i) => {
            const from = dotCenter(selected[i]);
            const to = dotCenter(dot);
            return <line key={`${selected[i]}-${dot}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} />;
          })}
        {drawing && selected.length > 0 && cursor && (
          <line
            x1={dotCenter(selected[selected.length - 1]).x}
            y1={dotCenter(selected[selected.length - 1]).y}
            x2={cursor.x}
            y2={cursor.y}
          />
        )}
      </svg>
      {DOTS.map((idx) => (
        <span key={idx} className={selected.includes(idx) ? "is-active" : ""} />
      ))}
    </div>
  );
}

export function AppLockGate({
  locked,
  config,
  displayName,
  onUnlock,
  logout,
}: {
  locked: boolean;
  config: LockConfig | null;
  displayName?: string;
  onUnlock: () => void;
  logout: () => Promise<void>;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pin, setPin] = useState("");
  const [inputOpen, setInputOpen] = useState(false);
  const verifyingPin = useRef(false);

  const firstName = (displayName || "").trim().split(/\s+/)[0] || "";

  const tryBiometric = useCallback(async (silent = false) => {
    if (!config?.biometricId || typeof PublicKeyCredential === "undefined" || !navigator.credentials) return;
    setBusy(true);
    if (!silent) setError("");
    try {
      const cred = await navigator.credentials.get({
        publicKey: {
          challenge: randomBytes(32),
          allowCredentials: [{ id: fromBase64Url(config.biometricId), type: "public-key", transports: ["internal"] }],
          userVerification: "required",
          timeout: 60000,
        },
      });
      if (cred) onUnlock();
      else if (!silent) setError("No se pudo verificar el desbloqueo del dispositivo.");
    } catch {
      if (!silent) setError("No se completó la huella. Usa tu PIN o patrón, o intenta de nuevo.");
    } finally {
      setBusy(false);
    }
  }, [config?.biometricId, onUnlock]);

  useEffect(() => {
    if (!locked) {
      setInputOpen(false);
      setPin("");
      setError("");
      return;
    }
    if (config?.biometricId) {
      const id = window.setTimeout(() => void tryBiometric(true), 250);
      return () => window.clearTimeout(id);
    }
  }, [locked, config?.biometricId, tryBiometric]);

  const verifyPin = useCallback(async (value: string) => {
    if (!config || !/^\d{6}$/.test(value) || verifyingPin.current) return;
    verifyingPin.current = true;
    setBusy(true);
    try {
      if (await hashPin(config.salt, value) === config.patternHash) { setPin(""); setError(""); onUnlock(); }
      else { setPin(""); setError("PIN incorrecto. Inténtalo de nuevo."); }
    } catch { setPin(""); setError("No se pudo validar el PIN. Inténtalo de nuevo."); }
    finally { verifyingPin.current = false; setBusy(false); }
  }, [config, onUnlock]);

  const appendDigit = useCallback((digit: string) => {
    if (busy) return;
    setError("");
    setPin((prev) => {
      if (prev.length >= 6) return prev;
      const next = prev + digit;
      if (next.length === 6) void verifyPin(next);
      return next;
    });
  }, [busy, verifyPin]);

  const popDigit = useCallback(() => {
    if (busy) return;
    setError("");
    setPin((prev) => prev.slice(0, -1));
  }, [busy]);

  useEffect(() => {
    if (!locked || !inputOpen || config?.method !== "pin") return;
    const onKey = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        appendDigit(e.key);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        popDigit();
      } else if (e.key === "Escape") {
        setInputOpen(false);
        setPin("");
        setError("");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [locked, inputOpen, config?.method, appendDigit, popDigit]);

  if (!locked || !config?.enabled) return null;

  const verifyPattern = async (pattern: number[]) => {
    if (pattern.length < 4) {
      setError("Une al menos 4 puntos.");
      return;
    }
    const candidate = await hashPattern(config.salt, pattern);
    if (candidate === config.patternHash) {
      setError("");
      onUnlock();
    } else {
      setError("Patrón incorrecto. Inténtalo de nuevo.");
    }
  };

  const isPin = config.method === "pin";

  return (
    <div className="fin-lock-overlay fin-lock-lulo" role="dialog" aria-modal="true" aria-labelledby="fin-lock-title">
      <video
        className="fin-lock-video"
        src="/finanza-access-bg.mp4"
        poster="/finanza-access-poster.jpg"
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        aria-hidden="true"
      />
      <div className="fin-lock-scrim" aria-hidden="true" />

      <div className="fin-lock-stage">
        <header className="fin-lock-hero">
          <div className="fin-lock-brand">
            <img src="/finanza-isotipo.png" alt="" width={42} height={42} className="fin-lock-logo" />
            <span>FINANZA</span>
          </div>
          <h2 id="fin-lock-title">{firstName ? `¡Hola, ${firstName}!` : "¡Hola de nuevo!"}</h2>
          <p className="fin-lock-tagline">Tu dinero, claro y seguro en un solo lugar.</p>
        </header>

        {!inputOpen ? (
          <div className="fin-lock-menu">
            <button
              type="button"
              className={`fin-lock-btn-glass ${!config.biometricId ? "is-primary-only" : ""}`}
              disabled={busy}
              onClick={() => {
                setError("");
                setPin("");
                setInputOpen(true);
              }}
            >
              {isPin ? <KeyRound size={18} /> : <Grid3x3 size={18} />}
              <span>{isPin ? "Entrar con PIN" : "Entrar con patrón"}</span>
            </button>

            {config.biometricId && (
              <button
                type="button"
                className="fin-lock-btn-bio"
                disabled={busy}
                onClick={() => void tryBiometric(false)}
              >
                <span>{busy ? "Verificando…" : "Entrar con huella"}</span>
                <Fingerprint size={21} />
              </button>
            )}

            {error && (
              <p className="fin-lock-error fin-lock-error-pill" role="alert">
                {error}
              </p>
            )}

            <form action={logout} className="fin-lock-other-form">
              <button type="submit" className="fin-lock-other">
                <UserRound size={15} />
                <span>Entrar con otro usuario</span>
              </button>
            </form>
          </div>
        ) : (
          <div className="fin-lock-pad-sheet">
            <div className="fin-lock-pad-head">
              <button
                type="button"
                className="fin-lock-back"
                disabled={busy}
                onClick={() => {
                  setInputOpen(false);
                  setPin("");
                  setError("");
                }}
              >
                <ArrowLeft size={16} />
                <span>Volver</span>
              </button>
              <strong>{isPin ? "Ingresa tu PIN" : "Dibuja tu patrón"}</strong>
              <span className="fin-lock-pad-spacer" />
            </div>

            {isPin ? (
              <div className="fin-lock-keypad-wrap">
                <div className={`fin-pin-dots ${error ? "is-error" : ""}`} aria-label={`PIN: ${pin.length} de 6 dígitos`}>
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <span key={i} className={i < pin.length ? "is-filled" : ""} />
                  ))}
                </div>
                <span className="fin-lock-hint" aria-live="polite">
                  {busy ? "Verificando PIN…" : "Se abrirá automáticamente al completar 6 dígitos"}
                </span>

                <div className="fin-numpad" role="group" aria-label="Teclado numérico de PIN">
                  {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                    <button key={d} type="button" disabled={busy} onClick={() => appendDigit(d)}>
                      {d}
                    </button>
                  ))}
                  {config.biometricId ? (
                    <button
                      type="button"
                      className="is-util"
                      disabled={busy}
                      aria-label="Usar huella"
                      onClick={() => void tryBiometric(false)}
                    >
                      <Fingerprint size={20} />
                    </button>
                  ) : (
                    <span aria-hidden="true" />
                  )}
                  <button type="button" disabled={busy} onClick={() => appendDigit("0")}>
                    0
                  </button>
                  <button
                    type="button"
                    className="is-util"
                    disabled={busy || pin.length === 0}
                    aria-label="Borrar último dígito"
                    onClick={popDigit}
                  >
                    <Delete size={20} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="fin-lock-pattern-wrap">
                <PatternPad onComplete={(p) => void verifyPattern(p)} error={Boolean(error)} disabled={busy} />
              </div>
            )}

            {error && (
              <p className="fin-lock-error" role="alert">
                {error}
              </p>
            )}
          </div>
        )}

        <footer className="fin-lock-foot">
          <span className="fin-lock-shield">
            <ShieldCheck size={14} />
            <span>Acceso protegido en este dispositivo</span>
          </span>
        </footer>
      </div>
    </div>
  );
}

export function AppLockSettings({
  config,
  onChange,
  onLockNow,
}: {
  config: LockConfig | null;
  onChange: (next: LockConfig | null) => void;
  onLockNow: () => void;
}) {
  const [stage, setStage] = useState<"idle" | "first" | "confirm">("idle");
  const [firstPattern, setFirstPattern] = useState<number[]>([]);
  const [method, setMethod] = useState<"pattern" | "pin">("pin");
  const [pin, setPin] = useState("");
  const [firstPin, setFirstPin] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [biometricSupported, setBiometricSupported] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        if (typeof PublicKeyCredential !== "undefined" && PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable) {
          const ok = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
          if (alive) setBiometricSupported(ok);
        }
      } catch {}
    })();
    return () => {
      alive = false;
    };
  }, []);

  const handlePatternStep = async (pattern: number[]) => {
    setError("");
    if (pattern.length < 4) {
      setError("El patrón debe unir al menos 4 puntos.");
      return;
    }
    if (stage === "first") {
      setFirstPattern(pattern);
      setStage("confirm");
      setStatus("Dibuja el mismo patrón otra vez para confirmarlo.");
      return;
    }
    if (stage === "confirm") {
      if (pattern.join("-") !== firstPattern.join("-")) {
        setError("Los patrones no coinciden. Vuelve a dibujarlo.");
        setStage("first");
        setFirstPattern([]);
        return;
      }
      const salt = toBase64Url(randomBytes(16));
      const patternHash = await hashPattern(salt, pattern);
      const next: LockConfig = {
        enabled: true,
        salt,
        patternHash,
        method: "pattern",
        biometricId: config?.biometricId,
      };
      saveLockConfig(next);
      onChange(next);
      setStage("idle");
      setFirstPattern([]);
      setStatus("Patrón guardado. Ya puedes desbloquear la app rápido en este dispositivo.");
    }
  };

  const handlePinStep = async () => {
    setError("");
    if (!/^\d{6}$/.test(pin)) { setError("El PIN debe tener 6 dígitos."); return; }
    if (stage === "first") { setFirstPin(pin); setPin(""); setStage("confirm"); setStatus("Ingresa el mismo PIN para confirmarlo."); return; }
    if (pin !== firstPin) { setPin(""); setFirstPin(""); setStage("first"); setError("Los PIN no coinciden. Inténtalo de nuevo."); return; }
    const salt = toBase64Url(randomBytes(16));
    const next: LockConfig = { enabled: true, method: "pin", salt, patternHash: await hashPin(salt, pin), biometricId: config?.biometricId };
    saveLockConfig(next); onChange(next); setPin(""); setFirstPin(""); setStage("idle"); setStatus("PIN configurado en este dispositivo.");
  };

  const registerBiometric = async () => {
    if (!config?.enabled) {
      setError("Primero crea tu PIN o patrón de respaldo.");
      return;
    }
    setError("");
    setStatus("");
    try {
      const cred = (await navigator.credentials.create({
        publicKey: {
          challenge: randomBytes(32),
          rp: { name: "FINANZA", id: window.location.hostname },
          user: {
            id: randomBytes(16),
            name: "usuario@finanza",
            displayName: "Acceso rápido FINANZA",
          },
          pubKeyCredParams: [
            { type: "public-key", alg: -7 },
            { type: "public-key", alg: -257 },
          ],
          authenticatorSelection: {
            authenticatorAttachment: "platform",
            userVerification: "required",
            residentKey: "discouraged",
          },
          timeout: 60000,
        },
      })) as PublicKeyCredential | null;
      if (!cred) throw new Error("cancelled");
      const next: LockConfig = { ...config, biometricId: toBase64Url(cred.rawId) };
      saveLockConfig(next);
      onChange(next);
      setStatus("Desbloqueo local del dispositivo activado.");
    } catch (error) {
      const name = error instanceof DOMException ? error.name : "";
      if (name === "NotAllowedError" || name === "AbortError") setError("No se completó la activación. Comprueba el bloqueo de pantalla y la huella del teléfono, y vuelve a intentarlo desde Chrome o Safari.");
      else if (name === "SecurityError") setError("Este navegador o dirección no permite activar el desbloqueo. Abre FINANZA directamente en Chrome o Safari.");
      else if (name === "NotSupportedError") setError("Este dispositivo o navegador no admite este tipo de desbloqueo. Actualiza el navegador y comprueba el bloqueo de pantalla.");
      else setError("No se pudo activar el desbloqueo en este dispositivo. Verifica que tenga huella o bloqueo de pantalla configurado e inténtalo de nuevo.");
    }
  };

  const disableLock = () => {
    saveLockConfig(null);
    onChange(null);
    setStage("idle");
    setStatus("Bloqueo rápido desactivado en este dispositivo.");
    setError("");
  };

  return (
    <section className="fin-panel fin-lock-settings" id="seguridad-acceso">
      <div>
        <span className="fin-eyebrow">SEGURIDAD DEL DISPOSITIVO</span>
        <div className="fin-lock-heading"><span className="fin-lock-heading-icon" aria-hidden="true"><Fingerprint size={24} /></span><div><h2>Acceso rápido en este dispositivo</h2><span className="fin-lock-subtitle">HUELLA · PIN · PATRÓN</span></div></div>
        <p>
          Elige un PIN o patrón y activa también la huella o el desbloqueo de tu dispositivo si está disponible.
        </p>
      </div>

      <div className="fin-lock-status-row">
        <div className="fin-lock-badge">
          <ShieldCheck size={18} />
          <span>{config?.enabled ? "Pantalla local activada" : "Aún no configurado"}</span>
        </div>
        {config?.enabled && (
          <button type="button" className="fin-lock-btn-secondary" onClick={onLockNow}>
            <Lock size={16} />
            <span>Bloquear ahora</span>
          </button>
        )}
      </div>

      {stage === "idle" ? (
        <div className="fin-lock-controls">
          <button type="button" className="fin-primary" onClick={()=>{setMethod("pin");setStage("first");setPin("");setFirstPin("");setError("");setStatus("");}}><KeyRound size={18}/><span>{config?.method === "pin" ? "Cambiar PIN" : "Crear PIN"}</span></button>
          <button
            type="button"
            className="fin-lock-btn-secondary"
            onClick={() => {
              setMethod("pattern");
              setStage("first");
              setError("");
              setStatus("Dibuja un patrón uniendo al menos 4 puntos.");
            }}
          >
            <Grid3x3 size={18} />
            <span>{config?.enabled ? "Cambiar patrón" : "Crear patrón"}</span>
          </button>

          {biometricSupported && (
            <button type="button" className="fin-lock-btn-secondary" disabled={!config?.enabled} onClick={() => void registerBiometric()}>
              <Fingerprint size={18} />
              <span>{config?.biometricId ? "Reconfigurar huella o dispositivo" : "Activar huella o dispositivo"}</span>
            </button>
          )}
          {biometricSupported && !config?.enabled && <p className="fin-muted">Primero crea tu PIN o patrón; después podrás activar la huella.</p>}
          {!biometricSupported && <p className="fin-muted">La huella o el desbloqueo del dispositivo no están disponibles en este navegador.</p>}

          {config?.enabled && (
            <button type="button" className="fin-lock-btn-danger" onClick={disableLock}>
              <Trash2 size={16} />
              <span>Desactivar</span>
            </button>
          )}
        </div>
      ) : (
        <div className="fin-lock-setup">
          <p className="fin-lock-step-label">
            {method === "pin" ? (stage === "first" ? "Paso 1 de 2 · Crea tu PIN de 6 dígitos" : "Paso 2 de 2 · Confirma tu PIN") : (stage === "first" ? "Paso 1 de 2 · Dibuja tu nuevo patrón" : "Paso 2 de 2 · Confirma tu patrón")}
          </p>
          {method === "pin" ? <form className="fin-lock-pin" onSubmit={e=>{e.preventDefault();void handlePinStep();}}><label htmlFor="fin-setup-pin">PIN de 6 dígitos</label><input id="fin-setup-pin" type="password" inputMode="numeric" autoComplete="new-password" pattern="[0-9]{6}" maxLength={6} value={pin} onChange={e=>setPin(e.target.value.replace(/\D/g, "").slice(0,6))} required/><button className="fin-primary" disabled={pin.length!==6}>{stage === "first" ? "Continuar" : "Guardar PIN"}</button></form> : <PatternPad onComplete={(p) => void handlePatternStep(p)} error={Boolean(error)} />}
          <button
            type="button"
            className="fin-lock-btn-secondary"
            onClick={() => {
              setStage("idle");
              setFirstPattern([]);
              setPin(""); setFirstPin("");
              setError("");
              setStatus("");
            }}
          >
            Cancelar
          </button>
        </div>
      )}

      {status && (
        <p className="fin-lock-ok" role="status">
          {status}
        </p>
      )}
      {error && (
        <p className="fin-lock-error" role="alert">
          {error}
        </p>
      )}
      <small className="fin-muted">
        Esta pantalla es una comodidad local y no sustituye el inicio de sesión ni protege los datos frente a alguien con acceso al navegador. Al cerrar sesión, tendrás que volver a iniciar con Google o tu contraseña.
      </small>
    </section>
  );
}

export { LOCK_SESSION_KEY };
