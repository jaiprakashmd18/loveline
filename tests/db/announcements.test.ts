import { randomUUID } from "node:crypto";
import { expect,it } from "vitest";
import { asOwner,asUser,createUser } from "./helpers";

it("publishes once, limits publishing to admins and hides the recipient queue",async()=>{
  const admin=await createUser({role:"admin"}), member=await createUser(), id=randomUUID();
  const query="select public.publish_service_announcement($1,'Maintenance','Back soon',now()+interval '1 hour')";
  await expect(asUser(member.id,query,[id])).rejects.toThrow();
  await asUser(admin.id,query,[id]);
  await asUser(admin.id,query,[id]);
  expect(await asUser(member.id,"select title from public.service_announcements where id=$1",[id])).toEqual([{title:"Maintenance"}]);
  await expect(asUser(member.id,"select * from public.claim_notice_email_batch()")).rejects.toThrow();
  expect(await asOwner("select count(*)::int n from private.notice_email_batches b,unnest(b.addresses) address where notice=$1 and address=$2",[id,member.email])).toEqual([{n:1}]);
  await asOwner("update public.service_announcements set expires_at=now() where id=$1",[id]);
  expect(await asUser(member.id,"select id from public.service_announcements where id=$1",[id])).toHaveLength(0);
});
