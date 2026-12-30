"use client";

import { FOUNDER_EMAIL } from "@/lib/official-account";
import { OfficialBadge } from "@/components/official-badge";
import { Film, ImageIcon, Mic, MoreHorizontal, Paperclip, Pin, PinOff, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { useApp } from "@/components/app-provider";
import { useChat } from "@/components/chat/chat-provider";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Avatar, GroupAvatar } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { deleteChatForMe } from "@/lib/data/chat";
import { displayNameOf, formatListTime } from "@/lib/format";
import { parseLocation } from "@/lib/location";
import { describeSystemEvent } from "@/lib/system-events";
import { cn } from "@/lib/utils";
import { filterInbox, type InboxFilter } from "@/lib/inbox";
import type { ConversationSummary } from "@/types/app";

/** The name shown for a conversation in lists and search. */
export function conversationName(c: ConversationSummary): string {
  return c.kind === "group" ? (c.title ?? "Group") : (c.nicknames?.[c.other_user_id ?? ""] ?? displayNameOf(c.other_display_name, c.other_email));
}

function preview(c: ConversationSummary, myId: string) {
  if (!c.last_message_id) return <span className="italic">No messages yet</span>;
  if (c.last_message_system_event) {
    return (
      <span className="italic">
        {describeSystemEvent(c.last_message_system_event, c.last_message_sender_id, (id) =>
          id === myId ? "You" : id === c.last_message_sender_id ? (c.last_message_sender_name ?? "Someone") : "someone",
        )}
      </span>
    );
  }
  const sender =
    c.last_message_sender_id === myId
      ? "You: "
      : c.kind === "group" && c.last_message_sender_name
        ? `${c.last_message_sender_name.split(" ")[0]}: `
        : "";
  if (c.last_message_deleted) return <span className="italic">{sender}Message deleted</span>;
  if (!c.last_message_body && c.last_message_has_attachments) {
    const kind = c.last_message_attachment_kind;
    return (
      <span className="inline-flex items-center gap-1">
        {sender}
        {kind === "image" ? (
          <>
            <ImageIcon className="size-3.5" aria-hidden /> Photo
          </>
        ) : kind === "audio" ? (
          <>
            <Mic className="size-3.5" aria-hidden /> Voice message
          </>
        ) : kind === "video" ? (
          <>
            <Film className="size-3.5" aria-hidden /> Video
          </>
        ) : (
          <>
            <Paperclip className="size-3.5" aria-hidden /> Attachment
          </>
        )}
      </span>
    );
  }
  return (
    <>
      {sender}
      {parseLocation(c.last_message_body) ? "📍 Location" : c.last_message_body}
    </>
  );
}

export function ConversationList({
  activeId,
  pinnedId,
  onPinChange,
  filter,
  inboxFilter = "all",
}: {
  activeId?: string;
  pinnedId?: string;
  onPinChange: (id: string | null) => void;
  filter: string;
  inboxFilter?: InboxFilter;
}) {
  const { access, supabase, reportError } = useApp();
  const { conversations, loading, onlineIds, refreshSoon } = useChat();
  const router = useRouter();
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<ConversationSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function deleteChat(c: ConversationSummary) {
    setDeleting(true);
    try {
      await deleteChatForMe(supabase, c.id);
      if (c.id === pinnedId) onPinChange(null);
      refreshSoon();
      toast.success("Chat deleted");
      if (c.id === activeId) router.push("/chat");
    } catch (err) {
      reportError(err, "Could not delete the chat.");
    } finally {
      setDeleting(false);
      setConfirm(null);
      setOpenId(null);
    }
  }

  if (loading) {
    return (
      <ul aria-busy="true" className="space-y-2 px-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <li key={i} className="flex min-h-[76px] items-center gap-3 rounded-2xl border bg-card/60 p-3">
            <Skeleton className="size-11 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-2/5" />
              <Skeleton className="h-3 w-4/5" />
            </div>
          </li>
        ))}
      </ul>
    );
  }

  const needle = filter.trim().toLowerCase();
  const visible = needle
    ? conversations.filter((c) =>
        `${conversationName(c)} ${c.other_display_name ?? ""} ${c.other_email ?? ""}`.toLowerCase().includes(needle),
      )
    : filterInbox(conversations, inboxFilter, pinnedId);

  const showFounder = inboxFilter === "all" && ("Loveline Founder Jai Prakash " + FOUNDER_EMAIL).toLowerCase().includes(needle);
  if (!showFounder && visible.length === 0) {
    return <div className="mx-3 grid gap-2 rounded-2xl border border-dashed p-6 text-center"><p className="font-semibold">{inboxFilter === "unread" ? "You’re all caught up" : inboxFilter === "pinned" ? "No pinned chat" : "No matching conversations"}</p><p className="text-sm text-muted-foreground">{inboxFilter === "pinned" ? "Swipe left on a chat and choose Pin." : inboxFilter === "unread" ? "New unread conversations will appear here." : "Try another search."}</p></div>;
  }

  return (
    <>
      <ul className="space-y-2 px-3 pb-4">
        {showFounder && <li>
          <Link href="/chat/founder" className="loveline-chat-row flex min-h-[76px] items-center gap-3 rounded-[1.25rem] border border-primary/20 bg-primary/5 p-3">
            <Avatar name="Loveline Founder" seed="founder" className="size-11" />
            <div className="min-w-0 flex-1"><p className="truncate font-semibold">Loveline Founder <OfficialBadge email={FOUNDER_EMAIL} /></p>
            <p className="truncate text-xs text-muted-foreground">Official updates from Jai Prakash</p></div>
          </Link>
        </li>}
        {visible.map((c) => (
          <ConversationRow
            key={c.id}
            c={c}
            myId={access.user_id}
            active={c.id === activeId}
            online={c.kind === "direct" && c.other_user_id !== null && onlineIds.has(c.other_user_id) && c.other_is_active}
            open={openId === c.id}
            onOpenChange={(o) => setOpenId(o ? c.id : null)}
            pinned={c.id === pinnedId}
            onTogglePin={() => { onPinChange(c.id === pinnedId ? null : c.id); setOpenId(null); }}
            onAskDelete={() => setConfirm(c)}
          />
        ))}
      </ul>

      <AlertDialog open={confirm !== null} onOpenChange={(o) => !o && !deleting && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this chat?</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm &&
                (confirm.kind === "group"
                  ? "This chat and its history are removed for you. The others keep theirs."
                  : `This chat and its history are removed for you. ${conversationName(confirm)} keeps their copy.`)}{" "}
              If a new message arrives, the chat comes back, starting empty.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction destructive disabled={deleting} onClick={() => confirm && void deleteChat(confirm)}>
              Delete chat
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

const ACTIONS_WIDTH = 144;

/** Reveal row actions by swiping left or choosing More actions. */
function ConversationRow({
  c,
  myId,
  active,
  online,
  open,
  onOpenChange,
  onAskDelete,
  pinned,
  onTogglePin,
}: {
  c: ConversationSummary;
  myId: string;
  active: boolean;
  online: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAskDelete: () => void;
  pinned: boolean;
  onTogglePin: () => void;
}) {
  const name = conversationName(c);
  const unread = c.unread_count > 0;
  const rowRef = useRef<HTMLLIElement>(null);
  const linkRef = useRef<HTMLAnchorElement>(null);
  const drag = useRef<number | null>(null);
  const suppressClick = useRef(false);
  const start = useRef<{ x: number; y: number; swiping: boolean } | null>(null);

  function onTouchStart(e: React.TouchEvent) {
    const t = e.touches[0];
    if (!t || e.touches.length !== 1) return;
    suppressClick.current = false;
    start.current = { x: t.clientX, y: t.clientY, swiping: false };
  }
  function onTouchMove(e: React.TouchEvent) {
    if (!start.current) return;
    const t = e.touches[0];
    if (!t) return;
    const dx = t.clientX - start.current.x;
    const dy = t.clientY - start.current.y;
    if (!start.current.swiping && Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) {
      start.current = null;
      return;
    }
    if (!start.current.swiping && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) start.current.swiping = true;
    if (start.current.swiping) {
      const base = open ? -ACTIONS_WIDTH : 0;
      const offset = Math.max(-ACTIONS_WIDTH - 12, Math.min(0, base + dx));
      drag.current = offset;
      suppressClick.current = true;
      rowRef.current?.setAttribute("data-swiping", "");
      linkRef.current?.setAttribute("data-dragging", "");
      linkRef.current?.style.setProperty("--row-swipe-x", `${offset}px`);
    }
  }
  function resetSwipe() {
    drag.current = null;
    start.current = null;
    rowRef.current?.removeAttribute("data-swiping");
    linkRef.current?.removeAttribute("data-dragging");
    linkRef.current?.style.removeProperty("--row-swipe-x");
  }

  function onTouchEnd() {
    if (start.current?.swiping && drag.current !== null) onOpenChange(drag.current < -ACTIONS_WIDTH / 2);
    resetSwipe();
  }

  return (
    <li ref={rowRef} data-open={open} className="group/row relative overflow-hidden rounded-[1.25rem]">
      {/* Swipe actions sit behind the conversation link. */}
      <div
        className="loveline-row-actions absolute inset-y-0 right-0 flex items-stretch gap-2 pr-2"
        aria-hidden={!open}
      >
        <button type="button" onClick={onTogglePin} tabIndex={open ? 0 : -1}
          aria-label={`${pinned ? "Unpin" : "Pin"} chat with ${name}`}
          className="my-1 flex w-16 flex-col items-center justify-center gap-0.5 rounded-xl bg-primary text-xs font-medium text-primary-foreground">
          {pinned ? <PinOff className="size-5" /> : <Pin className="size-5" />}
          {pinned ? "Unpin" : "Pin"}
        </button>
        <button
          type="button"
          onClick={onAskDelete}
          tabIndex={open ? 0 : -1}
          aria-label={`Delete chat with ${name}`}
          className="my-1 flex w-16 flex-col items-center justify-center gap-0.5 rounded-xl bg-destructive text-xs font-medium text-destructive-foreground"
        >
          <Trash2 className="size-5" />
          Delete
        </button>
      </div>

      <Link
        ref={linkRef}
        href={`/chat/${c.id}`}
        aria-current={active ? "page" : undefined}
        onClick={(e) => {
          // A swipe (or an open row) shouldn't navigate — it should just close.
          if (suppressClick.current) {
            suppressClick.current = false;
            e.preventDefault();
          } else if (open) {
            e.preventDefault();
            onOpenChange(false);
          }
        }}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={resetSwipe}
        style={{ transform: `translate3d(var(--row-swipe-x, ${open ? -ACTIONS_WIDTH : 0}px), 0, 0)` }}
        className={cn(
          "loveline-chat-row relative z-10 flex touch-pan-y items-center gap-3 rounded-[1.25rem] border border-border/60 bg-card min-h-[76px] p-3 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring active:bg-accent pointer-fine:pr-10 pointer-fine:hover:bg-accent",
          active && "border-primary/50 bg-primary/10 pointer-fine:hover:bg-accent", unread && "border-primary/25", pinned && "loveline-partner-row border-primary/40",
        )}
      >
        <span className="relative shrink-0">
          {c.kind === "group" ? (
            <GroupAvatar path={c.avatar_path} name={name} className="size-12" />
          ) : (
            <Avatar
              name={name}
              seed={c.other_user_id}
              path={c.other_avatar_path}
              className={cn("size-12", !c.other_is_active && "opacity-50")}
            />
          )}
          {online && (
            <span className="absolute bottom-0.5 right-0.5 size-3.5 rounded-full border-2 border-sidebar bg-success">
              <span className="sr-only">online</span>
            </span>
          )}
        </span>
        <div className="min-w-0 flex-1 py-0.5">
          <div className="flex items-baseline gap-2">
            <span className={cn("min-w-0 flex-1 truncate text-[15px] tracking-tight", unread ? "font-bold" : "font-semibold")}>{name}{c.kind === "direct" && <OfficialBadge email={c.other_email} />}</span>
            {pinned && <Pin className="size-3 shrink-0 self-center text-primary" aria-label="Pinned" />}
            {c.last_message_created_at && (
              <time dateTime={c.last_message_created_at} className="shrink-0 text-xs tabular-nums text-muted-foreground">
                {formatListTime(c.last_message_created_at)}
              </time>
            )}
          </div>
          <div className="mt-1 flex items-center gap-2">
            <p className={cn("min-w-0 flex-1 truncate text-sm leading-5", unread ? "text-foreground" : "text-muted-foreground")}>
              {preview(c, myId)}
            </p>
            {unread && <span aria-label={`${c.unread_count} unread messages`} className="grid min-w-5 shrink-0 place-items-center rounded-full bg-primary px-1.5 text-[10px] font-bold leading-5 text-primary-foreground">{c.unread_count > 99 ? "99+" : c.unread_count}</span>}
          </div>
        </div>
      </Link>

      {!open && (
        <button
          type="button"
          onClick={() => onOpenChange(true)}
          aria-label={`More actions for ${name}`}
          className="loveline-row-more absolute right-2 top-1/2 z-20 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground opacity-0 hover:bg-destructive hover:text-destructive-foreground pointer-events-none focus-visible:pointer-events-auto focus-visible:opacity-100 pointer-fine:pointer-events-auto pointer-fine:group-hover/row:opacity-100"
        >
          <MoreHorizontal className="size-4" />
        </button>
      )}
    </li>
  );
}
