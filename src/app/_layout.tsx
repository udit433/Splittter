import { IBMPlexMono_400Regular, IBMPlexMono_500Medium } from '@expo-google-fonts/ibm-plex-mono';
import {
  SchibstedGrotesk_400Regular,
  SchibstedGrotesk_500Medium,
  SchibstedGrotesk_700Bold,
  SchibstedGrotesk_800ExtraBold,
  SchibstedGrotesk_900Black,
} from '@expo-google-fonts/schibsted-grotesk';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { fromExpo, migrate } from '../data/db';
import { syncPayments } from '../data/sync';
import { brand } from '../ui/brand';
import { color, font } from '../ui/theme';

async function init(db: SQLiteDatabase) {
  migrate(fromExpo(db));
  syncPayments(fromExpo(db)); // SMS saved while closed; drops data older than 6 months
}

const { spend, ledger, split } = brand.parts;

export default function Layout() {
  const [loaded, failed] = useFonts({
    SchibstedGrotesk_400Regular,
    SchibstedGrotesk_500Medium,
    SchibstedGrotesk_700Bold,
    SchibstedGrotesk_800ExtraBold,
    SchibstedGrotesk_900Black,
    IBMPlexMono_400Regular,
    IBMPlexMono_500Medium,
  });
  if (!loaded && !failed) return null; // a moment on first open; if fonts fail, the system font is used

  return (
    <SQLiteProvider databaseName="splitter.db" onInit={init}>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: color.bg },
          headerShadowVisible: false,
          headerTintColor: color.text,
          headerTitleStyle: { fontFamily: font.heavy, fontSize: 20 },
          contentStyle: { backgroundColor: color.bg },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="spending" options={{ title: `${spend.no} ${spend.name}` }} />
        <Stack.Screen name="payments" options={{ title: `${ledger.no} ${ledger.name}` }} />
        <Stack.Screen name="summary" options={{ title: `${split.no} ${split.name}` }} />
        <Stack.Screen name="review" options={{ title: 'Payment' }} />
        <Stack.Screen name="add-payment" options={{ title: 'Add a payment' }} />
        <Stack.Screen name="import-statement" options={{ title: 'SBI statement' }} />
        <Stack.Screen name="history" options={{ title: 'Settled before' }} />
        <Stack.Screen name="period" options={{ title: 'Settled' }} />
        <Stack.Screen name="setup" options={{ title: 'Setup' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        <Stack.Screen name="people" options={{ title: 'People' }} />
        <Stack.Screen name="person" options={{ title: 'Person' }} />
        <Stack.Screen name="groups" options={{ title: 'Groups' }} />
        <Stack.Screen name="group" options={{ title: 'Group' }} />
        <Stack.Screen name="items" options={{ title: 'Saved items' }} />
        <Stack.Screen name="item" options={{ title: 'Item' }} />
        <Stack.Screen name="categories" options={{ title: 'Item categories' }} />
        <Stack.Screen name="category" options={{ title: 'Item category' }} />
        <Stack.Screen name="capture-log" options={{ title: 'Capture log' }} />
      </Stack>
    </SQLiteProvider>
  );
}

export { ErrorBoundary } from '../ui/ErrorScreen'; // a crash shows a way back, not a black screen
