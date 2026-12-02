// One place for colours, type and spacing (product/design-system.md): Swiss editorial structure,
// neo-brutalist blocks for what you act on.
import { StyleSheet } from 'react-native';

export const palette = {
  paper: '#F1ECE1',
  card: '#FFFCF5',
  ink: '#141414',
  inkSoft: '#56524A',
  faint: '#8E887B',
  rule: '#D8D1C1',
  red: '#E4412B',
  yellow: '#FFD23F',
  yellowSoft: '#FFF0B3',
  blue: '#2F55E4',
  blueSoft: '#DDE4FD',
  green: '#1E8C4E',
  greenSoft: '#D4EEDD',
};

// Roles the screens use.
export const color = {
  bg: palette.paper,
  surface: palette.card,
  text: palette.ink,
  muted: palette.inkSoft,
  faint: palette.faint,
  border: palette.ink, // block outlines
  rule: palette.rule, // quiet lines inside lists
  field: '#FFFFFF',
  primary: palette.blue, // links, selection, data
  primaryPressed: '#2242B8',
  primarySoft: palette.blueSoft,
  accent: palette.red, // brand: the chosen month, the primary button's shadow
  good: palette.green,
  goodSoft: palette.greenSoft,
  danger: '#C8321E',
  dangerSoft: '#FAD9D2',
  warn: '#7A5200',
  warnSoft: palette.yellowSoft,
  attention: palette.yellow, // waiting for you
};

// Loaded in src/app/_layout.tsx. With a custom font, Android needs the weight in the family, not fontWeight.
export const font = {
  regular: 'SchibstedGrotesk_400Regular',
  medium: 'SchibstedGrotesk_500Medium',
  bold: 'SchibstedGrotesk_700Bold',
  heavy: 'SchibstedGrotesk_800ExtraBold',
  black: 'SchibstedGrotesk_900Black',
  mono: 'IBMPlexMono_400Regular',
  monoMedium: 'IBMPlexMono_500Medium',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 40 };
export const radius = { sm: 4, md: 4, lg: 4, pill: 999 };
export const stroke = { block: 2, thin: 1.5 };
export const shadowOffset = 4; // hard shadow, no blur

export const type = StyleSheet.create({
  display: { fontFamily: font.black, fontSize: 56, lineHeight: 58, color: color.text, letterSpacing: -2 },
  title: { fontFamily: font.black, fontSize: 40, lineHeight: 42, color: color.text, letterSpacing: -1.5 },
  heading: { fontFamily: font.bold, fontSize: 17, lineHeight: 22, color: color.text, letterSpacing: -0.2 },
  body: { fontFamily: font.regular, fontSize: 16, lineHeight: 22, color: color.text },
  small: { fontFamily: font.regular, fontSize: 14, lineHeight: 20, color: color.muted },
  label: { fontFamily: font.monoMedium, fontSize: 11, lineHeight: 14, color: color.muted, letterSpacing: 1.4, textTransform: 'uppercase' },
  mono: { fontFamily: font.mono, fontSize: 13, lineHeight: 18, color: color.muted },
  figure: { fontFamily: font.bold, fontSize: 16, color: color.text, fontVariant: ['tabular-nums'] },
});
