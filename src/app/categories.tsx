// All categories by section. Built-in ones are fixed; ones added here can be edited or removed.
import { router, useFocusEffect } from 'expo-router';
import { Fragment, useCallback, useState } from 'react';
import { listCategories } from '../data/categories';
import { useDb } from '../data/useDb';
import { sections } from '../items/categories';
import { Badge, Button, List, Row, Screen, SectionLabel } from '../ui/components';

export default function Categories() {
  const db = useDb();
  const [categories, setCategories] = useState(() => listCategories(db));
  useFocusEffect(useCallback(() => setCategories(listCategories(db)), [db]));

  return (
    <Screen>
      <Button title="Add a category" onPress={() => router.push('/category')} />
      {sections(categories).map(({ section, categories: inSection }) => (
        <Fragment key={section}>
          <SectionLabel>{section}</SectionLabel>
          <List>
            {inSection.map((c) =>
              c.custom ? (
                <Row
                  key={c.id}
                  title={c.name}
                  right={<Badge label="Added" tone="good" />}
                  onPress={() => router.push({ pathname: '/category', params: { id: c.id } })}
                />
              ) : (
                <Row key={c.id} title={c.name} />
              )
            )}
          </List>
        </Fragment>
      ))}
    </Screen>
  );
}

export { ErrorBoundary } from '../ui/ErrorScreen'; // a crash shows a way back, not a black screen
