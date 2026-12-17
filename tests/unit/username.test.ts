import { expect, it } from "vitest";
import { usernameFor } from "@/lib/username";

it("preserves differences at both ends of a UUID and normalizes case", () => {
  const id = "a0000000-0000-4000-8000-000000000001";
  expect(usernameFor(id)).toBe(usernameFor(id.toUpperCase()));
  expect(usernameFor(id)).not.toBe(usernameFor(id.replace(/^a/, "b")));
  expect(usernameFor(id)).not.toBe(usernameFor(id.slice(0, -1) + "2"));
});
