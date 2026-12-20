// Encode the complete account UUID so handles stay unique across name changes.
export function usernameFor(userId: string): string {
  const digits = userId.replaceAll("-", "");
  return "@ll_" + BigInt("0x" + digits).toString(36);
}

const reserved = new Set(["admin", "administrator", "founder", "loveline", "support", "moderator", "official", "system", "security"]);
export function normalizeUsername(value: string): string {
  return value.trim().replace(/^@/, "").toLowerCase();
}
export function usernameError(value: string): string | null {
  const name = normalizeUsername(value);
  if (!/^[a-z0-9_]{3,24}$/.test(name)) return "Use 3–24 letters, numbers or underscores.";
  if (reserved.has(name) || name.startsWith("ll_")) return "This username is reserved.";
  return null;
}
export function displayUsername(userId: string, username?: string | null): string {
  return username ? "@" + username : usernameFor(userId);
}
