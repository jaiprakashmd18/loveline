"use client";

import { Heart, Inbox, MessageCircle, Search, Settings, Shield, SquarePen, WifiOff, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useApp } from "@/components/app-provider";
import { useChat } from "@/components/chat/chat-provider";
import { PartnerInvite } from "./partner-invite";
import { isOfficialAccount } from "@/lib/official-account";
import { WelcomeSupport } from "@/components/welcome-support";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Avatar } from "@/components/ui/avatar";
import { ConversationList, conversationName } from "@/components/chat/conversation-list";
import { MessageRequests } from "@/components/chat/message-requests";
import { NewConversationDialog } from "@/components/chat/new-conversation-dialog";
import { SearchResults } from "@/components/chat/search-results";
import { UserMenu } from "@/components/chat/user-menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePendingRequests } from "@/hooks/use-pending-requests";
import { APP_NAME } from "@/lib/env";

export function Sidebar() {
  const { access } = useApp();
  const { connection, conversations, loading } = useChat();
  const params = useParams<{ conversationId?: string }>();
  const [query, setQuery] = useState("");
  const [newOpen, setNewOpen] = useState(false);
  const [emailInvite, setEmailInvite] = useState(false);
  const needsPartner = !loading && !conversations.some(chat => chat.kind === "direct" && !isOfficialAccount(chat.other_email));
  const openEmailInvite = () => { setEmailInvite(true); setNewOpen(true); };
  const [requestsOpen, setRequestsOpen] = useState(false);
  const pinKey = `loveline:partner:${access.user_id}`;
  const [pin, setPin] = useState<{ key: string; id: string }>();
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try { setPin({ key: pinKey, id: localStorage.getItem(pinKey) ?? "" }); } catch { /* Storage can be unavailable in private contexts. */ }
    });
    return () => cancelAnimationFrame(frame);
  }, [pinKey]);
  const candidates = conversations.filter(chat => chat.kind === "direct" && chat.other_is_active && !isOfficialAccount(chat.other_email));
  const partner = candidates.find(chat => pin?.key === pinKey && pin.id === chat.id);
  const unread = conversations.reduce((total, chat) => total + chat.unread_count, 0);
  const dockItem = "relative grid min-h-12 place-items-center gap-1 rounded-2xl px-1 py-1.5 text-[10px] font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring";
  const [showUpdates, setShowUpdates] = useState(false);
  useEffect(() => {
    const key = `loveline:whats-new:couple-dock-v1:${access.user_id}`;
    let until = Date.now() + 86400000;
    try {
      const saved = Number(localStorage.getItem(key));
      if (saved > 0) until = saved;
      else localStorage.setItem(key, String(until));
    } catch { /* Storage can be unavailable in private contexts. */ }
    const frame = requestAnimationFrame(() => setShowUpdates(Date.now() < until));
    const timer = window.setTimeout(() => setShowUpdates(false), Math.max(0, until - Date.now()));
    return () => { cancelAnimationFrame(frame); window.clearTimeout(timer); };
  }, [access.user_id]);
  const pendingRequests = usePendingRequests();

  return (
    <>
      <header className="shrink-0 px-4 pb-4 pt-[max(1rem,env(safe-area-inset-top))] split:pt-4">
        <div className="flex h-11 items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Image src="/icon.svg" width={36} height={36} alt="" className="shrink-0 rounded-xl ring-1 ring-border" unoptimized />
            <span className="truncate font-semibold">{APP_NAME}</span>
          </div>
          <div className="flex items-center gap-1">
            {access.role === "admin" && (
              <Button
                asChild
                variant="ghost"
                size="icon-sm"
                className="text-primary hover:bg-transparent"
                aria-label={pendingRequests ? `Admin dashboard, ${pendingRequests} access requests waiting` : "Admin dashboard"}
                title="Admin dashboard"
              >
                <Link href="/admin">
                  <span className="relative">
                    <Shield />
                    {pendingRequests > 0 && (
                      <span className="absolute -right-1.5 -top-1.5 grid size-4 place-items-center rounded-full bg-destructive text-[10px] font-semibold text-white">
                        {pendingRequests > 9 ? "9+" : pendingRequests}
                      </span>
                    )}
                  </span>
                </Link>
              </Button>
            )}
            <Button asChild variant="ghost" size="icon-sm" className="text-primary hover:bg-transparent" aria-label="Settings" title="Settings">
              <Link href="/settings">
                <Settings />
              </Link>
            </Button>
            <UserMenu />
          </div>
        </div>
        <div className="mb-3 mt-5 flex items-center justify-between gap-2">
          <h1 className="text-3xl font-semibold tracking-tight">Inbox</h1>
          <Button onClick={() => setNewOpen(true)} className="shrink-0 gap-2 rounded-full" aria-label="New conversation">
            <SquarePen className="size-4" aria-hidden />
            New chat
          </Button>
        </div>
        {!isOfficialAccount(access.email) && (needsPartner ? (
          <section className="mb-3 grid gap-2 rounded-3xl border bg-card p-4">
            <h2 className="font-semibold">Start a chat with your partner</h2>
            <p className="text-sm text-muted-foreground">Share a private invitation to open your chat together.</p>
            <PartnerInvite prominent onEmailInvite={openEmailInvite} />
          </section>
        ) : <PartnerInvite prominent={false} onEmailInvite={openEmailInvite} />)}
        <div className="relative mt-2">
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search conversations and messages"
            placeholder="Search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setQuery("")}
            className="h-11 rounded-full bg-background pl-9 pr-9 text-[17px] pointer-fine:text-[15px]"
            maxLength={100}
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </header>

      {connection === "reconnecting" && (
        <div role="status" className="mx-4 mb-2 flex items-center gap-2 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
          <WifiOff className="size-3.5" aria-hidden /> Reconnecting… new messages will appear when back online.
        </div>
      )}

      <nav aria-label="Conversation list" className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
        {!query.trim() && showUpdates && <section className="mx-3 mb-3 rounded-3xl border border-primary/30 bg-primary/10 p-3">
          <h2 className="text-sm font-semibold text-primary">New in Loveline</h2>
          <p className="mt-1 text-xs text-muted-foreground">Pin your partner, preview chat themes, and jump from a photo to its message.</p>
        </section>}
        {!query.trim() && candidates.length > 0 && <section id="partner-pin" className="mx-3 mb-3 grid gap-2 rounded-3xl border bg-card p-3">
          {partner && <div className="flex items-center gap-2">
            <Link href={`/chat/${partner.id}`} className="flex min-w-0 flex-1 items-center gap-3">
              <Avatar name={conversationName(partner)} seed={partner.other_user_id} path={partner.other_avatar_path} className="size-11" />
              <span className="min-w-0">
                <strong className="block truncate">{conversationName(partner)}</strong>
                <span className="block truncate text-xs text-muted-foreground">{partner.last_message_body || "Open chat"}</span>
              </span>
            </Link>
            <Button asChild variant="ghost" size="icon-sm"><Link href={`/chat/${partner.id}/space`} aria-label="Open Our Space"><Heart /></Link></Button>
          </div>}
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            Pin partner
            <select className="min-w-0 flex-1 rounded-xl border bg-background p-2 text-foreground" value={partner?.id ?? ""} onChange={event => {
              const id = event.target.value;
              setPin({ key: pinKey, id });
              try { localStorage.setItem(pinKey, id); } catch { /* Storage can be unavailable in private contexts. */ }
            }}>
              <option value="">Choose a chat</option>
              {candidates.map(chat => <option key={chat.id} value={chat.id}>{conversationName(chat)}</option>)}
            </select>
          </label>
        </section>}
        {query.trim().length >= 2 ? (
          <SearchResults query={query.trim()} onNavigate={() => setQuery("")} />
        ) : (
          <ConversationList activeId={params?.conversationId} pinnedId={partner?.id} filter={query} onNew={() => setNewOpen(true)} />
        )}
      </nav>

      <nav aria-label="Loveline shortcuts" className="mx-3 mt-2 grid shrink-0 grid-cols-4 gap-1 rounded-[1.75rem] border bg-card/90 p-1.5 shadow-lg backdrop-blur-xl">
        <Link aria-current={params?.conversationId ? undefined : "page"} href="/chat" onClick={() => setQuery("")} className={dockItem + " bg-primary/15 text-primary"}>
          <MessageCircle className="size-5" /> Chats
          {unread > 0 && <span aria-label={`${unread} unread messages`} className="absolute right-0 top-0 rounded-full bg-primary px-1 text-[9px] text-primary-foreground">{unread > 99 ? "99+" : unread}</span>}
        </Link>
        {partner ? <Link href={`/chat/${partner.id}/space`} className={dockItem}><Heart className="size-5" /> Our Space</Link>
          : <button type="button" disabled={!candidates.length} onClick={() => {
            setQuery("");
            requestAnimationFrame(() => document.querySelector<HTMLSelectElement>("#partner-pin select")?.focus());
          }} className={dockItem + " disabled:opacity-50"}><Heart className="size-5" /> Our Space</button>}
        <button type="button" onClick={() => setRequestsOpen(true)} className={dockItem}><Inbox className="size-5" /> Requests</button>
        <Link href="/settings" className={dockItem}><Settings className="size-5" /> Settings</Link>
      </nav>

      <Dialog>
        <DialogTrigger className="mx-4 mb-2 self-start py-2 text-sm underline">Report a bug or urgent issue</DialogTrigger>
        <DialogContent aria-describedby={undefined} className="max-h-[85dvh] overflow-y-auto">
          <DialogTitle>Contact Jai</DialogTitle>
          <WelcomeSupport />
        </DialogContent>
      </Dialog>
      <MessageRequests open={requestsOpen} onOpenChange={setRequestsOpen} />
      <NewConversationDialog key={emailInvite ? "invite" : "chat"} initialMode={emailInvite ? "invite" : "chat"} open={newOpen} onOpenChange={open => { setNewOpen(open); if (!open) setEmailInvite(false); }} />
    </>
  );
}
