"use client";

import { Capacitor, registerPlugin } from "@capacitor/core";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useApp } from "@/components/app-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useSignedUrl } from "@/hooks/use-signed-url";
import { ATTACHMENTS_BUCKET } from "@/lib/constants";
import type { Attachment } from "@/types/app";

const nativeWidget = registerPlugin<{
  configure(options: { token: string }): Promise<void>;
  clear(): Promise<void>;
}>("LovelineWidget");

export function WidgetSharing({ chat, photos, partnerName }: { chat: string; photos: Attachment[]; partnerName: string }) {
  const { supabase, reportError } = useApp();
  const [incoming, setIncoming] = useState<{ note: string | null; photo_path: string | null } | null>(null);
  const [photoId, setPhotoId] = useState("");
  const eligiblePhotos = photos.filter(photo => ["image/jpeg", "image/png"].includes(photo.mime_type) && (photo.thumb_path || photo.size_bytes <= 2097152));
  const selectedPhoto = eligiblePhotos.find(photo => photo.id === photoId) ?? eligiblePhotos[0];
  const [panel, setPanel] = useState<"note" | "memory" | null>(null);
  const { url } = useSignedUrl(ATTACHMENTS_BUCKET, incoming?.photo_path);
  const [native, setNative] = useState(false);
  const [preview, setPreview] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setNative(Capacitor.isPluginAvailable("LovelineWidget")));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    let active = true;
    const reload = async () => {
      const { data, error } = await supabase.rpc("latest_our_space_post", { p_chat: chat })
        .maybeSingle<{ note: string | null; photo_path: string | null }>();
      if (active && !error) setIncoming(data);
    };
    void reload();
    const interval = window.setInterval(reload, 15000);
    return () => { active = false; window.clearInterval(interval); };
  }, [chat, supabase]);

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
    setPanel(null);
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
      <h2 className="text-xl font-semibold">From {partnerName}</h2>
      {incoming?.note && <p className="rounded-2xl bg-primary/10 p-4 whitespace-pre-wrap break-words">{incoming.note}</p>}
      {url && (
        <Dialog>
          <DialogTrigger asChild>
            <button type="button" className="relative w-full overflow-hidden rounded-2xl" aria-label="View shared memory photo">
              {/* eslint-disable-next-line @next/next/no-img-element -- private signed photo */}
              <img src={url} alt="Memory shared by your partner" className="max-h-72 w-full object-cover" />
              <span className="absolute bottom-2 right-2 rounded-full bg-black/75 px-3 py-2 text-sm text-white">View photo</span>
            </button>
          </DialogTrigger>
          <DialogContent aria-describedby={undefined} className="inset-0 top-0 left-0 h-dvh max-h-dvh w-full max-w-none translate-x-0 place-items-center rounded-none bg-black p-0 sm:top-0 sm:max-h-dvh sm:p-0 [&>button]:top-[max(1rem,env(safe-area-inset-top))] [&>button]:size-11">
            <DialogTitle className="sr-only">Shared memory from {partnerName}</DialogTitle>
            {/* eslint-disable-next-line @next/next/no-img-element -- private signed photo */}
            <img src={url} alt={`Memory shared by ${partnerName}`} className="h-full min-h-0 w-full object-contain" />
          </DialogContent>
        </Dialog>
      )}
      {!incoming?.note && !url && <p className="text-sm text-muted-foreground">Shared notes and memories appear here.</p>}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" aria-expanded={panel === "memory"} onClick={() => setPanel(panel === "memory" ? null : "memory")}>Add a memory</Button>
        <Button variant="outline" aria-expanded={panel === "note"} onClick={() => setPanel(panel === "note" ? null : "note")}>Leave a note</Button>
      </div>
      {panel === "memory" && !selectedPhoto && <p className="text-sm text-muted-foreground">Send a JPEG or PNG photo in your chat first, then come back to share it here.</p>}
      {panel === "note" && <form className="flex flex-wrap gap-2" onSubmit={event => {
        event.preventDefault();
        if (note.trim()) void run(() => publish(note.trim(), null), "Note shared to the widget.");
      }}>
        <Input className="flex-1" value={note} onChange={event => setNote(event.target.value)} maxLength={140} placeholder="A little note for your partner" aria-label="Widget note" />
        <Button disabled={busy || !note.trim()}>Share note</Button>
      </form>}
      {panel === "memory" && selectedPhoto && <label className="grid gap-1 text-sm">
        Choose a memory
        <select className="rounded-xl border bg-card p-2" value={selectedPhoto.id} onChange={event => setPhotoId(event.target.value)}>
          {eligiblePhotos.map((photo, index) => <option key={photo.id} value={photo.id}>{index + 1}. {photo.file_name}</option>)}
        </select>
      </label>}
      <div className="flex flex-wrap gap-2">
        {panel === "memory" && selectedPhoto && <Button variant="outline" disabled={busy} onClick={() => void run(() => publish(null, selectedPhoto.id), "Memory shared.")}>Share memory</Button>}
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
