export const FOUNDER_EMAIL = "jaiprakashmdofficial@gmail.com";

export function isOfficialAccount(email?: string | null) {
  return email?.toLowerCase() === FOUNDER_EMAIL;
}
