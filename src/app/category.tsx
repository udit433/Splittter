// Add (no id) or edit a category, in an existing section or a new one.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Text } from 'react-native';
import { deleteCategory, listCategories, saveCategory } from '../data/categories';
import { useDb } from '../data/useDb';
import { sections } from '../items/categories';
import { Button, Card, Chip, Chips, Field, Screen } from '../ui/components';
import { type } from '../ui/theme';

export default function Category() {
  const db = useDb();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [existing] = useState(() => sections(listCategories(db)).map((s) => s.section));
  const [form, setForm] = useState(() => {
    const c = listCategories(db).find((x) => x.id === id);
    return { name: c?.name ?? '', section: c?.section ?? '' };
  });
  const [newSection, setNewSection] = useState(false);

  const save = () => {
    try {
      saveCategory(db, { id, ...form });
      router.back();
    } catch (e) {
      Alert.alert((e as Error).message);
    }
  };
  const remove = () =>
    Alert.alert(
      `Remove ${form.name}?`,
      "It comes off everyone's \"doesn't have\" list, and items saved under it go back to the model.",
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => (deleteCategory(db, id!), router.back()) },
      ]
    );

  return (
    <Screen>
      <Stack.Screen options={{ title: id ? 'Edit category' : 'Add a category' }} />
      <Card>
        <Field
          label="Name"
          placeholder="e.g. Pet food"
          value={form.name}
          onChangeText={(name) => setForm((f) => ({ ...f, name }))}
          autoCapitalize="sentences"
          autoFocus={!id}
        />
      </Card>
      <Card>
        <Text style={type.heading}>Section</Text>
        <Chips>
          {existing.map((section) => (
            <Chip
              key={section}
              label={section}
              selected={!newSection && form.section === section}
              onPress={() => (setNewSection(false), setForm((f) => ({ ...f, section })))}
            />
          ))}
          <Chip label="New section" selected={newSection} onPress={() => (setNewSection(true), setForm((f) => ({ ...f, section: '' })))} />
        </Chips>
        {newSection && (
          <Field
            placeholder="Section name, e.g. Pets"
            value={form.section}
            onChangeText={(section) => setForm((f) => ({ ...f, section }))}
            autoCapitalize="sentences"
            autoFocus
          />
        )}
      </Card>
      <Text style={type.small}>The model is told about added categories too, from the next order on.</Text>
      <Button title={id ? 'Save' : 'Add category'} onPress={save} />
      {id !== undefined && <Button title="Remove category" variant="danger" onPress={remove} />}
    </Screen>
  );
}

export { ErrorBoundary } from '../ui/ErrorScreen'; // a crash shows a way back, not a black screen
