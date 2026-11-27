import {
  checkExtraction,
  createItemExtractor,
  parseExtraction,
  prepareScreenText,
  type Extraction,
} from '../../src/extract/extractItems';
import { CATEGORIES } from '../../src/items/categories';

const petFood = { id: 'my-pet-food', name: 'Pet food', section: 'Pets', custom: true };
const categories = [...CATEGORIES, petFood];
const noKnown = { categories, known: [] };

describe('prepareScreenText', () => {
  it('drops blank lines and repeated adjacent lines, and masks phone numbers', () => {
    const text = prepareScreenText(['Grand total\nGrand total\n\n₹439\nRavi, +91 9876501234\n987650XXXX']);
    expect(text).toBe('Grand total\n₹439\nRavi, [phone]\n[phone]');
  });

  it('labels each scroll snapshot', () => {
    expect(prepareScreenText(['a', 'b'])).toBe('--- snapshot 1 ---\na\n--- snapshot 2 ---\nb');
  });
});

describe('parseExtraction', () => {
  const json =
    '{"items":[{"name":"Thali Classic","quantity":1,"price":395,"category":"veg-meal"},{"name":"Water","quantity":1,"price":20,"category":"drinkables"}],"itemTotal":415,"statedItemCount":null,"finalAmount":346.86}';

  it('parses plain JSON; an unknown category becomes null', () => {
    expect(parseExtraction(json, categories)).toEqual({
      items: [
        { name: 'Thali Classic', quantity: 1, price: 395, category: 'veg-meal' },
        { name: 'Water', quantity: 1, price: 20, category: null },
      ],
      itemTotal: 415,
      statedItemCount: null,
      finalAmount: 346.86,
    });
  });

  it('accepts JSON wrapped in a markdown fence', () => {
    expect(parseExtraction('```json\n' + json + '\n```', categories).itemTotal).toBe(415);
  });

  it('rejects a reply without an items list', () => {
    expect(() => parseExtraction('{"itemTotal":1}', categories)).toThrow(/items/);
  });
});

describe('checkExtraction', () => {
  const base: Extraction = { items: [], itemTotal: null, statedItemCount: null, finalAmount: null };
  const item = (price: number, quantity = 1) => ({ name: 'x', quantity, price, category: null });

  it('is complete when items add up to the item total', () => {
    expect(checkExtraction({ ...base, items: [item(59), item(118, 2)], itemTotal: 177 })).toEqual({ complete: true, issues: [] });
  });

  it('flags a missing item via the item total', () => {
    const r = checkExtraction({ ...base, items: [item(59)], itemTotal: 177 });
    expect(r.complete).toBe(false);
    expect(r.issues[0]).toMatch(/59.*177/);
  });

  it('flags a stated item count that matches neither lines nor units', () => {
    expect(checkExtraction({ ...base, items: [item(1218)], statedItemCount: 2 }).complete).toBe(false);
    expect(checkExtraction({ ...base, items: [item(59), item(118, 2)], statedItemCount: 3 }).complete).toBe(true);
  });

  it('flags no items at all', () => {
    expect(checkExtraction({ ...base, itemTotal: 426 }).complete).toBe(false);
  });
});

describe('createItemExtractor', () => {
  const reply = { items: [{ name: 'Traditional Tiramisu', quantity: 1, price: 358, category: 'eggs' }], itemTotal: 358, statedItemCount: null, finalAmount: 400 };
  const ok = { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify(reply) } }] }) };
  const fail = (status: number, body = 'busy') => ({ ok: false, status, text: async () => body });
  const make = (models: string[], fetchFn: jest.Mock) =>
    createItemExtractor({ apiKey: 'k', models, baseUrl: 'https://x/v1', fetchFn, sleep: async () => {} });
  const modelsCalled = (fetchFn: jest.Mock) => fetchFn.mock.calls.map(([, init]) => JSON.parse(init.body).model);

  it('posts an OpenAI-compatible chat request with categories and known items', async () => {
    const fetchFn = jest.fn().mockResolvedValue(ok);
    const known = [{ id: 1, name: 'Traditional Tiramisu', category: 'desserts' }];

    const result = await make(['m'], fetchFn).extract('in.swiggy.android', ['Item Total\n₹358'], { categories, known });
    expect(result.items[0].category).toBe('desserts'); // known item wins over the model's guess

    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe('https://x/v1/chat/completions');
    expect(init.headers.Authorization).toBe('Bearer k');
    const body = JSON.parse(init.body);
    expect(body.model).toBe('m');
    const system = body.messages[0].content;
    expect(system).toMatch(/~~.*struck/); // capture marks crossed-out prices as ~~₹1035~~
    expect(system).toContain('desserts: Desserts & sweets');
    expect(system).toContain('Traditional Tiramisu → desserts');
    expect(system).toContain('my-pet-food: Pet food'); // categories added in the app are offered too
    expect(body.messages.at(-1).content).toContain('in.swiggy.android');
    expect(body.messages.at(-1).content).toContain('₹358');
  });

  it('sends a bill photo as an image part (Gemini OpenAI-compatible shape)', async () => {
    const fetchFn = jest.fn().mockResolvedValue(ok);
    const result = await make(['m'], fetchFn).extractImage('QUJD', 'image/jpeg', noKnown);
    expect(result.items).toHaveLength(1);
    const body = JSON.parse(fetchFn.mock.calls[0][1].body);
    expect(body.messages[0].content).toContain('photo or screenshot');
    expect(body.messages[1].content).toEqual([
      { type: 'text', text: expect.stringContaining('bill') },
      { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,QUJD' } },
    ]);
  });

  it('retries a busy model before moving on', async () => {
    const fetchFn = jest.fn().mockResolvedValueOnce(fail(503)).mockResolvedValueOnce(fail(503)).mockResolvedValueOnce(ok);
    await expect(make(['a', 'b'], fetchFn).extract('p', ['t'], noKnown)).resolves.toMatchObject({ itemTotal: 358 });
    expect(modelsCalled(fetchFn)).toEqual(['a', 'a', 'a']);
  });

  it('moves to the next model after the retries, and straight away when out of quota', async () => {
    const fetchFn = jest
      .fn()
      .mockResolvedValueOnce(fail(503))
      .mockResolvedValueOnce(fail(503))
      .mockResolvedValueOnce(fail(503))
      .mockResolvedValueOnce(fail(429, 'quota'))
      .mockResolvedValueOnce(ok);
    await expect(make(['a', 'b', 'c'], fetchFn).extract('p', ['t'], noKnown)).resolves.toMatchObject({ itemTotal: 358 });
    expect(modelsCalled(fetchFn)).toEqual(['a', 'a', 'a', 'b', 'c']);
  });

  it('retries network errors too', async () => {
    const fetchFn = jest.fn().mockRejectedValueOnce(new Error('timeout')).mockResolvedValueOnce(ok);
    await expect(make(['a'], fetchFn).extract('p', ['t'], noKnown)).resolves.toMatchObject({ itemTotal: 358 });
  });

  it('throws every model error when all models fail', async () => {
    const fetchFn = jest.fn().mockResolvedValue(fail(503));
    await expect(make(['a', 'b'], fetchFn).extract('p', ['t'], noKnown)).rejects.toThrow(/a: 503 busy.*b: 503 busy/s);
  });

  it('does not retry or fall back on a bad request (same request would fail everywhere)', async () => {
    const fetchFn = jest.fn().mockResolvedValue(fail(400, 'bad'));
    await expect(make(['a', 'b'], fetchFn).extract('p', ['t'], noKnown)).rejects.toThrow(/400 bad/);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });
});
