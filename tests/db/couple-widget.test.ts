import { randomBytes } from "node:crypto";
import { expect, it } from "vitest";
import { asUser, createUser, directConversation } from "./helpers";

it("limits widget reads to scoped tokens and hides post content unless previews are enabled", async () => {
  const sender = await createUser();
  const viewer = await createUser();
  const outsider = await createUser();
  const chat = await directConversation(sender.id, viewer.id);
  const token = randomBytes(32).toString("hex");
  const read = (credential: string) => asUser(null, "select * from public.read_couple_widget($1)", [credential], "service_role");

  await expect(asUser(outsider.id, "select public.share_couple_widget($1, 'hello')", [chat])).rejects.toThrow();
  await asUser(sender.id, "select public.share_couple_widget($1, 'hello')", [chat]);
  await asUser(viewer.id, "select public.configure_couple_widget($1,$2)", [chat, token]);
  await expect(asUser(viewer.id, "select * from public.read_couple_widget($1)", [token])).rejects.toThrow();
  expect(await read(token)).toEqual([{ chat, has_post: true, note: null, photo_path: null }]);
  await asUser(viewer.id, "select public.configure_couple_widget($1,$2,true)", [chat, token]);
  expect(await read(token)).toEqual([{ chat, has_post: true, note: "hello", photo_path: null }]);
  await asUser(sender.id, "select public.share_couple_widget($1)", [chat]);
  expect(await read(token)).toEqual([{ chat, has_post: false, note: null, photo_path: null }]);
  await asUser(viewer.id, "select public.configure_couple_widget($1,null)", [chat]);
  expect(await read(token)).toEqual([]);
});
