"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useApp } from "@/components/app-provider";
import { OfficialBadge } from "@/components/official-badge";
import { FOUNDER_EMAIL, isOfficialAccount } from "@/lib/official-account";
import { formatDateTime } from "@/lib/format";

type Update = { id: string; title: string; body: string; created_at: string; expires_at: string };

export default function FounderChat() {
  const { access, supabase } = useApp();
  const [updates, setUpdates] = useState<Update[]>([]);
  const [status, setStatus] = useState("Loading updates…");
  useEffect(() => {
    let current = true;
    let sequence = 0;
    async function refresh() {
      const request = ++sequence;
      const { data, error } = await supabase.from("service_announcements")
        .select("id,title,body,created_at,expires_at").order("created_at");
      if (!current || request !== sequence) return;
      if (error) { setStatus("Could not refresh updates."); return; }
      setUpdates(data ?? []);
      setStatus(data?.length ? "" : "There are no current updates.");
    }
    void refresh();
    const onVisible = () => { if (!document.hidden) void refresh(); };
    const timer = setInterval(onVisible, 30000);
    document.addEventListener("visibilitychange", onVisible);
    return () => { current = false; clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, [supabase]);
  return <>
    <header className="pt-safe flex items-center gap-3 border-b p-4">
      <Link className="inline-flex min-h-11 items-center text-primary" href="/chat">← Inbox</Link>
      <h1 className="font-semibold">Loveline Founder <OfficialBadge email={FOUNDER_EMAIL} /></h1>
    </header>
    <section aria-label="Founder updates" className="conversation-canvas flex-1 space-y-3 overflow-auto p-4">
      <p className="text-sm">Official updates from Jai Prakash, founder of Loveline.</p>
      {updates.map(update => <article key={update.id} className="max-w-md rounded-2xl border bg-card p-4">
        <h2 className="font-semibold">{update.title}</h2>
        <p className="whitespace-pre-wrap break-words">{update.body}</p>
        <time className="text-xs text-muted-foreground" dateTime={update.created_at}>{formatDateTime(update.created_at)}</time>
      </article>)}
      <p role="status" className="text-sm text-muted-foreground">{status}</p>
    </section>
    <footer className="pb-safe border-t p-4 text-sm">{isOfficialAccount(access.email)
      ? <Link className="inline-flex min-h-11 items-center text-primary" href="/admin">Publish a founder update →</Link>
      : "Only the founder can post here."}</footer>
  </>;
}
