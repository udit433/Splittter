// Shown instead of a screen that crashed (exported as ErrorBoundary by every route), so a bug never leaves
// the app black: go back, or try the screen again.
import { router, type ErrorBoundaryProps } from 'expo-router';
import { Text } from 'react-native';
import { Button, Card, Screen } from './components';
import { type } from './theme';

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <Screen>
      <Card>
        <Text style={type.heading}>Something went wrong</Text>
        <Text style={type.small}>This screen hit an error. Your data is safe.</Text>
        <Text selectable style={type.small}>
          {error.message}
        </Text>
        <Button title="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <Button title="Try again" variant="secondary" onPress={retry} />
      </Card>
    </Screen>
  );
}
