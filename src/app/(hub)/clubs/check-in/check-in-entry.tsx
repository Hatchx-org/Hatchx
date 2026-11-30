"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type QrScanner from "qr-scanner";
import { attendanceCodeFromQr } from "@/lib/attendance-qr";

export default function CheckInEntry() {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const activeVideo = useRef<HTMLVideoElement | null>(null);
  const scanner = useRef<QrScanner | null>(null);
  const generation = useRef(0);
  const [message, setMessage] = useState("");

  function stop() {
    generation.current += 1;
    const element = activeVideo.current;
    const stream = element?.srcObject as MediaStream | null | undefined;
    stream?.getTracks().forEach(track => track.stop());
    if (element) element.srcObject = null;
    activeVideo.current = null;
    scanner.current?.destroy();
    scanner.current = null;
  }

  useEffect(() => {
    window.addEventListener("pagehide", stop);
    return () => { window.removeEventListener("pagehide", stop); stop(); };
  }, []);

  async function start() {
    if (!dialog.current || !video.current || dialog.current.open) return;
    const element = video.current;
    activeVideo.current = element;
    const attempt = ++generation.current;
    dialog.current.showModal();
    setMessage("Starting camera…");
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setMessage("This browser cannot open the camera here. Enter the attendance code instead.");
      return;
    }
    try {
      const { default: Scanner } = await import("qr-scanner");
      if (attempt !== generation.current || !dialog.current?.open) return;
      scanner.current = new Scanner(element, ({ data }) => {
        if (attempt !== generation.current || !dialog.current?.open) return;
        const code = attendanceCodeFromQr(data, window.location.origin);
        if (!code) {
          setMessage("This QR code is not a Hatchx attendance link. Try another code.");
          return;
        }
        stop();
        dialog.current?.close();
        router.push(`/clubs/check-in?code=${encodeURIComponent(code)}`);
      }, { preferredCamera: "environment", maxScansPerSecond: 8, returnDetailedScanResult: true });
      await scanner.current.start();
      if (attempt === generation.current) setMessage("Position the Hatchx attendance QR code within the frame.");
    } catch {
      if (attempt !== generation.current) return;
      stop();
      setMessage("Camera access was denied or the camera is unavailable. Check your browser permissions or enter the attendance code.");
    }
  }

  return <div className="mt-6 grid gap-5">
    <button type="button" onClick={() => void start()} className="min-h-12 rounded-full bg-cream px-5 font-bold text-black">Scan QR Code</button>
    <form action="/clubs/check-in" className="grid gap-2">
      <label htmlFor="manual-attendance-code" className="text-sm font-semibold text-cream">Attendance code</label>
      <input id="manual-attendance-code" name="code" required pattern="[A-Za-z0-9]{8}" maxLength={8} autoCapitalize="characters" autoComplete="one-time-code" spellCheck={false} className="min-h-12 rounded-control border border-line bg-content-bg px-4 font-mono uppercase text-ink" />
      <button className="min-h-11 rounded-full border border-powder px-4 font-semibold text-cream">Continue with code</button>
    </form>
    <dialog ref={dialog} onCancel={stop} onClose={() => { if (!dialog.current?.open) stop(); }}
      onClick={(event) => { if (event.target === event.currentTarget) { stop(); dialog.current?.close(); } }}
      aria-labelledby="scanner-title" className="m-auto w-[min(92vw,32rem)] max-w-none rounded-card border border-line bg-card p-0 text-ink shadow-2xl backdrop:bg-black/60">
      <section className="p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="scanner-title" className="text-lg font-bold">Scan attendance QR code</h2>
          <button type="button" onClick={() => { stop(); dialog.current?.close(); }} className="min-h-11 rounded-full border border-line px-3">Close</button>
        </div>
        <div className="relative aspect-square max-h-[55dvh] overflow-hidden rounded-xl bg-black">
          <video ref={video} muted playsInline className="h-full w-full object-cover" />
          <div aria-hidden className="pointer-events-none absolute inset-[18%] rounded-xl border-2 border-white/90" />
        </div>
        <p role="status" className="mt-3 text-sm">{message}</p>
        <button type="button" onClick={() => { stop(); dialog.current?.close(); document.getElementById("manual-attendance-code")?.focus(); }} className="mt-2 min-h-11 font-semibold underline">Enter code instead</button>
      </section>
    </dialog>
  </div>;
}
