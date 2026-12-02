// Cart capture: on/off, and the one-time setup until it can switch itself on and off.
import { StyleSheet, Text, View } from 'react-native';
import ScreenReader from '../../modules/screen-reader';
import { Badge, Button, Card } from '../ui/components';
import { color, font, space, type } from '../ui/theme';

export function CaptureCard({ capturing, canSwitch, usageAccess }: { capturing: boolean; canSwitch: boolean; usageAccess: boolean }) {
  const ready = canSwitch && usageAccess;
  return (
    <Card>
      <View style={styles.top}>
        <Text style={type.heading}>Cart capture</Text>
        <Badge label={capturing ? 'On' : 'Off'} tone={capturing ? 'good' : 'neutral'} />
      </View>
      {ready ? (
        <Text style={type.small}>
          Switches on by itself only while a food or grocery app is open, and off after each cart and whenever you
          leave the app, so payment apps work.
        </Text>
      ) : (
        <>
          <Text style={type.small}>Set up once so capture switches itself on and off:</Text>
          <Step done={canSwitch} title="Switch permission" hint="From the laptop: adb shell pm grant com.splitter.app android.permission.WRITE_SECURE_SETTINGS" />
          <Step done={usageAccess} title="Usage access" hint="Lets the app see which app is open. Nothing else is read." />
          {!usageAccess && <Button title="Allow usage access" onPress={() => ScreenReader.openUsageAccessSettings()} />}
          {!capturing && <Button title="Turn on by hand" variant="secondary" onPress={() => ScreenReader.openAccessibilitySettings()} />}
        </>
      )}
    </Card>
  );
}

function Step({ done, title, hint }: { done: boolean; title: string; hint: string }) {
  return (
    <View style={styles.step}>
      <Text style={[styles.mark, done && styles.done]}>{done ? '✓' : '○'}</Text>
      <View style={styles.text}>
        <Text style={type.body}>{title}</Text>
        {!done && (
          <Text selectable style={type.small}>
            {hint}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  step: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  mark: { fontSize: 18, width: 20, textAlign: 'center', color: color.faint },
  done: { color: color.good, fontFamily: font.bold },
  text: { flex: 1, gap: 2 },
});
