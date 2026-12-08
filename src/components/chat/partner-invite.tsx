"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useApp } from "@/components/app-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

export function PartnerInvite({ prominent, onEmailInvite }: { prominent: boolean; onEmailInvite: () => void }) {
  const { supabase, reportError } = useApp();
  const [open, setOpen] = useState(false);
  const [failure, setFailure] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);

  async function create() {
    setBusy(true);
    setFailure("");
    try {
      const { data, error } = await supabase.rpc("create_partner_beta_link");
      if (error) throw error;
      if (typeof data !== "string" || !data) throw new Error("Empty invitation response");
      setLink(new URL(`/join/p-${data}`, window.location.origin).href);
    } catch (error) {
      const details = error as { code?: string; message?: string };
      if (details.code === "PGRST202" || details.code === "42883" || details.code === "42P01") {
        setFailure("Partner links are unavailable right now. You can invite your partner by email.");
      } else if (details.message?.includes("Verify your email")) {
        setFailure("Verify your email, then try again.");
      } else {
        setFailure("Could not create the link. Check your connection and try again.");
        reportError(error, "Could not create an invite link.");
      }
    } finally { setBusy(false); }
  }

  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: "Join me on Loveline", url: link });
      else {
        await navigator.clipboard.writeText(link);
        toast.success("Link copied");
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) toast.error("Select and copy the link above.");
    }
  }

  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild><Button variant={prominent ? "default" : "outline"} size={prominent ? "default" : "sm"}>Invite your partner</Button></DialogTrigger>
    <DialogContent aria-describedby={undefined}>
      <DialogTitle>Invite your partner</DialogTitle>
      <p className="text-sm text-muted-foreground">Share this link privately with your partner. It expires after seven days or when they accept. Creating a new link replaces the previous one.</p>
      {link && <>
        <Input value={link} readOnly aria-label="Partner invitation link" onFocus={event => event.target.select()} />
        <Button onClick={() => void share()}>Share link</Button>
        <Button variant="outline" onClick={() => void navigator.clipboard.writeText(link).then(
          () => toast.success("Link copied"),
          () => toast.error("Select and copy the link above."),
        )}>Copy link</Button>
      </>}
      {failure && <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm">{failure}</p>}
      <Button variant={link ? "outline" : "default"} disabled={busy} onClick={() => void create()}>
        {busy ? "Creating link…" : failure ? "Try again" : link ? "Replace link" : "Create invite link"}
      </Button>
      <Button variant="ghost" onClick={() => { setOpen(false); onEmailInvite(); }}>Invite by email</Button>
    </DialogContent>
  </Dialog>;
}
