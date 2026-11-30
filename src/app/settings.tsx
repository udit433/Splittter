// The Gemini key (kept in the phone's Keystore), notifications for new payments, and the app version.
import * as Updates from 'expo-updates';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Linking, PermissionsAndroid, Text } from 'react-native';
import { clearGeminiKey, getGeminiKey, setGeminiKey } from '../extract/gemini';
import { clearStatementPassword, getStatementPassword, setStatementPassword } from '../statement/statementPassword';
import { describeVersion } from '../version/describeVersion';
import { Badge, Button, Card, Field, Screen, TextLink } from '../ui/components';
import { type } from '../ui/theme';

const NOTIFY = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;

export default function Settings() {
  const [hasKey, setHasKey] = useState(false);
  const [key, setKey] = useState('');
  const [notify, setNotify] = useState<boolean | null>(null);
  const [hasPw, setHasPw] = useState(false);
  const [pw, setPw] = useState('');

  useFocusEffect(
    useCallback(() => {
      getGeminiKey().then((k) => setHasKey(!!k));
      getStatementPassword().then((p) => setHasPw(!!p));
      PermissionsAndroid.check(NOTIFY).then(setNotify);
    }, [])
  );

  const save = async () => {
    if (!key.trim()) return Alert.alert('Paste the key first');
    await setGeminiKey(key);
    setKey('');
    setHasKey(true);
  };
  const remove = async () => {
    await clearGeminiKey();
    setHasKey(false);
  };
  // The order-watch service keeps the app running, so closing it doesn't restart it; this applies an update now.
  const [updateNote, setUpdateNote] = useState<string | null>(null);
  const version = describeVersion(Updates);
  const checkUpdate = async () => {
    try {
      setUpdateNote('Checking…');
      const check = await Updates.checkForUpdateAsync();
      if (!check.isAvailable) return setUpdateNote('Up to date');
      setUpdateNote('Downloading…');
      if ((await Updates.fetchUpdateAsync()).isNew) await Updates.reloadAsync();
      else setUpdateNote('Download failed, try again');
    } catch (e) {
      setUpdateNote((e as Error).message);
    }
  };

  const savePw = async () => {
    if (!pw.trim()) return Alert.alert('Type the password first');
    await setStatementPassword(pw);
    setPw('');
    setHasPw(true);
  };
  const removePw = async () => {
    await clearStatementPassword();
    setHasPw(false);
  };

  const allowNotify = async () => {
    const result = await PermissionsAndroid.request(NOTIFY);
    setNotify(result === PermissionsAndroid.RESULTS.GRANTED);
    if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) Linking.openSettings();
  };

  return (
    <Screen>
      <Card>
        <Text style={type.heading}>Gemini key</Text>
        <Badge label={hasKey ? 'Saved' : 'Not set'} tone={hasKey ? 'good' : 'warn'} />
        <Text style={type.small}>
          Reads the items in a cart or bill photo. Free from aistudio.google.com → Get API key. Kept encrypted on this
          phone only.
        </Text>
        <Field
          label={hasKey ? 'Replace key' : 'Key'}
          placeholder="Paste your key"
          value={key}
          onChangeText={setKey}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
        />
        <Button title="Save key" onPress={save} />
        {hasKey && <TextLink title="Remove key" onPress={remove} />}
      </Card>
      <Card>
        <Text style={type.heading}>SBI statement password</Text>
        <Badge label={hasPw ? 'Saved' : 'Not set'} tone={hasPw ? 'good' : 'neutral'} />
        <Text style={type.small}>Opens the statement PDF from SBI&apos;s WhatsApp banking. Kept encrypted on this phone only.</Text>
        <Field
          label={hasPw ? 'Replace password' : 'Password'}
          value={pw}
          onChangeText={setPw}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
        />
        <Button title="Save password" onPress={savePw} />
        {hasPw && <TextLink title="Remove password" onPress={removePw} />}
      </Card>
      <Card>
        <Text style={type.heading}>New payment alerts</Text>
        <Badge label={notify ? 'On' : 'Off'} tone={notify ? 'good' : 'neutral'} />
        <Text style={type.small}>A notification for each bank payment; tap it to split.</Text>
        {notify === false && <Button title="Allow notifications" onPress={allowNotify} />}
      </Card>
      <Card>
        <Text style={type.heading}>App version</Text>
        <Text style={type.small}>Build {version.build}</Text>
        <Text style={type.small}>{version.running}</Text>
        <Button title="Check for update" variant="secondary" onPress={checkUpdate} />
        {updateNote && <Text style={type.small}>{updateNote}</Text>}
      </Card>
    </Screen>
  );
}

export { ErrorBoundary } from '../ui/ErrorScreen'; // a crash shows a way back, not a black screen
