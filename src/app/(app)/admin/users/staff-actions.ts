"use server";

import { requireAdmin } from "@/lib/access";
import { isOfficialAccount } from "@/lib/official-account";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseServiceClient } from "@/lib/supabase/admin";
import { uuidSchema } from "@/lib/validation";

async function ownerDirectory() {
  const admin = await requireAdmin();
  const db = await getSupabaseServerClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user?.email_confirmed_at || user.id !== admin.user_id || !isOfficialAccount(user.email)) {
    throw new Error("Only the Loveline owner can manage staff.");
  }
  return getSupabaseServiceClient().auth.admin;
}

export async function getStaffTitle(id: string): Promise<string> {
  const directory = await ownerDirectory();
  const { data, error } = await directory.getUserById(uuidSchema.parse(id));
  if (error) throw new Error("Could not load this member.");
  return String(data.user.app_metadata.loveline_staff_title ?? "");
}

export async function saveStaffTitle(id: string, title: string) {
  const directory = await ownerDirectory();
  if (typeof title !== "string" || title.trim().length > 48) throw new Error("Use up to 48 characters.");
  const { error } = await directory.updateUserById(uuidSchema.parse(id), {
    app_metadata: { loveline_staff_title: title.trim() || null },
  });
  if (error) throw new Error("Could not save this staff title.");
}
