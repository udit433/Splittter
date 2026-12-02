// Review one payment: its items (captured cart or bill photo), who's in, and each person's share.
import * as ImagePicker from 'expo-image-picker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';
import ScreenReader from '../../modules/screen-reader';
import { Checkbox } from '../components/Checkbox';
import { SplitInputs } from '../components/SplitInputs';
import { listCategories } from '../data/categories';
import { listGroups } from '../data/groups';
import { listKnownItems, saveKnownItem } from '../data/knownItems';
import { getPayment, getSplit, ignorePayment, saveDraft, saveSplit, setPayeeName, setPaymentCategory, type Draft } from '../data/payments';
import { addSpendCategory, listSpendCategories } from '../data/spendCategories';
import { listPeople } from '../data/people';
import { syncPayments } from '../data/sync';
import { useDb } from '../data/useDb';
import { checkExtraction, type ExtractedItem } from '../extract/extractItems';
import { makeExtractor } from '../extract/gemini';
import { spendCategoryName } from '../finance/spendCategories';
import { categoryName, sections } from '../items/categories';
import { amountIssue } from '../match/findCart';
import { needsCartRead, readCart } from '../match/readCart';
import { manualSplit, type SplitMethod } from '../split/manualSplit';
import { splitBill } from '../split/splitBill';
import { shortDate } from '../summary/formatSummary';
import { rupees } from '../summary/money';
import { Badge, Button, Card, Chip, Chips, Field, List, Row, Screen, SectionLabel, TextLink } from '../ui/components';
import { payeeLabel } from '../ui/paymentLabels';
import { color, font, space, type } from '../ui/theme';

const NO_KEY = 'Add your free Gemini key in Settings to read items.';

const now = () => Date.now(); // for button handlers (keeps render pure)

export default function Review() {
  const db = useDb();
  const id = useLocalSearchParams<{ id: string }>().id;
  // Opened from the notification: the SMS may not be imported yet.
  const [payment] = useState(() => (syncPayments(db), getPayment(db, id)));
  const [saved] = useState(() => getSplit(db, id));
  const people = useMemo(() => listPeople(db), [db]);
  const groups = useMemo(() => listGroups(db), [db]);
  const [cats] = useState(() => listCategories(db));

  const [items, setItems] = useState<ExtractedItem[]>(saved?.items ?? payment?.draft?.items ?? []);
  const [issues, setIssues] = useState<string[]>(saved ? [] : (payment?.draft?.issues ?? []));
  const [busy, setBusy] = useState<string | null>(null);
  const [spend, setSpend] = useState<string | null>(payment?.category ?? null);
  const [spendOpen, setSpendOpen] = useState(!payment?.category);
  const [spendCats, setSpendCats] = useState(() => listSpendCategories(db));
  const [newCat, setNewCat] = useState<string | null>(null); // typing a new category's name
  const [shownPayee, setShownPayee] = useState(() => (payment ? payeeLabel(payment) : ''));
  const [renaming, setRenaming] = useState<string | null>(null); // typing a new payee name
  const [editing, setEditing] = useState<number | null>(null);
  const [groupName, setGroupName] = useState<string | null>(saved ? saved.groupName : (groups[0]?.name ?? null));
  const [selected, setSelected] = useState<number[]>(() =>
    saved?.method
      ? Object.keys(saved.method.values).map(Number) // everyone it was split between, even at 0
      : saved
        ? saved.shares.flatMap((s) => (s.personId === null ? [] : [s.personId]))
        : (groups[0]?.memberIds ?? [])
  );
  // 'auto' = by items (or equally without items); else split by hand, with what was typed per person.
  const [method, setMethod] = useState<'auto' | SplitMethod>(saved?.method?.kind ?? 'auto');
  const [typed, setTyped] = useState<Record<number, string>>(saved?.method?.values ?? {});

  const keep = (d: Draft) => {
    saveDraft(db, id, d);
    setItems(d.items);
    setIssues(d.issues);
  };

  const run = async (label: string, job: (ex: NonNullable<Awaited<ReturnType<typeof makeExtractor>>>) => Promise<void>) => {
    const ex = await makeExtractor();
    if (!ex) return setIssues([NO_KEY]);
    setBusy(label);
    try {
      await job(ex);
    } catch (e) {
      setIssues([(e as Error).message]);
    } finally {
      setBusy(null);
    }
  };
  const opts = () => ({ categories: cats, known: listKnownItems(db) });

  const readFromCart = () =>
    run('Reading the cart…', async (ex) => {
      if (!payment) return;
      keep(await readCart(payment, ScreenReader.getDumps(), (pkg, snaps) => ex.extract(pkg, snaps, opts())));
    });

  const readPhoto = async (camera: boolean) => {
    if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return;
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], base64: true, quality: 0.6 };
    const picked = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    const asset = picked.canceled ? null : picked.assets[0];
    if (!asset?.base64 || !payment) return;
    await run('Reading the bill…', async (ex) => {
      const e = await ex.extractImage(asset.base64!, asset.mimeType ?? 'image/jpeg', opts());
      const mismatch = amountIssue(e.finalAmount, payment.amount);
      keep({ items: e.items, issues: [...(mismatch ? [mismatch] : []), ...checkExtraction(e).issues], from: 'photo' });
    });
  };

  // On open: read the captured cart if not read yet, or if none was found last time (the result is kept on the payment).
  useEffect(() => {
    // State changes only after awaiting the key and the LLM, never synchronously here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (payment && !saved && needsCartRead(payment.draft)) readFromCart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const chosen = useMemo(() => people.filter((p) => selected.includes(p.id)), [people, selected]);
  const valueOf = useCallback((pid: number) => typed[pid] ?? (method === 'shares' ? '1' : ''), [typed, method]);
  const split = useMemo(() => {
    if (!payment || !chosen.length) return null;
    if (method === 'auto') return { ...splitBill(items, payment.amount, chosen), issue: null };
    const r = manualSplit(method, payment.amount, chosen.map((p) => ({ personId: p.id, value: valueOf(p.id) })));
    return { shares: r.shares, nobodyCanHave: [], issue: r.issue };
  }, [items, chosen, payment, method, valueOf]);

  if (!payment) {
    return (
      <Screen>
        <Card>
          <Text style={type.heading}>Payment not found</Text>
          <Text style={type.small}>This SMS couldn&apos;t be read as a payment, or it is older than 6 months.</Text>
        </Card>
      </Screen>
    );
  }

  const done = () => (router.canGoBack() ? router.back() : router.replace('/payments'));
  const save = () => {
    if (!split || split.issue) return;
    try {
      const shares = split.shares
        .filter((s) => s.amount !== 0)
        .map((s) => ({ personId: s.personId, name: people.find((p) => p.id === s.personId)!.name, amount: s.amount }));
      const how = method === 'auto' ? null : { kind: method, values: Object.fromEntries(chosen.map((p) => [p.id, valueOf(p.id)])) };
      saveSplit(db, { paymentId: id, groupName, items, shares, method: how }, Date.now());
      done();
    } catch (e) {
      Alert.alert((e as Error).message);
    }
  };
  const ignore = () => {
    ignorePayment(db, id);
    done();
  };
  const setCategory = (i: number, category: string) => {
    setItems((list) => list.map((x, j) => (j === i ? { ...x, category } : x)));
    saveKnownItem(db, { name: items[i].name, category }); // next time the model gets it right
    setEditing(null);
  };
  const removeItem = (i: number) => {
    setItems((list) => list.filter((_, j) => j !== i));
    setEditing(null);
  };
  // Saved for this payee too: their other payments follow, and future ones are set on their own.
  const pickSpend = (category: string) => {
    setPaymentCategory(db, id, category, now());
    setSpend(category);
    setSpendOpen(false);
  };
  const addCategory = () => {
    try {
      const added = addSpendCategory(db, newCat ?? '', now());
      setSpendCats(listSpendCategories(db));
      setNewCat(null);
      pickSpend(added);
    } catch (e) {
      Alert.alert((e as Error).message);
    }
  };
  // For every payment from this payee (same UPI id, or same bank name); empty = back to the bank's name.
  const saveName = () => {
    setPayeeName(db, id, renaming ?? '', now());
    setShownPayee(payeeLabel(getPayment(db, id)!));
    setRenaming(null);
  };
  const toggle = (pid: number) => setSelected((s) => (s.includes(pid) ? s.filter((x) => x !== pid) : [...s, pid]));
  const pickMethod = (m: 'auto' | SplitMethod) => {
    if (m === method) return;
    setMethod(m);
    setTyped({}); // numbers typed for another method mean something else
  };
  const pickGroup = (name: string | null) => {
    setGroupName(name);
    const g = groups.find((x) => x.name === name);
    if (g) setSelected(g.memberIds);
  };

  const bankName = payment.vpa ? `${payment.merchantRaw} (${payment.vpa})` : payment.merchantRaw;
  const when = payment.timeKnown
    ? `${shortDate(payment.receivedAt)}, ${new Date(payment.receivedAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`
    : `${shortDate(payment.receivedAt)} (from the statement)`;
  const locked = saved?.settled ?? false;

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Payment' }} />
      <Card>
        <View style={styles.top}>
          <Text style={[type.heading, styles.grow]}>{shownPayee}</Text>
          <Badge
            label={locked ? 'Settled' : payment.status === 'split' ? 'Split' : payment.status === 'ignored' ? 'Only mine' : 'To split'}
            tone={payment.status === 'split' ? 'good' : payment.status === 'ignored' ? 'neutral' : 'warn'}
          />
        </View>
        <Text style={styles.amount}>{rupees(payment.amount)}</Text>
        <Text style={type.small}>{when}</Text>
        {renaming === null ? (
          <TextLink title="Rename payee" onPress={() => setRenaming(payment.payeeName ?? shownPayee)} />
        ) : (
          <>
            <Field label="Payee name" value={renaming} onChangeText={setRenaming} autoFocus />
            <Text style={type.small}>
              Used for every payment to {bankName}. Leave it empty to go back to the bank&apos;s name.
            </Text>
            <View style={styles.buttons}>
              <View style={styles.grow}>
                <Button title="Save name" onPress={saveName} />
              </View>
              <View style={styles.grow}>
                <Button title="Cancel" variant="secondary" onPress={() => setRenaming(null)} />
              </View>
            </View>
          </>
        )}
      </Card>

      <SectionLabel>Category</SectionLabel>
      <List>
        <Row
          title={spend ? spendCategoryName(spend, spendCats) : 'Pick a category'}
          subtitle={spendOpen ? 'Remembered for this payee' : undefined}
          right={<Text style={styles.price}>{spendOpen ? '▴' : '▾'}</Text>}
          onPress={() => setSpendOpen(!spendOpen)}
        />
      </List>
      {spendOpen && (
        <Card>
          <Chips>
            {spendCats.map((c) => (
              <Chip key={c.id} label={c.name} selected={spend === c.id} onPress={() => pickSpend(c.id)} />
            ))}
            {newCat === null && <Chip label="+ New category" selected={false} onPress={() => setNewCat('')} />}
          </Chips>
          {newCat !== null && (
            <>
              <Field label="New category" value={newCat} onChangeText={setNewCat} placeholder="e.g. Gym" autoFocus />
              <View style={styles.buttons}>
                <View style={styles.grow}>
                  <Button title="Add and pick" onPress={addCategory} disabled={!newCat.trim()} />
                </View>
                <View style={styles.grow}>
                  <Button title="Cancel" variant="secondary" onPress={() => setNewCat(null)} />
                </View>
              </View>
            </>
          )}
        </Card>
      )}

      <SectionLabel>Items</SectionLabel>
      {busy ? (
        <Card style={styles.row}>
          <ActivityIndicator color={color.primary} />
          <Text style={type.small}>{busy}</Text>
        </Card>
      ) : (
        <>
          {issues.length > 0 && (
            <Card style={styles.warn}>
              {issues.map((x) => (
                <Text key={x} style={type.small}>
                  {x}
                </Text>
              ))}
              {issues.includes(NO_KEY) && <TextLink title="Open Settings" onPress={() => router.push('/settings')} />}
            </Card>
          )}
          {items.length > 0 ? (
            <List>
              {items.map((it, i) => (
                <Row
                  key={`${it.name}-${i}`}
                  title={it.quantity > 1 ? `${it.name} ×${it.quantity}` : it.name}
                  subtitle={categoryName(cats, it.category)}
                  right={<Text style={styles.price}>{rupees(it.price)}</Text>}
                  onPress={locked ? undefined : () => setEditing(editing === i ? null : i)}
                />
              ))}
            </List>
          ) : (
            <Card>
              <Text style={type.small}>No items: the total is split equally among the people below.</Text>
            </Card>
          )}
          {editing !== null && items[editing] && (
            <Card>
              <Text style={type.heading}>{items[editing].name}</Text>
              <Text style={type.small}>Pick what it is. It&apos;s remembered for next time.</Text>
              {sections(cats).map(({ section, categories }) => (
                <View key={section} style={styles.section}>
                  <Text style={type.label}>{section}</Text>
                  <Chips>
                    {categories.map((c) => (
                      <Chip key={c.id} label={c.name} selected={items[editing].category === c.id} onPress={() => setCategory(editing, c.id)} />
                    ))}
                  </Chips>
                </View>
              ))}
              <TextLink title="Remove this item" onPress={() => removeItem(editing)} />
            </Card>
          )}
          {!locked && (
            <Card>
              <Text style={type.small}>Wrong or missing items?</Text>
              <View style={styles.buttons}>
                <View style={styles.grow}>
                  <Button title="Bill photo" variant="secondary" onPress={() => readPhoto(false)} />
                </View>
                <View style={styles.grow}>
                  <Button title="Camera" variant="secondary" onPress={() => readPhoto(true)} />
                </View>
              </View>
              {payment.merchant && <TextLink title="Read the captured cart again" onPress={readFromCart} />}
              {items.length > 0 && <TextLink title="Skip items, split the total equally" onPress={() => keep({ items: [], issues: [], from: 'none' })} />}
            </Card>
          )}
        </>
      )}

      <SectionLabel>Who&apos;s in</SectionLabel>
      <Card>
        <Chips>
          {groups.map((g) => (
            <Chip key={g.id} label={g.name} selected={groupName === g.name} onPress={() => !locked && pickGroup(g.name)} />
          ))}
          <Chip label="No group" selected={groupName === null} onPress={() => !locked && pickGroup(null)} />
        </Chips>
        {people.map((p) => (
          <Checkbox key={p.id} label={p.name} checked={selected.includes(p.id)} onToggle={() => !locked && toggle(p.id)} />
        ))}
      </Card>

      <SectionLabel>Shares</SectionLabel>
      <Chips>
        {(
          [
            ['auto', items.length ? 'By items' : 'Equally'],
            ['amounts', 'Amounts'],
            ['percent', 'Percent'],
            ['shares', 'Shares'],
          ] as const
        ).map(([m, label]) => (
          <Chip key={m} label={label} selected={method === m} onPress={() => !locked && pickMethod(m)} />
        ))}
      </Chips>
      {split && method !== 'auto' ? (
        <Card>
          <Text style={type.small}>
            {method === 'amounts'
              ? 'Type what each person spent.'
              : method === 'percent'
                ? "Type each person's percentage."
                : 'Type a ratio, e.g. 2 and 1 for twice as much.'}
          </Text>
          <SplitInputs
            method={method}
            people={chosen}
            valueOf={valueOf}
            amountOf={(pid) => split.shares.find((s) => s.personId === pid)?.amount ?? 0}
            onChange={(pid, v) => setTyped((t) => ({ ...t, [pid]: v }))}
            editable={!locked}
          />
          <Text style={[type.small, split.issue ? styles.issue : styles.ok]}>
            {split.issue ?? `Adds up to ${rupees(payment.amount)} ✓`}
          </Text>
        </Card>
      ) : split ? (
        <List>
          {split.shares.map((s) => {
            const name = people.find((p) => p.id === s.personId)!.name;
            return <Row key={s.personId} title={name} right={<Text style={styles.price}>{rupees(s.amount)}</Text>} />;
          })}
        </List>
      ) : (
        <Card>
          <Text style={type.small}>Tick at least one person.</Text>
        </Card>
      )}
      {split && split.nobodyCanHave.length > 0 && (
        <Card style={styles.warn}>
          <Text style={type.small}>
            Nobody ticked has {split.nobodyCanHave.map((x) => x.name).join(', ')}, so it&apos;s shared by everyone.
          </Text>
        </Card>
      )}

      {locked ? (
        <Card>
          <Text style={type.small}>Settled. It&apos;s in History.</Text>
        </Card>
      ) : (
        <>
          <Button title={payment.status === 'split' ? 'Save changes' : 'Save split'} onPress={save} disabled={!split || split.issue !== null || busy !== null} />
          {payment.status !== 'split' && <Button title="Only mine, not shared" variant="secondary" onPress={ignore} />}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  amount: { fontSize: 34, fontFamily: font.black, letterSpacing: -1, color: color.text, fontVariant: ['tabular-nums'] },
  price: { fontSize: 15, fontFamily: font.bold, color: color.text, fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  warn: { backgroundColor: color.warnSoft, borderColor: color.border },
  section: { gap: space.xs },
  buttons: { flexDirection: 'row', gap: space.sm },
  grow: { flex: 1 },
  issue: { color: color.warn, fontFamily: font.bold },
  ok: { color: color.good, fontFamily: font.bold },
});

export { ErrorBoundary } from '../ui/ErrorScreen'; // a crash shows a way back, not a black screen
