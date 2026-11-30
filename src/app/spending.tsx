// Where my money went (product/spending-view.md): this month so far by default, any of the last 6 months, or all 6.
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { listPayments, myShares, type PaymentSource } from '../data/payments';
import { listSpendCategories } from '../data/spendCategories';
import { useDb } from '../data/useDb';
import { byCategory, filterSpending, lastMonths, monthTotals, mySpending, sortSpending } from '../finance/spending';
import { spendCategoryName } from '../finance/spendCategories';
import { rupees, shortRupees } from '../summary/money';
import { Avatar, Badge, Card, Chip, Chips, Empty, List, Row, Screen, SectionLabel, TextLink } from '../ui/components';
import { SOURCE } from '../ui/paymentLabels';
import { color, radius, space, type } from '../ui/theme';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthName = (ym: string) => MONTHS[Number(ym.slice(5)) - 1];
const dayLabel = (ymd: string) => `${Number(ymd.slice(8))} ${monthName(ymd).slice(0, 3)}`;
const COLUMN_HEIGHT = 96;
const now = () => Date.now(); // read on focus (keeps render pure)

function read(db: ReturnType<typeof useDb>) {
  return { entries: mySpending(listPayments(db), myShares(db)), months: lastMonths(now()), categoryList: listSpendCategories(db) };
}

export default function Spending() {
  const db = useDb();
  const [data, setData] = useState(() => read(db));
  const [month, setMonth] = useState<string | null>(() => data.months.at(-1)!); // null = all 6 months
  const [source, setSource] = useState<PaymentSource | undefined>(undefined);
  const [category, setCategory] = useState<string | undefined>(undefined);
  const [sort, setSort] = useState<'amount' | 'date'>('amount');

  useFocusEffect(useCallback(() => setData(read(db)), [db])); // back from a payment: its category or split may have changed

  const months = data.months;
  const nameOf = (id: string | null) => spendCategoryName(id, data.categoryList);
  const fromAccount = filterSpending(data.entries, { month: null, source });
  const columns = monthTotals(fromAccount, months);
  const inPeriod = filterSpending(fromAccount, { month });
  const total = columns.reduce((t, c) => (month === null || c.month === month ? t + c.total : t), 0);
  const categories = byCategory(inPeriod);
  const shown = sortSpending(category === undefined ? inPeriod : filterSpending(inPeriod, { month: null, category }), sort);
  const notSplit = inPeriod.filter((e) => e.notSplit).length;
  const accounts = [...new Set(data.entries.map((e) => e.source))].sort();
  const tallest = Math.max(...columns.map((c) => c.total), 1);
  const biggest = categories[0]?.total ?? 1;

  const pickMonth = (m: string | null) => {
    setMonth(m);
    setCategory(undefined);
  };
  const pickSource = (s: PaymentSource | undefined) => {
    setSource(s);
    setCategory(undefined);
  };
  const title = month === null ? 'Last 6 months' : month === months.at(-1) ? `${monthName(month)} so far` : monthName(month);

  return (
    <Screen>
      {accounts.length > 1 && (
        <Chips>
          <Chip label="All accounts" selected={source === undefined} onPress={() => pickSource(undefined)} />
          {accounts.map((a) => (
            <Chip key={a} label={SOURCE[a]} selected={source === a} onPress={() => pickSource(source === a ? undefined : a)} />
          ))}
        </Chips>
      )}

      <Card>
        <View style={styles.headline}>
          <Text style={type.label}>{title}</Text>
          <Text style={styles.total}>{rupees(total)}</Text>
          <Text style={type.small}>
            {inPeriod.length} payment{inPeriod.length === 1 ? '' : 's'}
            {notSplit ? ` · ${notSplit} not split yet, counted in full` : ''}
          </Text>
        </View>
        <View style={styles.columns}>
          {columns.map((c) => {
            const on = month === null || c.month === month;
            return (
              <Pressable
                key={c.month}
                onPress={() => pickMonth(c.month)}
                accessibilityRole="button"
                accessibilityLabel={`${monthName(c.month)}: ${rupees(c.total)}`}
                style={styles.column}
              >
                <Text style={[styles.columnValue, c.month === month && styles.strong]}>{shortRupees(c.total)}</Text>
                <View style={styles.columnTrack}>
                  <View style={[styles.columnBar, { height: Math.max(2, (c.total / tallest) * COLUMN_HEIGHT) }, !on && styles.columnOff]} />
                </View>
                <Text style={[styles.columnMonth, c.month === month && styles.strong]}>{monthName(c.month).slice(0, 3)}</Text>
              </Pressable>
            );
          })}
        </View>
        <Chips>
          <Chip label="All 6 months" selected={month === null} onPress={() => pickMonth(month === null ? months.at(-1)! : null)} />
        </Chips>
      </Card>

      {categories.length > 0 && (
        <>
          <SectionLabel>By category</SectionLabel>
          <Card style={styles.bars}>
            {categories.map((c) => (
              <Pressable
                key={c.key}
                onPress={() => setCategory(category === c.key ? undefined : c.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: category === c.key }}
                style={({ pressed }) => [styles.barRow, (pressed || category === c.key) && styles.barRowOn]}
              >
                <View style={styles.barText}>
                  <Text style={[type.body, styles.grow]} numberOfLines={1}>
                    {nameOf(c.category)}
                  </Text>
                  <Text style={type.body}>{rupees(c.total)}</Text>
                  <Text style={[type.small, styles.percent]}>{c.percent}%</Text>
                </View>
                <View style={styles.barTrack}>
                  <View style={[styles.bar, { width: `${Math.max(1, (c.total / biggest) * 100)}%` }]} />
                </View>
              </Pressable>
            ))}
            <Text style={type.small}>Tap a category to see only its payments.</Text>
          </Card>
        </>
      )}

      <SectionLabel>{category === undefined ? 'Payments' : nameOf(categories.find((c) => c.key === category)?.category ?? null)}</SectionLabel>
      <View style={styles.sortRow}>
        <Chips>
          <Chip label="Biggest first" selected={sort === 'amount'} onPress={() => setSort('amount')} />
          <Chip label="Newest first" selected={sort === 'date'} onPress={() => setSort('date')} />
        </Chips>
        {category !== undefined && <TextLink title="Show all" onPress={() => setCategory(undefined)} />}
      </View>
      {shown.length === 0 ? (
        <Empty title="No spending here" hint="Payments show up once a bank SMS arrives or a statement is imported." />
      ) : (
        <List>
          {shown.map((e) => (
            <Row
              key={e.id}
              title={e.payee}
              subtitle={`${nameOf(e.category)} · ${dayLabel(e.date)} · ${SOURCE[e.source]}`}
              left={<Avatar name={e.payee} />}
              right={
                <View style={styles.right}>
                  <Text style={styles.amount}>{rupees(e.amount)}</Text>
                  {e.notSplit ? <Badge label="To split" tone="warn" /> : e.paid !== e.amount ? <Text style={type.small}>of {rupees(e.paid)}</Text> : null}
                </View>
              }
              onPress={() => router.push({ pathname: '/review', params: { id: e.id } })}
            />
          ))}
        </List>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headline: { gap: 2 },
  total: { fontSize: 32, fontWeight: '700', color: color.text, letterSpacing: -0.5 },
  columns: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-end' },
  column: { flex: 1, alignItems: 'center', gap: 4 },
  columnValue: { fontSize: 11, color: color.muted },
  columnTrack: { height: COLUMN_HEIGHT, width: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  columnBar: { width: '70%', maxWidth: 28, backgroundColor: color.primary, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  columnOff: { backgroundColor: '#B7DDD3' },
  columnMonth: { fontSize: 13, color: color.muted },
  strong: { color: color.text, fontWeight: '700' },
  bars: { gap: space.xs },
  barRow: { gap: 6, paddingVertical: space.sm, paddingHorizontal: space.sm, marginHorizontal: -space.sm, borderRadius: radius.md },
  barRowOn: { backgroundColor: color.primarySoft },
  barText: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  grow: { flex: 1 },
  percent: { width: 40, textAlign: 'right' },
  barTrack: { height: 8, borderRadius: 4, backgroundColor: '#EEF0F3', overflow: 'hidden' },
  bar: { height: 8, borderRadius: 4, backgroundColor: color.primary },
  sortRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  right: { alignItems: 'flex-end', gap: 4 },
  amount: { fontSize: 16, fontWeight: '700', color: color.text },
});
