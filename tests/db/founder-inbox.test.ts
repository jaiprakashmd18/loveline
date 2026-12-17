import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { asOwner, asUser, createUser } from "./helpers";

it("lets the delegated member post to the Founder inbox only", async () => {
  const [publisher, member, admin] = await Promise.all([
    createUser(), createUser(), createUser({ role: "admin" }),
  ]);
  const id = randomUUID();
  await asOwner("insert into private.founder_inbox_publishers values ($1)", [publisher.id]);
  const canPost = "select public.can_post_to_founder_inbox() as allowed";
  const post = "select public.post_to_founder_inbox($1, $2)";
  expect(await asUser(publisher.id, canPost)).toEqual([{ allowed: true }]);
  expect(await asUser(member.id, canPost)).toEqual([{ allowed: false }]);
  await expect(asUser(member.id, post, [id, "No"])).rejects.toThrow();
  await expect(asUser(admin.id, post, [id, "No"])).rejects.toThrow();
  await expect(asUser(publisher.id, post, [id, " \n\t"])).rejects.toThrow();
  await asUser(publisher.id, post, [id, "First update"]);
  await asUser(publisher.id, post, [id, "Retry"]);
  expect(await asUser(member.id, "select body from public.founder_inbox_posts where id=$1", [id]))
    .toEqual([{ body: "First update" }]);
  await expect(asUser(member.id, "select author_id from public.founder_inbox_posts")).rejects.toThrow();
  await expect(asUser(null, "select body from public.founder_inbox_posts", [], "anon")).rejects.toThrow();
  expect(await asOwner("select count(*)::int as n from public.service_announcements where id=$1", [id]))
    .toEqual([{ n: 0 }]);
  expect(await asOwner("select count(*)::int as n from private.notice_email_batches where notice=$1", [id]))
    .toEqual([{ n: 0 }]);
  await expect(asUser(publisher.id, "select public.publish_service_announcement($1,'Title','Body',now()+interval '1 hour')", [id])).rejects.toThrow();
  await expect(asUser(publisher.id, "select * from public.request_direct_chat($1)", [member.id])).rejects.toThrow();
  await asOwner("update auth.users set email_confirmed_at=null where id=$1", [publisher.id]);
  await expect(asUser(publisher.id, post, [randomUUID(), "No"])).rejects.toThrow();
  await asOwner("update auth.users set email_confirmed_at=now() where id=$1", [publisher.id]);
  await asOwner("delete from private.founder_inbox_publishers where user_id=$1", [publisher.id]);
  await expect(asUser(publisher.id, post, [randomUUID(), "No"])).rejects.toThrow();
});
