import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { sections, type Category } from '../items/categories';
import { Badge } from '../ui/components';
import { color, font, radius, space } from '../ui/theme';
import { Checkbox } from './Checkbox';

/**
 * Categories grouped in sections that open on tap (the full list is long).
 * Multi-pick (a person's "doesn't have" list) or single-pick (an item's category).
 */
export function CategoryPicker({
  categories,
  selected,
  onChange,
  single = false,
}: {
  categories: readonly Category[];
  selected: string[];
  onChange: (ids: string[]) => void;
  single?: boolean;
}) {
  const [open, setOpen] = useState<string | null>(null);

  return (
    <View style={styles.box}>
      {sections(categories).map(({ section, categories: inSection }, i) => {
        const ids = inSection.map((c) => c.id);
        const ticked = ids.filter((id) => selected.includes(id));
        const all = ticked.length === ids.length;
        const isOpen = open === section;
        return (
          <View key={section} style={i > 0 && styles.divider}>
            <Pressable
              onPress={() => setOpen(isOpen ? null : section)}
              style={({ pressed }) => [styles.header, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityState={{ expanded: isOpen }}
            >
              <Text style={styles.headerText}>{section}</Text>
              {ticked.length > 0 && (
                <Badge
                  tone="good"
                  label={single ? inSection.find((c) => c.id === ticked[0])!.name : all ? 'All' : `${ticked.length} of ${ids.length}`}
                />
              )}
              <Text style={styles.chevron}>{isOpen ? '▴' : '▾'}</Text>
            </Pressable>
            {isOpen && (
              <View style={styles.body}>
                {!single && (
                  <Checkbox
                    label={`All of ${section}`}
                    checked={all}
                    onToggle={() => onChange(all ? selected.filter((id) => !ids.includes(id)) : [...new Set([...selected, ...ids])])}
                  />
                )}
                {inSection.map((c) => (
                  <Checkbox
                    key={c.id}
                    label={c.name}
                    radio={single}
                    checked={selected.includes(c.id)}
                    onToggle={() =>
                      onChange(
                        single ? [c.id] : selected.includes(c.id) ? selected.filter((id) => id !== c.id) : [...selected, c.id]
                      )
                    }
                  />
                ))}
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1.5, borderColor: color.border, borderRadius: radius.md, overflow: 'hidden' },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.border },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: 50, gap: space.sm, paddingHorizontal: space.md },
  pressed: { backgroundColor: color.warnSoft },
  headerText: { flex: 1, fontSize: 16, fontFamily: font.medium, color: color.text },
  chevron: { fontSize: 18, color: color.faint, width: 18, textAlign: 'center' },
  body: { paddingHorizontal: space.md, paddingBottom: space.sm, backgroundColor: color.bg },
});
