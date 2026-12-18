"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/app-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { normalizeUsername, usernameError } from "@/lib/username";

export function UsernameEditor({ onboarding = false }: { onboarding?: boolean }) {
  const { access, supabase } = useApp();
  const router = useRouter();
  const [value, setValue] = useState(access.username ?? "");
  const [check, setCheck] = useState<{ name: string; available: boolean | null } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [openedAt] = useState(() => Date.now());
  const name = normalizeUsername(value);
  const invalid = usernameError(name);
  const unchanged = name === access.username;
  const nextDate = access.username_changed_at
    ? new Date(new Date(access.username_changed_at).getTime() + 30 * 86400000) : null;
  const locked = Boolean(nextDate && nextDate.getTime() > openedAt);

  useEffect(() => {
    if (invalid || unchanged) return;
    let current = true;
    const timer = window.setTimeout(async () => {
      try {
        const { data, error } = await supabase.rpc("username_available", { p_username: name });
        if (current) setCheck({ name, available: error ? null : data === true });
      } catch {
        if (current) setCheck({ name, available: null });
      }
    }, 350);
    return () => { current = false; window.clearTimeout(timer); };
  }, [name, invalid, unchanged, supabase]);

  async function save() {
    if (busy || invalid || unchanged || locked) return;
    setBusy(true);
    setError("");
    try {
      const { data, error } = await supabase.from("profiles").update({ username: name })
        .eq("id", access.user_id).select("username").single();
      if (error || data?.username !== name) {
        setError(error?.code === "23505" ? "That username is already taken. Pick another."
          : error?.code === "22023" ? "You can change your username every 30 days."
          : "Could not save your username. Please try again.");
        return;
      }
      setValue(name);
      router.refresh();
    } catch {
      setError("Could not save your username. Please try again.");
    } finally { setBusy(false); }
  }

  const availability = check?.name === name ? check.available : undefined;
  return <section className="grid gap-2">
    <Label htmlFor="custom-username">Username</Label>
    <div className="flex min-w-0 items-center gap-2">
      <span aria-hidden className="shrink-0 text-muted-foreground">@</span>
      <Input id="custom-username" value={value} onChange={e => { setValue(e.target.value); setError(""); }}
        placeholder="your_username" autoComplete="username" autoCapitalize="none" spellCheck={false}
        maxLength={25} disabled={busy || locked} className="min-w-0" />
    </div>
    <p className="text-xs text-muted-foreground">Choose 3–24 letters, numbers or underscores. Usernames are unique, ignoring case.</p>
    {locked && nextDate ? <p className="text-xs text-muted-foreground">You can change this again on {nextDate.toLocaleDateString()}.</p>
      : value && !unchanged && <p aria-live="polite" className="text-xs">{invalid ?? (availability === true ? "Username available" : availability === false ? "Username already taken" : availability === null ? "Availability check unavailable; you can still try saving." : "Checking availability…")}</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <Button type="button" onClick={() => void save()} disabled={busy || Boolean(invalid) || unchanged || locked || availability === false}>
      {busy ? "Saving…" : onboarding ? "Claim username" : "Save username"}
    </Button>
  </section>;
}
