import { describe, expect, it } from "vitest";
import { chatStarter, rememberStarter, sharedInterests } from "@/lib/discovery";

describe("Discover match explanations", () => {
  it("only explains qualifying shared interests", () => {
    const mine = ["Friendship", "Ready to mingle", "Taking a break"];
    expect(sharedInterests(mine, [...mine, "Emotional support"], false)).toEqual(["Friendship"]);
    expect(sharedInterests(["Ready to mingle"], mine, true)).toEqual(["Ready to mingle"]);
  });
  it("keeps an optional opener scoped to the account and chat", () => {
    rememberStarter("me", "chat", "Emotional support");
    expect(chatStarter("me", "chat")).toBe("Would you like to talk about your day?");
    expect(chatStarter("another", "chat")).toBeUndefined();
    expect(chatStarter("me", "another")).toBeUndefined();
  });
});
