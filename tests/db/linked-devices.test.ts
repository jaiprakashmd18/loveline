import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { asUser, createUser } from "./helpers";

it("requires approval and the original browser secret and permits only one claim", async () => {
  const member = await createUser();
  const secret = randomUUID();
  const service = <T,>(sql: string, values: unknown[]) => asUser<T>(null, sql, values, "service_role");
  const [{ id }] = await service<{ id: string }>(
    "select public.device_link_start($1,$2,$3,$4) as id", [secret,randomUUID(),"123456","Test browser"],
  );
  const claim = (browser: string) => service("select * from public.device_link_claim($1,$2)", [id,browser]);
  expect(await claim("other browser")).toEqual([]);
  expect(await claim(secret)).toEqual([{ state:"pending", user_id:null, device:null }]);
  await expect(asUser(member.id, "select public.device_link_approve($1,$2,$3)", [id,"123456",member.id])).rejects.toThrow();
  expect(await service("select public.device_link_approve($1,$2,$3) as approved", [id,"000000",member.id]))
    .toEqual([{ approved:false }]);
  expect(await service("select public.device_link_approve($1,$2,$3) as approved", [id,"123456",member.id]))
    .toEqual([{ approved:true }]);
  const results = await Promise.all([claim(secret),claim(secret)]);
  expect(results.flat()).toEqual([{ state:"approved",user_id:member.id,device:"Test browser" }]);
});
