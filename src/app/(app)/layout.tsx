import { OutboxDelivery } from "@/components/chat/text-outbox";
import { ServiceAnnouncements } from "@/components/service-announcements";
import { UsernameEditor } from "@/components/settings/username-editor";
import { ChooseName } from "@/components/auth/choose-name";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AppLockGate } from "@/components/app-lock/app-lock-gate";
import { AppProvider } from "@/components/app-provider";
import { getSettings, requireActiveUser } from "@/lib/access";
import { razorpayMonthlyConfigured } from "@/lib/razorpay-monthly.server";
import { razorpayPriceLabel } from "@/lib/razorpay-price.server";
import { LOCK_COOKIE } from "@/lib/app-lock";

// Every page in this group requires an ACTIVE allowlisted user, checked
// against the database on each request.
export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const access = await requireActiveUser();
  // A password set by the administrator is temporary.
  if (access.must_change_password) redirect("/set-password");
  const client = await getSupabaseServerClient();
  const { data: profile, error } = await client.from("profiles").select("*").eq("id", access.user_id).single();
  if (error) throw error;
  const settings = await getSettings();
  // Set on devices where someone turned on app lock: start locked, so the
  // page never shows messages before the lock screen appears.
  const lockCookie = (await cookies()).get(LOCK_COOKIE)?.value === "1";
  const plusPayment = {
    razorpayPrice: razorpayPriceLabel(),
    razorpayMonthly: razorpayMonthlyConfigured(),
    razorpay: !razorpayMonthlyConfigured() && Boolean((process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID) &&
      process.env.RAZORPAY_KEY_SECRET),
  };
  return (
    <AppProvider access={{ ...access, username: profile.username, username_changed_at: profile.username_changed_at }} settings={settings} plusPayment={plusPayment}>
      <AppLockGate initiallyLocked={lockCookie}><OutboxDelivery /><ServiceAnnouncements />{profile.name_confirmed === false ? <ChooseName /> : profile.username === null ? <main className="grid min-h-dvh place-items-center p-5"><div className="grid w-full max-w-sm gap-4 rounded-3xl border bg-card p-6"><h1 className="text-2xl font-semibold">Make Loveline yours</h1><UsernameEditor onboarding /></div></main> : children}</AppLockGate>
    </AppProvider>
  );
}
