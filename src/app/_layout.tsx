import { Stack } from 'expo-router';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { fromExpo, migrate } from '../data/db';
import { syncPayments } from '../data/sync';
import { color } from '../ui/theme';

async function init(db: SQLiteDatabase) {
  migrate(fromExpo(db));
  syncPayments(fromExpo(db)); // SMS saved while closed; drops data older than 6 months
}

export default function Layout() {
  return (
    <SQLiteProvider databaseName="splitter.db" onInit={init}>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: color.bg },
          headerShadowVisible: false,
          headerTintColor: color.text,
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: color.bg },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="payments" options={{ title: 'Payments' }} />
        <Stack.Screen name="spending" options={{ title: 'Spending' }} />
        <Stack.Screen name="review" options={{ title: 'Split payment' }} />
        <Stack.Screen name="add-payment" options={{ title: 'Add a payment' }} />
        <Stack.Screen name="import-statement" options={{ title: 'Import statement' }} />
        <Stack.Screen name="summary" options={{ title: 'Summary' }} />
        <Stack.Screen name="history" options={{ title: 'History' }} />
        <Stack.Screen name="period" options={{ title: 'Settled' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        <Stack.Screen name="people" options={{ title: 'People' }} />
        <Stack.Screen name="person" options={{ title: 'Person' }} />
        <Stack.Screen name="groups" options={{ title: 'Groups' }} />
        <Stack.Screen name="group" options={{ title: 'Group' }} />
        <Stack.Screen name="items" options={{ title: 'Saved items' }} />
        <Stack.Screen name="item" options={{ title: 'Item' }} />
        <Stack.Screen name="categories" options={{ title: 'Categories' }} />
        <Stack.Screen name="category" options={{ title: 'Category' }} />
        <Stack.Screen name="capture-log" options={{ title: 'Capture log' }} />
      </Stack>
    </SQLiteProvider>
  );
}

export { ErrorBoundary } from '../ui/ErrorScreen'; // a crash shows a way back, not a black screen
