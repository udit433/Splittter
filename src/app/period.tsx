// One closed summary from History.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { GroupSummaryCard } from '../components/GroupSummaryCard';
import { periodSummary } from '../data/payments';
import { useDb } from '../data/useDb';
import { Empty, Screen } from '../ui/components';

export default function Period() {
  const db = useDb();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const [groups] = useState(() => periodSummary(db, id));
  return (
    <Screen>
      {groups.length === 0 && <Empty title="Nothing here" hint="Its payments are older than 6 months." />}
      {groups.map((g) => (
        <GroupSummaryCard key={g.groupName} summary={g} />
      ))}
    </Screen>
  );
}

export { ErrorBoundary } from '../ui/ErrorScreen'; // a crash shows a way back, not a black screen
