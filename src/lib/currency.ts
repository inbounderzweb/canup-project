// The store's single currency. Every amount in the database and in code is an integer in the currency's minor unit
// (cents for USD), never a float. To change currency, change CURRENCY here; the payment gateway, orders, emails,
// invoices and every price on screen read it from this file.
export const CURRENCY = "USD";
export const CURRENCY_SYMBOL = "$";
/** Locale for money and plain numbers (thousands separators). */
export const MONEY_LOCALE = "en-US";

const formatters = new Map<string, Intl.NumberFormat>();
function formatter(currency: string, cents: boolean) {
  const key = `${currency}:${cents}`;
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.NumberFormat(MONEY_LOCALE, { style: "currency", currency, minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: 2 });
    formatters.set(key, f);
  }
  return f;
}

/**
 * Minor units to a price label: 1250 -> "$12.50", 1200 -> "$12". Pass an order's own currency to show an older order
 * in the currency it was paid in.
 */
export const formatMoney = (minor: number, currency: string = CURRENCY) => formatter(currency, minor % 100 !== 0).format(minor / 100);

/** Always two decimals ("$12.00"): invoices, emails, refunds. */
export const formatMoneyExact = (minor: number, currency: string = CURRENCY) =>
  new Intl.NumberFormat(MONEY_LOCALE, { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(minor / 100);

/** Plain decimal amount for CSV exports: 1250 -> "12.50". */
export const toDecimal = (minor: number | undefined) => ((minor ?? 0) / 100).toFixed(2);

/** Thousands separators for counts and quantities. */
export const formatNumber = (n: number) => n.toLocaleString(MONEY_LOCALE);
