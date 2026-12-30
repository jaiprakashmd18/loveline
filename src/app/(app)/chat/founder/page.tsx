"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useApp } from "@/components/app-provider";
import { OfficialBadge } from "@/components/official-badge";
import { FOUNDER_EMAIL, isOfficialAccount } from "@/lib/official-account";
import { formatDateTime } from "@/lib/format";

type Update = { id: string; title?: string; body: string; created_at: string };

export default function FounderChat() {
  const { access, supabase } = useApp();
  const [updates, setUpdates] = useState<Update[]>([]);
  const [status, setStatus] = useState("Loading updates…");
  const [canPost, setCanPost] = useState(false);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [postStatus, setPostStatus] = useState("");
  const [revision, setRevision] = useState(0);
  const draftId = useRef<string | null>(null);
  const posting = useRef(false);
  useEffect(() => {
    let current = true;
    let sequence = 0;
    async function refresh() {
      const request = ++sequence;
      const [announcements, posts, permission] = await Promise.all([
        supabase.from("service_announcements").select("id,title,body,created_at").order("created_at"),
        supabase.from("founder_inbox_posts").select("id,body,created_at").order("created_at", { ascending: false }).limit(100),
        supabase.rpc("can_post_to_founder_inbox"),
      ]);
      if (!current || request !== sequence) return;
      setCanPost(permission.data === true && !permission.error && !access.must_change_password);
      const missingMigration = posts.error?.code === "PGRST205" || posts.error?.code === "42P01";
      const all: Update[] = [
        ...(announcements.data ?? []).map(update => ({ ...update, id: `announcement-${update.id}` })),
        ...(posts.data ?? []).map(update => ({ ...update, id: `post-${update.id}` })),
      ].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
      setUpdates(all);
      setStatus(announcements.error || (posts.error && !missingMigration) ? "Could not refresh all updates." :
        all.length ? "" : "There are no current updates.");
    }
    void refresh();
    const onVisible = () => { if (!document.hidden) void refresh(); };
    const timer = setInterval(onVisible, 30000);
    document.addEventListener("visibilitychange", onVisible);
    return () => { current = false; clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, [supabase, access.must_change_password, revision]);

  async function sendPost() {
    const body = message.trim();
    if (!canPost || !body || posting.current) return;
    posting.current = true;
    setSending(true);
    setPostStatus("");
    try {
      draftId.current ??= crypto.randomUUID();
      const { error } = await supabase.rpc("post_to_founder_inbox", { p_id: draftId.current, p_body: body });
      if (error) {
        setPostStatus(error.code === "42501" ? "You no longer have posting access." : "Could not post. Please try again.");
        return;
      }
      draftId.current = null;
      setMessage("");
      setPostStatus("Posted to the Founder inbox.");
      setRevision(value => value + 1);
    } catch {
      setPostStatus("Could not confirm the post. You can retry.");
    } finally {
      posting.current = false;
      setSending(false);
    }
  }
  return <>
    <header className="loveline-conversation-header flex shrink-0 items-center gap-2 px-2 pb-1 pt-[max(0.25rem,env(safe-area-inset-top))] split:pt-1">
      <Link className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-primary" href="/chat" aria-label="Back to conversations"><ChevronLeft className="size-5" /></Link>
      <div className="min-w-0">
        <h1 className="truncate text-base font-semibold">Loveline Founder <OfficialBadge email={FOUNDER_EMAIL} /></h1>
        <p className="truncate text-xs text-muted-foreground">Official updates</p>
      </div>
    </header>
    <section aria-label="Founder updates" className="conversation-canvas flex-1 space-y-3 overflow-auto p-4">
      <p className="text-sm">Official updates from Jai Prakash, founder of Loveline.</p>
      {updates.map(update => <article key={update.id} className="max-w-md rounded-2xl border bg-card p-4">
        {update.title && <h2 className="font-semibold">{update.title}</h2>}
        <p className="whitespace-pre-wrap break-words">{update.body}</p>
        <time className="text-xs text-muted-foreground" dateTime={update.created_at}>{formatDateTime(update.created_at)}</time>
      </article>)}
      <p role="status" className="text-sm text-muted-foreground">{status}</p>
    </section>
    <footer className="pb-safe space-y-3 border-t p-4 text-sm">
      {canPost && <form className="grid gap-2" onSubmit={event => { event.preventDefault(); void sendPost(); }}>
        <label className="grid gap-1">
          Message for all Loveline members
          <textarea value={message} onChange={event => { draftId.current = null; setMessage(event.target.value); }}
            required maxLength={1200} rows={2} disabled={sending}
            className="w-full rounded-xl border bg-background p-3" />
        </label>
        <p className="text-muted-foreground">Inbox post only. No email or banner is sent.</p>
        <button disabled={sending || !message.trim()} type="submit"
          className="min-h-11 rounded-xl bg-primary px-4 text-primary-foreground disabled:opacity-50">
          {sending ? "Posting…" : "Post to Founder inbox"}
        </button>
        <p role="status">{postStatus}</p>
      </form>}
      {access.role === "admin" && isOfficialAccount(access.email) ?
        <Link className="inline-flex min-h-11 items-center text-primary" href="/admin">Manage member announcements →</Link> :
        !canPost && "Only authorized founder accounts can post here."}
    </footer>
  </>;
}
