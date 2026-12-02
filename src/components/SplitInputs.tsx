import { StyleSheet, Text, TextInput, View } from 'react-native';
import type { SplitMethod } from '../split/manualSplit';
import { rupees } from '../summary/money';
import { color, font, radius, space, type } from '../ui/theme';

const UNIT: Record<SplitMethod, { before: string; after: string; placeholder: string }> = {
  amounts: { before: '₹', after: '', placeholder: '0' },
  percent: { before: '', after: '%', placeholder: '0' },
  shares: { before: '', after: 'share', placeholder: '1' },
};

/** One row per person: what they typed (₹, % or shares) and, for % and shares, what that comes to in rupees. */
export function SplitInputs({
  method,
  people,
  valueOf,
  amountOf,
  onChange,
  editable,
}: {
  method: SplitMethod;
  people: readonly { id: number; name: string }[];
  valueOf: (id: number) => string;
  amountOf: (id: number) => number;
  onChange: (id: number, value: string) => void;
  editable: boolean;
}) {
  const unit = UNIT[method];
  return (
    <View style={styles.list}>
      {people.map((p) => (
        <View key={p.id} style={styles.row}>
          <Text style={[type.body, styles.name]} numberOfLines={1}>
            {p.name}
          </Text>
          <View style={styles.inputWrap}>
            {unit.before ? <Text style={type.small}>{unit.before}</Text> : null}
            <TextInput
              style={styles.input}
              value={valueOf(p.id)}
              onChangeText={(v) => onChange(p.id, v)}
              placeholder={unit.placeholder}
              placeholderTextColor={color.faint}
              keyboardType="decimal-pad"
              editable={editable}
              selectTextOnFocus
              accessibilityLabel={`${p.name}, ${method}`}
            />
            {unit.after ? <Text style={type.small}>{unit.after}</Text> : null}
          </View>
          {method !== 'amounts' && <Text style={styles.amount}>{rupees(amountOf(p.id))}</Text>}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  name: { flex: 1 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: color.field,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: radius.md,
    paddingHorizontal: space.sm,
  },
  input: { width: 72, paddingVertical: 8, fontSize: 16, color: color.text, textAlign: 'right' },
  amount: { width: 84, textAlign: 'right', fontSize: 15, fontFamily: font.bold, color: color.text, fontVariant: ['tabular-nums'] },
});
