import { router, useFocusEffect } from 'expo-router';
import { Fragment, useCallback, useState } from 'react';
import { Linking, PermissionsAndroid, StyleSheet, Text, View } from 'react-native';
import { listPayments, type StoredPayment } from '../data/payments';
import { syncPayments } from '../data/sync';
import { useDb } from '../data/useDb';
import { rupees } from '../summary/money';
import { Avatar, Badge, Button, Card, Empty, List, Row, Screen, SectionLabel } from '../ui/components';
import { color, type } from '../ui/theme';

const SMS = PermissionsAndroid.PERMISSIONS.RECEIVE_SMS;
const SOURCE: Record<string, string> = { ICICI_CC: 'ICICI card', ICICI_UPI: 'ICICI UPI', SBI_UPI: 'SBI UPI', MANUAL: 'Added by you' };

// "instamart" → "Instamart"; an unknown payee as the bank wrote it, "AMAZON PAY" → "Amazon Pay".
const titleCase = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
const payee = (p: StoredPayment) => titleCase(p.merchant ?? p.merchantRaw);
const STATUS = { new: { label: 'To split', tone: 'warn' }, split: { label: 'Split', tone: 'good' }, ignored: { label: 'Ignored', tone: 'neutral' } } as const;

function dayLabel(ms: number) {
  const day = new Date(ms).toDateString();
  if (day === new Date().toDateString()) return 'Today';
  if (day === new Date(Date.now() - 86_400_000).toDateString()) return 'Yesterday';
  return new Date(ms).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

/** Newest first, grouped by day. */
function byDay(payments: StoredPayment[]) {
  const days: { day: string; payments: StoredPayment[] }[] = [];
  for (const p of payments) {
    const day = dayLabel(p.receivedAt);
    if (days.at(-1)?.day !== day) days.push({ day, payments: [] });
    days.at(-1)!.payments.push(p);
  }
  return days;
}

// Payments read from bank SMS (last 6 months). Tap one to split it.
export default function Payments() {
  const db = useDb();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [payments, setPayments] = useState(() => listPayments(db));

  useFocusEffect(
    useCallback(() => {
      PermissionsAndroid.check(SMS).then(setAllowed);
      syncPayments(db);
      setPayments(listPayments(db));
    }, [db])
  );

  const allow = async () => {
    const result = await PermissionsAndroid.request(SMS);
    setAllowed(result === PermissionsAndroid.RESULTS.GRANTED);
    // Sideloaded apps can be blocked from asking; then it's App info → ⋮ → Allow restricted settings.
    if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) Linking.openSettings();
  };

  return (
    <Screen>
      {allowed === false && (
        <Card style={styles.ask}>
          <Text style={type.heading}>Allow bank SMS</Text>
          <Text style={type.small}>
            Splitter reads only debit SMS (&quot;debited&quot; or &quot;spent&quot;) and keeps them on this phone. If Android
            blocks it: App info → ⋮ → Allow restricted settings, then try again.
          </Text>
          <Button title="Allow" onPress={allow} />
        </Card>
      )}
      <Button title="Add a payment (no SMS came)" variant="secondary" onPress={() => router.push('/add-payment')} />
      {payments.length === 0 && <Empty title="No payments yet" hint="They show up here as soon as a bank debit SMS arrives." />}
      {byDay(payments).map(({ day, payments: onDay }) => (
        <Fragment key={day}>
          <SectionLabel>{day}</SectionLabel>
          <List>
            {onDay.map((p) => (
              <Row
                key={p.id}
                title={payee(p)}
                subtitle={`${SOURCE[p.source]} · ${new Date(p.receivedAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`}
                left={<Avatar name={payee(p)} />}
                right={
                  <View style={styles.right}>
                    <Text style={styles.amount}>{rupees(p.amount)}</Text>
                    <Badge label={STATUS[p.status].label} tone={STATUS[p.status].tone} />
                  </View>
                }
                onPress={() => router.push({ pathname: '/review', params: { id: p.id } })}
              />
            ))}
          </List>
        </Fragment>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  ask: { backgroundColor: color.warnSoft, borderColor: '#F4DDB0' },
  right: { alignItems: 'flex-end', gap: 4 },
  amount: { fontSize: 16, fontWeight: '700', color: color.text, fontVariant: ['tabular-nums'] },
});
