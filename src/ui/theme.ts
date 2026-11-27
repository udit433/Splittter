// One place for colours, spacing and type, so every screen looks like the same app.
import { StyleSheet } from 'react-native';

export const color = {
  bg: '#F4F5F7',
  surface: '#FFFFFF',
  text: '#16181D',
  muted: '#646B78',
  faint: '#9AA1AD',
  border: '#E3E6EA',
  field: '#F8F9FA',
  primary: '#0E7C66',
  primaryPressed: '#0A604F',
  primarySoft: '#E5F4F0',
  danger: '#C2341B',
  dangerSoft: '#FDECE8',
  warn: '#A15C07',
  warnSoft: '#FEF5E3',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 };

export const type = StyleSheet.create({
  title: { fontSize: 28, fontWeight: '700', color: color.text, letterSpacing: -0.3 },
  heading: { fontSize: 17, fontWeight: '600', color: color.text },
  body: { fontSize: 16, color: color.text },
  small: { fontSize: 14, color: color.muted, lineHeight: 20 },
  label: { fontSize: 12, fontWeight: '600', color: color.muted, letterSpacing: 0.6, textTransform: 'uppercase' },
});
