"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useApp } from "@/components/app-provider";
import { Button } from "@/components/ui/button";
import { isNativeApp, nativePushAvailable, nativePushEnabled, nativePushPermission, enableNativePush } from "@/lib/native";
import { useParams } from "next/navigation";
import { ChatProvider } from "@/components/chat/chat-provider";
import { CallProvider } from "./call-provider";
import { Sidebar } from "@/components/chat/sidebar";
import { cn } from "@/lib/utils";

const promptKey = "loveline-native-notification-offer-v1";

function NotificationOffer() {
  const { supabase, reportError } = useApp();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);

  useEffect(() => {
    let active = true;
    async function check() {
      if (!isNativeApp() || localStorage.getItem(promptKey)) return;
      if (!(await nativePushAvailable()) || await nativePushPermission() === "denied" || await nativePushEnabled()) return;
      if (active) setVisible(true);
    }
    void check().catch(() => {});
    return () => { active = false; };
  }, []);

  function dismiss() {
    setVisible(false);
    try { localStorage.setItem(promptKey, "1"); } catch { /* Storage may be unavailable. */ }
  }

  async function enable() {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    try {
      await enableNativePush(supabase, localStorage.getItem("push-show-preview") !== "false");
      toast.success("Notifications are on for this device");
    } catch (error) {
      reportError(error, error instanceof Error ? error.message : "Open Settings to try enabling notifications again.");
    } finally {
      dismiss();
      submitting.current = false;
      setBusy(false);
    }
  }

  if (!visible) return null;
  return (
    <section aria-label="Notifications" className="shrink-0 border-b p-3">
      <p className="mb-2 text-sm">Turn on notifications for new messages and incoming calls?</p>
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => void enable()}>Enable notifications</Button>
        <Button variant="outline" disabled={busy} onClick={dismiss}>Maybe later</Button>
      </div>
    </section>
  );
}

/**
 * Tablet/desktop: sidebar + conversation side by side.
 * Phone (also sideways): inbox OR conversation, full screen.
 *
 * The shell fills the screen (edge to edge in the installed app) and, while
 * the keyboard is open, shrinks to the visible area (see ViewportSync and
 * .app-shell), so the header and message box stay on screen.
 */
export function ChatShell({ children }: { children: React.ReactNode }) {
  const params = useParams<{ conversationId?: string }>();
  const inConversation = Boolean(params?.conversationId);

  return (
    <ChatProvider>
      <CallProvider>
        <div className="app-shell flex overflow-hidden bg-grouped pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] split:gap-3 split:p-3">
          <aside
            aria-label="Conversations"
            className={cn(
              "w-full shrink-0 flex-col bg-sidebar split:flex split:w-[308px] split:overflow-hidden split:rounded-3xl split:border lg:w-[352px]",
              inConversation ? "hidden" : "flex",
            )}
          >
            {!inConversation && <NotificationOffer />}
            <Sidebar />
          </aside>
          <main id="main" className={cn("min-w-0 flex-1 flex-col overflow-hidden bg-background split:rounded-3xl split:border", inConversation ? "flex" : "hidden split:flex")}>
            {children}
          </main>
        </div>
      </CallProvider>
    </ChatProvider>
  );
}
