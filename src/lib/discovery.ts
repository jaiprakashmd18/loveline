const starters: Record<string, string> = {
  "Emotional support": "Would you like to talk about your day?",
  "Friendship": "What do you like doing on a free afternoon?",
  "Something serious": "What do you value most in a relationship?",
  "Ready to mingle": "What’s something you’ve been looking forward to?",
  "Casual dating": "What would your ideal low-key date look like?",
  "Just exploring": "What brought you to Loveline?",
  "Physical connection": "What helps you feel comfortable getting to know someone?",
};

export function sharedInterests(mine: string[], theirs: string[], bothSingle: boolean) {
  return Object.keys(starters).filter(tag => mine.includes(tag) && theirs.includes(tag)
    && (tag !== "Ready to mingle" || bothSingle));
}

export type DiscoveryDetails = {
  matches: { id: string; name: string; status: string; shared: string[]; username?: string | null }[];
  partner: string | null;
  mutual: boolean;
};

// Keep the suggestion within this navigation session and out of shared URLs.
let lastChat: { user: string; chat: string; prompt: string } | undefined;
export function rememberStarter(user: string, chat: string, interest: string) {
  lastChat = { user, chat, prompt: starters[interest] ?? "What brought you to Loveline?" };
}
export function chatStarter(user: string, chat: string) {
  return lastChat?.user === user && lastChat.chat === chat ? lastChat.prompt : undefined;
}
