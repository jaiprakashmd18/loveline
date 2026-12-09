"use client";

import { useEffect, useRef, useState } from "react";
import { useApp } from "@/components/app-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Window = { member: string; starts: string; ends: string; zone: string };
type Planner = {
  windows: Window[];
  proposal: { id: string; proposer: string; starts: string; plan: string | null } | null;
};

export function CallPlanner({ chat, partner }: { chat: string; partner: string }) {
  const { supabase, access } = useApp();
  const [data, setData] = useState<Planner>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [slot, setSlot] = useState("");
  const revision = useRef(0);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  useEffect(() => {
    let active = true;
    async function refresh() {
      const version = revision.current;
      const result = await supabase.rpc("call_planner", { p_chat: chat });
      if (!active || version !== revision.current) return;
      if (result.error) setError("Could not load the call planner. Try again shortly.");
      else setData(result.data as Planner);
    }
    void refresh();
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [chat, supabase]);

  async function change(action: string, args: Record<string, unknown>) {
    setBusy(true);
    setError("");
    revision.current++;
    try {
      const { data: next, error } = await supabase.rpc("call_planner", { p_chat: chat, p_action: action, ...args });
      if (error) throw error;
      setData(next as Planner);
    } catch (cause) {
      setError(cause && typeof cause === "object" && "message" in cause ? String(cause.message) : "Could not save. Try again.");
    } finally { revision.current++; setBusy(false); }
  }

  const mine = data?.windows.find(w => w.member === access.user_id);
  const theirs = data?.windows.find(w => w.member !== access.user_id);
  function time(instant: string | number, tz: string) {
    return new Intl.DateTimeFormat(undefined, { timeZone: tz, month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(new Date(instant));
  }
  const overlapStart = mine && theirs ? Math.max(Date.parse(mine.starts), Date.parse(theirs.starts)) : 0;
  const overlapEnd = mine && theirs ? Math.min(Date.parse(mine.ends), Date.parse(theirs.ends)) : 0;
  const proposal = data?.proposal;

  return <section id="call-planner" className="grid min-w-0 grid-cols-1 [overflow-wrap:anywhere] gap-3 rounded-3xl border bg-card p-5">
    <h2 className="text-xl font-semibold">Find a time to call</h2>
    <form className="grid min-w-0 grid-cols-1 gap-3" onSubmit={e => {
      e.preventDefault();
      void change("window", { p_start: new Date(start).toISOString(), p_end: new Date(end).toISOString(), p_zone: zone });
    }}>
      <p className="text-sm">Share when you’re free in {zone}.</p>
      <label className="grid min-w-0 grid-cols-1 gap-1">From<Input type="datetime-local" required value={start} onChange={e => setStart(e.target.value)} /></label>
      <label className="grid min-w-0 grid-cols-1 gap-1">Until<Input type="datetime-local" min={start} required value={end} onChange={e => setEnd(e.target.value)} /></label>
      <Button variant="outline" disabled={busy || !data}>Save my availability</Button>
    </form>
    {mine && <p>Your window: {time(mine.starts, zone)} – {time(mine.ends, zone)}</p>}
    {theirs && <p>{partner}’s window in your time: {time(theirs.starts, zone)} – {time(theirs.ends, zone)}</p>}
    {data && !theirs && <p>Waiting for {partner} to share availability.</p>}
    {mine && theirs && (overlapStart < overlapEnd ? <>
      <p>Both free from {time(overlapStart, zone)} to {time(overlapEnd, zone)}.</p>
      <p>For {partner}: {time(overlapStart, theirs.zone)} – {time(overlapEnd, theirs.zone)}</p>
      {!proposal?.plan && <form className="grid min-w-0 grid-cols-1 gap-2" onSubmit={e => {
        e.preventDefault();
        void change("suggest", { p_start: new Date(slot).toISOString(), p_id: proposal?.id ?? null });
      }}>
        <label className="grid min-w-0 grid-cols-1 gap-1">Suggest a call in your time<Input type="datetime-local" required value={slot} onChange={e => setSlot(e.target.value)} /></label>
        <Button disabled={busy}>Suggest time</Button>
      </form>}
    </> : <p>Your windows don’t overlap. Try another time.</p>)}
    {proposal && <div aria-live="polite" className="grid gap-2">
      <strong>{proposal.plan ? "Call confirmed" : "Suggested call"} · {time(proposal.starts, zone)}</strong>
      {proposal.plan ? <p>You’ll both see a chat reminder 15 minutes before the call.</p> :
        proposal.proposer === access.user_id ? <p>Waiting for {partner} to accept.</p> :
          <Button disabled={busy} onClick={() => void change("accept", { p_id: proposal.id })}>Accept call time</Button>}
    </div>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
