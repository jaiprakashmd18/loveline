import { NextResponse } from "next/server";
import { getSupabaseServiceClient } from "@/lib/supabase/admin";
import { ATTACHMENTS_BUCKET } from "@/lib/constants";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if (!token) return new Response(null, { status: 401, headers });
  const db = getSupabaseServiceClient();
  const { data, error } = await db.rpc("read_couple_widget", { p_token: token })
    .maybeSingle<{ chat: string; has_post: boolean; note: string | null; photo_path: string | null }>();
  if (error) return new Response(null, { status: 503, headers });
  if (!data) return new Response(null, { status: 401, headers });
  const photo = data.photo_path
    ? (await db.storage.from(ATTACHMENTS_BUCKET).createSignedUrl(data.photo_path, 90)).data?.signedUrl
    : null;
  return NextResponse.json({ chat: data.chat, hasPost: data.has_post, note: data.note, photo }, { headers });
}
