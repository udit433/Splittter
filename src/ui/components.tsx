// Small building blocks shared by every screen (product/design-system.md). Plain views, no animation:
// a pressed block sits down into its hard shadow, nothing else moves.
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
import { color, font, palette, radius, shadowOffset, space, stroke, type } from './theme';

export function Screen({ children }: { children: ReactNode }) {
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.screenBody} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

/** A flat block with an ink outline; `raised` adds the hard shadow (for the one thing to act on). */
export function Card({ children, style, raised = false }: { children: ReactNode; style?: StyleProp<ViewStyle>; raised?: boolean }) {
  if (!raised) return <View style={[s.card, style]}>{children}</View>;
  return (
    <View style={s.raisedWrap}>
      <View style={[s.hardShadow, { backgroundColor: color.border }]} />
      <View style={[s.card, style]}>{children}</View>
    </View>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'danger';
const SHADOW: Record<ButtonVariant, string> = { primary: color.accent, secondary: color.border, danger: color.danger };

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
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityState={{ disabled }} style={[s.raisedWrap, disabled && s.disabled]}>
      {({ pressed }) => (
        <>
          {!disabled && <View style={[s.hardShadow, { backgroundColor: SHADOW[variant] }]} />}
          <View style={[s.button, s[variant], pressed && s.pushed]}>
            <Text style={[s.buttonText, variant === 'primary' ? s.onPrimary : variant === 'danger' ? s.dangerText : s.inkText]}>
              {title}
            </Text>
          </View>
        </>
      )}
    </Pressable>
  );
}

/** The one thing waiting for you: a coloured block with a hard shadow, a title and what to do. */
export function ActionBlock({
  title,
  hint,
  onPress,
  tone = 'attention',
}: {
  title: string;
  hint?: string;
  onPress: () => void;
  tone?: 'attention' | 'plain';
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={s.raisedWrap}>
      {({ pressed }) => (
        <>
          <View style={[s.hardShadow, { backgroundColor: color.border }]} />
          <View style={[s.action, tone === 'attention' ? s.actionAttention : s.actionPlain, pressed && s.pushed]}>
            <View style={s.rowText}>
              <Text style={s.actionTitle}>{title}</Text>
              {hint ? <Text style={[type.small, s.actionHint]}>{hint}</Text> : null}
            </View>
            <Text style={s.actionArrow}>→</Text>
          </View>
        </>
      )}
    </Pressable>
  );
}

/** A text input with an optional label above it. */
export function Field({ label, style, ...input }: TextInputProps & { label?: string }) {
  return (
    <View style={s.fieldWrap}>
      {label && <Text style={type.label}>{label}</Text>}
      <TextInput placeholderTextColor={color.faint} style={[s.field, style]} {...input} />
    </View>
  );
}

/** A section head, newspaper style: an ink rule, then the label, with an optional action on the right. */
export function SectionLabel({ children, action }: { children: string; action?: { title: string; onPress: () => void } }) {
  return (
    <View style={s.sectionLabel}>
      <Text style={[type.label, s.sectionText]}>{children}</Text>
      {action && (
        <Pressable onPress={action.onPress} hitSlop={8} accessibilityRole="button">
          <Text style={s.link}>{action.title}</Text>
        </Pressable>
      )}
    </View>
  );
}

/** A block of rows with quiet rules between them. */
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
      {onPress && <Text style={s.chevron}>→</Text>}
    </>
  );
  if (!onPress) return <View style={s.row}>{body}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.row, pressed && s.rowPressed]} accessibilityRole="button">
      {body}
    </Pressable>
  );
}

/** A tag that can be switched on and off (members, sections): ink when on. */
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      style={({ pressed }) => [s.chip, selected && s.chipOn, pressed && !selected && s.rowPressed]}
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

const AVATAR_COLORS = [palette.yellow, palette.blueSoft, palette.greenSoft, '#FFC2B8', '#D9CCFF', '#BEE7EC'];

/** A square of flat colour with initials; the colour stays the same for the same name. */
export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const bg = AVATAR_COLORS[[...name].reduce((h, ch) => h + ch.charCodeAt(0), 0) % AVATAR_COLORS.length];
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
  return (
    <View style={[s.avatar, { width: size, height: size, backgroundColor: bg }]}>
      <Text style={{ color: color.text, fontFamily: font.bold, fontSize: size * 0.38 }}>{initials || '?'}</Text>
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
  screenBody: { padding: space.lg, gap: space.md, paddingBottom: space.xxl * 2 },
  card: {
    backgroundColor: color.surface,
    borderRadius: radius.md,
    borderWidth: stroke.block,
    borderColor: color.border,
    padding: space.lg,
    gap: space.md,
  },
  raisedWrap: { paddingRight: shadowOffset, paddingBottom: shadowOffset },
  hardShadow: { position: 'absolute', top: shadowOffset, left: shadowOffset, right: 0, bottom: 0, borderRadius: radius.md },
  pushed: { transform: [{ translateX: shadowOffset }, { translateY: shadowOffset }] },

  button: {
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: stroke.block,
    borderColor: color.border,
    paddingHorizontal: space.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { fontSize: 16, fontFamily: font.bold, letterSpacing: -0.1 },
  primary: { backgroundColor: color.text },
  secondary: { backgroundColor: color.surface },
  danger: { backgroundColor: color.surface, borderColor: color.danger },
  disabled: { opacity: 0.4 },
  onPrimary: { color: color.surface },
  inkText: { color: color.text },
  dangerText: { color: color.danger },

  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderRadius: radius.md,
    borderWidth: stroke.block,
    borderColor: color.border,
    padding: space.lg,
  },
  actionAttention: { backgroundColor: color.attention },
  actionPlain: { backgroundColor: color.surface },
  actionTitle: { fontSize: 19, lineHeight: 23, fontFamily: font.heavy, color: color.text, letterSpacing: -0.4 },
  actionHint: { color: color.text },
  actionArrow: { fontSize: 24, fontFamily: font.bold, color: color.text },

  fieldWrap: { gap: 6 },
  field: {
    backgroundColor: color.field,
    borderWidth: stroke.thin,
    borderColor: color.border,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: font.regular,
    color: color.text,
  },

  sectionLabel: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: stroke.block,
    borderTopColor: color.border,
    paddingTop: space.sm,
    marginTop: space.md,
  },
  sectionText: { color: color.text },
  link: { color: color.primary, fontSize: 15, fontFamily: font.bold },

  list: { backgroundColor: color.surface, borderRadius: radius.md, borderWidth: stroke.block, borderColor: color.border, overflow: 'hidden' },
  hairline: { height: 1, backgroundColor: color.rule, marginLeft: space.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, minHeight: 58 },
  rowPressed: { backgroundColor: palette.yellowSoft },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 16, fontFamily: font.bold, color: color.text, letterSpacing: -0.2 },
  chevron: { fontSize: 18, fontFamily: font.mono, color: color.text },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    borderWidth: stroke.thin,
    borderColor: color.border,
    backgroundColor: color.surface,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipOn: { backgroundColor: color.text },
  chipText: { fontSize: 15, fontFamily: font.medium, color: color.text },
  chipTextOn: { color: color.surface, fontFamily: font.bold },

  badge: { borderRadius: 2, paddingHorizontal: 7, paddingVertical: 3, borderWidth: 1, borderColor: color.border },
  badge_good: { backgroundColor: color.goodSoft },
  badge_neutral: { backgroundColor: color.bg },
  badge_warn: { backgroundColor: color.attention },
  badgeText: { fontSize: 10, fontFamily: font.monoMedium, letterSpacing: 1, textTransform: 'uppercase' },
  badgeText_good: { color: color.good },
  badgeText_neutral: { color: color.muted },
  badgeText_warn: { color: color.text },

  avatar: { alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, borderWidth: 1.5, borderColor: color.border },
  empty: { alignItems: 'center', gap: space.xs, paddingVertical: space.xl, paddingHorizontal: space.lg },
  center: { textAlign: 'center' },
});
