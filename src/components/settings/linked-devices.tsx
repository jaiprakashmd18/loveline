"use client";

import { useCallback, useEffect, useState } from "react";
import { useApp } from "@/components/app-provider";
import { DeviceScanner } from "@/components/auth/device-scanner";
import { isOfficialAccount } from "@/lib/official-account";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type Device = { session_id: string; device: string; linked_at: string; current_device: boolean };

export function LinkedDevices() {
  const { supabase, access, reportError } = useApp();
  const [devices, setDevices] = useState<Device[]>();
  const [passkeyStatus, setPasskeyStatus] = useState("");
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string>();
  const load = useCallback(async () => {
    const { data,error } = await supabase.rpc("my_linked_devices");
    setFailed(Boolean(error));
    if (!error) setDevices((data ?? []) as Device[]);
  }, [supabase]);
  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);
  async function remove(id: string) {
    setBusy(id);
    try {
      const { data, error } = await supabase.rpc("revoke_linked_device", { p_session: id });
      if (error) throw error;
      if (!data) throw new Error("This sign-in has already ended.");
      await load();
    } catch (error) { reportError(error, "Could not sign out this device."); }
    finally { setBusy(undefined); }
  }
  return <Card>
    <CardHeader className="flex flex-row items-start justify-between">
      <div><CardTitle>Linked devices</CardTitle><CardDescription>Manage devices signed in by QR code.</CardDescription></div>
      <DeviceScanner />
    </CardHeader>
    <CardContent className="grid gap-3">
      {isOfficialAccount(access.email) && <div>
        <Button variant="outline" disabled={busy !== undefined} onClick={async () => {
          setBusy("passkey");
          try {
            const result = await supabase.auth.registerPasskey();
            if (result.error) throw result.error;
            setPasskeyStatus("Founder passkey registered.");
          } catch (error) { reportError(error, "Could not register the founder passkey."); }
          finally { setBusy(undefined); }
        }}>Register founder passkey</Button>
        <p role="status">{passkeyStatus}</p>
      </div>}
      {failed ? <Button variant="outline" onClick={() => void load()}>Retry loading devices</Button>
        : !devices ? <p className="text-sm">Loading devices…</p>
        : !devices.length ? <p className="text-sm text-muted-foreground">No linked devices.</p>
        : devices.map(device => <div key={device.session_id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3">
          <div><p className="font-medium">{device.device}</p><p className="text-xs text-muted-foreground">{new Date(device.linked_at).toLocaleDateString()}{device.current_device ? " · This device" : ""}</p></div>
          {!device.current_device && <Button variant="outline" size="sm" disabled={Boolean(busy)} onClick={() => void remove(device.session_id)}>Sign out</Button>}
        </div>)}
    </CardContent>
  </Card>;
}
