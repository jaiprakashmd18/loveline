import { z } from "zod";
import { getAccess } from "@/lib/access";
import { AppError, handleRouteError } from "@/lib/errors";
import { assertSameOrigin, readJson } from "@/lib/http";
import { REPLY_EXAMPLES } from "@/lib/reply-coach";
import { getSupabaseServerClient } from "@/lib/supabase/server";

const input = z.strictObject({
  example: z.enum(Object.keys(REPLY_EXAMPLES) as Array<keyof typeof REPLY_EXAMPLES>),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const { example } = input.parse(await readJson(request, 256));
    const access = await getAccess();
    if (!access?.is_active || access.must_change_password || !access.is_plus) {
      throw new AppError("Your own active Loveline Plus plan is required.", 403, "plus_required");
    }
    const key = process.env.GEMINI_API_KEY;
    if (!key || process.env.REPLY_COACH_ENABLED !== "1") {
      throw new AppError("The reply coach is currently unavailable.", 503, "coach_unavailable");
    }

    const supabase = await getSupabaseServerClient();
    const { data: remaining, error } = await supabase.rpc("use_reply_coach");
    if (error?.code === "PT429") throw new AppError("You reached the monthly limit of 50 drafts.", 429, "monthly_limit");
    if (error?.code === "42501") throw new AppError("Your own active Loveline Plus plan is required.", 403, "plus_required");
    if (error) throw new AppError("The reply coach is currently unavailable.", 503);

    let response: Response;
    try {
      response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent", {
        method: "POST",
        headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: "Write one short, natural reply to the fictional relationship message. Acknowledge feelings, avoid blame or assumptions, and respect boundaries. Return only the draft in plain text." }] },
          contents: [{ parts: [{ text: REPLY_EXAMPLES[example].message }] }],
          generationConfig: { maxOutputTokens: 180, temperature: 0.65, thinkingConfig: { thinkingBudget: 0 } },
        }),
        signal: AbortSignal.timeout(9000),
      });
    } catch {
      throw new AppError("The reply coach couldn’t connect. Try again later.", 502);
    }
    if (!response.ok) throw new AppError("The reply coach is busy or unavailable. Try again later.", 503);
    const data = await response.json() as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
    };
    const draft = data.candidates?.[0]?.content?.parts?.filter(part => !part.thought)
      .map(part => part.text ?? "").join("").trim();
    if (!draft) throw new AppError("No draft was returned. Try another example.", 502);
    return Response.json({ draft, remaining }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return handleRouteError("reply-coach", error);
  }
}
