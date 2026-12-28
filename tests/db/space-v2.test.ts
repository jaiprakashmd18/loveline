import { expect, it } from "vitest";
import { asOwner, asUser, createUser, directConversation } from "./helpers";

type State = {
  available: boolean; paired: boolean; enabled: boolean; peer_enabled: boolean; day: string;
  mine: { mood: string; answer: string } | null; theirs: { mood: string; answer: string } | null;
  entries: { id: string; title: string; mine: boolean }[];
};
async function space(user: string, chat: string, action = "read", fields: Record<string, unknown> = {}) {
  const values = { p_chat: chat, p_action: action, ...fields };
  const keys = Object.keys(values);
  const [{ data }] = await asUser<{ data: State }>(
    user, `select public.our_space_v2(${keys.map((k, i) => k + " => $" + (i + 1)).join(",")}) as data`, Object.values(values),
  );
  return data;
}
const entry = { p_kind: "memory", p_title: "Our first date", p_body: "A special day", p_on_date: "2026-12-20" };

it("requires mutual opt-in and isolates shared entries, private diaries and authors by chat", async () => {
  const a = await createUser(), b = await createUser(), outsider = await createUser();
  const chat = await directConversation(a.id, b.id);
  const other = await directConversation(a.id, outsider.id);
  expect((await space(a.id, chat)).paired).toBe(false);
  expect((await space(outsider.id, chat)).available).toBe(false);
  await expect(space(a.id, chat, "save_entry", entry)).rejects.toThrow(/Both partners/);
  expect((await space(a.id, chat, "enable")).paired).toBe(false);
  expect((await space(b.id, chat, "enable")).paired).toBe(true);
  const saved = await space(a.id, chat, "save_entry", entry);
  const id = saved.entries[0]!.id;
  expect((await space(b.id, chat)).entries).toEqual([expect.objectContaining({ id, title: entry.p_title, mine: false })]);
  await space(a.id, chat, "save_entry", { ...entry, p_kind: "diary", p_title: "Private diary", p_shared: false });
  expect((await space(a.id, chat)).entries).toHaveLength(2);
  expect((await space(b.id, chat)).entries).toHaveLength(1);
  expect((await space(a.id, other)).entries).toHaveLength(0);
  await expect(space(b.id, chat, "save_entry", { ...entry, p_id: id, p_title: "Tampered" })).rejects.toThrow(/Entry not found/);
  await space(b.id, chat, "delete_entry", { p_id: id });
  expect((await space(a.id, chat)).entries).toHaveLength(2);
  expect((await space(a.id, chat, "disable")).paired).toBe(false);
  const paused = await space(b.id, chat);
  expect(paused.enabled).toBe(false);
  expect(paused.entries).toEqual([]);
  await expect(asUser(outsider.id, "select * from private.space_v2_entries")).rejects.toThrow();
  await expect(asUser(null, "select public.our_space_v2($1)", [chat], "anon")).rejects.toThrow();
});

it("reveals daily responses only after both answer, rejects yesterday and hides entries when blocked", async () => {
  const a = await createUser(), b = await createUser();
  const chat = await directConversation(a.id, b.id);
  await space(a.id, chat, "enable");
  const { day } = await space(b.id, chat, "enable");
  await expect(space(a.id, chat, "checkin", { p_day: "2000-01-01", p_mood: "Happy", p_body: "Old" })).rejects.toThrow(/new daily question/);
  await space(a.id, chat, "checkin", { p_day: day, p_mood: "Happy", p_body: "A's answer" });
  expect((await space(b.id, chat)).theirs).toBeNull();
  const answered = await space(b.id, chat, "checkin", { p_day: day, p_mood: "Loved", p_body: "B's answer" });
  expect(answered.theirs).toEqual({ mood: "Happy", answer: "A's answer" });
  expect((await space(a.id, chat)).theirs?.answer).toBe("B's answer");
  await space(b.id, chat, "clear_checkin", { p_day: day });
  expect((await space(a.id, chat)).theirs).toBeNull();
  const saved = await space(a.id, chat, "save_entry", entry);
  await asUser(b.id, "insert into public.discovery_blocks(actor,peer) values($1,$2)", [b.id,a.id]);
  expect((await space(a.id, chat)).available).toBe(false);
  expect((await space(b.id, chat)).available).toBe(false);
  await space(a.id, chat, "delete_entry", { p_id: saved.entries[0]!.id });
  expect(await asOwner("select id from private.space_v2_entries where chat=$1", [chat])).toEqual([]);
  await asUser(b.id, "delete from public.discovery_blocks where actor=$1 and peer=$2", [b.id,a.id]);
  expect((await space(a.id, chat)).paired).toBe(false);
  expect((await space(b.id, chat)).enabled).toBe(false);
});
