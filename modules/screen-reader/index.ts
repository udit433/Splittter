import { requireNativeModule } from 'expo';

export type ScreenDump = {
  packageName: string;
  file: string; // "<order id>-<ts>.txt", "cart-<ts>.txt", "screen-<ts>.txt" (bill without id), or "last-skipped.txt"
  savedAt: number; // epoch ms
  text: string;
};

type ScreenReaderNative = {
  isServiceEnabled(): boolean;
  canSwitchCapture(): boolean; // one-time adb grant of WRITE_SECURE_SETTINGS done
  hasUsageAccess(): boolean; // Settings → Usage access: lets the watcher see which app is in front
  startWatcher(): void; // keeps capture on only while a shopping app is in front; no-op until both grants are done
  openUsageAccessSettings(): void;
  openAccessibilitySettings(): void;
  getDumps(): ScreenDump[];
  clearDumps(): void;
};

export default requireNativeModule<ScreenReaderNative>('ScreenReader');
