import { createHmac } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/webhooks/razorpay/route";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/admin", () => ({ getSupabaseServiceClient: () => ({ rpc }) }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  rpc.mockReset();
});

it("activates the buyer from the paid order even when checkout never calls verify", async () => {
  vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", "test-webhook");
  vi.stubEnv("RAZORPAY_KEY_ID", "test-key");
  vi.stubEnv("RAZORPAY_KEY_SECRET", "test-secret");
  const buyer = "fb850ee2-11c0-43cf-8f92-1f68da6b06d3";
  const lookup = vi.fn().mockResolvedValue(Response.json({
    id: "order_fixture", status: "paid", notes: { user_id: buyer, plan: "plus_lifetime" },
  }));
  vi.stubGlobal("fetch", lookup);
  rpc.mockResolvedValue({ error: null });
  const body = JSON.stringify({
    event: "payment.captured", payload: { payment: { entity: { order_id: "order_fixture", notes: {} } } },
  });
  const signature = createHmac("sha256", "test-webhook").update(body).digest("hex");
  const request = new Request("https://www.loveline.space/api/webhooks/razorpay", {
    method: "POST", body, headers: { "x-razorpay-signature": signature },
  });

  expect((await POST(request)).status).toBe(200);
  expect(rpc).toHaveBeenCalledWith("server_apply_subscription", expect.objectContaining({
    p_user_id: buyer, p_source: "razorpay", p_status: "active", p_current_period_end: null,
    p_external_sub: "order_fixture",
  }));
});
