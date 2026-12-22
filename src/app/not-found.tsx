import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main id="main" className="grid min-h-dvh place-items-center bg-grouped p-6">
      <div className="w-full max-w-sm space-y-4 rounded-3xl border bg-card p-6 text-center">
        <p className="text-sm text-muted-foreground">404 · Loveline</p>
        <h1 className="text-2xl font-semibold">Page not found</h1>
        <p className="text-sm text-muted-foreground">This link may have changed, expired or been mistyped.</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button asChild><Link href="/">Back to home</Link></Button>
          <Button asChild variant="outline"><Link href="/signup">Create account</Link></Button>
        </div>
        <Link href="/login" className="inline-block text-sm text-muted-foreground underline underline-offset-4">Already a member? Log in</Link>
      </div>
    </main>
  );
}
