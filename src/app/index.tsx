// Home: the Money chapter's front page. Only the main thing (this month's spend), the one thing waiting for
// you, and the index of the three parts; everything configured once is in Setup (product/design-system.md).
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ScreenReader from '../../modules/screen-reader';
import { currentSummary, listPayments, myShares } from '../data/payments';
import { syncPayments } from '../data/sync';
import { useDb } from '../data/useDb';
import { mySpending, thisMonth } from '../finance/spending';
import { rupees } from '../summary/money';
import { brand } from '../ui/brand';
import { ActionBlock } from '../ui/components';
import { monthName } from '../ui/paymentLabels';
import { color, font, space, stroke, type } from '../ui/theme';

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export default function Home() {
  const db = useDb();
  const insets = useSafeAreaInsets();
  const read = useCallback(() => {
    const payments = listPayments(db);
    const now = Date.now();
    return {
      captureReady: ScreenReader.canSwitchCapture() && ScreenReader.hasUsageAccess(),
      toSplit: payments.filter((p) => p.status === 'new').length,
      month: thisMonth(mySpending(payments, myShares(db)), now),
      groupsToSettle: currentSummary(db).length,
      today: new Date(now).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }),
    };
  }, [db]);
  const [s, setS] = useState(read);
  const refresh = useCallback(() => {
    ScreenReader.startWatcher(); // no-op until set up; harmless if already running
    syncPayments(db); // SMS that arrived while the app was in the background
    setS(read());
  }, [db, read]);

  useFocusEffect(refresh); // back from another screen
  useEffect(() => {
    // back from Android settings, or capture switched itself on/off meanwhile
    const sub = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  const { spend, ledger, split } = brand.parts;
  const index: { no: string; name: string; about: string; status: string; href: Href }[] = [
    { ...spend, status: `${plural(s.month.count, 'payment')} this month`, href: '/spending' },
    { ...ledger, status: s.toSplit ? `${s.toSplit} to split` : 'All sorted', href: '/payments' },
    { ...split, status: s.groupsToSettle ? `${plural(s.groupsToSettle, 'group')} to settle` : 'Nothing to settle', href: '/summary' },
  ];

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.body, { paddingTop: insets.top + space.lg }]}>
      <View style={styles.masthead}>
        <Text style={styles.wordmark}>{brand.app.toUpperCase()}</Text>
        <Text style={type.label}>{s.today}</Text>
      </View>
      <Text style={type.title}>{brand.chapter}</Text>

      <View style={styles.headline}>
        <Text style={type.label}>{monthName(s.month.month)} so far</Text>
        <Text style={type.display} numberOfLines={1} adjustsFontSizeToFit>
          {rupees(s.month.total)}
        </Text>
        <Text style={type.small}>Your spend: only your share of splits; investments and own transfers left out.</Text>
      </View>

      {s.toSplit > 0 && (
        <ActionBlock
          title={`${plural(s.toSplit, 'payment')} to split`}
          hint="Pick who's in, or mark them as only yours."
          onPress={() => router.navigate('/payments')}
        />
      )}
      {!s.captureReady && (
        <ActionBlock tone="plain" title="Set up cart capture" hint="Needed once, so orders split themselves." onPress={() => router.navigate('/setup')} />
      )}

      <View style={styles.index}>
        {index.map((p) => (
          <Pressable
            key={p.no}
            onPress={() => router.navigate(p.href)}
            accessibilityRole="button"
            accessibilityLabel={`${p.name}: ${p.status}`}
            style={({ pressed }) => [styles.entry, pressed && styles.entryPressed]}
          >
            <Text style={styles.no}>{p.no}</Text>
            <View style={styles.entryText}>
              <Text style={styles.entryName}>{p.name}</Text>
              <Text style={type.small}>{p.about}</Text>
              <Text style={styles.status}>{p.status}</Text>
            </View>
            <Text style={styles.arrow}>→</Text>
          </Pressable>
        ))}
      </View>

      <Pressable onPress={() => router.navigate('/setup')} accessibilityRole="button" hitSlop={8} style={styles.setup}>
        <Text style={type.label}>Setup</Text>
        <Text style={type.small}>People, groups, items, capture, settings →</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg },
  body: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl * 2 },
  masthead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    borderBottomWidth: 4,
    borderBottomColor: color.border,
    paddingBottom: space.sm,
  },
  wordmark: { fontFamily: font.black, fontSize: 15, letterSpacing: 3, color: color.accent },
  headline: { gap: space.xs },
  index: { borderTopWidth: stroke.block, borderTopColor: color.border, marginTop: space.sm },
  entry: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.md,
    paddingVertical: space.lg,
    borderBottomWidth: stroke.block,
    borderBottomColor: color.border,
  },
  entryPressed: { backgroundColor: color.warnSoft },
  no: { fontFamily: font.monoMedium, fontSize: 13, color: color.accent, paddingTop: 8, width: 24 },
  entryText: { flex: 1, gap: 2 },
  entryName: { fontFamily: font.black, fontSize: 32, lineHeight: 36, letterSpacing: -1.2, color: color.text },
  status: { fontFamily: font.monoMedium, fontSize: 12, letterSpacing: 0.4, color: color.text, marginTop: 4 },
  arrow: { fontFamily: font.bold, fontSize: 26, color: color.text, paddingTop: 2 },
  setup: { gap: 2, paddingTop: space.sm },
});

export { ErrorBoundary } from '../ui/ErrorScreen'; // a crash shows a way back, not a black screen
