/** Money is kept in whole cents. Screens show whole dollars unless cents matter. */
const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export const usd = (cents: number) => dollars.format(Math.round(cents / 100)).replace("-", "\u2212");
const cents = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
/** For an account where every line has to add up on the screen. Zero costs are written without a minus. */
export const usdExact = (amount: number) => cents.format((amount || 0) / 100).replace("-", "\u2212");
export const percent = (share: number) => `${Math.round(share * 100)}%`.replace("-", "\u2212");
/** The part of the income that is left after costs. */
export const marginOf = (sum: { totalIncome: number; profit: number }) => (sum.totalIncome ? sum.profit / sum.totalIncome : 0);
