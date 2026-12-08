import { expect, it } from "vitest";
import { asOwner, asUser, createUser } from "./helpers";

it("opens a direct chat for the first recipient only and rejects an expired replacement link", async () => {
  const inviter = await createUser(), partner = await createUser(), outsider = await createUser();
  const mint = async () => {
    const [{ token }] = await asUser<{ token: string }>(inviter.id, "select public.create_partner_beta_link() as token");
    return token;
  };
  const accept = (user: string, token: string) =>
    asUser<{ chat: string }>(user, "select public.accept_partner_beta_link($1) as chat", [token]);
  const token = await mint();
  await expect(accept(inviter.id, token)).rejects.toThrow();
  const [{ chat }] = await accept(partner.id, token);
  expect(chat).toBeTruthy();
  expect(await asOwner("select user_id from public.conversation_members where conversation_id=$1 order by user_id", [chat]))
    .toEqual([inviter.id, partner.id].sort().map(user_id => ({ user_id })));
  await expect(accept(outsider.id, token)).rejects.toThrow();
  const replacement = await mint();
  await asOwner("update private.partner_beta_links set expires_at=now() where id=$1", [replacement]);
  await expect(accept(outsider.id, replacement)).rejects.toThrow();
});
