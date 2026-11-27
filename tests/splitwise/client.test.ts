import { createSplitwiseClient } from '../../src/splitwise/client';

const BASE = 'https://secure.splitwise.com/api/v3.0';

function mockFetch(body: unknown, status = 200) {
  return jest.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  });
}

describe('splitwise client', () => {
  it('creates an expense with per-user shares and bearer auth', async () => {
    const fetchFn = mockFetch({ expenses: [{ id: 999 }], errors: {} });
    const sw = createSplitwiseClient('KEY', fetchFn);

    const id = await sw.createExpense({
      groupId: 42,
      cost: 281,
      description: 'Zepto',
      currencyCode: 'INR',
      shares: [
        { userId: 1, paidShare: 281, owedShare: 140.5 },
        { userId: 2, paidShare: 0, owedShare: 140.5 },
      ],
    });

    expect(id).toBe(999);
    expect(fetchFn).toHaveBeenCalledWith(`${BASE}/create_expense`, {
      method: 'POST',
      headers: { Authorization: 'Bearer KEY', 'Content-Type': 'application/json' },
      body: expect.any(String),
    });
    expect(JSON.parse(fetchFn.mock.calls[0][1].body)).toEqual({
      group_id: 42,
      cost: '281.00',
      description: 'Zepto',
      currency_code: 'INR',
      users__0__user_id: 1,
      users__0__paid_share: '281.00',
      users__0__owed_share: '140.50',
      users__1__user_id: 2,
      users__1__paid_share: '0.00',
      users__1__owed_share: '140.50',
    });
  });

  it('throws when Splitwise returns 200 with errors', async () => {
    const sw = createSplitwiseClient('KEY', mockFetch({ expenses: [], errors: { base: ['Bad shares'] } }));
    await expect(
      sw.createExpense({ groupId: 1, cost: 1, description: 'x', currencyCode: 'INR', shares: [] }),
    ).rejects.toThrow('Bad shares');
  });

  it('throws on HTTP errors', async () => {
    const sw = createSplitwiseClient('BAD', mockFetch({}, 401));
    await expect(sw.getCurrentUser()).rejects.toThrow('401');
  });

  it('lists groups with members', async () => {
    const groups = [{ id: 7, name: 'Flat', members: [{ id: 1, first_name: 'A' }] }];
    const fetchFn = mockFetch({ groups });
    const sw = createSplitwiseClient('KEY', fetchFn);

    expect(await sw.getGroups()).toEqual(groups);
    expect(fetchFn).toHaveBeenCalledWith(`${BASE}/get_groups`, {
      headers: { Authorization: 'Bearer KEY' },
    });
  });
});
