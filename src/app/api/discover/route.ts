import { getAccess } from "@/lib/access";
import { sharedInterests, type DiscoveryDetails } from "@/lib/discovery";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseServiceClient } from "@/lib/supabase/admin";

export async function GET() {
  const headers = { "Cache-Control": "private, no-store" };
  const access = await getAccess();
  if (!access?.is_active || access.must_change_password) return new Response(null, { status: 403, headers });
  const db = await getSupabaseServerClient();
  const prefs = await db.from("discovery_preferences").select("status, interests, mode, partner")
    .eq("user_id", access.user_id).maybeSingle();
  if (prefs.error) return new Response(null, { status: 503, headers });
  const mine = prefs.data;
  const result: DiscoveryDetails = { matches: [], partner: null, mutual: false };
  if (mine?.mode === "partner" && mine.partner) {
    result.partner = mine.partner;
    const reciprocal = await getSupabaseServiceClient().from("discovery_preferences").select("user_id")
      .eq("user_id", mine.partner).eq("mode", "partner").eq("partner", access.user_id).maybeSingle();
    if (reciprocal.error) return new Response(null, { status: 503, headers });
    result.mutual = Boolean(reciprocal.data);
  }
  if (mine?.mode === "matches") {
    const eligible = await db.rpc("discover_members");
    if (eligible.error || !Array.isArray(eligible.data)) return new Response(null, { status: 503, headers });
    const members: { id: string; name: string; status: string }[] = eligible.data;
    if (members.length) {
      const peers = await getSupabaseServiceClient().from("discovery_preferences").select("user_id,status,interests")
        .in("user_id", members.map(peer => peer.id)).eq("mode", "matches");
      if (peers.error) return new Response(null, { status: 503, headers });
      const handles = await getSupabaseServiceClient().from("profiles").select("id,username")
        .in("id", members.map(peer => peer.id));
      if (handles.error && handles.error.code !== "42703") return new Response(null, { status: 503, headers });
      const usernames = new Map((handles.data ?? []).map(row => [row.id, row.username]));
      for (const peer of members) {
        const prefs = peers.data.find(row => row.user_id === peer.id);
        if (!prefs || prefs.interests.includes("Taking a break")) continue;
        const shared = sharedInterests(mine.interests, prefs.interests, mine.status === "Single" && prefs.status === "Single");
        if (shared.length) result.matches.push({ ...peer, shared, username: usernames.get(peer.id) ?? null });
      }
    }
  }
  return Response.json(result, { headers });
}
