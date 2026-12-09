import Link from "next/link";
import { DesktopDeviceLink } from "@/components/auth/device-link";

export default function LinkDevicePage() {
  return <main className="grid min-h-dvh place-items-center bg-grouped p-5">
    <div className="grid w-full max-w-md gap-4">
      <DesktopDeviceLink />
      <Link className="text-center text-sm underline" href="/login">Back to sign in</Link>
    </div>
  </main>;
}
