"use client";
import {parseSpanishMovements,parseReceiptText} from "../../lib/spanish-movement-parser";
import {formatPesos} from "./money-input";
import {saveMovementBatch} from "../../lib/movement-batch.mjs";

import { createBrowserClient } from "@supabase/ssr";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  Camera,
  Check,
  CheckCircle2,
  ImagePlus,
  Landmark,
  Loader2,
  Mic,
  PenLine,
  Plus,
  Smartphone,
  Sparkles,
  Square,
  Wallet,
  X,
} from "lucide-react";
import { appConfig } from "../../lib/config";
import { AccountLogoIcon } from "./bank-logo";

type Account = { id: string; name: string; kind: string; balance: number };
type Category = { id: string; name: string; kind: string };
type Contact = { id: string; name: string };
type EntryMode = "manual" | "photo" | "audio";
type MovementKind = "expense" | "income";
type ModalStep = "amount" | "account";
type DetectedItem = {kind:MovementKind;amount:number|null;description:string;date:string;categoryName:string|null;notes:string};
type ReceiptLineItem = {description:string;quantity:number;amount:number};

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function spokenDescription(value:string, kind:MovementKind) {
  const clean=value.trim();
  if(kind!=="expense" || !clean || /^gasto(?:\s+de|\s+por|\s+en)\b/i.test(clean) || /^gasto detectado$/i.test(clean)) return clean;
  return `Gasto de ${clean.charAt(0).toLocaleLowerCase("es-CO")}${clean.slice(1)}`;
}

const WAVE_BARS = 18;
const IDLE_LEVELS = Array.from({ length: WAVE_BARS }, (_, i) => 18 + Math.round(Math.sin(i * 0.7) * 8));
const money = new Intl.NumberFormat(appConfig.locale, { style: "currency", currency: appConfig.currency, maximumFractionDigits: 0 });
const accountLabels: Record<string, string> = {
  cash: "Efectivo",
  bank: "Cuenta bancaria",
  wallet: "Billetera digital",
};

function AccountKindIcon({ kind }: { kind: string }) {
  if (kind === "bank") return <Landmark size={18} />;
  if (kind === "wallet") return <Smartphone size={18} />;
  return <Banknote size={18} />;
}

function bogotaToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: appConfig.timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function formatTimer(totalSec: number) {
  const m = String(Math.floor(totalSec / 60)).padStart(2, "0");
  const s = String(totalSec % 60).padStart(2, "0");
  return `${m}:${s}`;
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
  initialAccountId,
  initialAmount,
  initialDescription,
  url,
  publicKey,
  onClose,
  onSaved,
  onGoToAccounts,
  tourMode,
}: {
  open: boolean;
  initialKind: MovementKind;
  initialAccountId?: string;
  initialAmount?: number | null;
  initialDescription?: string;
  url: string;
  publicKey: string;
  onClose: () => void;
  onSaved: () => void;
  onGoToAccounts: () => void;
  tourMode?: EntryMode;
}) {
  const supabase = useMemo(() => createBrowserClient(url, publicKey), [url, publicKey]);
  const [step, setStep] = useState<ModalStep>("amount");
  const [mode, setMode] = useState<EntryMode>("manual");
  useEffect(() => { if (open && tourMode) setMode(tourMode); }, [open, tourMode]);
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
  const [itemizedAvailable, setItemizedAvailable] = useState(false);
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [metadataError, setMetadataError] = useState(false);

  const [showNewAccount, setShowNewAccount] = useState(false);
  const [quickAccName, setQuickAccName] = useState("Efectivo");
  const [quickAccKind, setQuickAccKind] = useState<"cash" | "bank" | "wallet">("cash");
  const [creatingAccount, setCreatingAccount] = useState(false);

  const [photoPreview, setPhotoPreview] = useState("");
  const [photoData, setPhotoData] = useState<{ base64: string; mimeType: string } | null>(null);

  const [recording, setRecording] = useState(false);
  const [dictating, setDictating] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [waveLevels, setWaveLevels] = useState<number[]>(IDLE_LEVELS);
  const [transcript, setTranscript] = useState("");
  const [audioData, setAudioData] = useState<{ base64: string; mimeType: string } | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [aiConsent, setAiConsent] = useState(false);
  const [consentKey, setConsentKey] = useState("");
  const [showConsent, setShowConsent] = useState(true);
  const [needsConfirm, setNeedsConfirm] = useState(false);
  const [pendingItems, setPendingItems] = useState<DetectedItem[]>([]);
  const [receiptItems, setReceiptItems] = useState<ReceiptLineItem[]>([]);
  const [savedCount, setSavedCount] = useState(0);
  const [aiStatus, setAiStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const idempotency = useRef<{ sig: string; key: string } | null>(null);
  const batchRef = useRef<{account:string; items:{kind:MovementKind; amount:number; description:string; date:string; category:string|null; notes:string|null; key:string; saved:boolean}[]} | null>(null);
  const [batchStarted, setBatchStarted] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const discardAudio = useRef(false);
  const isOpenRef = useRef(open);
  isOpenRef.current = open;
  const chunksRef = useRef<Blob[]>([]);
  const speechRef = useRef<SpeechRecognitionLike | null>(null);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const stopAudioMeter = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setWaveLevels(IDLE_LEVELS);
  }, []);

  const loadMetadata = useCallback(async () => {
    setLoadingMeta(true);
    setMetadataError(false);
    setError("");
    try {
      const db = supabase.schema("finanza_core");
      const spaces = await db.from("workspaces").select("id").order("created_at").limit(1);
      if (spaces.error) throw spaces.error;
      const wid = spaces.data?.[0]?.id as string | undefined;
      if (!wid) {
        setWorkspace("");
        setAccounts([]);
        setLoadingMeta(false);
        return;
      }
      setWorkspace(wid);
      const [ca, co, det, lineItems] = await Promise.all([
        db.from("categories").select("id,name,kind").eq("workspace_id", wid).order("name").limit(300),
        db.from("contacts").select("id,name").eq("workspace_id", wid).eq("archived", false).order("name").limit(300),
        db.from("operation_details").select("operation_id").limit(0),
        db.from("operation_line_items").select("operation_id").limit(0),
      ]);
      const accountRows: { id: string; name: string; kind: string }[] = [];
      const entryRows: { account_id: string; amount_cop: number }[] = [];
      for (let offset = 0;; offset += 500) {
        const page = await db.from("accounts").select("id,name,kind").eq("workspace_id", wid).eq("archived", false).order("id").range(offset, offset + 499);
        if (page.error) throw page.error;
        accountRows.push(...page.data);
        if (page.data.length < 500) break;
      }
      for (let offset = 0;; offset += 500) {
        const page = await db.from("entries").select("account_id,amount_cop").eq("workspace_id", wid).order("id").range(offset, offset + 499);
        if (page.error) throw page.error;
        entryRows.push(...page.data);
        if (page.data.length < 500) break;
      }
      const balances = new Map<string, number>();
      for (const e of entryRows) {
        balances.set(e.account_id, (balances.get(e.account_id) || 0) + Number(e.amount_cop));
      }
      const liquid = accountRows
        .filter((a) => a.kind !== "credit_card")
        .map((a) => ({ ...a, balance: balances.get(a.id) || 0 }));
      setAccounts(liquid);
      setAccountId((prev) => initialAccountId ? (liquid.some(a => a.id === initialAccountId) ? initialAccountId : "") : (prev && liquid.some((a) => a.id === prev) ? prev : liquid[0]?.id || ""));
      if (initialAccountId && !liquid.some(a => a.id === initialAccountId)) setError("La cuenta seleccionada ya no está disponible. Elige otra cuenta para continuar.");
      setCategories((ca.data || []) as Category[]);
      setContacts((co.data || []) as Contact[]);
      setDetailsAvailable(!ca.error && !co.error && !det.error);
      setItemizedAvailable(!lineItems.error);
    } catch {
      setWorkspace(""); setAccounts([]); setAccountId("");
      setMetadataError(true);
      setError("No se pudieron cargar tus cuentas.");
    } finally {
      setLoadingMeta(false);
    }
  }, [supabase, initialAccountId]);

  useEffect(() => {
    if (!open) return;
    setStep("amount");
    setAccounts([]); setWorkspace("");
    setKind(initialKind);
    setAccountId(initialAccountId || "");
    setMode(tourMode || "manual");
    setAmount(initialAmount ? String(initialAmount) : "");
    setDescription(initialDescription || "");
    setDate(bogotaToday());
    setCategoryId("");
    setContactId("");
    setNotes("");
    setShowNewAccount(false);
    setPhotoPreview("");
    setPhotoData(null);
    setTranscript("");
    setAudioData(null);
    setAiConsent(false);
    setConsentKey("");
    setShowConsent(true);
    setNeedsConfirm(false);
    setPendingItems([]);
    setReceiptItems([]);
    setSavedCount(0);
    setAiStatus(null);
    setError("");
    setQuickAccName("Efectivo");
    setQuickAccKind("cash");
    idempotency.current = null;
    batchRef.current = null;
    setBatchStarted(false);
    void loadMetadata();
  }, [open, initialKind, initialAmount, initialDescription, loadMetadata]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void supabase.auth.getUser().then(({data}) => {
      if (!active || !data.user?.id) return;
      const key = `finanza:ai-consent:v1:${data.user.id}`;
      setConsentKey(key);
      try { const accepted = localStorage.getItem(key) === "accepted"; setAiConsent(accepted); setShowConsent(!accepted); } catch { /* Ask again when storage is unavailable. */ }
    }).catch(() => {});
    return () => { active = false; };
  }, [open, supabase]);

  useEffect(() => {
    if (open) return;
    discardAudio.current = true;
    try { if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop(); } catch {}
    try { speechRef.current?.stop(); } catch {}
    setRecording(false); setDictating(false);
  }, [open]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      stopAudioMeter();
      try {
        speechRef.current?.stop();
      } catch {}
      try {
        if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop();
      } catch {}
    };
  }, [stopAudioMeter]);

  if (!open) return null;

  const filteredCategories = categories.filter((c) => c.kind === kind);
  const speechAvailable =
    typeof window !== "undefined" &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
    );

  const applyParsedResult = (parsed: {
    kind: MovementKind;
    amount: number | null;
    description: string;
    date: string;
    categoryName: string | null;
    notes: string;
    transcript?: string;
    source?: string;
    items?: DetectedItem[];
    receiptItems?: ReceiptLineItem[];
  }, warning?: string) => {
    setPendingItems((parsed.items?.slice(1) || []).map(item=>({...item,description:spokenDescription(item.description,item.kind)})));
    setReceiptItems(mode === "photo" ? (parsed.receiptItems || []) : []);
    setSavedCount(0);
    setKind(parsed.kind);
    setAmount(parsed.amount && parsed.amount > 0 ? String(parsed.amount) : "");
    setDescription(mode === "audio" ? spokenDescription(parsed.description || "", parsed.kind) : parsed.description || "");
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
    setAiStatus({
      ok: !warning,
      text:
        warning ? `${warning} Se intentó interpretar el texto en este dispositivo; revisa los datos.` : parsed.source === "speech-local"
          ? "Voz detectada. Revisa valor y concepto y elige la cuenta."
          : "IA detectó los datos. Verifica valor y concepto antes de elegir cuenta.",
    });
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setAiStatus(null);
    setPhotoData(null);
    setPhotoPreview("");
    setReceiptItems([]);
    setNeedsConfirm(false);
    try {
      const compressed = await compressImageToBase64(file);
      setPhotoPreview(compressed.previewUrl);
      setPhotoData({ base64: compressed.base64, mimeType: compressed.mimeType });
    } catch {
      setError("No se pudo leer la imagen seleccionada.");
    }
  };

  const useLocalText = (text:string) => {
    const parsed=parseSpanishMovements(text,kind,categories.filter(c=>c.kind===kind).map(c=>c.name));
    applyParsedResult(parsed, parsed.items?.length ? `Se detectaron ${parsed.items.length} movimientos sin Gemini.` : "Interpretación de respaldo.");
  };

  const useLocalPhoto = async () => {
    if(!photoData)return false;
    let worker:Awaited<ReturnType<typeof import("tesseract.js").createWorker>>|undefined;
    try{
      setAiStatus({ok:false,text:"Leyendo el comprobante con el respaldo. Puede tardar un momento…"});
      const {createWorker}=await import("tesseract.js");
      worker=await createWorker("spa");
      const result=await worker.recognize(`data:${photoData.mimeType};base64,${photoData.base64}`);
      const parsed=parseReceiptText(result.data.text,kind);
      if(!parsed.amount){setNeedsConfirm(true);setAiStatus({ok:false,text:"No encontramos un total claro. Escribe el valor y el concepto; revisa tu comprobante."});return true;}
      setAmount(String(parsed.amount));setNeedsConfirm(true);
      setAiStatus({ok:false,text:"Encontramos un posible total en la foto. Revisa el valor y escribe el concepto antes de guardar."});
      return true;
    }catch{return false}finally{if(worker)await worker.terminate().catch(()=>{})}
  };

  const analyzeWithAI = async (
    targetMode: "image" | "audio" | "text",
    overrideTranscript?: string,
    overrideAudio?: { base64: string; mimeType: string } | null
  ) => {
    if (!aiConsent) {
      setError("Autoriza el procesamiento antes de analizar el contenido.");
      return;
    }
    setAnalyzing(true);
    setError("");
    setAiStatus(null);
    try {
      const payload = {
        consentToProcessing: true,
        mode: targetMode,
        defaultKind: kind,
        base64: targetMode === "image" ? photoData?.base64 : targetMode === "audio" ? (overrideAudio ?? audioData)?.base64 : undefined,
        mimeType: targetMode === "image" ? photoData?.mimeType : targetMode === "audio" ? (overrideAudio ?? audioData)?.mimeType : undefined,
        transcript: overrideTranscript ?? transcript,
        categories: categories.map((c) => ({ name: c.name, kind: c.kind })),
      };
      const res = await fetch("/api/ai/parse-movement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.status === 413) {
        if(targetMode === "image" && await useLocalPhoto()) return;
        setNeedsConfirm(true);
        setAiStatus({ ok: false, text: "La foto o el audio supera el tamaño permitido. Usa un archivo más pequeño." });
        return;
      }
      const json = (await res.json()) as {
        ok?: boolean;
        parsed?: Parameters<typeof applyParsedResult>[0];
        error?: string;
        warning?: string;
      };
      if (json.ok && json.parsed) {
        applyParsedResult(json.parsed, json.warning);
      } else {
        if(targetMode==="text" && (overrideTranscript ?? transcript).trim()){useLocalText((overrideTranscript ?? transcript).trim());return;}
        if(targetMode==="image" && await useLocalPhoto())return;
        setNeedsConfirm(true);
        setAiStatus({ok:false,text:targetMode==="audio" && speechAvailable ? "No pudimos interpretar el audio. Usa Dictado rápido para intentarlo sin Gemini, o escribe lo que dijiste." : json.error || "No fue posible analizar la foto. Completa valor y concepto abajo."});
      }
    } catch {
      if(targetMode==="text" && (overrideTranscript ?? transcript).trim()){useLocalText((overrideTranscript ?? transcript).trim());return;}
      if(targetMode==="image" && await useLocalPhoto())return;
      setNeedsConfirm(true);
      setAiStatus({
        ok: false,
        text: "No se pudo conectar con el servicio de IA. Puede estar saturado o haber un problema de conexión. Inténtalo de nuevo más tarde.",
      });
    } finally {
      setAnalyzing(false);
    }
  };

  const startRecording = async () => {
    if (!aiConsent) {
      setError("Autoriza el procesamiento antes de grabar.");
      return;
    }
    setError("");
    setAiStatus(null);
    setAudioData(null);
    setTranscript("");
    setPendingItems([]);
    setSavedCount(0);
    setSeconds(0);
    chunksRef.current = [];
    discardAudio.current = false;

    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!isOpenRef.current) { stream.getTracks().forEach((t) => t.stop()); return; }

      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          audioCtxRef.current = ctx;
          const bins = new Uint8Array(analyser.frequencyBinCount);
          const tick = () => {
            analyser.getByteFrequencyData(bins);
            const next: number[] = [];
            for (let i = 0; i < WAVE_BARS; i++) {
              const val = bins[Math.min(bins.length - 1, Math.floor((i / WAVE_BARS) * 16))] || 0;
              next.push(Math.max(14, Math.min(100, Math.round((val / 255) * 90) + 14)));
            }
            setWaveLevels(next);
            rafRef.current = requestAnimationFrame(tick);
          };
          rafRef.current = requestAnimationFrame(tick);
        }
      } catch {}

      const preferred = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find(
        (t) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t)
      );
      const recorder = preferred ? new MediaRecorder(stream, { mimeType: preferred }) : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream?.getTracks().forEach((t) => t.stop());
        if (timerRef.current) window.clearInterval(timerRef.current);
        stopAudioMeter();
        const rawType = recorder.mimeType || preferred || "audio/webm";
        const cleanMime = rawType.split(";")[0].trim() || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: cleanMime });
        if (discardAudio.current) { chunksRef.current = []; return; }
        if (blob.size > 0) {
          const b64 = await blobToBase64(blob);
          const audioObj = { base64: b64, mimeType: cleanMime };
          setAudioData(audioObj);
          await analyzeWithAI("audio", "", audioObj);
        } else {
          setAiStatus({
            ok: false,
            text: "No se capturó audio suficiente. Intenta hablar 2 segundos o usa «Dictado rápido».",
          });
        }
      };

      recorderRef.current = recorder;
      recorder.start(250);
      setRecording(true);
      timerRef.current = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      stopAudioMeter();
      setError("No se pudo abrir el micrófono. Verifica permisos o usa «Dictado rápido» / texto.");
    }
  };

  const stopRecording = () => {
    setRecording(false);
    if (timerRef.current) window.clearInterval(timerRef.current);
    stopAudioMeter();
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  };

  const startDictation = () => {
    if (!aiConsent) {
      setError("Autoriza el procesamiento antes de usar el dictado.");
      return;
    }
    const SpeechCtor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike }).webkitSpeechRecognition;
    if (!SpeechCtor) return;
    setError("");
    setAiStatus(null);
    let latest = "";
    discardAudio.current = false;
    try {
      const rec = new SpeechCtor();
      rec.lang = "es-CO";
      rec.continuous = false;
      rec.interimResults = true;
      rec.onresult = (ev) => {
        let combined = "";
        for (let i = 0; i < ev.results.length; i++) {
          combined += ev.results[i][0]?.transcript || "";
        }
        latest = combined.trim();
        setTranscript(latest);
      };
      rec.onerror = () => {setDictating(false);setAiStatus({ok:false,text:"No se pudo completar el dictado. Prueba «Usar audio con IA» o escribe el movimiento."})};
      rec.onend = () => {
        setDictating(false);
        if (!discardAudio.current && latest.trim()) {
          useLocalText(latest.trim());
        }
      };
      speechRef.current = rec;
      setDictating(true);
      rec.start();
    } catch {
      setDictating(false);
    }
  };

  const goToAccountStep = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    const cleanDesc = description.trim();
    if (!Number.isSafeInteger(numericAmount) || numericAmount <= 0 || !cleanDesc) {
      setError("Ingresa un valor entero positivo y un concepto breve.");
      return;
    }
    if (pendingItems.some(item => !item.description.trim() || !Number.isSafeInteger(item.amount) || !item.amount || item.amount <= 0)) {
      setError("Revisa el concepto y el valor de cada movimiento antes de continuar.");
      return;
    }
    if(receiptItems.length){
      if(!detailsAvailable||!itemizedAvailable){setError("El desglose de productos requiere instalar la actualización de detalle de movimientos. No guardamos la factura para no perder sus productos.");return;}
      if(receiptItems.some(item=>!item.description.trim()||!Number.isSafeInteger(item.quantity)||item.quantity<1||!Number.isSafeInteger(item.amount)||item.amount<=0)){setError("Completa el nombre, la cantidad y el valor de cada producto.");return;}
      const receiptTotal=receiptItems.reduce((sum,item)=>sum+item.amount,0);
      if(!Number.isSafeInteger(receiptTotal)||receiptTotal!==numericAmount){setError(`El desglose suma ${money.format(receiptTotal)} y el total de la factura es ${money.format(numericAmount)}. Ajusta las líneas para que coincidan antes de continuar.`);return;}
    }
    setError("");
    setStep("account");
  };

  const createQuickAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (metadataError) return;
    const clean = quickAccName.trim();
    if (!clean || creatingAccount) return;
    setCreatingAccount(true);
    setError("");
    try {
      const db = supabase.schema("finanza_core");
      let wid = workspace;
      if (!wid) {
        const ws = await db.rpc("create_workspace", { p_name: "Mis finanzas" });
        if (ws.error) throw new Error("workspace");
        const spaces = await db.from("workspaces").select("id").order("created_at").limit(1);
        wid = spaces.data?.[0]?.id || "";
        setWorkspace(wid);
      }
      if (!wid) throw new Error("workspace");
      const r = await db.rpc("create_account", {
        p_workspace: wid,
        p_name: clean,
        p_kind: quickAccKind,
      });
      if (r.error) throw new Error("account");
      setShowNewAccount(false);
      await loadMetadata();
      window.dispatchEvent(new Event("finanza:refresh"));
    } catch {
      setError("No se pudo crear la cuenta rápida. Puedes ir a la sección Cuentas.");
    } finally {
      setCreatingAccount(false);
    }
  };

  const submitMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const numericAmount = Number(amount);
    const cleanDesc = description.trim();
    if (initialAccountId && accountId !== initialAccountId) { setError("La cuenta seleccionada ya no está disponible. Regresa a Cuentas e inténtalo de nuevo."); return; }
    if (!workspace || !accountId || !cleanDesc || !date || !Number.isSafeInteger(numericAmount) || numericAmount <= 0) {
      setError("Selecciona una cuenta para guardar el movimiento.");
      return;
    }
    if (categoryId && categories.find((c) => c.id === categoryId)?.kind !== kind) {
      setError("La categoría debe corresponder al tipo elegido (ingreso o gasto).");
      return;
    }

    setSaving(true);
    setError("");
    if(receiptItems.length){
      const signature=JSON.stringify([workspace,kind,accountId,numericAmount,date,cleanDesc,categoryId,contactId,notes,receiptItems]);
      if(idempotency.current?.sig!==signature)idempotency.current={sig:signature,key:crypto.randomUUID()};
      try{
        const result=await supabase.schema("finanza_core").rpc("post_itemized_movement",{
          p_workspace:workspace,p_key:idempotency.current.key,p_kind:kind,p_account:accountId,p_amount:numericAmount,p_date:date,p_description:cleanDesc,
          p_category:categoryId||null,p_contact:contactId||null,p_source:null,p_notes:notes.trim()||null,p_receipt:null,
          p_items:receiptItems.map(item=>({description:item.description.trim(),quantity:item.quantity,amount:item.amount})),
        });
        if(result.error){setError("No se guardó el movimiento porque no pudimos confirmar todas las líneas. Comprueba la actualización de detalle de movimientos y vuelve a intentar.");return;}
        idempotency.current=null;window.dispatchEvent(new Event("finanza:refresh"));onSaved();
      }catch{setError("No se pudo confirmar el desglose. No se registró la factura; vuelve a intentar con los mismos datos.");}
      finally{setSaving(false)}
      return;
    }
    if (pendingItems.length || batchRef.current) {
      if (!batchRef.current) {
        const rest = pendingItems.map(item => ({kind:item.kind, amount:item.amount!, description:item.description.trim(), date:item.date || date, category:categories.find(c=>c.kind===item.kind && c.name.toLocaleLowerCase("es-CO")===item.categoryName?.toLocaleLowerCase("es-CO"))?.id || null, notes:item.notes?.trim() || null, key:crypto.randomUUID(), saved:false}));
        batchRef.current = {account:accountId,items:[{kind,amount:numericAmount,description:cleanDesc,date,category:categoryId || null,notes:notes.trim() || null,key:crypto.randomUUID(),saved:false},...rest]};
        setBatchStarted(true);
      }
      const batch=batchRef.current;
      try {
        await saveMovementBatch(batch.items, item => {
          const base={p_workspace:workspace,p_key:item.key,p_kind:item.kind,p_account:batch.account,p_amount:item.amount,p_date:item.date,p_description:item.description};
          return detailsAvailable ? supabase.schema("finanza_core").rpc("post_detailed_movement",{...base,p_category:item.category,p_contact:contactId || null,p_source:null,p_notes:item.notes,p_receipt:null}) : supabase.schema("finanza_core").rpc("post_operation",base);
        }, setSavedCount);
        window.dispatchEvent(new Event("finanza:refresh"));
        batchRef.current=null;
        onSaved();
      } catch {
        window.dispatchEvent(new Event("finanza:refresh"));
        setError(`Se confirmaron ${batch.items.filter(entry=>entry.saved).length} de ${batch.items.length} movimientos. Reintenta para continuar con los pendientes; no se repetirán los confirmados.`);
      } finally {setSaving(false)}
      return;
    }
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

  const showAmountFields = mode === "manual" || needsConfirm;
  const numericAmountPreview = Number(amount);
  const receiptTotal = receiptItems.reduce((sum,item)=>sum+item.amount,0);

  return (
    <div className="fin-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="fin-modal-title" inert={!!tourMode} aria-hidden={tourMode ? true : undefined}>
      <div className="fin-modal-card">
        <div className="fin-modal-handle" aria-hidden="true" />
        <div className="fin-modal-head">
          <div>
            <span className="fin-eyebrow">{step === "amount" ? "PASO 1 DE 2 · MONTO Y CONCEPTO" : "PASO 2 DE 2 · CUENTA DESTINO"}</span>
            <h2 id="fin-modal-title">
              {step === "account"
                ? kind === "expense"
                  ? "¿De qué cuenta sale?"
                  : "¿A qué cuenta entra?"
                : kind === "expense"
                ? "Registrar gasto"
                : "Registrar ingreso"}
            </h2>
          </div>
          <button type="button" className="fin-modal-close" aria-label="Cerrar registro" disabled={saving || batchStarted} onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {step === "amount" ? (
          <div className="fin-step-body fin-tab-pane">
            <div className="fin-kind-switch" role="group" aria-label="Tipo de movimiento">
              <button
                type="button"
                className={kind === "expense" ? "is-expense" : ""}
                onClick={() => {
                  setKind("expense");
                  setCategoryId("");
                  setReceiptItems([]);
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
                  setReceiptItems([]);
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

            {mode !== "manual" && (showConsent || !aiConsent ? (
              <label className="fin-ai-consent">
                <input type="checkbox" checked={aiConsent} disabled={recording || analyzing || dictating} onChange={(event) => {const accepted=event.target.checked;setAiConsent(accepted);if(consentKey)try{if(accepted)localStorage.setItem(consentKey,"accepted");else localStorage.removeItem(consentKey)}catch{}if(accepted)setShowConsent(false)}} />
                <span>Autorizo analizar este contenido. La foto, el audio o el texto y las categorías pueden enviarse a Google o OpenAI, según el proveedor configurado. El dictado rápido puede usar el servicio de voz del navegador. <a href="/privacidad" target="_blank" rel="noopener noreferrer">Consultar privacidad</a>.</span>
              </label>
            ) : <p className="fin-ai-consent-summary">Permiso de IA activado · <button type="button" disabled={recording || analyzing || dictating} onClick={()=>setShowConsent(true)}>Cambiar permiso</button></p>)}

            {mode === "photo" && (
              <div className="fin-ai-panel fin-tab-pane">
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
                      disabled={analyzing || !aiConsent}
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
              <div className="fin-ai-panel fin-tab-pane">
                <div className={`fin-audio-studio ${recording || dictating ? "is-recording" : ""}`}>
                  <div className="fin-audio-top">
                    <span className="fin-audio-pill">
                      <Sparkles size={13} />
                      <span>{recording || dictating ? "ESCUCHANDO" : analyzing ? "PROCESANDO IA" : "VOZ INTELIGENTE"}</span>
                    </span>
                    <time className="fin-audio-timer">{formatTimer(seconds)}</time>
                  </div>

                  <div className="fin-wave" aria-hidden="true">
                    {waveLevels.map((lvl, idx) => (
                      <span key={idx} style={{ height: `${lvl}%` }} />
                    ))}
                  </div>

                  <div className="fin-mic-orbit">
                    {(recording || dictating) && <i className="fin-mic-ring" aria-hidden="true" />}
                    <button
                      type="button"
                      className={`fin-mic-btn ${recording || dictating ? "is-recording" : ""}`}
                      disabled={analyzing || (!recording && !dictating && !aiConsent)}
                      aria-label={recording || dictating ? "Detener grabación" : "Grabar audio"}
                      onClick={recording ? stopRecording : dictating ? () => speechRef.current?.stop() : speechAvailable ? startDictation : () => void startRecording()}
                    >
                      {analyzing ? <Loader2 size={24} className="fin-spin" /> : recording || dictating ? <Square size={20} /> : <Mic size={24} />}
                    </button>
                  </div>

                  <strong>
                    {recording || dictating
                      ? "Habla ahora… toca el botón para detener"
                      : analyzing
                      ? "Analizando tu nota de voz…"
                      : "Toca el micrófono y di tu movimiento"}
                  </strong>
                  <small>Ej: «Gasté 45 mil en almuerzo hoy» o «Me pagaron 350 mil de diseño»</small>

                  {speechAvailable && !recording && !dictating && (
                    <button
                      type="button"
                      className="fin-dictate-btn"
                      disabled={analyzing || dictating || !aiConsent}
                      onClick={() => void startRecording()}
                    >
                      <Mic size={15} />
                      <span>Usar audio con IA</span>
                    </button>
                  )}
                </div>

                <label className="fin-transcript-box">
                  <span>O escribe / edita lo que dijiste</span>
                  <div className="fin-transcript-row">
                    <input
                      value={transcript}
                      onChange={(e) => setTranscript(e.target.value)}
                      placeholder="Ej. Pagué 32.000 de transporte hoy"
                    />
                    <button
                      type="button"
                      className="fin-lock-btn-secondary"
                      disabled={analyzing || !transcript.trim() || !aiConsent}
                      onClick={() => useLocalText(transcript.trim())}
                    >
                      <Sparkles size={15} />
                      <span>Detectar</span>
                    </button>
                  </div>
                </label>
              </div>
            )}

            {aiStatus && (
              <div className={aiStatus.ok ? "fin-ai-confirm-banner" : "fin-ai-warn-banner"} role="status">
                {aiStatus.ok ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}
                <span>{aiStatus.text}</span>
              </div>
            )}

            {error && (
              <p className="fin-alert" role="alert">
                {error}
              </p>
            )}

            {showAmountFields && (
              <form onSubmit={goToAccountStep} className="fin-modal-form fin-tab-pane">
                {pendingItems.length > 0 && <div className="fin-dictated-items-head"><strong>{kind === "expense" ? "Gasto" : "Ingreso"} 1</strong><span>Revisa cada movimiento</span></div>}
                <label className="fin-amount-hero">
                  <span>Valor en pesos (COP)</span>
                  <div className="fin-amount-input-wrap">
                    <b>$</b>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      placeholder="0"
                      value={formatPesos(amount)}
                      onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
                    />
                  </div>
                </label>

                <label>
                  Concepto
                  <input
                    required
                    maxLength={500}
                    placeholder={kind === "expense" ? "Ej. Almuerzo, Transporte, Mercado" : "Ej. Venta, Honorarios, Salario"}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </label>

                {receiptItems.length>0&&<section className="fin-receipt-lines" aria-label="Productos detectados en la factura">
                  <div className="fin-receipt-lines-head"><div><strong>Productos de la factura</strong><small>Un solo movimiento con este desglose</small></div><span>{receiptItems.length} {receiptItems.length===1?'línea':'líneas'}</span></div>
                  <div className="fin-receipt-lines-list">{receiptItems.map((item,index)=><div className="fin-receipt-line" key={index}>
                    <label>Producto o concepto<input maxLength={100} value={item.description} placeholder="Nombre del producto" onChange={e=>setReceiptItems(rows=>rows.map((row,i)=>i===index?{...row,description:e.target.value}:row))}/></label>
                    <label>Cantidad<input type="number" min="1" max="9999" step="1" value={item.quantity} onChange={e=>setReceiptItems(rows=>rows.map((row,i)=>i===index?{...row,quantity:Number(e.target.value)}:row))}/></label>
                    <label>Valor de la línea (COP)<input type="text" inputMode="numeric" value={formatPesos(String(item.amount||''))} onChange={e=>{const digits=e.target.value.replace(/\D/g,"");setReceiptItems(rows=>rows.map((row,i)=>i===index?{...row,amount:digits?Number(digits):0}:row))}}/></label>
                    <button type="button" className="fin-receipt-line-remove" aria-label={`Quitar ${item.description||`línea ${index+1}`}`} title="Quitar línea" onClick={()=>setReceiptItems(rows=>rows.filter((_,i)=>i!==index))}><X size={16}/></button>
                  </div>)}</div>
                  <button type="button" className="fin-receipt-line-add" onClick={()=>setReceiptItems(rows=>[...rows,{description:"",quantity:1,amount:0}])}><Plus size={15}/> Agregar producto o ajuste</button>
                  <div className={`fin-receipt-lines-total ${receiptTotal===numericAmountPreview?'is-matched':'is-unmatched'}`} aria-live="polite"><span>Total de los productos</span><strong>{money.format(receiptTotal)}</strong><small>{receiptTotal===numericAmountPreview?"Coincide con el total de la factura":"Debe coincidir con el valor del movimiento para continuar"}</small></div>
                </section>}

                {pendingItems.length > 0 && <section className="fin-dictated-items" aria-label="Movimientos detectados">
                  <div className="fin-dictated-items-head"><strong>Movimientos detectados</strong><span>{pendingItems.length + 1} en total</span></div>
                  <p>Revisa cada concepto y valor. Todos usarán la cuenta que elijas y se guardarán por separado.</p>
                  {pendingItems.map((item,index)=><div className="fin-dictated-item" key={index}>
                    <div className="fin-dictated-item-head"><strong>{item.kind === "expense" ? "Gasto" : "Ingreso"} {index + 2}</strong><button type="button" aria-label={`Quitar movimiento ${index + 2}`} onClick={()=>setPendingItems(items=>items.filter((_,i)=>i!==index))}><X size={16}/></button></div>
                    <label>Concepto<input required maxLength={180} value={item.description} onChange={e=>setPendingItems(items=>items.map((entry,i)=>i===index?{...entry,description:e.target.value}:entry))}/></label>
                    <label>Valor en pesos (COP)<input required type="text" inputMode="numeric" value={formatPesos(item.amount ? String(item.amount) : "")} onChange={e=>{const digits=e.target.value.replace(/\D/g,"");setPendingItems(items=>items.map((entry,i)=>i===index?{...entry,amount:digits?Number(digits):null}:entry))}}/></label>
                  </div>)}
                </section>}
                <div className="fin-modal-footer">
                  <button type="button" className="fin-lock-btn-secondary" onClick={onClose}>
                    Cancelar
                  </button>
                  <button type="submit" className="fin-primary">
                    <span>Elegir cuenta</span>
                    <ArrowRight size={17} />
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : (
          <div className="fin-step-body fin-tab-pane">
            <div className="fin-step-summary">
              <div>
                <span className={kind === "income" ? "is-in" : "is-out"}>
                  {kind === "income" ? "Ingreso" : "Gasto"}
                </span>
                <strong>{pendingItems.length ? "Revisa y confirma" : Number.isFinite(numericAmountPreview) && numericAmountPreview > 0 ? money.format(numericAmountPreview) : "$0"}</strong>
                <small>{pendingItems.length ? `${pendingItems.length + 1} movimientos · una cuenta` : description}</small>
              </div>
              <button type="button" className="fin-step-back" disabled={batchStarted} onClick={() => setStep("amount")}>
                <ArrowLeft size={14} />
                <span>Editar</span>
              </button>
            </div>

            {error && (
              <p className="fin-alert" role="alert">
                {error}
              </p>
            )}

            {loadingMeta ? (
              <p className="fin-loading" role="status">Cargando tus cuentas…</p>
            ) : metadataError ? (
              <button type="button" className="fin-lock-btn-secondary" onClick={() => void loadMetadata()}>Reintentar carga</button>
            ) : accounts.length === 0 || showNewAccount ? (
              <div className="fin-no-accounts-box">
                <div className="fin-no-accounts-head">
                  <span className="fin-no-accounts-icon">
                    <Wallet size={20} />
                  </span>
                  <div>
                    <strong>{accounts.length === 0 ? "Crea tu primera cuenta líquida" : "Nueva cuenta rápida"}</strong>
                    <p>Así sabremos dónde registrar este movimiento sin salir de aquí.</p>
                  </div>
                </div>

                <form onSubmit={(e) => void createQuickAccount(e)} className="fin-quick-account-form">
                  <div className="fin-quick-chips" role="group" aria-label="Sugerencias de cuenta">
                    {(
                      [
                        ["Efectivo", "cash"],
                        ["Cuenta bancaria", "bank"],
                        ["Nequi / Billetera", "wallet"],
                      ] as const
                    ).map(([label, k]) => (
                      <button
                        key={label}
                        type="button"
                        className={quickAccName === label ? "is-active" : ""}
                        onClick={() => {
                          setQuickAccName(label);
                          setQuickAccKind(k);
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="fin-two">
                    <input
                      value={quickAccName}
                      onChange={(e) => setQuickAccName(e.target.value)}
                      placeholder="Nombre de la cuenta"
                      maxLength={120}
                      required
                    />
                    <select value={quickAccKind} onChange={(e) => setQuickAccKind(e.target.value as "cash" | "bank" | "wallet")}>
                      <option value="cash">Efectivo</option>
                      <option value="bank">Banco</option>
                      <option value="wallet">Billetera</option>
                    </select>
                  </div>
                  <div className="fin-no-accounts-actions">
                    <button type="submit" className="fin-primary" disabled={creatingAccount}>
                      <Plus size={16} />
                      <span>{creatingAccount ? "Creando…" : "Crear y usar cuenta"}</span>
                    </button>
                    {accounts.length > 0 ? (
                      <button type="button" className="fin-lock-btn-secondary" onClick={() => setShowNewAccount(false)}>
                        Volver a cuentas
                      </button>
                    ) : (
                      <button type="button" className="fin-lock-btn-secondary" onClick={onGoToAccounts}>
                        <span>Ir a Cuentas</span>
                        <ArrowRight size={15} />
                      </button>
                    )}
                  </div>
                </form>
              </div>
            ) : (
              <form onSubmit={(e) => void submitMovement(e)} className="fin-modal-form">
                <div className="fin-account-cards-grid" role="radiogroup" aria-label="Selecciona una cuenta">
                  {accounts.filter(acc => !initialAccountId || acc.id === initialAccountId).map((acc) => {
                    const selected = accountId === acc.id;
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        disabled={batchStarted || saving}
                        className={`fin-account-card-btn ${selected ? "is-selected" : ""}`}
                        onClick={() => setAccountId(acc.id)}
                      >
                        <div className="fin-account-card-top">
                          <AccountLogoIcon
                            name={acc.name}
                            kind={acc.kind}
                            className="fin-account-card-icon"
                            fallback={<AccountKindIcon kind={acc.kind} />}
                          />
                          {selected && (
                            <span className="fin-account-card-check" aria-hidden="true">
                              <Check size={14} />
                            </span>
                          )}
                        </div>
                        <strong>{acc.name}</strong>
                        <small>{accountLabels[acc.kind] || "Cuenta"}</small>
                        <b className="fin-money">{money.format(acc.balance)}</b>
                      </button>
                    );
                  })}
                  {!initialAccountId && <button
                    type="button"
                    className="fin-account-card-btn is-add"
                    disabled={batchStarted || saving}
                    onClick={() => setShowNewAccount(true)}
                  >
                    <span className="fin-account-card-icon">
                      <Plus size={18} />
                    </span>
                    <strong>Nueva cuenta</strong>
                    <small>Agregar ahora</small>
                  </button>}
                </div>

                <details className="fin-modal-extra" inert={batchStarted || saving}>
                  <summary>Fecha, categoría y detalles (opcional)</summary>
                  <div className="fin-modal-form">
                    <div className="fin-two">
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
                      <>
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
                      </>
                    )}
                  </div>
                </details>

                {batchStarted && error && <button type="button" className="fin-lock-btn-secondary" disabled={saving} onClick={()=>{if(window.confirm("Al cerrar, los movimientos pendientes dejarán de intentarse. Revisa los ya guardados en Movimientos antes de registrarlos de nuevo. ¿Deseas cerrar?")) onSaved()}}>Cerrar y revisar movimientos</button>}
                <div className="fin-modal-footer">
                  <button type="button" className="fin-lock-btn-secondary" disabled={batchStarted || saving} onClick={() => setStep("amount")}>
                    Atrás
                  </button>
                  <button type="submit" className="fin-primary" disabled={saving || !accountId}>
                    {saving ? "Guardando…" : batchStarted ? `Reintentar pendientes (${savedCount}/${pendingItems.length + 1})` : pendingItems.length ? "Guardar movimientos" : "Confirmar y guardar"}
                    <ArrowUpRight size={17} />
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
