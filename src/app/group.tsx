// Add (no id) or edit a group: its Splitwise name and who is in it.
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Text } from 'react-native';
import { deleteGroup, listGroups, saveGroup } from '../data/groups';
import { listPeople } from '../data/people';
import { useDb } from '../data/useDb';
import { Button, Card, Chip, Chips, Field, Screen, TextLink } from '../ui/components';
import { type } from '../ui/theme';

export default function Group() {
  const db = useDb();
  const id = Number(useLocalSearchParams<{ id?: string }>().id) || undefined;
  const [form, setForm] = useState(() => {
    const g = listGroups(db).find((x) => x.id === id);
    return { name: g?.name ?? '', memberIds: g?.memberIds ?? [] };
  });
  // Back from adding someone: show them.
  const [people, setPeople] = useState(() => listPeople(db));
  useFocusEffect(useCallback(() => setPeople(listPeople(db)), [db]));

  const toggle = (pid: number) =>
    setForm((f) => ({ ...f, memberIds: f.memberIds.includes(pid) ? f.memberIds.filter((x) => x !== pid) : [...f.memberIds, pid] }));
  const everyone = people.length > 0 && people.every((p) => form.memberIds.includes(p.id));

  const save = () => {
    try {
      saveGroup(db, { id, ...form });
      router.back();
    } catch (e) {
      Alert.alert((e as Error).message);
    }
  };
  const remove = () =>
    Alert.alert(`Delete ${form.name}?`, 'The people stay.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => (deleteGroup(db, id!), router.back()) },
    ]);

  return (
    <Screen>
      <Stack.Screen options={{ title: id ? 'Edit group' : 'New group' }} />
      <Card>
        <Field
          label="Name"
          placeholder="Same as in Splitwise"
          value={form.name}
          onChangeText={(name) => setForm((f) => ({ ...f, name }))}
          autoFocus={!id}
        />
      </Card>
      <Card>
        <Text style={type.heading}>Members</Text>
        <Chips>
          <Chip
            label="Everyone"
            selected={everyone}
            onPress={() => setForm((f) => ({ ...f, memberIds: everyone ? [] : people.map((p) => p.id) }))}
          />
          {people.map((p) => (
            <Chip key={p.id} label={p.name} selected={form.memberIds.includes(p.id)} onPress={() => toggle(p.id)} />
          ))}
        </Chips>
        <TextLink title="+ Add someone new" onPress={() => router.push('/person')} />
      </Card>
      <Button title={id ? 'Save' : 'Create group'} onPress={save} />
      {id !== undefined && <Button title="Delete group" variant="danger" onPress={remove} />}
    </Screen>
  );
}

export { ErrorBoundary } from '../ui/ErrorScreen'; // a crash shows a way back, not a black screen
