import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { GroupSummary } from '../data/payments';
import { formatSummary, shortDate, titleCase } from '../summary/formatSummary';
import { rupees } from '../summary/money';
import { Button, Card } from '../ui/components';
import { color, font, space, type } from '../ui/theme';

/** One group's totals: what to type into one Splitwise expense, and a copy of it for the notes. */
export function GroupSummaryCard({ summary }: { summary: GroupSummary }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await Clipboard.setStringAsync(formatSummary(summary));
    setCopied(true);
  };
  return (
    <Card>
      <View style={styles.top}>
        <Text style={type.heading}>{summary.groupName}</Text>
        <Text style={styles.total}>{rupees(summary.total)}</Text>
      </View>
      {summary.people.map((p) => (
        <View key={p.name} style={styles.line}>
          <Text style={type.body}>{p.name}</Text>
          <Text style={styles.amount}>{rupees(p.amount)}</Text>
        </View>
      ))}
      <View style={styles.notes}>
        {summary.payments.map((p) => (
          <Text key={p.paymentId} style={type.small}>
            {shortDate(p.receivedAt)} · {titleCase(p.payee)} {rupees(p.amount)}
          </Text>
        ))}
      </View>
      <Button title={copied ? 'Copied' : 'Copy for Splitwise'} variant="secondary" onPress={copy} />
    </Card>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  total: { fontSize: 20, fontFamily: font.bold, color: color.text, fontVariant: ['tabular-nums'] },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
  amount: { fontSize: 16, fontFamily: font.bold, color: color.text, fontVariant: ['tabular-nums'] },
  notes: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.border, paddingTop: space.sm, gap: 2 },
});
