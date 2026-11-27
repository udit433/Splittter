// Small building blocks shared by every screen. Plain views, no animation.
import { Children, Fragment, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { color, radius, space, type } from './theme';

export function Screen({ children }: { children: ReactNode }) {
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.screenBody} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

type ButtonVariant = 'primary' | 'secondary' | 'danger';

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [s.button, s[variant], pressed && s[`${variant}Pressed`], disabled && s.disabled]}
    >
      <Text style={[s.buttonText, variant === 'primary' ? s.onPrimary : variant === 'danger' ? s.dangerText : s.primaryText]}>
        {title}
      </Text>
    </Pressable>
  );
}

/** A text input with an optional label above it. */
export function Field({ label, ...input }: TextInputProps & { label?: string }) {
  return (
    <View style={s.fieldWrap}>
      {label && <Text style={type.label}>{label}</Text>}
      <TextInput placeholderTextColor={color.faint} style={s.field} {...input} />
    </View>
  );
}

/** Small caps heading above a group, with an optional action on the right. */
export function SectionLabel({ children, action }: { children: string; action?: { title: string; onPress: () => void } }) {
  return (
    <View style={s.sectionLabel}>
      <Text style={type.label}>{children}</Text>
      {action && (
        <Pressable onPress={action.onPress} hitSlop={8} accessibilityRole="button">
          <Text style={s.link}>{action.title}</Text>
        </Pressable>
      )}
    </View>
  );
}

/** A card of rows with hairlines between them. */
export function List({ children }: { children: ReactNode }) {
  const rows = Children.toArray(children).filter(Boolean);
  return (
    <View style={s.list}>
      {rows.map((row, i) => (
        <Fragment key={i}>
          {i > 0 && <View style={s.hairline} />}
          {row}
        </Fragment>
      ))}
    </View>
  );
}

export function Row({
  title,
  subtitle,
  left,
  right,
  onPress,
}: {
  title: string;
  subtitle?: string;
  left?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
}) {
  const body = (
    <>
      {left}
      <View style={s.rowText}>
        <Text style={s.rowTitle} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? <Text style={type.small}>{subtitle}</Text> : null}
      </View>
      {right}
      {onPress && <Text style={s.chevron}>›</Text>}
    </>
  );
  if (!onPress) return <View style={s.row}>{body}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.row, pressed && s.rowPressed]} accessibilityRole="button">
      {body}
    </Pressable>
  );
}

/** A pill that can be switched on and off (members, sections). */
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      style={({ pressed }) => [s.chip, selected && s.chipOn, pressed && s.rowPressed]}
    >
      <Text style={[s.chipText, selected && s.chipTextOn]}>{selected ? `✓ ${label}` : label}</Text>
    </Pressable>
  );
}

export function Chips({ children }: { children: ReactNode }) {
  return <View style={s.chips}>{children}</View>;
}

type Tone = 'good' | 'neutral' | 'warn';
export function Badge({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  return (
    <View style={[s.badge, s[`badge_${tone}`]]}>
      <Text style={[s.badgeText, s[`badgeText_${tone}`]]}>{label}</Text>
    </View>
  );
}

const AVATAR_COLORS = [
  ['#E0EFFF', '#1D4F91'],
  ['#FCE4EF', '#93224F'],
  ['#ECE7FD', '#5130A8'],
  ['#FDF0D5', '#8A4B08'],
  ['#DDF5E6', '#17663A'],
  ['#E2F3F5', '#11616B'],
];

/** A coloured circle with initials; the colour stays the same for the same name. */
export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const [bg, fg] = AVATAR_COLORS[[...name].reduce((h, ch) => h + ch.charCodeAt(0), 0) % AVATAR_COLORS.length];
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
  return (
    <View style={[s.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg }]}>
      <Text style={{ color: fg, fontWeight: '700', fontSize: size * 0.4 }}>{initials || '?'}</Text>
    </View>
  );
}

export function Empty({ title, hint }: { title: string; hint?: string }) {
  return (
    <View style={s.empty}>
      <Text style={type.heading}>{title}</Text>
      {hint && <Text style={[type.small, s.center]}>{hint}</Text>}
    </View>
  );
}

/** Text that looks and acts like a link. */
export function TextLink({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="link">
      <Text style={s.link}>{title}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg },
  screenBody: { padding: space.lg, gap: space.md, paddingBottom: space.xl * 2 },
  card: {
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    padding: space.lg,
    gap: space.md,
  },

  button: { minHeight: 48, borderRadius: radius.md, paddingHorizontal: space.lg, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 16, fontWeight: '600' },
  primary: { backgroundColor: color.primary },
  primaryPressed: { backgroundColor: color.primaryPressed },
  secondary: { backgroundColor: color.primarySoft },
  secondaryPressed: { backgroundColor: '#D3ECE5' },
  danger: { backgroundColor: color.dangerSoft },
  dangerPressed: { backgroundColor: '#FAD9D1' },
  disabled: { opacity: 0.5 },
  onPrimary: { color: '#fff' },
  primaryText: { color: color.primary },
  dangerText: { color: color.danger },

  fieldWrap: { gap: 6 },
  field: {
    backgroundColor: color.field,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: 12,
    fontSize: 16,
    color: color.text,
  },

  sectionLabel: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.xs, marginTop: space.sm },
  link: { color: color.primary, fontSize: 15, fontWeight: '600' },

  list: { backgroundColor: color.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: color.border, overflow: 'hidden' },
  hairline: { height: StyleSheet.hairlineWidth, backgroundColor: color.border, marginLeft: space.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, minHeight: 56 },
  rowPressed: { backgroundColor: '#F0F2F4' },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 16, fontWeight: '600', color: color.text },
  chevron: { fontSize: 24, color: color.faint, marginTop: -2 },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipOn: { backgroundColor: color.primarySoft, borderColor: color.primary },
  chipText: { fontSize: 15, color: color.text },
  chipTextOn: { color: color.primary, fontWeight: '600' },

  badge: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  badge_good: { backgroundColor: color.primarySoft },
  badge_neutral: { backgroundColor: '#EEF0F3' },
  badge_warn: { backgroundColor: color.warnSoft },
  badgeText: { fontSize: 13, fontWeight: '600' },
  badgeText_good: { color: color.primary },
  badgeText_neutral: { color: color.muted },
  badgeText_warn: { color: color.warn },

  avatar: { alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', gap: space.xs, paddingVertical: space.xl, paddingHorizontal: space.lg },
  center: { textAlign: 'center' },
});
