import { Pressable, StyleSheet, Text, View } from 'react-native';
import { color, font } from '../ui/theme';

/** A tappable row with a tick box, or a radio dot when only one option can be picked. */
export function Checkbox({
  label,
  checked,
  onToggle,
  radio = false,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
  radio?: boolean;
}) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole={radio ? 'radio' : 'checkbox'}
      accessibilityState={{ checked }}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      hitSlop={4}
    >
      <View style={[styles.box, radio && styles.round, checked && styles.on]}>
        {checked && (radio ? <View style={styles.dot} /> : <Text style={styles.tick}>✓</Text>)}
      </View>
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, minHeight: 44 },
  pressed: { opacity: 0.6 },
  box: {
    width: 22,
    height: 22,
    borderRadius: 3,
    borderWidth: 2,
    borderColor: color.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  round: { borderRadius: 11 },
  on: { borderColor: color.border, backgroundColor: color.text },
  tick: { color: color.surface, fontSize: 14, fontFamily: font.bold, lineHeight: 16 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: color.surface },
  label: { fontSize: 16, fontFamily: font.regular, color: color.text, flexShrink: 1 },
});
