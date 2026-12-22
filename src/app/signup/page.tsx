import Image from "next/image";
import Link from "next/link";
import { PublicAccountForm } from "@/components/auth/public-account-form";

export default function AccountPage() {
  return <main id="main" className="grid min-h-dvh place-items-center bg-grouped p-5">
    <section className="w-full max-w-md space-y-5 rounded-3xl border bg-card p-5 sm:p-6">
      <Link href="/" className="flex w-fit items-center gap-2 text-base font-semibold"><Image src="/icon.svg" alt="" width={36} height={36} unoptimized />Loveline home</Link>
      <h1 className="text-2xl font-semibold">Create your Loveline account</h1>
      <PublicAccountForm mode="signup" />
      <p className="text-sm text-muted-foreground">Prefer Google? Use Continue with Google on the <Link href="/login" className="underline underline-offset-4">sign-in page</Link>.</p>
      <Link href="/login" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">Back to sign in</Link>
    </section>
  </main>;
}
