// Moneda en la que cobra Stripe (STRIPE_CURRENCY del backend). Por defecto, pesos mexicanos.
export const CURRENCY_CODE = (
  process.env.NEXT_PUBLIC_CURRENCY || "MXN"
).toUpperCase();
