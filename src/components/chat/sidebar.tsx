"use client";

import { Heart, Inbox, MessageCircle, Search, Shield, Plus, WifiOff, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { DeviceScanner } from "@/components/auth/device-scanner";
import { useApp } from "@/components/app-provider";
import { useChat } from "@/components/chat/chat-provider";
import { PartnerInvite } from "./partner-invite";
import { isOfficialAccount } from "@/lib/official-account";
import { Avatar } from "@/components/ui/avatar";
import { displayNameOf } from "@/lib/format";
import { ConversationList } from "@/components/chat/conversation-list";
import { MessageRequests } from "@/components/chat/message-requests";
import { NewConversationDialog } from "@/components/chat/new-conversation-dialog";
import { SearchResults } from "@/components/chat/search-results";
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
  const pinnedId = pin?.key === pinKey ? pin.id : undefined;
  const partner = candidates.find(chat => chat.id === pinnedId);
  function changePin(id: string | null) {
    setPin({ key: pinKey, id: id ?? "" });
    try {
      if (id) localStorage.setItem(pinKey, id);
      else localStorage.removeItem(pinKey);
    } catch { /* Pinning still works for this session. */ }
  }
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
      <header className="shrink-0 px-3 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-4 split:pt-4">
        <div className="flex h-11 items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Image src="/icon.svg" width={40} height={40} alt="" className="shrink-0 rounded-xl ring-1 ring-border" unoptimized />
            <span className="truncate font-semibold">{APP_NAME}</span>
          </div>
          <div className="flex items-center gap-1">
            <DeviceScanner />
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
          </div>
        </div>
        <div className="mb-3 mt-4 flex min-h-11 flex-wrap items-center justify-between gap-2">
          <Link className="rounded-full border px-3 py-2" href="/discover">Discover</Link>
          <h1 className="text-[clamp(1.625rem,6vw,1.875rem)] font-semibold leading-tight tracking-tight">Inbox</h1>
          {!isOfficialAccount(access.email) && (
            <PartnerInvite prominent={needsPartner} onEmailInvite={openEmailInvite} />
          )}
        </div>
        <div className="relative mt-2">
          <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 z-10 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search conversations and messages"
            placeholder="Search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setQuery("")}
            className="h-11 rounded-full glass pl-10 pr-10 text-base pointer-fine:text-[15px]"
            maxLength={100}
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery("")}
              className="absolute right-0.5 top-1/2 z-10 grid size-10 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:text-foreground"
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

      <div className="relative flex min-h-0 flex-1">
        <nav aria-label="Conversation list" className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain pb-20">
          {!query.trim() && showUpdates && <section className="mx-3 mb-3 rounded-3xl border border-primary/30 bg-primary/10 p-3">
            <h2 className="text-sm font-semibold text-primary">New in Loveline</h2>
            <p className="mt-1 text-xs text-muted-foreground">Swipe left to pin a chat, preview chat themes, and jump from a photo to its message.</p>
          </section>}
          {query.trim().length >= 2 ? (
            <SearchResults query={query.trim()} onNavigate={() => setQuery("")} />
          ) : (
            <ConversationList activeId={params?.conversationId} pinnedId={pinnedId} onPinChange={changePin} filter={query} onNew={() => setNewOpen(true)} />
          )}
        </nav>
        <Button
          type="button"
          size="icon"
          className="absolute bottom-2 right-4 z-10 size-[3.25rem] rounded-full shadow-lg [&_svg]:size-6"
          onClick={() => setNewOpen(true)}
          aria-label="New conversation"
          title="New chat"
        >
          <Plus aria-hidden />
        </Button>
      </div>

      <nav aria-label="Loveline shortcuts" className="mx-3 mt-2 mb-[max(0.75rem,env(safe-area-inset-bottom))] grid shrink-0 grid-cols-4 gap-1 rounded-[2rem] glass-panel p-1.5 ring-1 ring-inset ring-white/10">
        <Link aria-current={params?.conversationId ? undefined : "page"} href="/chat" onClick={() => setQuery("")} className={dockItem + " bg-primary/15 text-primary"}>
          <MessageCircle className="size-5" /> Chats
          {unread > 0 && <span aria-label={`${unread} unread messages`} className="absolute right-0 top-0 rounded-full bg-primary px-1 text-[9px] text-primary-foreground">{unread > 99 ? "99+" : unread}</span>}
        </Link>
        {partner ? <Link href={`/chat/${partner.id}/space`} className={dockItem}><Heart className="size-5" /> Our Space</Link>
          : <button type="button" disabled={!candidates.length} onClick={() => {
            setQuery("");
            toast.info("Swipe left on your partner’s chat and tap Pin to open Our Space here.");
          }} className={dockItem + " disabled:opacity-50"}><Heart className="size-5" /> Our Space</button>}
        <button type="button" onClick={() => setRequestsOpen(true)} className={dockItem}><Inbox className="size-5" /> Requests</button>
        <Link href="/settings" className={dockItem}>
          <Avatar name={displayNameOf(access.display_name, access.email)} seed={access.user_id}
            path={access.avatar_path} className="size-6 text-[10px] ring-1 ring-border" />
          Settings
        </Link>
      </nav>

      <MessageRequests open={requestsOpen} onOpenChange={setRequestsOpen} />
      <NewConversationDialog key={emailInvite ? "invite" : "chat"} initialMode={emailInvite ? "invite" : "chat"} open={newOpen} onOpenChange={open => { setNewOpen(open); if (!open) setEmailInvite(false); }} />
    </>
  );
}
