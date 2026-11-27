// What's installed, for Settings: the build (its runtime fingerprint) and the update running on it.
import { shortDate } from '../summary/formatSummary';

type Running = {
  isEnabled: boolean;
  runtimeVersion: string | null;
  channel: string | null;
  isEmbeddedLaunch: boolean;
  createdAt: Date | null;
};

export function describeVersion(u: Running): { build: string; running: string } {
  const build = `${(u.runtimeVersion ?? 'unknown').slice(0, 7)}${u.channel ? ` (${u.channel})` : ''}`;
  if (!u.isEnabled) return { build, running: 'Updates are off in this build' };
  if (u.isEmbeddedLaunch || !u.createdAt) return { build, running: 'As installed (no update yet)' };
  const d = u.createdAt;
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return { build, running: `Update of ${shortDate(d.getTime())}, ${time}` };
}
