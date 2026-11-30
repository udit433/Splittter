// Save (no id) or edit an item → category correction.
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Text } from 'react-native';
import { CategoryPicker } from '../components/CategoryPicker';
import { listCategories } from '../data/categories';
import { deleteKnownItem, listKnownItems, saveKnownItem } from '../data/knownItems';
import { useDb } from '../data/useDb';
import { Button, Card, Field, Screen, TextLink } from '../ui/components';
import { type } from '../ui/theme';

export default function Item() {
  const db = useDb();
  const id = Number(useLocalSearchParams<{ id?: string }>().id) || undefined;
  const [form, setForm] = useState(() => {
    const i = listKnownItems(db).find((x) => x.id === id);
    return { name: i?.name ?? '', category: i?.category ?? '' };
  });
  // Back from adding a category: show it.
  const [categories, setCategories] = useState(() => listCategories(db));
  useFocusEffect(useCallback(() => setCategories(listCategories(db)), [db]));

  const save = () => {
    try {
      saveKnownItem(db, { id, ...form });
      router.back();
    } catch (e) {
      Alert.alert((e as Error).message);
    }
  };
  const remove = () =>
    Alert.alert(`Remove ${form.name}?`, 'The model will pick its category on its own again.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => (deleteKnownItem(db, id!), router.back()) },
    ]);

  return (
    <Screen>
      <Stack.Screen options={{ title: id ? 'Edit item' : 'Save an item' }} />
      <Card>
        <Field
          label="Item name"
          placeholder="As the app shows it, e.g. Traditional Tiramisu"
          value={form.name}
          onChangeText={(name) => setForm((f) => ({ ...f, name }))}
          autoFocus={!id}
        />
      </Card>
      <Card>
        <Text style={type.heading}>Category</Text>
        <CategoryPicker
          single
          categories={categories}
          selected={form.category ? [form.category] : []}
          onChange={([category]) => setForm((f) => ({ ...f, category }))}
        />
        <TextLink title="+ Add a category" onPress={() => router.push('/category')} />
      </Card>
      <Button title={id ? 'Save' : 'Save item'} onPress={save} />
      {id !== undefined && <Button title="Remove item" variant="danger" onPress={remove} />}
    </Screen>
  );
}

export { ErrorBoundary } from '../ui/ErrorScreen'; // a crash shows a way back, not a black screen
