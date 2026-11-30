// A payment whose bank SMS never came (SBI): amount, app and time paid, then the usual review.
import { router } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { addPayment, paidAtFrom } from '../data/payments';
import { useDb } from '../data/useDb';
import { MERCHANT_APPS } from '../match/findCart';
import { titleCase } from '../summary/formatSummary';
import { Button, Card, Chip, Chips, Field, Screen, SectionLabel } from '../ui/components';
import { color, type } from '../ui/theme';

const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

export default function AddPayment() {
  const db = useDb();
  const [amount, setAmount] = useState('');
  const [merchant, setMerchant] = useState<string | null>(null); // null = Other
  const [payee, setPayee] = useState('');
  const [day, setDay] = useState<'today' | 'yesterday'>('today');
  const [time, setTime] = useState(() => hhmm(new Date()));
  const [error, setError] = useState<string | null>(null);

  const add = () => {
    const now = Date.now();
    const paidAt = paidAtFrom(day, time, now);
    if (paidAt === null) return setError('Enter the time paid as HH:MM, not in the future');
    try {
      const id = addPayment(db, { amount: Number(amount.replace(/[,₹\s]/g, '')), merchant, payee: merchant ? titleCase(merchant) : payee, paidAt }, now);
      router.replace({ pathname: '/review', params: { id } });
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <Screen>
      <Card>
        <Text style={type.small}>For a payment whose bank SMS didn&apos;t come. Its cart is matched the same way.</Text>
        <Field label="Amount paid (₹)" placeholder="428" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
      </Card>
      <SectionLabel>Paid to</SectionLabel>
      <Card>
        <Chips>
          {Object.keys(MERCHANT_APPS).map((m) => (
            <Chip key={m} label={titleCase(m)} selected={merchant === m} onPress={() => setMerchant(m)} />
          ))}
          <Chip label="Other" selected={merchant === null} onPress={() => setMerchant(null)} />
        </Chips>
        {merchant === null && <Field label="Who" placeholder="Sharma Dhaba" value={payee} onChangeText={setPayee} />}
      </Card>
      <SectionLabel>When</SectionLabel>
      <Card>
        <Chips>
          <Chip label="Today" selected={day === 'today'} onPress={() => setDay('today')} />
          <Chip label="Yesterday" selected={day === 'yesterday'} onPress={() => setDay('yesterday')} />
        </Chips>
        <Field label="Time (24h)" placeholder="22:44" value={time} onChangeText={setTime} keyboardType="numbers-and-punctuation" />
      </Card>
      {error && <Text style={[type.small, { color: color.danger }]}>{error}</Text>}
      <Button title="Add and split" onPress={add} />
    </Screen>
  );
}

export { ErrorBoundary } from '../ui/ErrorScreen'; // a crash shows a way back, not a black screen
