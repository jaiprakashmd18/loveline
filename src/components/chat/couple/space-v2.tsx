"use client";

import { BookOpen, CalendarHeart, Heart, Lock, RefreshCw, Sparkles } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useApp } from "@/components/app-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { describeCountdown, localDateString, nextOccurrence } from "@/lib/dates";
import { questionIndexFor, questionText } from "@/lib/love";
import { cn } from "@/lib/utils";

const kinds = {
  memory: "Memory",
  milestone: "Milestone",
  countdown: "Countdown",
  diary: "Diary",
  note: "Love note",
} as const;
type Kind = keyof typeof kinds;
type Entry = { id: string; kind: Kind; title: string; body: string; on_date: string; shared: boolean; mine: boolean };
type Checkin = { mood: string; answer: string };
type Space = { available: false } | {
  available: true;
  enabled: boolean;
  peer_enabled: boolean;
  paired: boolean;
  day: string;
  mine: Checkin | null;
  theirs: Checkin | null;
  entries: Entry[];
};
type Draft = { id: string; kind: Kind; title: string; body: string; date: string; shared: boolean };

const moods = ["Happy", "Loved", "Calm", "Tired", "Missing you", "Stressed", "Down", "Thoughtful"];
const initialDraft = (): Draft => ({ id: "", kind: "memory", title: "", body: "", date: localDateString(), shared: false });

function formatDay(day: string) {
  return new Date(day + "T12:00:00").toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function CheckinCard({ state, partner, busy, save, clear }: {
  state: Extract<Space, { available: true }>;
  partner: string;
  busy: boolean;
  save: (mood: string, answer: string) => Promise<boolean>;
  clear: () => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const [mood, setMood] = useState(state.mine?.mood ?? "");
  const [answer, setAnswer] = useState(state.mine?.answer ?? "");
  return (
    <section className="grid gap-3 rounded-2xl border bg-card/90 p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-lg font-semibold"><Heart className="size-4 text-primary" aria-hidden /> Daily connection</h3>
        <span className="rounded-full bg-primary/10 px-2 py-1 text-xs text-primary">{state.theirs ? "Both answered" : "Today"}</span>
      </div>
      <p className="text-xs text-muted-foreground">A new question arrives at midnight UTC. Your mood and answer are revealed only after both respond. Each new check-in replaces your previous one.</p>
      <p className="rounded-xl bg-primary/10 p-3 text-base font-medium leading-snug">{questionText(questionIndexFor(state.day))}</p>
      {!state.mine || editing ? (
        <form className="grid gap-3" onSubmit={async (event) => {
          event.preventDefault();
          if (await save(mood, answer)) setEditing(false);
        }}>
          <div role="group" aria-label="How are you feeling?" className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {moods.map((item) => <button type="button" key={item} disabled={busy} aria-pressed={mood === item}
              onClick={() => setMood(item)}
              className={cn("min-h-11 rounded-xl border px-2 py-2 text-xs font-medium", mood === item && "border-primary bg-primary/10 text-primary")}>{item}</button>)}
          </div>
          <Textarea aria-label="Your daily answer" rows={3} maxLength={500} placeholder="A little thought for today…" value={answer} onChange={(event) => setAnswer(event.target.value)} />
          <Button type="submit" disabled={busy || !mood || !answer.trim()}>Save check-in</Button>
          {editing && <Button type="button" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>}
        </form>
      ) : (
        <div className="grid gap-2">
          <div className="rounded-xl bg-muted p-3">
            <p className="text-xs font-medium text-primary">You · {state.mine.mood}</p>
            <p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere] text-sm">{state.mine.answer}</p>
          </div>
          {state.theirs ? <div className="rounded-xl bg-primary/10 p-3">
            <p className="text-xs font-medium text-primary">{partner} · {state.theirs.mood}</p>
            <p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere] text-sm">{state.theirs.answer}</p>
          </div> : <p className="rounded-xl border border-dashed p-3 text-sm text-muted-foreground">Your answer is saved. It stays hidden until {partner} answers too.</p>}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={busy} onClick={() => { setMood(state.mine!.mood); setAnswer(state.mine!.answer); setEditing(true); }}>Edit answer</Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={async () => { if (await clear()) { setMood(""); setAnswer(""); } }}>Remove answer</Button>
          </div>
        </div>
      )}
    </section>
  );
}

export function SpaceV2({ chat, partner }: { chat: string; partner: string }) {
  const { supabase, reportError } = useApp();
  const [state, setState] = useState<Space | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Draft>(initialDraft);
  const [editorOpen, setEditorOpen] = useState(false);
  const [filter, setFilter] = useState<Kind | "all">("all");
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const sequence = useRef(0);
  const inFlight = useRef(false);

  const refresh = useCallback(async () => {
    if (inFlight.current || document.visibilityState === "hidden") return;
    const ticket = ++sequence.current;
    const { data, error } = await supabase.rpc("our_space_v2", { p_chat: chat });
    if (ticket !== sequence.current) return;
    if (error || !data || typeof data.available !== "boolean") {
      setState(null);
      setUnavailable(true);
      return;
    }
    setState(data as Space);
    setUnavailable(false);
  }, [chat, supabase]);

  useEffect(() => {
    const initial = window.setTimeout(() => void refresh(), 0);
    const timer = window.setInterval(() => void refresh(), 15_000);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        ++sequence.current;
        setState(null);
      } else void refresh();
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      ++sequence.current;
      window.clearTimeout(initial);
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [refresh]);

  async function run(action: string, args: Record<string, unknown> = {}) {
    if (inFlight.current) return false;
    inFlight.current = true;
    ++sequence.current;
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("our_space_v2", { p_chat: chat, p_action: action, ...args });
      if (error) throw error;
      if (!data || typeof data.available !== "boolean") throw new Error("Could not read Our Space.");
      if (document.visibilityState !== "hidden") setState(data as Space);
      if (!data.available) {
        setEditorOpen(false);
        return false;
      }
      return true;
    } catch (error) {
      setState(null);
      reportError(error, "Could not save your change.");
      return false;
    } finally {
      inFlight.current = false;
      setBusy(false);
      void refresh();
    }
  }

  async function saveEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.title.trim() || !draft.date) return;
    if (await run("save_entry", {
      p_id: draft.id || null, p_kind: draft.kind, p_title: draft.title, p_body: draft.body,
      p_on_date: draft.date, p_shared: draft.kind !== "diary" || draft.shared,
    })) { setDraft(initialDraft()); setEditorOpen(false); }
  }
  const beginEdit = (entry: Entry) => {
    setDraft({ id: entry.id, title: entry.title, body: entry.body, date: entry.on_date, kind: entry.kind, shared: entry.shared });
    setEditorOpen(true);
  };
  if (state?.available === false) return null;
  if (!state) return <section className="flex items-center justify-between gap-2 rounded-2xl border bg-card p-4">
    <p className="text-sm text-muted-foreground">{unavailable ? "Daily connection is temporarily unavailable." : "Loading your space…"}</p>
    {unavailable && <Button size="sm" variant="outline" onClick={() => void refresh()}>Retry</Button>}
  </section>;

  const countdowns = state.entries.filter((e) => e.kind === "countdown" && e.shared)
    .map((e) => ({ entry: e, next: nextOccurrence({ on_date: e.on_date, yearly: false }) }))
    .filter((e) => e.next !== null).sort((a, b) => a.next!.daysUntil - b.next!.daysUntil);
  const entries = state.entries.filter((e) => filter === "all" || e.kind === filter);
  return (
    <section className="grid min-w-0 gap-4 rounded-3xl border border-primary/20 bg-linear-to-br from-primary/10 via-card to-card p-3 sm:p-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-primary"><Sparkles className="size-3.5" aria-hidden /> A LITTLE CLOSER, EVERY DAY</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight">Our Space 2.0</h2>
          <p className="text-xs text-muted-foreground">For the two of you. No automatic posts or public sharing.</p>
        </div>
        <Button variant="ghost" size="icon" aria-label="Refresh Our Space" disabled={busy} onClick={() => void refresh()}><RefreshCw className="size-4" /></Button>
      </header>
      {!state.paired ? (
        <div className="grid gap-3 rounded-2xl bg-card p-4">
          <p className="text-sm">{state.enabled ? `Waiting for ${partner} to enable the space too. Your new shared entries stay hidden until you both agree.` : state.peer_enabled ? `${partner} has enabled this space. Join only if you want to share memories, countdowns and daily check-ins with them.` : "Start a shared space together. Both of you must enable it before anything new is shared."}</p>
          {state.enabled ? <Button variant="outline" disabled={busy} onClick={() => void run("disable")}>Cancel request</Button> :
            <Button disabled={busy} onClick={() => void run("enable")}>Enable together</Button>}
        </div>
      ) : (
        <>
          {countdowns.length > 0 && <div className="rounded-2xl bg-[#351222] p-4 text-white">
            <p className="flex items-center gap-2 text-xs text-rose-100"><CalendarHeart className="size-4" aria-hidden /> NEXT COUNTDOWN</p>
            <p className="mt-2 break-words text-xl font-semibold">{countdowns[0]!.entry.title}</p>
            <p className="text-sm text-rose-100">{describeCountdown(countdowns[0]!.next!.daysUntil)} · {formatDay(countdowns[0]!.entry.on_date)}</p>
          </div>}
          <CheckinCard key={state.day} state={state} partner={partner} busy={busy}
            save={(mood, answer) => run("checkin", { p_day: state.day, p_body: answer, p_mood: mood })}
            clear={() => run("clear_checkin", { p_day: state.day })} />
        </>
      )}
      {(state.paired || state.entries.length > 0) && (
        <section className="grid min-w-0 gap-3 rounded-2xl border bg-card p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-lg font-semibold"><BookOpen className="size-4 text-primary" aria-hidden /> Our story</h3>
            {state.paired && !editorOpen && <Button size="sm" onClick={() => { setDraft(initialDraft()); setEditorOpen(true); }}>Add entry</Button>}
          </div>
          {!state.paired && <p className="text-xs text-muted-foreground">Sharing is paused. You can still remove your own saved entries.</p>}
          {state.paired && editorOpen && <form onSubmit={saveEntry} className="grid min-w-0 gap-3 rounded-xl border bg-background p-3">
            <label className="grid gap-1 text-sm">Type
              <select className="min-h-11 rounded-xl border bg-card px-2" value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as Kind, shared: false })}>
                {Object.entries(kinds).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-sm">Title<Input required maxLength={100} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></label>
            <label className="grid min-w-0 gap-1 text-sm">Date<Input type="date" required min="1900-01-01" max="2200-12-31" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} /></label>
            <label className="grid gap-1 text-sm">What do you want to remember?<Textarea rows={3} maxLength={2000} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} /></label>
            {draft.kind === "diary" ? <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.shared} onChange={(e) => setDraft({ ...draft, shared: e.target.checked })} /> Share this diary entry with {partner}</label> :
              <p className="text-xs text-muted-foreground">Visible to you and {partner} while this shared space is enabled.</p>}
            <div className="flex flex-wrap gap-2"><Button disabled={busy || !draft.title.trim()} type="submit">Save entry</Button>
              <Button type="button" variant="ghost" onClick={() => { setEditorOpen(false); setDraft(initialDraft()); }}>Cancel</Button></div>
          </form>}
          <div role="group" aria-label="Filter entries" className="flex flex-wrap gap-1.5">
            {(["all", ...Object.keys(kinds)] as (Kind | "all")[]).map((k) => <button type="button" key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}
              className={cn("rounded-full border px-3 py-2 text-xs", filter === k && "border-primary bg-primary/10 text-primary")}>{k === "all" ? "All" : kinds[k]}</button>)}
          </div>
          {entries.length === 0 && <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">Nothing here yet. Save a little moment, a date, or a note.</p>}
          <div className="grid gap-2 sm:grid-cols-2">
            {entries.map((entry) => <article key={entry.id} className="grid min-w-0 content-start gap-2 rounded-xl border bg-background p-3">
              <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">{!entry.shared && <Lock className="size-3.5" aria-hidden />}{kinds[entry.kind]} · {entry.mine ? "You" : partner} · {formatDay(entry.on_date)}</p>
              <h4 className="break-words font-semibold">{entry.title}</h4>
              {entry.body && <p className="whitespace-pre-wrap [overflow-wrap:anywhere] text-sm">{entry.body}</p>}
              {entry.mine && <div className="flex flex-wrap gap-1.5">
                {state.paired && <Button size="sm" variant="outline" disabled={busy} onClick={() => beginEdit(entry)}>Edit</Button>}
                {confirmDelete === entry.id ? <><Button size="sm" variant="destructive" disabled={busy} onClick={async () => {
                  if (await run("delete_entry", { p_id: entry.id })) { setConfirmDelete(null); if (draft.id === entry.id) setEditorOpen(false); }
                }}>Delete entry</Button><Button size="sm" variant="ghost" onClick={() => setConfirmDelete(null)}>Cancel</Button></> :
                  <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(entry.id)}>Remove</Button>}
              </div>}
            </article>)}
          </div>
        </section>
      )}
      {state.paired && (confirmLeave ? <div className="grid gap-2 rounded-xl border p-3">
        <p className="text-sm">Pause this space? Both partners must enable it again before shared entries or check-ins become visible. Existing chats are unchanged.</p>
        <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={async () => {
          if (await run("disable")) { setConfirmLeave(false); setEditorOpen(false); }
        }}>Pause sharing</Button><Button variant="ghost" onClick={() => setConfirmLeave(false)}>Cancel</Button></div>
      </div> : <Button variant="ghost" size="sm" className="justify-self-start" onClick={() => setConfirmLeave(true)}>Pause shared space</Button>)}
    </section>
  );
}
