// Add (no id) or edit a person: their name and the categories they don't have.
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { CategoryPicker } from '../components/CategoryPicker';
import { listCategories } from '../data/categories';
import { deletePerson, listPeople, savePerson } from '../data/people';
import { useDb } from '../data/useDb';
import { Button, Card, Field, Screen, TextLink } from '../ui/components';
import { space, type } from '../ui/theme';

export default function Person() {
  const db = useDb();
  const id = Number(useLocalSearchParams<{ id?: string }>().id) || undefined;
  const [form, setForm] = useState(() => {
    const p = listPeople(db).find((x) => x.id === id);
    return { name: p?.name ?? '', avoids: p?.avoids ?? [] };
  });
  // Back from adding a category: show it.
  const [categories, setCategories] = useState(() => listCategories(db));
  useFocusEffect(useCallback(() => setCategories(listCategories(db)), [db]));

  const save = () => {
    try {
      savePerson(db, { id, ...form });
      router.back();
    } catch (e) {
      Alert.alert((e as Error).message);
    }
  };
  const remove = () =>
    Alert.alert(`Remove ${form.name}?`, 'They are also taken out of every group.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => (deletePerson(db, id!), router.back()) },
    ]);

  return (
    <Screen>
      <Stack.Screen options={{ title: id ? 'Edit person' : 'Add a person' }} />
      <Card>
        <Field
          label="Name"
          placeholder="e.g. Amit"
          value={form.name}
          onChangeText={(name) => setForm((f) => ({ ...f, name }))}
          autoCapitalize="words"
          autoFocus={!id}
        />
      </Card>
      <Card>
        <View style={styles.gap}>
          <Text style={type.heading}>{"Doesn't have"}</Text>
          <Text style={type.small}>Items in these categories are split among the others.</Text>
        </View>
        <CategoryPicker categories={categories} selected={form.avoids} onChange={(avoids) => setForm((f) => ({ ...f, avoids }))} />
        <TextLink title="+ Add a category" onPress={() => router.push('/category')} />
      </Card>
      <Button title={id ? 'Save' : 'Add person'} onPress={save} />
      {id !== undefined && <Button title="Remove person" variant="danger" onPress={remove} />}
    </Screen>
  );
}

const styles = StyleSheet.create({ gap: { gap: space.xs } });

export { ErrorBoundary } from '../ui/ErrorScreen'; // a crash shows a way back, not a black screen
