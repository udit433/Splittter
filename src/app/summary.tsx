// The current summary: saved splits since the last "Settle now", per group, ready for Splitwise.
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Text } from 'react-native';
import { GroupSummaryCard } from '../components/GroupSummaryCard';
import { currentSummary, listPayments, settleNow } from '../data/payments';
import { useDb } from '../data/useDb';
import { Button, Card, Empty, Screen, TextLink } from '../ui/components';
import { type } from '../ui/theme';

export default function Summary() {
  const db = useDb();
  const read = useCallback(
    () => ({ groups: currentSummary(db), waiting: listPayments(db).filter((p) => p.status === 'new').length }),
    [db]
  );
  const [s, setS] = useState(read);
  useFocusEffect(useCallback(() => setS(read()), [read]));

  const settle = () =>
    Alert.alert('Settle now?', 'Copy the totals into Splitwise first. This summary moves to History and a new one starts.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Settle',
        onPress: () => {
          settleNow(db, Date.now());
          setS(read());
        },
      },
    ]);

  return (
    <Screen>
      {s.waiting > 0 && (
        <Card>
          <Text style={type.small}>
            {s.waiting} payment{s.waiting === 1 ? '' : 's'} still to split.
          </Text>
          <TextLink title="Open Payments" onPress={() => router.push('/payments')} />
        </Card>
      )}
      {s.groups.length === 0 ? (
        <Empty title="Nothing to settle" hint="Saved splits add up here until you press Settle now." />
      ) : (
        <>
          {s.groups.map((g) => (
            <GroupSummaryCard key={g.groupName} summary={g} />
          ))}
          <Button title="Settle now" onPress={settle} />
        </>
      )}
      <TextLink title="History" onPress={() => router.push('/history')} />
    </Screen>
  );
}

export { ErrorBoundary } from '../ui/ErrorScreen'; // a crash shows a way back, not a black screen
