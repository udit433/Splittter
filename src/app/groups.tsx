import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { listGroups } from '../data/groups';
import { listPeople } from '../data/people';
import { useDb } from '../data/useDb';
import { Avatar, Button, Empty, List, Row, Screen } from '../ui/components';
import { type } from '../ui/theme';

// Copies of the Splitwise groups: same name, same members.
export default function Groups() {
  const db = useDb();
  const read = useCallback(() => ({ groups: listGroups(db), people: listPeople(db) }), [db]);
  const [{ groups, people }, setData] = useState(read);
  useFocusEffect(useCallback(() => setData(read()), [read]));
  const nameOf = (id: number) => people.find((p) => p.id === id)?.name ?? '?';

  return (
    <Screen>
      <Button title="New group" onPress={() => router.push('/group')} />
      {groups.length === 0 ? (
        <Empty title="No groups yet" hint="Make one for each Splitwise group you split orders in." />
      ) : (
        <List>
          {groups.map((g) => (
            <Row
              key={g.id}
              title={g.name}
              subtitle={g.memberIds.map(nameOf).join(', ')}
              left={<Avatar name={g.name} />}
              onPress={() => router.push({ pathname: '/group', params: { id: g.id } })}
            />
          ))}
        </List>
      )}
      <Text style={type.small}>Use the same names as in Splitwise, so the weekly summary is easy to copy across.</Text>
    </Screen>
  );
}

export { ErrorBoundary } from '../ui/ErrorScreen'; // a crash shows a way back, not a black screen
