// Setup: everything configured once, out of the way of the everyday screens.
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import ScreenReader from '../../modules/screen-reader';
import { CaptureCard } from '../components/CaptureCard';
import { listCategories } from '../data/categories';
import { listGroups } from '../data/groups';
import { listKnownItems } from '../data/knownItems';
import { listPeople } from '../data/people';
import { useDb } from '../data/useDb';
import { List, Row, Screen, SectionLabel } from '../ui/components';

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export default function Setup() {
  const db = useDb();
  const read = useCallback(
    () => ({
      capturing: ScreenReader.isServiceEnabled(),
      canSwitch: ScreenReader.canSwitchCapture(),
      usageAccess: ScreenReader.hasUsageAccess(),
      people: listPeople(db).length,
      groups: listGroups(db).length,
      items: listKnownItems(db).length,
      categories: listCategories(db).length,
      screens: ScreenReader.getDumps().length,
    }),
    [db]
  );
  const [s, setS] = useState(read);
  const refresh = useCallback(() => setS(read()), [read]);
  useFocusEffect(refresh);
  useEffect(() => {
    // back from Android settings after allowing something
    const sub = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  const go = (href: Href) => () => router.push(href);

  return (
    <Screen>
      <SectionLabel>Splitting with friends</SectionLabel>
      <List>
        <Row title="People" subtitle={`${plural(s.people, 'person', 'people')} and what they don't have`} onPress={go('/people')} />
        <Row title="Groups" subtitle={plural(s.groups, 'group')} onPress={go('/groups')} />
        <Row title="Saved items" subtitle={`${plural(s.items, 'item')} remembered with their category`} onPress={go('/items')} />
        <Row title="Item categories" subtitle={plural(s.categories, 'category', 'categories')} onPress={go('/categories')} />
      </List>

      <SectionLabel>Capture</SectionLabel>
      <CaptureCard capturing={s.capturing} canSwitch={s.canSwitch} usageAccess={s.usageAccess} />
      <List>
        <Row title="Capture log" subtitle={`${plural(s.screens, 'screen')} kept (8 days)`} onPress={go('/capture-log')} />
      </List>

      <SectionLabel>App</SectionLabel>
      <List>
        <Row title="Settings" subtitle="Gemini key, SBI statement password, alerts, version" onPress={go('/settings')} />
      </List>
    </Screen>
  );
}

export { ErrorBoundary } from '../ui/ErrorScreen'; // a crash shows a way back, not a black screen
