import { StaffTitles } from "@/components/admin/staff-titles";
import { requireAdmin } from "@/lib/access";
import { isOfficialAccount } from "@/lib/official-account";
import type { Metadata } from "next";
import { AllowlistManager } from "@/components/admin/allowlist-manager";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { AllowlistEntry } from "@/types/app";

export const metadata: Metadata = { title: "Members & access" };

export default async function AdminUsersPage() {
  const supabase = await getSupabaseServerClient();
  const [{ data, error }, grants] = await Promise.all([
    supabase.rpc("admin_list_allowlist"),
    supabase.rpc("admin_list_plus_grants"),
  ]);
  if (error) return <p className="text-sm text-destructive">Could not load the allowlist.</p>;
  const access = await requireAdmin();
  const entries = (data ?? []) as AllowlistEntry[];
  return <>{isOfficialAccount(access.email) && <StaffTitles members={entries.flatMap(entry =>
    entry.user_id ? [{ id: entry.user_id, name: entry.email }] : [])} />}
    <AllowlistManager entries={entries} plusGrants={grants.error ? null : (grants.data ?? []) as string[]} /></>;
}
