import { expect, it } from "vitest";
import { asOwner, asUser, createUser, directConversation } from "./helpers";

it("books a mutually available call once and schedules its shared reminder", async () => {
  const a = await createUser(), b = await createUser(), outsider = await createUser();
  const chat = await directConversation(a.id, b.id);
  const at = (hours: number) => new Date(Date.now() + hours * 3600000).toISOString();
  const start = at(1), slot = at(2), end = at(3);
  const rpc = (user: string, action: string, from: string | null = null, until: string | null = null, id: string | null = null) =>
    asUser(user, "select public.call_planner($1,$2,$3,$4,$5,$6) as result", [chat, action, from, until, "Asia/Tbilisi", id]);
  await expect(rpc(outsider.id, "read")).rejects.toThrow();
  await rpc(a.id, "window", start, end);
  await expect(rpc(a.id, "suggest", slot)).rejects.toThrow();
  await rpc(b.id, "window", start, end);
  const [{ result }] = await rpc(a.id, "suggest", slot);
  const proposal = (result as { proposal: { id: string } }).proposal;
  await expect(rpc(a.id, "accept", null, null, proposal.id)).rejects.toThrow();
  await Promise.all([1, 2].map(() => rpc(b.id, "accept", null, null, proposal.id)));
  expect(await asOwner("select title, remind_minutes from public.date_plans where conversation_id=$1", [chat]))
    .toEqual([{ title: "Our call", remind_minutes: 15 }]);
});
