"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Camera, Keyboard, QrCode, Search, ShieldCheck, Smartphone } from "lucide-react";
import { Card, Input, PageHeading } from "@/components/ui";
import { filterPalletsQuickly, isActivePallet } from "@/lib/pallet-insights";
import { useTraceability } from "@/providers/traceability-provider";

type DetectedBarcode = { rawValue: string };
type BarcodeDetectorInstance = { detect: (source: HTMLVideoElement) => Promise<DetectedBarcode[]> };
type BarcodeDetectorConstructor = new (options?: { formats?: string[] }) => BarcodeDetectorInstance;

export default function ScanPage() {
  const router = useRouter();
  const { pallets } = useTraceability();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const [manual, setManual] = useState("");
  const [scanning, setScanning] = useState(false);
  const [message, setMessage] = useState("Prêt à scanner une étiquette palette.");
  const [error, setError] = useState("");

  const suggestions = useMemo(() => {
    if (!manual.trim()) return [];
    return filterPalletsQuickly(pallets.filter(isActivePallet), manual).slice(0, 5);
  }, [manual, pallets]);

  const stopCamera = () => {
    if (scanTimerRef.current) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setScanning(false);
  };

  useEffect(() => stopCamera, []);

  const openPalette = (rawValue: string) => {
    const value = rawValue.trim();
    const candidates = new Set<string>([value]);

    try {
      const url = new URL(value);
      const lastSegment = url.pathname.split("/").filter(Boolean).pop();
      if (lastSegment) candidates.add(decodeURIComponent(lastSegment));
    } catch {
      const marker = "/palettes/";
      const index = value.toLowerCase().indexOf(marker);
      if (index >= 0) candidates.add(value.slice(index + marker.length).split(/[?#]/)[0]);
    }

    const pallet = pallets.find((item) =>
      Array.from(candidates).some((candidate) => item.id === candidate || item.code.toLowerCase() === candidate.toLowerCase()),
    );

    if (!pallet) {
      setError(`Aucune palette trouvée pour “${value}”.`);
      setMessage("Scannez à nouveau ou saisissez l’identifiant manuellement.");
      return false;
    }

    stopCamera();
    router.push(`/palettes/${pallet.id}`);
    return true;
  };

  const startCamera = async () => {
    setError("");
    setMessage("Ouverture de la caméra…");

    const BarcodeDetector = (window as Window & { BarcodeDetector?: BarcodeDetectorConstructor }).BarcodeDetector;
    if (!BarcodeDetector) {
      setError("Le navigateur de ce téléphone ne supporte pas le scan QR natif. Utilisez la saisie manuelle ci-dessous.");
      setMessage("Scan caméra indisponible sur ce navigateur.");
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setError("La caméra n’est pas accessible depuis ce navigateur.");
      setMessage("Utilisez la recherche manuelle.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      const detector = new BarcodeDetector({ formats: ["qr_code"] });
      setScanning(true);
      setMessage("Placez le QR code dans le cadre.");

      scanTimerRef.current = window.setInterval(async () => {
        if (!videoRef.current) return;
        try {
          const detected = await detector.detect(videoRef.current);
          const rawValue = detected[0]?.rawValue;
          if (rawValue) openPalette(rawValue);
        } catch {
          setError("Lecture QR impossible pour le moment. Essayez de rapprocher l’étiquette ou utilisez la saisie manuelle.");
        }
      }, 700);
    } catch {
      setError("Autorisation caméra refusée ou caméra indisponible.");
      setMessage("Utilisez la recherche manuelle.");
      stopCamera();
    }
  };

  const submitManual = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (manual.trim()) openPalette(manual);
  };

  return (
    <div className="grid gap-6">
      <PageHeading
        eyebrow="Mode terrain"
        title="Scanner une palette"
        description="Scannez un QR code depuis un téléphone ou retrouvez instantanément une palette par code, BL, fournisseur ou référence."
      />

      <div className="grid gap-5 lg:grid-cols-[1fr_.85fr]">
        <Card className="overflow-hidden">
          <div className="border-b border-slate-100 p-5">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-orange-50 text-orange-600"><QrCode className="h-5 w-5" /></span>
              <div>
                <h2 className="font-bold text-ink">Scan QR caméra</h2>
                <p className="text-xs text-slate-400">{message}</p>
              </div>
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <div className="relative overflow-hidden rounded-3xl bg-slate-950">
              <video ref={videoRef} className="aspect-[4/5] w-full object-cover sm:aspect-video" muted playsInline />
              {!scanning && (
                <div className="absolute inset-0 grid place-items-center bg-slate-950">
                  <div className="px-6 text-center">
                    <span className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-white/10 text-white"><Camera className="h-8 w-8" /></span>
                    <p className="mt-4 text-sm font-semibold text-white">Caméra en attente</p>
                    <p className="mt-1 text-xs text-slate-400">Démarrez le scan uniquement quand vous êtes prêt.</p>
                  </div>
                </div>
              )}
              <div className="pointer-events-none absolute inset-8 rounded-3xl border-2 border-white/70 shadow-[0_0_0_999px_rgba(15,23,42,.35)]" />
            </div>

            {error && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <button onClick={startCamera} disabled={scanning} className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-orange-500 px-5 text-base font-bold text-white disabled:opacity-50">
                <Camera className="h-5 w-5" />
                Démarrer le scan
              </button>
              <button onClick={stopCamera} className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 text-base font-bold text-slate-700">
                Arrêter
              </button>
            </div>
          </div>
        </Card>

        <div className="grid gap-5">
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-navy text-white"><Keyboard className="h-5 w-5" /></span>
              <div>
                <h2 className="font-bold text-ink">Recherche manuelle</h2>
                <p className="text-xs text-slate-400">Utile si le QR est abîmé ou si la caméra est bloquée.</p>
              </div>
            </div>

            <form onSubmit={submitManual} className="mt-4 flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input value={manual} onChange={(event) => setManual(event.target.value)} placeholder="Identifiant palette, BL, fournisseur…" className="min-h-14 pl-10 text-base" />
              </div>
              <button className="inline-flex min-h-14 items-center justify-center rounded-xl bg-navy px-4 text-white">
                <ArrowRight className="h-5 w-5" />
              </button>
            </form>

            <div className="mt-4 grid gap-2">
              {suggestions.map((pallet) => (
                <Link key={pallet.id} href={`/palettes/${pallet.id}`} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-ink">{pallet.code} · {pallet.supplier}</p>
                    <p className="truncate text-xs text-slate-500">{pallet.deliveryNote} · {pallet.articleReference}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-orange-500" />
                </Link>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600"><ShieldCheck className="h-5 w-5" /></span>
              <div>
                <h2 className="font-bold text-ink">Optimisé téléphone</h2>
                <p className="mt-1 text-sm leading-6 text-slate-600">Boutons larges, scan caméra arrière, saisie de secours et accès direct au suivi palette pour les caristes et opérateurs terrain.</p>
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600"><Smartphone className="h-5 w-5" /></span>
              <div>
                <h2 className="font-bold text-ink">Format QR attendu</h2>
                <p className="mt-1 text-sm leading-6 text-slate-600">Le QR peut contenir un identifiant palette ou une URL interne de type <span className="font-bold">/palettes/IDENTIFIANT</span>.</p>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
