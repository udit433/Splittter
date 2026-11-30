// What capture saved from each app (Phase 0 spike), for checking and sharing raw screens.
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Share, StyleSheet, Text, View } from 'react-native';
import ScreenReader from '../../modules/screen-reader';
import { Button, Card, Empty, Screen } from '../ui/components';
import { color, type } from '../ui/theme';

export default function CaptureLog() {
  const [dumps, setDumps] = useState(() => ScreenReader.getDumps());
  useFocusEffect(useCallback(() => setDumps(ScreenReader.getDumps()), []));

  const clear = () =>
    Alert.alert('Clear the capture log?', 'Saved screens are deleted from this phone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: () => (ScreenReader.clearDumps(), setDumps([])) },
    ]);

  return (
    <Screen>
      {dumps.length === 0 ? (
        <Empty title="Nothing captured yet" hint="Open a cart or an order page in a food or grocery app with capture on." />
      ) : (
        <Button title="Clear log" variant="danger" onPress={clear} />
      )}
      {dumps.map((d) => (
        <Card key={d.packageName + d.file}>
          <View style={styles.meta}>
            <Text style={type.heading}>{d.packageName}</Text>
            <Text style={type.small}>
              {d.file.replace(/-\d+\.txt$/, '')} · {new Date(d.savedAt).toLocaleString()}
            </Text>
          </View>
          <Text selectable style={styles.text}>
            {d.text}
          </Text>
          <Button title="Share" variant="secondary" onPress={() => Share.share({ message: `${d.packageName}\n\n${d.text}` })} />
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  meta: { gap: 2 },
  text: { fontFamily: 'monospace', fontSize: 12, lineHeight: 17, color: color.text },
});

export { ErrorBoundary } from '../ui/ErrorScreen'; // a crash shows a way back, not a black screen
