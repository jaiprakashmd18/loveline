export type InboxFilter = "all" | "unread" | "pinned";
type InboxItem = { id: string; unread_count: number };

/** Keep the pinned conversation first without mutating the realtime list. */
export function filterInbox<T extends InboxItem>(rows: readonly T[], mode: InboxFilter, pinnedId?: string): T[] {
  const filtered = rows.filter(row => mode === "all" || (mode === "unread" ? row.unread_count > 0 : row.id === pinnedId));
  return [...filtered.filter(row => row.id === pinnedId), ...filtered.filter(row => row.id !== pinnedId)];
}
