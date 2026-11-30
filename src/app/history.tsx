// Closed summaries (one per "Settle now"), kept for 6 months.
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { listPeriods } from '../data/payments';
import { useDb } from '../data/useDb';
import { shortDate } from '../summary/formatSummary';
import { rupees } from '../summary/money';
import { Empty, List, Row, Screen } from '../ui/components';

export default function History() {
  const db = useDb();
  const [periods, setPeriods] = useState(() => listPeriods(db));
  useFocusEffect(useCallback(() => setPeriods(listPeriods(db)), [db]));

  return (
    <Screen>
      {periods.length === 0 && <Empty title="No history yet" hint="Each Settle now is kept here for 6 months." />}
      {periods.length > 0 && (
      <List>
        {periods.map((p) => (
          <Row
            key={p.id}
            title={`${shortDate(p.startedAt)} – ${shortDate(p.closedAt)}`}
            subtitle={`Settled ${shortDate(p.closedAt)} · ${rupees(p.total)}`}
            onPress={() => router.push({ pathname: '/period', params: { id: String(p.id) } })}
          />
        ))}
      </List>
      )}
    </Screen>
  );
}

export { ErrorBoundary } from '../ui/ErrorScreen'; // a crash shows a way back, not a black screen
