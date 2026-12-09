"use client";

import { useEffect, useState } from "react";
import qrcode from "qrcode-generator";
import { Button } from "@/components/ui/button";

type Pairing = { id: string; code: string };

export async function deviceLink(body: Record<string, string>, signal?: AbortSignal) {
  const response = await fetch("/api/device-link", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message ?? "Could not link this device.");
  return data;
}

function PairingCode({ id, plain }: { id: string; plain: boolean }) {
  const qr = qrcode(0, "H");
  qr.addData("loveline-device:" + id);
  qr.make();
  const size = qr.getModuleCount();
  const badgeSize = Math.floor(size * 0.15);
  const badgeStart = (size - badgeSize) / 2;
  const squares: string[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (qr.isDark(y, x)) squares.push(`M${x} ${y}h1v1h-1z`);
    }
  }
  return <svg viewBox={`-4 -4 ${size + 8} ${size + 8}`} className="mx-auto w-52 bg-white" role="img" aria-label="Scan this device-link QR code" shapeRendering="crispEdges">
    <rect x="-4" y="-4" width={size + 8} height={size + 8} fill="white" />
    <path d={squares.join("")} fill="black" />
    {!plain && <g>
      <rect x={badgeStart} y={badgeStart} width={badgeSize} height={badgeSize} rx=".8" fill="white" />
      <image href="/icon.svg" x={badgeStart + 0.6} y={badgeStart + 0.6} width={badgeSize - 1.2} height={badgeSize - 1.2} />
    </g>}
  </svg>;
}

export function DesktopDeviceLink() {
  const [plain, setPlain] = useState(false);
  const [pair, setPair] = useState<Pairing>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function start() {
    setError("");
    setPair(undefined);
    setBusy(true);
    try { setPair(await deviceLink({ action: "start" })); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not create a QR code."); }
    finally { setBusy(false); }
  }

  useEffect(() => {
    if (!pair) return;
    const controller = new AbortController();
    let timer: number;
    async function poll(id: string) {
      try {
        const result = await deviceLink({ action: "claim", id }, controller.signal);
        if (controller.signal.aborted) return;
        if (result.ok) window.location.replace("/chat");
        else timer = window.setTimeout(() => void poll(id), 3500);
      } catch (cause) {
        if (!controller.signal.aborted) {
          setPair(undefined);
          setError(cause instanceof Error ? cause.message : "Could not complete sign-in.");
        }
      }
    }
    timer = window.setTimeout(() => void poll(pair.id), 3500);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [pair]);

  return <section className="grid gap-4 rounded-3xl glass-panel p-6">
    <h1 className="text-2xl font-semibold">Sign in with your phone</h1>
    <p className="text-sm text-muted-foreground">Open Loveline on your signed-in phone and tap the scanner in the top-right corner of Chats.</p>
    {pair && <>
      <PairingCode id={pair.id} plain={plain} />
      <p className="text-center text-sm">Enter this code on your phone</p>
      <strong className="text-center text-3xl tracking-[0.3em]">{pair.code}</strong>
      <p className="text-center text-xs text-muted-foreground">Expires five minutes after creation.</p>
      <Button type="button" variant="outline" className="h-12 w-full" onClick={() => setPlain(value => !value)}>{plain ? "Show Loveline logo" : "Use plain QR code"}</Button>
    </>}
    {error && <p role="alert" className="text-sm">{error}</p>}
    <Button className="h-12 w-full" onClick={() => void start()} disabled={busy}>{pair ? "Create a new QR code" : "Show QR code"}</Button>
  </section>;
}
