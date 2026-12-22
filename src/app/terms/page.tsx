import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of use (draft)",
  robots: { index: false, follow: false },
};

export default function TermsPage() {
  return (
    <main id="main" className="mx-auto max-w-2xl px-5 pb-[max(3rem,env(safe-area-inset-bottom))] pt-[max(3rem,env(safe-area-inset-top))]">
      <Link href="/" className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline underline-offset-4">← Loveline home</Link>
      <p className="mt-5 w-fit rounded-full border px-3 py-1 text-xs font-semibold">Draft · Owner review only</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Terms of use</h1>
      <p className="mt-3 text-sm text-muted-foreground">This proposed wording describes how Loveline is intended to work. It has not been approved as legally final terms. The service operator, eligibility requirements, effective date, payment and refund rules, and legal jurisdiction still need confirmation.</p>
      <div className="mt-8 space-y-7 text-sm leading-relaxed [&_h2]:mb-2 [&_h2]:text-base [&_h2]:font-semibold [&_p]:text-muted-foreground">
        <section><h2>Your account</h2><p>Use accurate account information and keep your password, sign-in links and device pairing codes private. You are responsible for the account and any devices you link to it.</p></section>
        <section><h2>Respect other members</h2><p>Invitations, conversations and discovery features are for people who choose to participate. Do not harass, impersonate, threaten, spam, or share intimate or private information without the other person’s permission. Use available block and reporting controls if needed.</p></section>
        <section><h2>Privacy and data</h2><p>Messages are access-controlled but not end-to-end encrypted. Read the <Link href="/privacy" className="underline underline-offset-4">privacy notice</Link> for storage, administrator access, data retention and account deletion.</p></section>
        <section><h2>Optional plans and pricing</h2><p>Creating an account is free. Optional Loveline Plus features may require a paid plan. Exact pricing, recurring billing, cancellation and refund conditions still require owner confirmation. This draft does not establish any payment obligation.</p></section>
        <section><h2>Availability and account access</h2><p>Features may change or be unavailable at times. The proposed approach is to restrict access where necessary to protect members, the service, or where legally required. Final enforcement, appeal and support procedures remain subject to review.</p></section>
        <section><h2>Questions and account deletion</h2><p>See the existing contact and account deletion instructions in our <Link href="/privacy" className="underline underline-offset-4">privacy notice</Link>. No new support channel is established by this draft.</p></section>
      </div>
      <div className="mt-8 flex flex-wrap gap-3"><Link href="/" className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-primary-foreground">Home</Link><Link href="/signup" className="inline-flex min-h-11 items-center rounded-full border px-5">Sign up</Link></div>
    </main>
  );
}
