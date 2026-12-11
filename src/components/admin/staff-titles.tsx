"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getStaffTitle, saveStaffTitle } from "@/app/(app)/admin/users/staff-actions";

export function StaffTitles({ members }: { members: { id: string; name: string }[] }) {
  const [id, setId] = useState("");
  const [title, setTitle] = useState("");
  const [loaded, setLoaded] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let active = true;
    if (id) void getStaffTitle(id).then(value => {
      if (active) { setTitle(value); setLoaded(id); }
    }).catch(() => { if (active) toast.error("Could not load this member’s title."); });
    return () => { active = false; };
  }, [id]);
  return <section className="mb-4 grid gap-3 rounded-3xl border bg-card p-5">
    <h2 className="text-lg font-semibold">Staff titles</h2>
    <label>Member<select className="block h-11 w-full rounded-xl bg-input px-3" value={id} disabled={saving}
      onChange={e => { setId(e.target.value); setLoaded(""); setTitle(""); }}>
      <option value="">Choose a member</option>
      {members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
    </select></label>
    {id && loaded === id && <form className="grid gap-2" onSubmit={async e => {
      e.preventDefault(); setSaving(true);
      try { await saveStaffTitle(id, title); toast.success(title.trim() ? "Staff title saved" : "Staff title removed"); }
      catch { toast.error("Could not save the staff title."); }
      finally { setSaving(false); }
    }}>
      <label>Staff title<Input value={title} maxLength={48} list="staff-titles" placeholder="Choose or type a title" disabled={saving} onChange={e => setTitle(e.target.value)} /></label>
      <datalist id="staff-titles">{["CTO", "Developer", "Notifier"].map(v => <option key={v} value={v} />)}</datalist>
      <p className="text-sm text-muted-foreground">Clear the field to remove the title. Titles do not grant permissions.</p>
      <Button disabled={saving}>Save title</Button>
    </form>}
  </section>;
}
