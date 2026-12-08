"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useApp } from "@/components/app-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

export function PartnerInvite() {
  const { supabase, reportError } = useApp();
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);

  async function create() {
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("create_partner_beta_link");
      if (error) throw error;
      setLink(new URL(`/join/p-${data}`, window.location.origin).href);
    } catch (error) {
      reportError(error, "Could not create an invite link.");
    } finally { setBusy(false); }
  }

  return <Dialog>
    <DialogTrigger asChild><Button variant="outline" size="sm">Invite your partner</Button></DialogTrigger>
    <DialogContent aria-describedby={undefined}>
      <DialogTitle>Invite your partner</DialogTitle>
      <p className="text-sm text-muted-foreground">Share this link privately with your partner. It expires after seven days or when they accept. Creating a new link replaces the previous one.</p>
      {link && <>
        <Input value={link} readOnly aria-label="Partner invitation link" onFocus={event => event.target.select()} />
        <Button onClick={() => void navigator.clipboard.writeText(link).then(
          () => toast.success("Link copied"),
          () => toast.error("Select and copy the link above."),
        )}>Copy link</Button>
      </>}
      <Button variant={link ? "outline" : "default"} disabled={busy} onClick={() => void create()}>
        {link ? "Replace link" : "Create invite link"}
      </Button>
    </DialogContent>
  </Dialog>;
}
