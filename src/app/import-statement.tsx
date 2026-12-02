// Imports an SBI account statement PDF: shared into Splitter (Share → Splitter from WhatsApp) or picked here.
// Opened and read on the phone only (password from the Keystore); adds the last 6 months of SBI payments.
import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { useIncomingShare } from 'expo-sharing';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';
import PdfText from '../../modules/pdf-text';
import { importStatement, type StatementImport } from '../data/payments';
import { useDb } from '../data/useDb';
import { parseSbiStatement } from '../statement/parseSbiStatement';
import { getStatementPassword, setStatementPassword } from '../statement/statementPassword';
import { Button, Card, Field, Screen } from '../ui/components';
import { color, space, type } from '../ui/theme';

type State =
  | { step: 'idle' }
  | { step: 'password'; uri: string; wrong: boolean }
  | { step: 'reading' }
  | ({ step: 'done'; from: string; to: string; unread: number } & StatementImport)
  | { step: 'error'; message: string };

export default function ImportStatement() {
  const db = useDb();
  const { resolvedSharedPayloads, clearSharedPayloads } = useIncomingShare();
  const [state, setState] = useState<State>({ step: 'idle' });
  const [password, setPassword] = useState('');
  const handled = useRef<string | null>(null);

  const read = async (uri: string, pw: string | null) => {
    if (!pw) return setState({ step: 'password', uri, wrong: false });
    setState({ step: 'reading' });
    try {
      const statement = parseSbiStatement(await PdfText.extractText(uri, pw));
      if (!statement) {
        clearSharedPayloads();
        return setState({ step: 'error', message: "This doesn't look like an SBI account statement." });
      }
      const r = importStatement(db, statement, Date.now());
      const dates = statement.rows.map((x) => x.date);
      setState({ step: 'done', ...r, unread: statement.unread, from: dates[0] ?? '', to: dates.at(-1) ?? '' });
      await setStatementPassword(pw); // it worked: remember it
      clearSharedPayloads(); // deletes the shared copy; everything needed is in the database now
    } catch (e) {
      // Wrong password: keep the shared file for the retry.
      if ((e as { code?: string }).code === 'WRONG_PASSWORD') return setState({ step: 'password', uri, wrong: true });
      setState({ step: 'error', message: (e as Error).message });
      clearSharedPayloads();
    }
  };

  // A PDF shared into the app: read it once.
  const shared = resolvedSharedPayloads.find((p) => p.contentUri && (p.contentMimeType === 'application/pdf' || p.contentType === 'file'));
  useEffect(() => {
    if (!shared?.contentUri || handled.current === shared.contentUri) return;
    handled.current = shared.contentUri;
    // State changes happen after awaiting the Keystore, never synchronously here.
    getStatementPassword().then((pw) => read(shared.contentUri!, pw));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shared?.contentUri]);

  const pick = async () => {
    const r = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
    if (r.canceled) return;
    await read(r.assets[0].uri, await getStatementPassword());
  };

  return (
    <Screen>
      <Card>
        <Text style={type.heading}>SBI statement</Text>
        <Text style={type.small}>
          In the SBI WhatsApp chat (+91 90226 90226) ask for the account statement, then Share → Almanac. Or pick the
          PDF here. It&apos;s read on this phone only. Payments already known are not added twice.
        </Text>
      </Card>

      {state.step === 'reading' && (
        <Card style={styles.row}>
          <ActivityIndicator color={color.primary} />
          <Text style={type.small}>Reading the statement…</Text>
        </Card>
      )}

      {state.step === 'password' && (
        <Card>
          <Text style={type.heading}>{state.wrong ? 'Wrong password, try again' : 'Statement password'}</Text>
          <Text style={type.small}>SBI&apos;s message with the PDF says what it is. Kept encrypted on this phone.</Text>
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} />
          <Button title="Open" onPress={() => read(state.uri, password)} disabled={!password.trim()} />
        </Card>
      )}

      {state.step === 'done' && (
        <Card>
          <Text style={type.heading}>{state.added} SBI payments added</Text>
          <Text style={type.small}>
            {state.debits} payments in the statement ({state.from} to {state.to}):
          </Text>
          {[
            [state.added, 'added'],
            [state.updated, 'imported before, payee name fixed'],
            [state.matched, 'already known from an SMS or added by hand'],
            [state.tooOld, 'older than 6 months, not kept'],
            [state.debits - state.added - state.updated - state.matched - state.tooOld, 'imported before, unchanged'],
          ]
            .filter(([n]) => n)
            .map(([n, what]) => (
              <Text key={what} style={type.small}>
                • {n} {what}
              </Text>
            ))}
          {state.notSpending > 0 && (
            <Text style={type.small}>
              {state.notSpending} of them are investments or transfers to your own accounts: kept, but not counted in Spending.
            </Text>
          )}
          {state.unread > 0 && (
            <Text style={[type.small, styles.warnText]}>
              {state.unread} row{state.unread === 1 ? '' : 's'} couldn&apos;t be read (no amount found).
            </Text>
          )}
          <Button title="See payments" onPress={() => router.replace('/payments')} />
        </Card>
      )}

      {state.step === 'error' && (
        <Card style={styles.warn}>
          <Text style={type.small}>{state.message}</Text>
        </Card>
      )}

      {state.step !== 'reading' && <Button title="Pick a statement PDF" variant="secondary" onPress={pick} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  warn: { backgroundColor: color.warnSoft, borderColor: color.border },
  warnText: { color: color.warn },
});

export { ErrorBoundary } from '../ui/ErrorScreen'; // a crash shows a way back, not a black screen
