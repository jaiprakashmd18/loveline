"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { checkNewPassword, MIN_PASSWORD_LENGTH } from "@/lib/password";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export function PublicAccountForm({ mode }: { mode: "signup" | "forgot" }) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const signup = mode === "signup";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim();
    setBusy(true);
    setError("");
    const password = String(form.get("password") ?? "");
    try {
      const problem = signup ? checkNewPassword(password, password) : null;
      if (problem) {
        setError(problem);
        return;
      }
      const auth = getSupabaseBrowserClient().auth;
      const callback = new URL("/auth/callback", window.location.origin);
      if (!signup) callback.searchParams.set("flow", "recovery");
      const result = signup
        ? await auth.signUp({ email, password, options: { emailRedirectTo: callback.href } })
        : await auth.resetPasswordForEmail(email, { redirectTo: callback.href });
      if (result.error && (signup || result.error.status === 429 || (result.error.status ?? 0) >= 500 || !result.error.status)) {
        setError(result.error.status === 429 ? "Too many attempts. Wait a few minutes and try again."
          : signup ? "Could not create an account. Check your password or try signing in."
          : "Could not send a reset link. Try again later.");
        return;
      }
      setDone(true);
    } catch {
      setError("Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (done) return <p role="status">{signup
    ? "Check your inbox for a confirmation link, then sign in."
    : "If an account exists for that email, you’ll receive a password reset link. Open it in this browser."}</p>;

  return (
    <form onSubmit={submit} className="grid gap-3">
      <Label htmlFor="account-email">Email</Label>
      <Input id="account-email" name="email" type="email" autoComplete="email" required maxLength={254} />
      {signup && <>
        <Label htmlFor="account-password">Password</Label>
        <PasswordInput id="account-password" name="password" autoComplete="new-password"
          required minLength={MIN_PASSWORD_LENGTH} maxLength={72} />
        <p className="text-sm text-muted-foreground">Use at least {MIN_PASSWORD_LENGTH} characters.</p>
      </>}
      {error && <p role="alert" className="text-destructive">{error}</p>}
      <Button disabled={busy} type="submit">{signup ? "Create account" : "Send reset link"}</Button>
    </form>
  );
}
