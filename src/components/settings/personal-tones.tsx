"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useApp } from "@/components/app-provider";
import { toneKey, type ToneKind } from "@/lib/personal-tones";

function ToneField({ storageKey, kind, contact }: { storageKey: string; kind: ToneKind; contact: boolean }) {
  const fallback = contact ? "" : kind === "call" ? "classic" : "silent";
  const [value, setValue] = useState(() => typeof window === "undefined" ? fallback : localStorage.getItem(storageKey) ?? fallback);
  function save(next: string) {
    try {
      if (next) localStorage.setItem(storageKey, next);
      else localStorage.removeItem(storageKey);
      setValue(next);
    } catch { toast.error("Could not save this tone. Try a shorter clip."); }
  }
  return <div className="grid gap-1">
    <label>{kind === "call" ? "Incoming ringtone" : "Message tone"}
      <select className="block min-h-11 w-full rounded-xl bg-input px-3" value={value.startsWith("data:") ? "file" : value} onChange={e => save(e.target.value)}>
        {contact && <option value="">Use my default</option>}
        <option value="silent">Silent</option><option value="classic">Classic</option><option value="bell">Bell</option>
        {value.startsWith("data:") && <option value="file">My audio clip</option>}
      </select>
    </label>
    <label className="text-sm">Choose an audio clip (up to 500 KB)
      <input type="file" accept="audio/*" className="block w-full text-sm" onChange={async e => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;
        if (file.size > 500000 || !file.type.startsWith("audio/")) { toast.error("Choose an audio file under 500 KB."); return; }
        const reader = new FileReader();
        reader.onload = () => save(String(reader.result));
        reader.onerror = () => toast.error("Could not read this clip.");
        reader.readAsDataURL(file);
      }} />
    </label>
  </div>;
}

export function PersonalTones({ peer }: { peer?: string }) {
  const { access } = useApp();
  return <section className="grid gap-4 rounded-2xl border bg-card p-4">
    <h3 className="font-semibold">{peer ? "Sounds for this person" : "My sounds"}</h3>
    <p className="text-sm text-muted-foreground">For incoming calls and messages while Chats is open on this device.</p>
    {(["call", "message"] as const).map(kind => {
      const key = toneKey(access.user_id, kind, peer);
      return <ToneField key={key} storageKey={key} kind={kind} contact={!!peer} />;
    })}
  </section>;
}
