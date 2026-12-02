"use client";

import { createBrowserClient } from "@supabase/ssr";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Camera, CheckCircle2, ImagePlus, Loader2, Mic, PenLine, Sparkles, Square, X } from "lucide-react";
import { appConfig } from "../../lib/config";

type Account = { id: string; name: string; kind: string };
type Category = { id: string; name: string; kind: string };
type Contact = { id: string; name: string };
type EntryMode = "manual" | "photo" | "audio";
type MovementKind = "expense" | "income";

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function bogotaToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: appConfig.timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

async function compressImageToBase64(file: File): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    const maxDim = 1280;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.drawImage(img, 0, 0, width, height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
    const base64 = dataUrl.split(",")[1] || "";
    return { base64, mimeType: "image/jpeg", previewUrl: dataUrl };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = String(reader.result || "");
      resolve(res.split(",")[1] || "");
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function QuickMovementModal({
  open,
  initialKind,
  url,
  publicKey,
  onClose,
  onSaved,
}: {
  open: boolean;
  initialKind: MovementKind;
  url: string;
  publicKey: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const supabase = useMemo(() => createBrowserClient(url, publicKey), [url, publicKey]);
  const [mode, setMode] = useState<EntryMode>("manual");
  const [kind, setKind] = useState<MovementKind>(initialKind);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(bogotaToday());
  const [accountId, setAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [contactId, setContactId] = useState("");
  const [notes, setNotes] = useState("");

  const [workspace, setWorkspace] = useState("");
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [detailsAvailable, setDetailsAvailable] = useState(false);
  const [loadingMeta, setLoadingMeta] = useState(false);

  const [photoPreview, setPhotoPreview] = useState("");
  const [photoData, setPhotoData] = useState<{ base64: string; mimeType: string } | null>(null);

  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [transcript, setTranscript] = useState("");
  const [audioData, setAudioData] = useState<{ base64: string; mimeType: string } | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [needsConfirm, setNeedsConfirm] = useState(false);
  const [aiNotice, setAiNotice] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const idempotency = useRef<{ sig: string; key: string } | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const speechRef = useRef<SpeechRecognitionLike | null>(null);
  const timerRef = useRef<number | null>(null);

  const loadMetadata = useCallback(async () => {
    setLoadingMeta(true);
    setError("");
    try {
      const db = supabase.schema("finanza_core");
      const spaces = await db.from("workspaces").select("id").order("created_at").limit(1);
      const wid = spaces.data?.[0]?.id as string | undefined;
      if (!wid) {
        setWorkspace("");
        setAccounts([]);
        setLoadingMeta(false);
        return;
      }
      setWorkspace(wid);
      const [ac, ca, co, det] = await Promise.all([
        db.from("accounts").select("id,name,kind").eq("workspace_id", wid).eq("archived", false).order("name").limit(200),
        db.from("categories").select("id,name,kind").eq("workspace_id", wid).order("name").limit(300),
        db.from("contacts").select("id,name").eq("workspace_id", wid).eq("archived", false).order("name").limit(300),
        db.from("operation_details").select("operation_id").limit(0),
      ]);
      const liquid = ((ac.data || []) as Account[]).filter((a) => a.kind !== "credit_card");
      setAccounts(liquid);
      setAccountId((prev) => (prev && liquid.some((a) => a.id === prev) ? prev : liquid[0]?.id || ""));
      setCategories((ca.data || []) as Category[]);
      setContacts((co.data || []) as Contact[]);
      setDetailsAvailable(!ca.error && !co.error && !det.error);
    } catch {
      setError("No se pudieron cargar tus cuentas.");
    } finally {
      setLoadingMeta(false);
    }
  }, [supabase]);

  useEffect(() => {
    if (!open) return;
    setKind(initialKind);
    setMode("manual");
    setAmount("");
    setDescription("");
    setDate(bogotaToday());
    setCategoryId("");
    setContactId("");
    setNotes("");
    setPhotoPreview("");
    setPhotoData(null);
    setTranscript("");
    setAudioData(null);
    setNeedsConfirm(false);
    setAiNotice("");
    setError("");
    idempotency.current = null;
    void loadMetadata();
  }, [open, initialKind, loadMetadata]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      try {
        speechRef.current?.stop();
      } catch {}
      try {
        if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop();
      } catch {}
    };
  }, []);

  if (!open) return null;

  const filteredCategories = categories.filter((c) => c.kind === kind);

  const applyParsedResult = (parsed: {
    kind: MovementKind;
    amount: number | null;
    description: string;
    date: string;
    categoryName: string | null;
    notes: string;
    transcript?: string;
    source?: string;
  }) => {
    setKind(parsed.kind);
    if (parsed.amount && parsed.amount > 0) setAmount(String(parsed.amount));
    if (parsed.description) setDescription(parsed.description);
    if (parsed.date) setDate(parsed.date);
    if (parsed.notes) setNotes(parsed.notes);
    if (parsed.transcript) setTranscript(parsed.transcript);
    if (parsed.categoryName) {
      const found = categories.find(
        (c) => c.kind === parsed.kind && c.name.toLowerCase() === parsed.categoryName?.toLowerCase()
      );
      if (found) setCategoryId(found.id);
    }
    setNeedsConfirm(true);
    setAiNotice(
      parsed.source === "speech-local"
        ? "Datos detectados de tu voz. Confirma o ajusta antes de guardar."
        : "IA analizó tu registro. Revisa y confirma los datos antes de guardar."
    );
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setAiNotice("");
    try {
      const compressed = await compressImageToBase64(file);
      setPhotoPreview(compressed.previewUrl);
      setPhotoData({ base64: compressed.base64, mimeType: compressed.mimeType });
    } catch {
      setError("No se pudo leer la imagen seleccionada.");
    }
  };

  const analyzeWithAI = async (targetMode: "image" | "audio" | "text", overrideTranscript?: string, overrideAudio?: { base64: string; mimeType: string } | null) => {
    setAnalyzing(true);
    setError("");
    setAiNotice("");
    try {
      const payload = {
        mode: targetMode,
        defaultKind: kind,
        base64: targetMode === "image" ? photoData?.base64 : (overrideAudio ?? audioData)?.base64,
        mimeType: targetMode === "image" ? photoData?.mimeType : (overrideAudio ?? audioData)?.mimeType,
        transcript: overrideTranscript ?? transcript,
        categories: categories.map((c) => ({ name: c.name, kind: c.kind })),
      };
      const res = await fetch("/api/ai/parse-movement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { ok?: boolean; parsed?: Parameters<typeof applyParsedResult>[0]; error?: string; needsApiKey?: boolean };
      if (json.ok && json.parsed) {
        applyParsedResult(json.parsed);
      } else {
        setNeedsConfirm(true);
        setAiNotice(json.error || "Completa los datos abajo y confirma para guardar.");
      }
    } catch {
      setError("No pudimos analizar con IA. Puedes completar los campos manualmente abajo.");
      setNeedsConfirm(true);
    } finally {
      setAnalyzing(false);
    }
  };

  const startRecording = async () => {
    setError("");
    setAiNotice("");
    setAudioData(null);
    setSeconds(0);
    chunksRef.current = [];

    // Iniciar reconocimiento de voz en vivo si el navegador lo soporta (Chrome/Android)
    const SpeechCtor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike }).webkitSpeechRecognition;

    let liveTranscript = "";
    if (SpeechCtor) {
      try {
        const rec = new SpeechCtor();
        rec.lang = "es-CO";
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = (ev) => {
          let combined = "";
          for (let i = 0; i < ev.results.length; i++) {
            combined += ev.results[i][0]?.transcript || "";
          }
          liveTranscript = combined.trim();
          setTranscript(liveTranscript);
        };
        rec.onerror = () => {};
        rec.start();
        speechRef.current = rec;
      } catch {}
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/mp4";
      const recorder = new MediaRecorder(stream, { mimeType });
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) window.clearInterval(timerRef.current);
        try {
          speechRef.current?.stop();
        } catch {}
        const blob = new Blob(chunksRef.current, { type: mimeType });
        let audioObj: { base64: string; mimeType: string } | null = null;
        if (blob.size > 0) {
          const b64 = await blobToBase64(blob);
          audioObj = { base64: b64, mimeType };
          setAudioData(audioObj);
        }
        await analyzeWithAI("audio", liveTranscript || transcript, audioObj);
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      timerRef.current = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch {
      // Si el micrófono falla pero SpeechRecognition o texto manual funciona, avisamos claro
      if (SpeechCtor && speechRef.current) {
        setRecording(true);
        timerRef.current = window.setInterval(() => setSeconds((s) => s + 1), 1000);
      } else {
        setError("No se pudo acceder al micrófono. Revisa los permisos o escribe lo que deseas registrar.");
      }
    }
  };

  const stopRecording = () => {
    setRecording(false);
    if (timerRef.current) window.clearInterval(timerRef.current);
    try {
      speechRef.current?.stop();
    } catch {}
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    } else if (transcript.trim()) {
      void analyzeWithAI("text", transcript, null);
    }
  };

  const submitMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const numericAmount = Number(amount);
    const cleanDesc = description.trim();
    if (!workspace || !accountId || !cleanDesc || !date || !Number.isSafeInteger(numericAmount) || numericAmount <= 0) {
      setError("Completa el valor entero positivo, concepto, fecha y cuenta.");
      return;
    }
    if (categoryId && categories.find((c) => c.id === categoryId)?.kind !== kind) {
      setError("La categoría debe corresponder al tipo elegido (ingreso o gasto).");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const sig = JSON.stringify([workspace, kind, accountId, numericAmount, date, cleanDesc, categoryId, contactId, notes]);
      if (idempotency.current?.sig !== sig) {
        idempotency.current = { sig, key: crypto.randomUUID() };
      }
      const base = {
        p_workspace: workspace,
        p_key: idempotency.current.key,
        p_kind: kind,
        p_account: accountId,
        p_amount: numericAmount,
        p_date: date,
        p_description: cleanDesc,
      };
      const result = detailsAvailable
        ? await supabase.schema("finanza_core").rpc("post_detailed_movement", {
            ...base,
            p_category: categoryId || null,
            p_contact: contactId || null,
            p_source: null,
            p_notes: notes.trim() || null,
            p_receipt: null,
          })
        : await supabase.schema("finanza_core").rpc("post_operation", base);

      if (result.error) {
        setError("No se pudo guardar el movimiento. Verifica los datos y la fecha.");
        return;
      }
      idempotency.current = null;
      window.dispatchEvent(new Event("finanza:refresh"));
      onSaved();
    } catch {
      setError("No se pudo confirmar el guardado. Reintenta con los mismos datos.");
    } finally {
      setSaving(false);
    }
  };

  const showForm = mode === "manual" || needsConfirm;

  return (
    <div className="fin-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="fin-modal-title">
      <div className="fin-modal-card">
        <div className="fin-modal-head">
          <div>
            <span className="fin-eyebrow">REGISTRO INTELIGENTE</span>
            <h2 id="fin-modal-title">{kind === "expense" ? "Registrar gasto" : "Registrar ingreso"}</h2>
          </div>
          <button type="button" className="fin-modal-close" aria-label="Cerrar registro" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="fin-kind-switch" role="group" aria-label="Tipo de movimiento">
          <button
            type="button"
            className={kind === "expense" ? "is-expense" : ""}
            onClick={() => {
              setKind("expense");
              setCategoryId("");
            }}
          >
            <ArrowUpRight size={16} />
            <span>Gasto</span>
          </button>
          <button
            type="button"
            className={kind === "income" ? "is-income" : ""}
            onClick={() => {
              setKind("income");
              setCategoryId("");
            }}
          >
            <ArrowDownLeft size={16} />
            <span>Ingreso</span>
          </button>
        </div>

        <div className="fin-mode-tabs" role="tablist" aria-label="Método de registro">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "manual"}
            className={mode === "manual" ? "is-active" : ""}
            onClick={() => {
              setMode("manual");
              setError("");
            }}
          >
            <PenLine size={15} />
            <span>Manual</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "photo"}
            className={mode === "photo" ? "is-active" : ""}
            onClick={() => {
              setMode("photo");
              setError("");
            }}
          >
            <Camera size={15} />
            <span>Foto IA</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "audio"}
            className={mode === "audio" ? "is-active" : ""}
            onClick={() => {
              setMode("audio");
              setError("");
            }}
          >
            <Mic size={15} />
            <span>Audio IA</span>
          </button>
        </div>

        {mode === "photo" && (
          <div className="fin-ai-panel">
            <div className="fin-photo-actions">
              <label className="fin-ai-upload">
                <Camera size={18} />
                <span>Tomar foto</span>
                <input type="file" accept="image/*" capture="environment" onChange={(e) => void handlePhotoChange(e)} />
              </label>
              <label className="fin-ai-upload is-secondary">
                <ImagePlus size={18} />
                <span>Subir imagen</span>
                <input type="file" accept="image/*" onChange={(e) => void handlePhotoChange(e)} />
              </label>
            </div>
            {photoPreview && (
              <div className="fin-photo-preview">
                <img src={photoPreview} alt="Recibo capturado" />
                <button
                  type="button"
                  className="fin-primary"
                  disabled={analyzing}
                  onClick={() => void analyzeWithAI("image")}
                >
                  {analyzing ? <Loader2 size={17} className="fin-spin" /> : <Sparkles size={17} />}
                  <span>{analyzing ? "Analizando recibo…" : "Extraer datos con IA"}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {mode === "audio" && (
          <div className="fin-ai-panel">
            <div className="fin-audio-box">
              <button
                type="button"
                className={`fin-mic-btn ${recording ? "is-recording" : ""}`}
                disabled={analyzing}
                onClick={recording ? stopRecording : () => void startRecording()}
              >
                {recording ? <Square size={22} /> : <Mic size={24} />}
              </button>
              <strong>
                {recording
                  ? `Escuchando… ${seconds}s (toca para detener)`
                  : analyzing
                  ? "Analizando audio con IA…"
                  : "Toca el micrófono y di tu movimiento"}
              </strong>
              <small>Ej: «Gasté 45 mil en almuerzo hoy» o «Me pagaron 350 mil de diseño»</small>
            </div>
            <label className="fin-transcript-box">
              <span>Texto detectado (puedes editarlo y procesarlo)</span>
              <div className="fin-transcript-row">
                <input
                  value={transcript}
                  onChange={(e) => setTranscript(e.target.value)}
                  placeholder="Ej. Pagué 32.000 de transporte hoy"
                />
                <button
                  type="button"
                  className="fin-lock-btn-secondary"
                  disabled={analyzing || !transcript.trim()}
                  onClick={() => void analyzeWithAI("text", transcript, null)}
                >
                  <Sparkles size={15} />
                  <span>Detectar</span>
                </button>
              </div>
            </label>
          </div>
        )}

        {aiNotice && (
          <div className="fin-ai-confirm-banner" role="status">
            <CheckCircle2 size={17} />
            <span>{aiNotice}</span>
          </div>
        )}

        {error && (
          <p className="fin-alert" role="alert">
            {error}
          </p>
        )}

        {loadingMeta ? (
          <p className="fin-loading">Cargando cuentas y categorías…</p>
        ) : accounts.length === 0 ? (
          <div className="fin-empty">
            <p>Primero crea al menos una cuenta líquida en la sección «Cuentas» para poder registrar ingresos o gastos.</p>
          </div>
        ) : (
          showForm && (
            <form onSubmit={(e) => void submitMovement(e)} className="fin-modal-form">
              {needsConfirm && <span className="fin-confirm-title">Confirma los datos antes de subir a Movimientos</span>}
              <div className="fin-two">
                <label>
                  Valor en pesos (COP)
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    step="1"
                    required
                    placeholder="0"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </label>
                <label>
                  Fecha
                  <input
                    type="date"
                    required
                    max={bogotaToday()}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </label>
              </div>

              <label>
                Concepto
                <input
                  required
                  maxLength={500}
                  placeholder={kind === "expense" ? "Ej. Almuerzo, Mercado, Transporte" : "Ej. Venta, Honorarios, Salario"}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </label>

              <div className="fin-two">
                <label>
                  Cuenta
                  <select required value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                    <option value="" disabled>
                      Selecciona una cuenta
                    </option>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>
                {detailsAvailable && (
                  <label>
                    Categoría
                    <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                      <option value="">Sin categoría</option>
                      {filteredCategories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              {detailsAvailable && (
                <details className="fin-modal-extra">
                  <summary>Contacto y observaciones (opcional)</summary>
                  <div className="fin-modal-form">
                    <label>
                      Contacto
                      <select value={contactId} onChange={(e) => setContactId(e.target.value)}>
                        <option value="">Sin contacto</option>
                        {contacts.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Observaciones
                      <textarea maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} />
                    </label>
                  </div>
                </details>
              )}

              <div className="fin-modal-footer">
                <button type="button" className="fin-lock-btn-secondary" onClick={onClose}>
                  Cancelar
                </button>
                <button type="submit" className="fin-primary" disabled={saving}>
                  {saving ? "Guardando…" : needsConfirm ? "Confirmar y guardar" : "Guardar en Movimientos"}
                  <ArrowUpRight size={17} />
                </button>
              </div>
            </form>
          )
        )}
      </div>
    </div>
  );
}
