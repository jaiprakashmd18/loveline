"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { REPLY_EXAMPLES } from "@/lib/reply-coach";

export function ReplyCoach({ onClose }: { onClose: () => void }) {
  const [example, setExample] = useState<keyof typeof REPLY_EXAMPLES>("missed_call");
  const [draft, setDraft] = useState("");
  const [remaining, setRemaining] = useState<number>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function generate() {
    setBusy(true);
    setError("");
    setDraft("");
    try {
      const response = await fetch("/api/reply-coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ example }),
      });
      const result = await response.json();
      if (response.ok && typeof result.draft === "string") {
        setDraft(result.draft);
        setRemaining(result.remaining);
      } else {
        setError(result.error?.message ?? "Couldn’t draft a reply.");
      }
    } catch {
      setError("Couldn’t connect. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Help me reply</DialogTitle>
          <DialogDescription>Try Gemini with a fictional message. Your chat stays private.</DialogDescription>
        </DialogHeader>
        <label className="grid gap-1 text-sm">
          Example conversation
          <select value={example} disabled={busy} className="rounded-xl border bg-background p-2"
            onChange={event => { setExample(event.target.value as keyof typeof REPLY_EXAMPLES); setDraft(""); setError(""); }}>
            {Object.entries(REPLY_EXAMPLES).map(([id, { label }]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <p className="rounded-xl bg-muted p-3 text-sm">{REPLY_EXAMPLES[example].message}</p>
        <Button disabled={busy || remaining === 0} onClick={() => void generate()}>{busy && <Spinner />} Draft a reply</Button>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {draft && (
          <label className="grid gap-1 text-sm">
            Your draft
            <textarea value={draft} onChange={event => setDraft(event.target.value)} rows={4}
              className="w-full rounded-xl border bg-background p-3" />
          </label>
        )}
        {remaining !== undefined && <p className="text-xs text-muted-foreground">{remaining} drafts left this month</p>}
      </DialogContent>
    </Dialog>
  );
}
