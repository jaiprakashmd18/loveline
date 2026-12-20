import { expect, it } from "vitest";
import { filterInbox } from "@/lib/inbox";

it("filters unread and pinned chats without mutating conversation order", () => {
  const rows = [{ id: "a", unread_count: 0 }, { id: "b", unread_count: 3 }, { id: "c", unread_count: 1 }];
  expect(filterInbox(rows, "all", "c").map(row => row.id)).toEqual(["c", "a", "b"]);
  expect(filterInbox(rows, "unread", "c").map(row => row.id)).toEqual(["c", "b"]);
  expect(filterInbox(rows, "pinned", "a").map(row => row.id)).toEqual(["a"]);
  expect(filterInbox(rows, "pinned")).toEqual([]);
  expect(rows.map(row => row.id)).toEqual(["a", "b", "c"]);
});
