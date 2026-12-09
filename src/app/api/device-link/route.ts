import { createHash, randomBytes, randomInt } from "node:crypto";
import { cookies } from "next/headers";
import { z } from "zod";
import { getAccess } from "@/lib/access";
import { AppError, handleRouteError, jsonError } from "@/lib/errors";
import { assertSameOrigin, clientIp, readJson } from "@/lib/http";
import { getSupabaseServiceClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";

const cookieName = "loveline-device-link";
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start") }),
  z.object({ action: z.literal("approve"), id: z.uuid(), code: z.string().regex(/^\d{6}$/) }),
  z.object({ action: z.literal("claim"), id: z.uuid() }),
]);

function deviceName(ua: string) {
  if (/Android/i.test(ua)) return "Android";
  if (/iPhone|iPad/i.test(ua)) return "iPhone or iPad";
  if (/Windows/i.test(ua)) return "Windows browser";
  if (/Macintosh/i.test(ua)) return "Mac browser";
  return "Web browser";
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const body = input.parse(await readJson(request));
    const admin = getSupabaseServiceClient();
    const jar = await cookies();
    const supabase = await getSupabaseServerClient();
    const options = { httpOnly: true, secure: new URL(request.url).protocol === "https:", sameSite: "strict" as const, path: "/api/device-link" };
    const { data: auth } = await supabase.auth.getClaims();
    if (body.action === "approve") {
      const access = await getAccess();
      if (!access?.is_active || access.must_change_password) return jsonError("This account cannot link devices.",403);
      const { data: user, error } = await admin.auth.admin.getUserById(access.user_id);
      if (error || !user.user?.email_confirmed_at || user.user.factors?.some(factor => factor.status === "verified")) {
        return jsonError("Use your usual sign-in method on the new device.",403);
      }
      const approval = await admin.rpc("device_link_approve",{p_id:body.id,p_code:body.code,p_user:access.user_id});
      if (approval.error) throw approval.error;
      if (!approval.data) return jsonError("This code is incorrect, expired, or already used.",400);
      return Response.json({ ok:true });
    }
    if (auth?.claims?.sub) return jsonError("This browser is already signed in.",409);
    if (body.action === "start") {
      const secret = randomBytes(32).toString("hex");
      const code = String(randomInt(0, 1000000)).padStart(6,"0");
      const id = await admin.rpc("device_link_start",{
        p_secret:hash(secret),p_ip:hash(clientIp(request)),p_code:code,
        p_device:deviceName(request.headers.get("user-agent") ?? ""),
      });
      if (id.error?.code === "PT429") return jsonError("Too many attempts. Try again in a few minutes.",429);
      if (id.error) throw id.error;
      jar.set(cookieName,secret,{ ...options,maxAge:300 });
      return Response.json({ id:id.data,code },{ headers:{ "Cache-Control":"no-store" } });
    }
    const secret = jar.get(cookieName)?.value;
    if (!secret) return jsonError("Start a fresh link request.",410);
    const claim = await admin.rpc("device_link_claim",{p_id:body.id,p_secret:hash(secret)})
      .maybeSingle<{ state:string; user_id:string; device:string }>();
    if (claim.error) throw claim.error;
    if (!claim.data) return jsonError("Start a fresh link request.",410);
    if (claim.data.state === "pending") return Response.json({ pending:true });
    jar.set(cookieName,"",{...options,maxAge:0});
    const account = await admin.auth.admin.getUserById(claim.data.user_id);
    const user = account.data.user;
    if (account.error || !user?.email || !user.email_confirmed_at || user.factors?.some(factor => factor.status === "verified")) {
      throw new AppError("Use your usual sign-in method.",403,"forbidden");
    }
    const link = await admin.auth.admin.generateLink({ type:"magiclink",email:user.email });
    if (link.error || link.data.user.id !== user.id) throw new AppError("Could not complete device sign-in.",503,"device_link_failed");
    const signedIn = await supabase.auth.verifyOtp({ type:"magiclink",token_hash:link.data.properties.hashed_token });
    if (signedIn.error || signedIn.data.user?.id !== user.id) throw new AppError("Could not complete device sign-in.",503,"device_link_failed");
    const claims = await supabase.auth.getClaims();
    const session = claims.data?.claims?.session_id;
    const access = await getAccess();
    const tracked = typeof session === "string" && access?.is_active && !access.must_change_password
      ? await admin.rpc("device_link_record",{p_session:session,p_user:user.id,p_device:claim.data.device})
      : null;
    if (!tracked?.data || tracked.error) {
      await supabase.auth.signOut({ scope:"local" });
      throw new AppError("Could not complete device sign-in.",503,"device_link_failed");
    }
    return Response.json({ ok:true });
  } catch (error) {
    return handleRouteError("device-link",error);
  }
}
