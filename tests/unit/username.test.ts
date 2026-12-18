import { expect, it } from "vitest";
import { usernameFor, displayUsername, normalizeUsername, usernameError } from "@/lib/username";

it("preserves differences at both ends of a UUID and normalizes case", () => {
  const id = "a0000000-0000-4000-8000-000000000001";
  expect(usernameFor(id)).toBe(usernameFor(id.toUpperCase()));
  expect(usernameFor(id)).not.toBe(usernameFor(id.replace(/^a/, "b")));
  expect(usernameFor(id)).not.toBe(usernameFor(id.slice(0, -1) + "2"));
});

it("normalizes user-chosen handles and rejects unsafe or reserved names", () => {
  expect(normalizeUsername(" @Jai_18 ")).toBe("jai_18");
  expect(usernameError("@Jai_18")).toBeNull();
  for (const invalid of ["ab", "jai prakash", "a".repeat(25), "admin", "LL_abc", "@@jai", "jái"]) {
    expect(usernameError(invalid)).not.toBeNull();
  }
  expect(displayUsername("a0000000-0000-4000-8000-000000000001", "jai_18")).toBe("@jai_18");
});
