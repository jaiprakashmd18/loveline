import "server-only";

export function monthlyPlusConfigured(): boolean {
  return process.env.NEXT_PUBLIC_STRIPE_ENABLED === "1" && Boolean(
    process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_ID && process.env.STRIPE_WEBHOOK_SECRET,
  );
}

export function isMonthlyPlusPrice(price: {
  active?: boolean;
  currency?: string;
  unit_amount?: number;
  recurring?: { interval?: string; interval_count?: number } | null;
}): boolean {
  return price.active === true && price.currency === "inr" && price.unit_amount === 39900
    && price.recurring?.interval === "month" && price.recurring.interval_count === 1;
}
