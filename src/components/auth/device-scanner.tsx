"use client";

import { useEffect, useRef, useState } from "react";
import { ScanQrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { deviceLink } from "./device-link";

function Scanner() {
  const video = useRef<HTMLVideoElement>(null);
  const [scanning, setScanning] = useState(false);
  const [id, setId] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!scanning) return;
    let stopped = false;
    let timer = 0;
    let stream: MediaStream | undefined;
    const stop = () => { stream?.getTracks().forEach(track => track.stop()); };
    async function run() {
      try {
        const { default: scan } = await import("jsqr");
        if (stopped) return;
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (stopped || !video.current) { stop(); return; }
        const element = video.current;
        element.srcObject = stream;
        await element.play();
        if (stopped) return;
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) throw new Error("Camera unavailable");
        timer = window.setInterval(() => {
          if (!element.videoWidth || !element.videoHeight) return;
          canvas.width = Math.min(480,element.videoWidth);
          canvas.height = Math.round(canvas.width * element.videoHeight / element.videoWidth);
          ctx.drawImage(element,0,0,canvas.width,canvas.height);
          const image = ctx.getImageData(0,0,canvas.width,canvas.height);
          const match = scan(image.data,image.width,image.height)?.data.match(/^loveline-device:([a-f0-9-]{36})$/i);
          if (match?.[1]) { setId(match[1]); setScanning(false); }
        },160);
      } catch {
        stop();
        if (!stopped) { setError("Camera unavailable. Allow camera access and try again."); setScanning(false); }
      }
    }
    void run();
    return () => { stopped = true; window.clearInterval(timer); stop(); };
  }, [scanning]);

  async function approve() {
    setBusy(true);
    setError("");
    try { await deviceLink({ action: "approve", id, code }); setDone(true); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not approve this device."); }
    finally { setBusy(false); }
  }

  if (done) return <p role="status">Device approved. Finish signing in on your other screen.</p>;
  return <>
    <p className="text-sm text-muted-foreground">Only approve a device you’re setting up yourself. You’ll need the six-digit code displayed beside its QR code.</p>
    {id ? <form className="grid gap-3" onSubmit={event => { event.preventDefault(); void approve(); }}>
      <label className="grid gap-1 text-sm">Code from your other device
        <Input inputMode="numeric" autoComplete="off" value={code} onChange={event => setCode(event.target.value.replace(/\D/g,"").slice(0,6))} />
      </label>
      <Button disabled={busy || code.length !== 6}>Approve sign-in</Button>
      <Button type="button" variant="outline" onClick={() => { setId(""); setCode(""); setError(""); }}>Scan another code</Button>
    </form> : scanning ? <video ref={video} muted playsInline className="aspect-[4/3] w-full rounded-2xl bg-black object-cover" aria-label="QR scanner camera" />
      : <Button onClick={() => { setError(""); setScanning(true); }}>Open camera</Button>}
    {error && <p role="alert" className="text-sm">{error}</p>}
  </>;
}

export function DeviceScanner() {
  const [open, setOpen] = useState(false);
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild>
      <Button size="icon" variant="ghost" className="glass size-11 text-primary [&_svg]:size-5" aria-label="Link a device" title="Link a device"><ScanQrCode aria-hidden /></Button>
    </DialogTrigger>
    <DialogContent aria-describedby={undefined}>
      <DialogTitle>Link a device</DialogTitle>
      {open && <Scanner />}
    </DialogContent>
  </Dialog>;
}
