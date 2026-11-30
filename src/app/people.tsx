import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { listCategories } from '../data/categories';
import { listPeople } from '../data/people';
import { useDb } from '../data/useDb';
import { describeCategories } from '../items/categories';
import { Avatar, Button, List, Row, Screen } from '../ui/components';

export default function People() {
  const db = useDb();
  const read = useCallback(() => ({ people: listPeople(db), categories: listCategories(db) }), [db]);
  const [{ people, categories }, setData] = useState(read);
  useFocusEffect(useCallback(() => setData(read()), [read]));

  return (
    <Screen>
      <Button title="Add a person" onPress={() => router.push('/person')} />
      <List>
        {people.map((p) => (
          <Row
            key={p.id}
            title={p.name}
            subtitle={p.avoids.length ? `Doesn't have ${describeCategories(categories, p.avoids)}` : 'Has everything'}
            left={<Avatar name={p.name} />}
            onPress={() => router.push({ pathname: '/person', params: { id: p.id } })}
          />
        ))}
      </List>
    </Screen>
  );
}

export { ErrorBoundary } from '../ui/ErrorScreen'; // a crash shows a way back, not a black screen
