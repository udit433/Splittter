// Items the model got wrong (or might): saved here, they always get this category and are sent to
// the model as examples.
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { listCategories } from '../data/categories';
import { listKnownItems } from '../data/knownItems';
import { useDb } from '../data/useDb';
import { categoryName } from '../items/categories';
import { Button, Empty, Field, List, Row, Screen } from '../ui/components';
import { type } from '../ui/theme';

export default function Items() {
  const db = useDb();
  const read = useCallback(() => ({ items: listKnownItems(db), categories: listCategories(db) }), [db]);
  const [{ items, categories }, setData] = useState(read);
  useFocusEffect(useCallback(() => setData(read()), [read]));
  const [search, setSearch] = useState('');
  const shown = items.filter((i) => i.name.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <Screen>
      <Button title="Save an item" onPress={() => router.push('/item')} />
      {items.length === 0 ? (
        <Empty
          title="No saved items yet"
          hint="When the model puts an item in the wrong category, save it here with the right one. It's used from the next order on."
        />
      ) : (
        <>
          {items.length > 5 && <Field placeholder="Search items" value={search} onChangeText={setSearch} />}
          <List>
            {shown.map((i) => (
              <Row
                key={i.id}
                title={i.name}
                subtitle={categoryName(categories, i.category)}
                onPress={() => router.push({ pathname: '/item', params: { id: i.id } })}
              />
            ))}
          </List>
          {shown.length === 0 && <Text style={type.small}>No item matches “{search.trim()}”.</Text>}
        </>
      )}
    </Screen>
  );
}

export { ErrorBoundary } from '../ui/ErrorScreen'; // a crash shows a way back, not a black screen
