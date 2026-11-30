import { router, useFocusEffect } from 'expo-router';
import { Fragment, useCallback, useState } from 'react';
import { Alert, Linking, PermissionsAndroid, StyleSheet, Text, View } from 'react-native';
import BankSms from '../../modules/bank-sms';
import { dismissSms, heldSms, listPayments, trustSender, type HeldSms, type StoredPayment } from '../data/payments';
import { spendCategoryName } from '../finance/spendCategories';
import { syncPayments } from '../data/sync';
import { useDb } from '../data/useDb';
import { rupees } from '../summary/money';
import { Avatar, Badge, Button, Card, Empty, List, Row, Screen, SectionLabel, TextLink } from '../ui/components';
import { color, space, type } from '../ui/theme';

const SMS = PermissionsAndroid.PERMISSIONS.RECEIVE_SMS;
const SOURCE: Record<string, string> = { ICICI_CC: 'ICICI card', ICICI_UPI: 'ICICI UPI', SBI_UPI: 'SBI UPI', OTHER: 'Bank', MANUAL: 'Added by you' };

// "instamart" → "Instamart"; an unknown payee as the bank wrote it, "AMAZON PAY" → "Amazon Pay".
const titleCase = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
const payee = (p: StoredPayment) => titleCase(p.merchant ?? p.merchantRaw);
const STATUS = { new: { label: 'To split', tone: 'warn' }, split: { label: 'Split', tone: 'good' }, ignored: { label: 'Only mine', tone: 'neutral' } } as const;
const time = (p: StoredPayment) =>
  p.timeKnown ? ` · ${new Date(p.receivedAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : '';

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

// Payments from bank SMS, SBI statements and added by hand (last 6 months). Tap one to set its category or split it.
const now = () => Date.now(); // for button handlers (keeps render pure)

export default function Payments() {
  const db = useDb();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [payments, setPayments] = useState(() => listPayments(db));
  const [held, setHeld] = useState<HeldSms[]>([]);

  const refresh = useCallback(() => {
    syncPayments(db);
    setPayments(listPayments(db));
    setHeld(heldSms(db, BankSms.getMessages()));
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      PermissionsAndroid.check(SMS).then(setAllowed);
      refresh();
    }, [refresh])
  );

  const trust = (h: HeldSms) => {
    try {
      trustSender(db, h.sender, now());
      refresh();
    } catch (e) {
      Alert.alert((e as Error).message);
    }
  };
  const dismiss = (h: HeldSms) => {
    dismissSms(db, h.id);
    refresh();
  };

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
            Splitter reads only bank debit SMS and keeps them on this phone. If Android
            blocks it: App info → ⋮ → Allow restricted settings, then try again.
          </Text>
          <Button title="Allow" onPress={allow} />
        </Card>
      )}
      {held.length > 0 && (
        <Card style={styles.ask}>
          <Text style={type.heading}>Check {held.length === 1 ? 'this SMS' : 'these SMS'}</Text>
          <Text style={type.small}>
            They read like a payment but don&apos;t come from a verified bank sender. Banks never send alerts from a
            phone number.
          </Text>
          {held.map((h) => (
            <View key={h.id} style={styles.held}>
              <Text style={type.body}>
                {rupees(h.amount)} to {h.merchantRaw}
              </Text>
              <Text style={type.small}>From {h.sender}</Text>
              <View style={styles.links}>
                {h.canTrust && <TextLink title="It's my bank, add it" onPress={() => trust(h)} />}
                <TextLink title="Not a payment" onPress={() => dismiss(h)} />
              </View>
            </View>
          ))}
        </Card>
      )}
      <View style={styles.buttons}>
        <View style={styles.grow}>
          <Button title="Add a payment" variant="secondary" onPress={() => router.push('/add-payment')} />
        </View>
        <View style={styles.grow}>
          <Button title="SBI statement" variant="secondary" onPress={() => router.push('/import-statement')} />
        </View>
      </View>
      {payments.length === 0 && <Empty title="No payments yet" hint="They show up here as soon as a bank debit SMS arrives." />}
      {byDay(payments).map(({ day, payments: onDay }) => (
        <Fragment key={day}>
          <SectionLabel>{day}</SectionLabel>
          <List>
            {onDay.map((p) => (
              <Row
                key={p.id}
                title={payee(p)}
                subtitle={`${p.category ? spendCategoryName(p.category) : 'Pick a category'} · ${SOURCE[p.source]}${time(p)}`}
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
  held: { gap: 2, paddingTop: space.sm },
  links: { flexDirection: 'row', gap: space.lg },
  buttons: { flexDirection: 'row', gap: space.sm },
  grow: { flex: 1 },
  right: { alignItems: 'flex-end', gap: 4 },
  amount: { fontSize: 16, fontWeight: '700', color: color.text, fontVariant: ['tabular-nums'] },
});
