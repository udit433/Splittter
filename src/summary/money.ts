/** 1234567 → "12,34,567" (Indian grouping; no Intl, so it's the same on the phone and in tests). */
export function groupIndian(whole: number): string {
  const s = String(Math.trunc(Math.abs(whole)));
  const head = s.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, ',');
  return (whole < 0 ? '-' : '') + (head ? `${head},${s.slice(-3)}` : s);
}

/** ₹238, ₹12,34,567.50 — paise only when there are any. */
export function rupees(amount: number): string {
  const paise = Math.round(amount * 100);
  const whole = Math.trunc(paise / 100);
  const rest = Math.abs(paise % 100);
  return `₹${groupIndian(whole)}${rest ? `.${String(rest).padStart(2, '0')}` : ''}`;
}
