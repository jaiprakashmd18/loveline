"use client";

import { displayUsername } from "@/lib/username";

import { rememberStarter, type DiscoveryDetails } from "@/lib/discovery";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/app-provider";
import { Button } from "@/components/ui/button";

const statuses = ["Prefer not to say","Single","Dating someone","Taken","Engaged","Married","Situationship","Open relationship","Recently separated","It’s complicated"];
const interests = ["Ready to mingle","Friendship","Casual dating","Something serious","Emotional support","Physical connection","Just exploring","Taking a break"];
async function fetchDetails(): Promise<DiscoveryDetails> {
  const response = await fetch("/api/discover", {cache: "no-store"});
  if (!response.ok) throw new Error("Discovery unavailable");
  return response.json();
}
type Contact = {other_user_id:string; other_display_name:string|null; other_email:string|null};
export default function DiscoverPage() {
  const {supabase,access}=useApp();
  const router=useRouter();
  const [status,setStatus]=useState(statuses[0]!);
  const [tags,setTags]=useState<string[]>([]);
  const [mode,setMode]=useState("closed");
  const [partner,setPartner]=useState("");
  const [contacts,setContacts]=useState<Contact[]>([]);
  const [details,setDetails]=useState<DiscoveryDetails>({matches: [], partner: null, mutual: false});
  const [editing, setEditing] = useState(false);
  const [ready,setReady]=useState(false);
  const [adult,setAdult]=useState(false);
  const [notice,setNotice]=useState("");
  useEffect(()=>{
    let active=true;
    async function load(){
      const [prefs,list,auth]=await Promise.all([supabase.from("discovery_preferences").select("*").eq("user_id",access.user_id).maybeSingle(),supabase.rpc("list_conversations"),supabase.auth.getUser()]);
      if(!active)return;
      if(prefs.error || list.error){setNotice("Discovery is temporarily unavailable.");return;}
      setEditing(!prefs.data);
      if(prefs.data){setStatus(prefs.data.status);setTags(prefs.data.interests);setMode(prefs.data.mode);setPartner(prefs.data.partner||"");}
      setContacts((list.data||[]).filter((c:Contact)=>c.other_user_id));
      setAdult(auth.data.user?.app_metadata?.adult_verified===true);
      setReady(true);
    }
    void load();return ()=>{active=false;};
  },[supabase,access.user_id]);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let current = true;
    let sequence = 0;
    async function refresh() {
      const request = ++sequence;
      try {
        const next = await fetchDetails();
        if (current && request === sequence) setDetails(next);
      } catch {
        if (current && request === sequence) {
          setDetails({matches: [], partner: null, mutual: false});
          setNotice("Could not refresh discovery. Try again shortly.");
        }
      }
    }
    void refresh();
    const onVisible = () => { if (!document.hidden) void refresh(); };
    const timer = window.setInterval(onVisible, 30000);
    document.addEventListener("visibilitychange", onVisible);
    return () => { current = false; clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, [revision, access.user_id]);
  return <main className="loveline-page mx-auto grid min-h-dvh w-full min-w-0 max-w-xl content-start gap-4 px-4 pb-safe pt-[max(1rem,env(safe-area-inset-top))]">
    <Button asChild variant="ghost" className="w-fit"><Link href="/chat">← Inbox</Link></Button><h1 className="text-4xl font-semibold tracking-[-0.045em]">Discover</h1>
    {details.matches.map(m=><article className="grid min-w-0 gap-3 rounded-[1.5rem] border bg-card p-4 shadow-sm" key={m.id}><div><p className="break-words text-lg font-semibold">{m.name}</p><p className="mt-1 text-sm font-medium text-primary">{m.status}</p><p className="break-all text-xs text-muted-foreground">{displayUsername(m.id, m.username)}</p><p className="text-sm text-muted-foreground">You both chose {m.shared.join(" · ")}.</p></div><Button onClick={async()=>{const {data,error}=await supabase.rpc("start_discovery_chat",{peer:m.id});if(error)setNotice(error.code === "PT429" ? "You can start five new Discover chats per hour. Try again later." : "This match is no longer available.");else {rememberStarter(access.user_id,data,m.shared[0]!);router.push("/chat/"+data);}}}>Start chat</Button></article>)}
    <Button variant="outline" disabled={!ready} aria-expanded={editing} onClick={() => setEditing(!editing)}>{editing ? "Hide preferences" : "Edit preferences"}</Button>
    {editing && <form className="grid gap-4 rounded-3xl border bg-card p-4" onSubmit={async e=>{
      e.preventDefault();setReady(false);
      const {error}=await supabase.from("discovery_preferences").upsert({user_id:access.user_id,status,interests:tags,mode,partner:mode==="partner"?partner:null});
      if(!error){setEditing(false);setDetails({matches: [], partner: null, mutual: false});setRevision(value => value + 1);}
      setNotice(error?"Could not save your preferences.":"Preferences saved.");setReady(true);
    }}>
      <label>Relationship status<select className="block w-full rounded-xl bg-input p-2" value={status} onChange={e=>setStatus(e.target.value)}>{statuses.map(s=><option key={s}>{s}</option>)}</select></label>
      <fieldset className="grid gap-2"><legend>Open to</legend>{interests.map(t=><label key={t}><input type="checkbox" disabled={t==="Physical connection"&&!adult} checked={tags.includes(t)} onChange={e=>setTags(e.target.checked?[...tags,t]:tags.filter(v=>v!==t))}/> {t}{t==="Physical connection"?" (verified adults only)":""}</label>)}</fieldset>
      <label>Who can message me<select className="block w-full rounded-xl bg-input p-2" value={mode} onChange={e=>setMode(e.target.value)}><option value="closed">No new chats</option><option value="matches">People who match my interests</option><option value="partner">My partner only</option></select></label>
      {mode==="partner"&&<label>Both partners must choose each other<select required className="block w-full bg-input p-2" value={partner} onChange={e=>setPartner(e.target.value)}><option value="">Choose an existing contact</option>{contacts.map(c=><option key={c.other_user_id} value={c.other_user_id}>{c.other_display_name||c.other_email}</option>)}</select></label>}
      {mode === "partner" && partner && details.partner === partner && <p role="status">{details.mutual ? "Partner-only chat is on." : "Waiting for your partner to choose you."}</p>}
      <Button disabled={!ready}>Save preferences</Button>
    </form>}
    <p role="status">{notice}</p>

  </main>;
}
