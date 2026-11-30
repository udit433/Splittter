// A PDF shared into Splitter (Share → Splitter, e.g. an SBI statement from WhatsApp) opens the import screen.
// Every other link (e.g. the payment notification's splitter://review?id=…) goes through unchanged.
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    if (new URL(path).hostname === 'expo-sharing') return '/import-statement';
  } catch {
    // not a full URL: a normal in-app path
  }
  return path;
}
