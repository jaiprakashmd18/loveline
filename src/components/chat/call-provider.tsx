"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Phone, Video } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/components/app-provider";
import { useChat } from "./chat-provider";
import { DirectCall, type Call, type CallMode, type Signal } from "@/lib/direct-call";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

const Context = createContext<((chat: string, peer: string, mode: CallMode) => void) | null>(null);

function Media({ stream, local, video }: { stream: MediaStream; local?: boolean; video: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    element.srcObject = stream;
    return () => { element.srcObject = null; };
  }, [stream]);
  return <video ref={ref} playsInline autoPlay muted={local} controls={!local} aria-label={local ? "Your preview" : "Other participant"}
    className={video ? "max-h-[32dvh] w-full rounded-xl bg-black" : "h-12 w-full"} />;
}

export function CallProvider({ children }: { children: React.ReactNode }) {
  const { supabase, access } = useApp();
  const { getConversation } = useChat();
  const [call, setCall] = useState<Call | null>(null);
  const [ready, setReady] = useState(false);
  const controller = useRef<DirectCall | null>(null);
  useEffect(() => {
    let disposed = false;
    let revision = 0;
    const session = new DirectCall(async (c, event, data = "") => {
      const { error } = await supabase.rpc("signal_direct_call", {
        p_chat: c.chat, p_call: c.id, p_event: event, p_data: data,
      });
      if (error) throw new Error("Call signaling is unavailable.");
      if (event === "voice" || event === "video") {
        void fetch("/api/calls/notify", { method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ callId: c.id }) }).catch(() => {});
      }
    }, setCall, message => toast.error(message));
    controller.current = session;
    const channel = supabase.channel(`calls:${access.user_id}`, { config: { private: true } })
      .on("broadcast", { event: "signal" }, ({ payload }) => { revision++; void session.receive(payload as Signal); })
      .subscribe(status => {
        setReady(status === "SUBSCRIBED");
        if (status === "SUBSCRIBED") {
          const at = revision;
          void supabase.rpc("incoming_call_ring").then(({ data }) => {
            if (data && !disposed && at === revision && !session.current) void session.receive(data as Signal);
          });
        }
      });
    const leave = () => session.end();
    window.addEventListener("pagehide", leave);
    return () => {
      disposed = true;
      window.removeEventListener("pagehide", leave);
      session.end();
      controller.current = null;
      void supabase.removeChannel(channel);
    };
  }, [supabase, access.user_id]);
  const sound = useRef<AudioContext | null>(null);
  useEffect(() => {
    function prepare() {
      if (!window.AudioContext) return;
      const ctx = sound.current ??= new AudioContext();
      if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    }
    window.addEventListener("pointerup", prepare);
    window.addEventListener("keydown", prepare);
    return () => {
      window.removeEventListener("pointerup", prepare);
      window.removeEventListener("keydown", prepare);
      if (sound.current) void sound.current.close().catch(() => {});
      sound.current = null;
    };
  }, []);

  const incomingId = call?.phase === "incoming" ? call.id : null;
  useEffect(() => {
    if (!incomingId || !window.AudioContext) return;
    const ctx = sound.current ??= new AudioContext();
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(ctx.destination);
    const tones = [440, 480].map(frequency => {
      const tone = ctx.createOscillator();
      tone.frequency.value = frequency;
      tone.connect(gain);
      tone.start();
      return tone;
    });
    function ring() {
      if (ctx.state !== "running" || document.hidden) return;
      const t = ctx.currentTime;
      for (const offset of [0, 0.42]) {
        gain.gain.setValueAtTime(0, t + offset);
        gain.gain.linearRampToValueAtTime(0.075, t + offset + 0.03);
        gain.gain.setValueAtTime(0.075, t + offset + 0.27);
        gain.gain.linearRampToValueAtTime(0, t + offset + 0.3);
      }
    }
    ring();
    const timer = window.setInterval(ring, 2400);
    return () => {
      window.clearInterval(timer);
      gain.disconnect();
      tones.forEach(tone => { tone.stop(); tone.disconnect(); });
    };
  }, [incomingId]);

  const summary = call && getConversation(call.chat);
  const name = summary?.other_display_name || summary?.other_email || "your chat contact";
  const audio = call?.local?.getAudioTracks()[0];
  const camera = call?.local?.getVideoTracks()[0];
  return <Context.Provider value={ready && !call ? (chat, peer, mode) => { void controller.current?.start(chat, peer, mode); } : null}>
    {children}
    <Dialog open={!!call} onOpenChange={open => { if (!open) controller.current?.end(); }}>
      {call && <DialogContent>
        <DialogTitle>{call.mode === "video" ? "Video" : "Voice"} call with {name}</DialogTitle>
        <DialogDescription aria-live="polite">{{ incoming: "Incoming call", ringing: "Calling…", connecting: "Connecting…", connected: "Connected" }[call.phase]}</DialogDescription>
        {call.remote && <Media stream={call.remote} video={call.mode === "video"} />}
        {camera && call.local && <Media stream={call.local} local video />}
        <div className="flex flex-wrap gap-2">
          {call.phase === "incoming" && <Button onClick={() => void controller.current?.accept()}>Answer</Button>}
          {audio && <Button variant="outline" onClick={() => controller.current?.toggle("audio")}>{audio.enabled ? "Mute" : "Unmute"}</Button>}
          {camera && <Button variant="outline" onClick={() => controller.current?.toggle("video")}>{camera.enabled ? "Camera off" : "Camera on"}</Button>}
          <Button variant="destructive" onClick={() => controller.current?.end()}>{call.phase === "incoming" ? "Decline" : "End call"}</Button>
        </div>
      </DialogContent>}
    </Dialog>
  </Context.Provider>;
}

export function CallButtons({ chat, peer }: { chat: string; peer: string }) {
  const start = useContext(Context);
  return <div className="flex items-center gap-1">
    {(["voice", "video"] as const).map(mode => <Button key={mode} variant="ghost" size="icon-sm"
      disabled={!start} aria-label={`Start ${mode} call`} title={`Start ${mode} call`}
      onClick={() => start?.(chat, peer, mode)}>{mode === "voice" ? <Phone /> : <Video />}</Button>)}
  </div>;
}

export function CallBack({ chat, peer, mode }: { chat: string; peer: string; mode: CallMode }) {
  const start = useContext(Context);
  return <Button variant="outline" size="sm" disabled={!start} onClick={() => start?.(chat, peer, mode)}>
    <Phone /> Call back
  </Button>;
}

export function CallMenuItems({ chat, peer }: { chat: string; peer: string }) {
  const start = useContext(Context);
  return <>
    <DropdownMenuItem disabled={!start} onSelect={() => start?.(chat, peer, "voice")}><Phone /> Voice call</DropdownMenuItem>
    <DropdownMenuItem disabled={!start} onSelect={() => start?.(chat, peer, "video")}><Video /> Video call</DropdownMenuItem>
  </>;
}
