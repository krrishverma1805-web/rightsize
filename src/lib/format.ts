const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const usdWhole = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

/** Cents in, "$1,234.56" out. Engine values are integer cents. */
export function formatCents(cents: number): string {
  return usd.format(cents / 100);
}

/** Headline figures: whole dollars once the number is big enough to not need cents. */
export function formatCentsShort(cents: number): string {
  return Math.abs(cents) >= 100_000 ? usdWhole.format(cents / 100) : usd.format(cents / 100);
}

/** Per-million-token prices can be fractions of a cent, so keep up to 4 decimals. */
export function formatPricePerM(dollars: number): string {
  return `$${dollars.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;
}

export function formatCount(n: number): string {
  return compact.format(n);
}
