"use client";

import { Capacitor, registerPlugin } from "@capacitor/core";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useApp } from "@/components/app-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Attachment } from "@/types/app";

const nativeWidget = registerPlugin<{
  configure(options: { token: string }): Promise<void>;
  clear(): Promise<void>;
}>("LovelineWidget");

export function WidgetSharing({ chat, photo }: { chat: string; photo?: Attachment }) {
  const { supabase, reportError } = useApp();
  const [native, setNative] = useState(false);
  const [preview, setPreview] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setNative(Capacitor.isPluginAvailable("LovelineWidget")));
    return () => cancelAnimationFrame(frame);
  }, []);

  async function run(task: () => Promise<void>, message: string) {
    setBusy(true);
    try { await task(); toast.success(message); }
    catch (error) { reportError(error, "Could not update the partner widget."); }
    finally { setBusy(false); }
  }

  async function publish(noteText: string | null, photoId: string | null) {
    const { error } = await supabase.rpc("share_couple_widget", { p_chat: chat, p_note: noteText, p_photo: photoId });
    if (error) throw error;
    setNote("");
  }

  async function configure(enabled: boolean) {
    const token = enabled
      ? Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, "0")).join("")
      : null;
    const { error } = await supabase.rpc("configure_couple_widget", { p_chat: chat, p_token: token, p_preview: preview });
    if (error) throw error;
    if (token) await nativeWidget.configure({ token });
    else await nativeWidget.clear();
  }

  return (
    <section className="grid gap-3 rounded-3xl border bg-card p-5">
      <h2 className="text-xl font-semibold">Partner widget</h2>
      <p className="text-sm text-muted-foreground">Send a note or your selected cover photo to your partner’s iPhone Home Screen.</p>
      <form className="flex flex-wrap gap-2" onSubmit={event => {
        event.preventDefault();
        if (note.trim()) void run(() => publish(note.trim(), null), "Note shared to the widget.");
      }}>
        <Input className="flex-1" value={note} onChange={event => setNote(event.target.value)} maxLength={140} placeholder="A little note for your partner" aria-label="Widget note" />
        <Button disabled={busy || !note.trim()}>Share note</Button>
      </form>
      <div className="flex flex-wrap gap-2">
        {photo && <Button variant="outline" disabled={busy} onClick={() => void run(() => publish(null, photo.id), "Photo shared to the widget.")}>Share cover photo</Button>}
        <Button variant="ghost" disabled={busy} onClick={() => void run(() => publish(null, null), "Your widget post was removed.")}>Remove my post</Button>
      </div>
      {native && <>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={preview} onChange={event => setPreview(event.target.checked)} />
          Show private notes and photos on my Home Screen
        </label>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={busy} onClick={() => void run(() => configure(true), "Widget connected. Add Partner Widget from your iPhone Home Screen.")}>Connect or update my widget</Button>
          <Button variant="ghost" disabled={busy} onClick={() => void run(() => configure(false), "Widget disconnected.")}>Disconnect</Button>
        </div>
      </>}
    </section>
  );
}
