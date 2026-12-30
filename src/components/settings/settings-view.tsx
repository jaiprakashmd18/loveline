"use client";

import { UsernameEditor } from "@/components/settings/username-editor";

import { ChevronLeft, Lock, Moon, ShieldCheck, Sun } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { useApp } from "@/components/app-provider";
import { LinkedDevices } from "@/components/settings/linked-devices";
import { AppLockCard } from "@/components/app-lock/app-lock-card";
import { PersonalTones } from "./personal-tones";
import { NotificationPrivacy } from "@/components/settings/notification-privacy";
import { SupportContacts } from "@/components/welcome-support";
import { PlusCard } from "@/components/plus/plus-card";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { PhotoEditor } from "@/components/photo-editor";
import { AppSettingsCard } from "@/components/pwa/app-settings-card";
import { PasswordCard } from "@/components/settings/password-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { removeAvatarFile, setAvatar, uploadAvatarFile } from "@/lib/data/chat";
import { profileSchema } from "@/lib/validation";

function subscribeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-palette"] });
  return () => observer.disconnect();
}

function useTheme() {
  const dark = useSyncExternalStore(
    subscribeTheme,
    () => document.documentElement.classList.contains("dark"),
    () => true,
  );
  const palette = useSyncExternalStore(
    subscribeTheme,
    () => document.documentElement.dataset.palette === "evergreen" ? "evergreen" : "obsidian",
    () => "obsidian",
  );
  function setPalette(next: "evergreen" | "obsidian") {
    document.documentElement.dataset.palette = next;
    try { localStorage.setItem("loveline:palette", next); } catch { /* Session only. */ }
  }
  function toggle() {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("theme", next ? "dark" : "light");
    } catch {
      // Storage unavailable (private mode); the choice lasts for this page only.
    }
  }
  return { dark, toggle, palette, setPalette };
}

export function SettingsView() {
  const { access, settings, supabase, reportError } = useApp();
  const router = useRouter();
  const [displayName, setDisplayName] = useState(access.display_name);
  const [bio, setBio] = useState(access.bio);
  const [saving, setSaving] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const { dark, toggle, palette, setPalette } = useTheme();

  async function changePhoto(photo: Blob | null) {
    try {
      const old = access.avatar_path;
      const path = photo ? await uploadAvatarFile(supabase, `users/${access.user_id}`, photo) : null;
      await setAvatar(supabase, path);
      await removeAvatarFile(supabase, old).catch(() => undefined);
      toast.success(photo ? "Photo updated" : "Photo removed");
      router.refresh();
    } catch (err) {
      reportError(err, "Could not update your photo.");
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const parsed = profileSchema.safeParse({ display_name: displayName, bio });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }
    setFieldError(null);
    setSaving(true);
    const { error } = await supabase.from("profiles").update(parsed.data).eq("id", access.user_id);
    setSaving(false);
    if (error) {
      reportError(error, "Could not save your profile.");
      return;
    }
    toast.success("Profile saved");
    router.refresh();
  }

  return (
    <main
      id="main"
      className="loveline-page min-h-dvh bg-grouped"
    >
      <div className="mx-auto w-full max-w-2xl px-3 sm:px-5 pb-[max(4rem,calc(env(safe-area-inset-bottom)+2rem))] pt-[max(0.5rem,env(safe-area-inset-top))]">
        <Link href="/chat" className="-ml-2 flex h-11 w-fit items-center text-[17px] text-primary">
          <ChevronLeft className="size-7" strokeWidth={2.25} aria-hidden /> Messages
        </Link>
        <h1 className="mt-3 text-[clamp(2rem,7vw,2.5rem)] font-semibold tracking-[-0.045em]">Settings</h1>

        <div className="mt-4 grid gap-4 sm:mt-6 sm:gap-5">
          <Card>
            <CardHeader>
              <CardTitle>Profile</CardTitle>
              <CardDescription>Visible to other members of this app.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-5">
              <PhotoEditor
                name={displayName || access.email}
                seed={access.user_id}
                path={access.avatar_path}
                onChange={changePhoto}
              />
              <UsernameEditor />
              <form onSubmit={save} className="grid gap-4" noValidate>
                <div className="grid gap-2">
                  <Label htmlFor="email">Account email</Label>
                  <Input id="email" value={access.email} disabled readOnly />
                  <p className="text-xs text-muted-foreground">Your approved email is your identity and can&apos;t be changed here.</p>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="display_name">Display name</Label>
                  <Input
                    id="display_name"
                    value={displayName}
                    maxLength={60}
                    onChange={(e) => setDisplayName(e.target.value)}
                    aria-invalid={Boolean(fieldError)}
                    required
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="bio">About</Label>
                  <Textarea id="bio" value={bio} maxLength={280} onChange={(e) => setBio(e.target.value)} rows={3} />
                </div>
                {fieldError && (
                  <p role="alert" className="text-sm text-destructive">
                    {fieldError}
                  </p>
                )}
                <div>
                  <Button type="submit" disabled={saving}>
                    {saving && <Spinner />} Save profile
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <PasswordCard />

          <div id="plus" className="grid gap-3">
            <PlusCard />
            <Link href="/coach" className="w-fit py-2 text-primary underline">Open Loveline Coach</Link>
          </div>

          <PersonalTones />
          <NotificationPrivacy />

          <AppLockCard />

          <Card>
            <CardHeader>
              <CardTitle>Appearance</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              <div role="group" aria-label="Color palette" className="grid grid-cols-2 gap-2">
                {([{ id: "obsidian", label: "Obsidian Romance", color: "#ff95b8", background: "#100d14" }, { id: "evergreen", label: "Evergreen", color: "#cdf6b2", background: "#0a110e" }] as const).map(item => (
                  <button key={item.id} type="button" aria-pressed={palette === item.id} onClick={() => setPalette(item.id)}
                    className={`loveline-filter grid min-h-24 gap-2 rounded-2xl border p-3 text-left text-xs font-semibold ${palette === item.id ? "border-primary" : "border-border"}`}>
                    <span className="flex h-9 items-center justify-center rounded-xl" style={{ background: item.background }}>
                      <span className="h-3 w-12 rounded-full" style={{ background: item.color }} />
                    </span>
                    {item.label}
                  </button>
                ))}
              </div>
              <Button variant="outline" onClick={toggle} aria-pressed={!dark}>
                {dark ? <Sun /> : <Moon />} Switch to {dark ? "light" : "dark"} mode
              </Button>
            </CardContent>
          </Card>

          <AppSettingsCard />
          <LinkedDevices />

          <Card className="glass-panel">
            <CardHeader>
              <CardTitle>Help &amp; bug reports</CardTitle>
            </CardHeader>
            <CardContent className="text-sm"><SupportContacts /></CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="size-4" aria-hidden /> Privacy &amp; security
              </CardTitle>
              <CardDescription>How your messages are protected in this app.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm">
              <dl className="grid gap-3">
                <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
                  <dt className="text-muted-foreground">Encryption in transit</dt>
                  <dd>HTTPS / TLS</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
                  <dt className="text-muted-foreground">Encryption at rest</dt>
                  <dd>Provided by hosting (Supabase)</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
                  <dt className="text-muted-foreground">End-to-end encryption</dt>
                  <dd className="font-medium">Not enabled</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
                  <dt className="text-muted-foreground">Administrator can read messages</dt>
                  <dd className="font-medium">{settings?.admin_can_read_messages ? "Yes — every access is audited" : "No"}</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
                  <dt className="text-muted-foreground">Message retention</dt>
                  <dd>
                    {settings?.message_retention_days
                      ? `Deleted after ${settings.message_retention_days} days`
                      : "Kept until deleted"}
                  </dd>
                </div>
              </dl>
              <p className="flex items-start gap-2 rounded-lg bg-muted p-3 text-xs text-muted-foreground">
                <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                Only the members of a conversation can read it. Messages you delete are removed for everyone. To delete
                your account and data, contact the administrator.
              </p>
              <Link href="/privacy" className="text-sm underline underline-offset-4">
                Read the full privacy notice
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Sessions</CardTitle>
              <CardDescription>Sign out of this device, or of every device where you are signed in.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <SignOutButton variant="outline" />
              <SignOutButton variant="destructive" everywhere>
                Sign out everywhere
              </SignOutButton>
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}
