// Splitwise API v3.0 — contract from https://github.com/splitwise/api-docs (splitwise.yaml).
const BASE = 'https://secure.splitwise.com/api/v3.0';

export type Share = { userId: number; paidShare: number; owedShare: number };

export type NewExpense = {
  groupId: number;
  cost: number;
  description: string;
  currencyCode: string;
  shares: Share[];
};

export type Group = {
  id: number;
  name: string;
  members: { id: number; first_name: string }[];
};

type FetchFn = (url: string, init?: any) => Promise<{ ok: boolean; status: number; json(): Promise<any> }>;

const money = (n: number) => n.toFixed(2);

export function createSplitwiseClient(apiKey: string, fetchFn: FetchFn = fetch) {
  const auth = { Authorization: `Bearer ${apiKey}` };

  async function call(path: string, init?: any) {
    const res = await fetchFn(`${BASE}/${path}`, init ?? { headers: auth });
    if (!res.ok) throw new Error(`Splitwise ${path} failed: HTTP ${res.status}`);
    const data = await res.json();
    // Splitwise can return 200 with errors; success only if `errors` is empty.
    if (data.errors && Object.keys(data.errors).length > 0) {
      throw new Error(`Splitwise ${path} failed: ${JSON.stringify(data.errors)}`);
    }
    return data;
  }

  return {
    async getCurrentUser(): Promise<{ id: number; first_name: string }> {
      return (await call('get_current_user')).user;
    },

    async getGroups(): Promise<Group[]> {
      return (await call('get_groups')).groups;
    },

    async createExpense(e: NewExpense): Promise<number> {
      const body: Record<string, string | number> = {
        group_id: e.groupId,
        cost: money(e.cost),
        description: e.description,
        currency_code: e.currencyCode,
      };
      e.shares.forEach((s, i) => {
        body[`users__${i}__user_id`] = s.userId;
        body[`users__${i}__paid_share`] = money(s.paidShare);
        body[`users__${i}__owed_share`] = money(s.owedShare);
      });
      const data = await call('create_expense', {
        method: 'POST',
        headers: { ...auth, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      return data.expenses[0].id;
    },
  };
}
