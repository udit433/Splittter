import type { GroupSummary } from '../data/payments';
import { rupees } from './money';

export { rupees };

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const shortDate = (ms: number) => {
  const d = new Date(ms);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

// "instamart" → "Instamart"; "ZEPTO MARKETPLA" → "Zepto Marketpla".
export const titleCase = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

/** One Splitwise entry: per-person amounts ("split by exact amounts"), then the items for its notes. */
export function formatSummary(g: GroupSummary): string {
  const first = g.payments[0]?.receivedAt;
  const last = g.payments.at(-1)?.receivedAt;
  const range = first === undefined || last === undefined ? '' : ` (${shortDate(first)} – ${shortDate(last)})`;
  const notes = g.payments.map((p) => {
    const items = p.items.map((i) => (i.quantity > 1 ? `${i.name} ×${i.quantity}` : i.name)).join(', ');
    return `${shortDate(p.receivedAt)} · ${titleCase(p.payee)} ${rupees(p.amount)}${items ? `: ${items}` : ''}`;
  });
  return [`${g.groupName}: ${rupees(g.total)}${range}`, ...g.people.map((x) => `${x.name} ${rupees(x.amount)}`), '', ...notes].join('\n');
}
