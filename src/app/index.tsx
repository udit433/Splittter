// Home: capture status, and the way into everything else.
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ScreenReader from '../../modules/screen-reader';
import { listCategories } from '../data/categories';
import { listGroups } from '../data/groups';
import { listKnownItems } from '../data/knownItems';
import { currentSummary, listPayments, myShares } from '../data/payments';
import { lastMonths, monthTotals, mySpending } from '../finance/spending';
import { shortRupees } from '../summary/money';
import { listPeople } from '../data/people';
import { syncPayments } from '../data/sync';
import { useDb } from '../data/useDb';
import { Badge, Button, Card } from '../ui/components';
import { color, radius, space, type } from '../ui/theme';

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export default function Home() {
  const db = useDb();
  const insets = useSafeAreaInsets();
  const read = useCallback(
    () => ({
      capturing: ScreenReader.isServiceEnabled(),
      canSwitch: ScreenReader.canSwitchCapture(),
      usageAccess: ScreenReader.hasUsageAccess(),
      toSplit: listPayments(db).filter((p) => p.status === 'new').length,
      spentThisMonth: monthTotals(mySpending(listPayments(db), myShares(db)), lastMonths(Date.now(), 1))[0].total,
      groupsToSettle: currentSummary(db).length,
      people: listPeople(db).length,
      groups: listGroups(db).length,
      items: listKnownItems(db).length,
      categories: listCategories(db).length,
      screens: ScreenReader.getDumps().length,
    }),
    [db]
  );
  const [s, setS] = useState(read);
  const refresh = useCallback(() => {
    ScreenReader.startWatcher(); // no-op until set up; harmless if already running
    syncPayments(db); // SMS that arrived while Splitter was in the background
    setS(read());
  }, [db, read]);

  useFocusEffect(refresh); // back from another screen
  useEffect(() => {
    // back from Android settings, or capture switched itself on/off meanwhile
    const sub = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  const tiles: { icon: string; title: string; subtitle: string; href: Href }[] = [
    { icon: '💳', title: 'Payments', subtitle: s.toSplit ? `${s.toSplit} to split` : 'All split', href: '/payments' },
    { icon: '📊', title: 'Spending', subtitle: `${shortRupees(s.spentThisMonth)} this month`, href: '/spending' },
    { icon: '📋', title: 'Summary', subtitle: s.groupsToSettle ? plural(s.groupsToSettle, 'group') + ' to settle' : 'Nothing to settle', href: '/summary' },
    { icon: '👥', title: 'People', subtitle: plural(s.people, 'person', 'people'), href: '/people' },
    { icon: '🏠', title: 'Groups', subtitle: plural(s.groups, 'group'), href: '/groups' },
    { icon: '🏷️', title: 'Saved items', subtitle: plural(s.items, 'item'), href: '/items' },
    { icon: '🗂️', title: 'Categories', subtitle: plural(s.categories, 'category', 'categories'), href: '/categories' },
    { icon: '🧾', title: 'Capture log', subtitle: plural(s.screens, 'screen'), href: '/capture-log' },
    { icon: '⚙️', title: 'Settings', subtitle: 'Gemini key, alerts', href: '/settings' },
  ];
  const rows = Array.from({ length: Math.ceil(tiles.length / 2) }, (_, i) => tiles.slice(i * 2, i * 2 + 2));
  const ready = s.canSwitch && s.usageAccess;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.body, { paddingTop: insets.top + space.lg }]}>
      <View style={styles.header}>
        <Text style={type.title}>Splitter</Text>
        <Text style={type.small}>Split every order by what each person has.</Text>
      </View>

      <Card>
        <View style={styles.cardTop}>
          <Text style={type.heading}>Cart capture</Text>
          <Badge label={s.capturing ? 'On' : 'Off'} tone={s.capturing ? 'good' : 'neutral'} />
        </View>
        {ready ? (
          <Text style={type.small}>
            Switches on by itself only while a food or grocery app is open, and off after each cart and
            whenever you leave the app, so payment apps work.
          </Text>
        ) : (
          <>
            <Text style={type.small}>Set up once so capture switches itself on and off:</Text>
            <Step done={s.canSwitch} title="Switch permission" hint="From the laptop: adb shell pm grant com.splitter.app android.permission.WRITE_SECURE_SETTINGS" />
            <Step done={s.usageAccess} title="Usage access" hint="Lets Splitter see which app is open. Nothing else is read." />
            {!s.usageAccess && <Button title="Allow usage access" onPress={() => ScreenReader.openUsageAccessSettings()} />}
            {!s.capturing && (
              <Button title="Turn on by hand" variant="secondary" onPress={() => ScreenReader.openAccessibilitySettings()} />
            )}
          </>
        )}
      </Card>

      <Text style={[type.label, styles.label]}>Manage</Text>
      {rows.map((row) => (
        <View key={row[0].title} style={styles.tileRow}>
          {row.map((t) => (
            <Pressable
              key={t.title}
              onPress={() => router.navigate(t.href)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.tile, pressed && styles.tilePressed]}
            >
              <View style={styles.icon}>
                <Text style={styles.iconText}>{t.icon}</Text>
              </View>
              <Text style={type.heading}>{t.title}</Text>
              <Text style={type.small}>{t.subtitle}</Text>
            </Pressable>
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

function Step({ done, title, hint }: { done: boolean; title: string; hint: string }) {
  return (
    <View style={styles.step}>
      <Text style={[styles.stepMark, done && styles.stepDone]}>{done ? '✓' : '○'}</Text>
      <View style={styles.stepText}>
        <Text style={type.body}>{title}</Text>
        {!done && <Text selectable style={type.small}>{hint}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg },
  body: { padding: space.lg, gap: space.md, paddingBottom: space.xl * 2 },
  header: { gap: space.xs, marginBottom: space.sm },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  step: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  stepMark: { fontSize: 18, width: 20, textAlign: 'center', color: color.faint },
  stepDone: { color: color.primary, fontWeight: '700' },
  stepText: { flex: 1, gap: 2 },
  label: { marginTop: space.sm, paddingHorizontal: space.xs },
  tileRow: { flexDirection: 'row', gap: space.md },
  tile: {
    flex: 1,
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    padding: space.lg,
    gap: 2,
  },
  tilePressed: { backgroundColor: '#F0F2F4' },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: color.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.sm,
  },
  iconText: { fontSize: 20 },
});

export { ErrorBoundary } from '../ui/ErrorScreen'; // a crash shows a way back, not a black screen
