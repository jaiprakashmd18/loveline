import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { asUser, createUser } from "./helpers";

it("claims a username once, prevents case duplicates, impersonation and unauthorized edits", async () => {
  const a = await createUser();
  const b = await createUser();
  const name = "test_" + randomUUID().slice(0, 8);
  await asUser(a.id, "update public.profiles set username=$1 where id=$2", [name.toUpperCase(), a.id]);
  expect(await asUser(a.id, "select username from public.profiles where id=$1", [a.id])).toEqual([{ username: name }]);
  expect(await asUser(b.id, "select public.username_available($1) as available", [name.toUpperCase()])).toEqual([{ available: false }]);
  await expect(asUser(b.id, "update public.profiles set username=$1 where id=$2", [name, b.id])).rejects.toThrow(/unique|duplicate/i);
  await expect(asUser(b.id, "update public.profiles set username='admin' where id=$1", [b.id])).rejects.toThrow(/constraint/i);
  await expect(asUser(a.id, "update public.profiles set username='another_handle' where id=$1", [a.id])).rejects.toThrow(/30 days/);
  await asUser(b.id, "update public.profiles set username='another_handle' where id=$1", [a.id]);
  expect(await asUser(a.id, "select username from public.profiles where id=$1", [a.id])).toEqual([{ username: name }]);
  await expect(asUser(null, "select public.username_available($1)", [name], "anon")).rejects.toThrow(/permission denied/);
});
