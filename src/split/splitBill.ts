import { canHave } from '../items/categories';

export type SplitPerson = { id: number; avoids: readonly string[] };
export type SplitItem = { name: string; price: number; category: string | null };

/**
 * Who owes what for one payment. Each item is shared equally by the people who have its category;
 * the rest of the total (fees, taxes, minus discounts) is spread in proportion to item shares.
 * An item nobody can have is shared by everyone and reported, so the total always adds up.
 */
export function splitBill(items: readonly SplitItem[], total: number, people: readonly SplitPerson[]) {
  if (people.length === 0) throw new Error('Split needs at least one person, got nobody');

  const itemShare = new Map(people.map((p) => [p.id, 0]));
  const nobodyCanHave: SplitItem[] = [];
  for (const item of items) {
    let eaters = people.filter((p) => canHave(p, item.category));
    if (eaters.length === 0) {
      nobodyCanHave.push(item);
      eaters = [...people];
    }
    for (const p of eaters) itemShare.set(p.id, itemShare.get(p.id)! + item.price / eaters.length);
  }

  const itemsSum = items.reduce((s, i) => s + i.price, 0);
  const exact = people.map((p) => (itemsSum > 0 ? (itemShare.get(p.id)! / itemsSum) * total : total / people.length));

  // Round to paise; hand leftover paise to the largest remainders so the shares add up to the total.
  const totalPaise = Math.round(total * 100);
  const paise = exact.map((a) => Math.floor(a * 100 + 1e-6));
  const leftover = totalPaise - paise.reduce((a, b) => a + b, 0);
  exact
    .map((a, i) => ({ i, rem: a * 100 - paise[i] }))
    .sort((x, y) => y.rem - x.rem)
    .slice(0, leftover)
    .forEach(({ i }) => paise[i]++);

  return { shares: people.map((p, i) => ({ personId: p.id, amount: paise[i] / 100 })), nobodyCanHave };
}
