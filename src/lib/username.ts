// Encode the complete account UUID so handles stay unique across name changes.
export function usernameFor(userId: string): string {
  const digits = userId.replaceAll("-", "");
  return "@ll_" + BigInt("0x" + digits).toString(36);
}
