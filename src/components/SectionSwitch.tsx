import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

/** The first section is blue and the second wine; the one showing is filled with the darker shade, the other only outlined. */
const TONES = [
  { normal: Colors.blue, selected: Colors.blueDark },
  { normal: Colors.primary, selected: Colors.primaryDark },
] as const;

type Option<T extends string> = { value: T; label: string };

/** The switch between the two sections of a tab (Foro | Clubes, Retos | Ranking). */
export function SectionSwitch<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly [Option<T>, Option<T>];
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <View style={styles.switch}>
      {options.map((o, i) => {
        const tone = TONES[i];
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(o.value)}
            style={[
              styles.option,
              selected
                ? { backgroundColor: tone.selected, borderColor: tone.selected, boxShadow: Shadows.raised }
                : { backgroundColor: Colors.card, borderColor: tone.normal },
            ]}
          >
            <Text style={[styles.text, selected ? styles.textSelected : { color: tone.normal }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  switch: { flex: 1, flexDirection: 'row', alignSelf: 'center', marginHorizontal: 12, gap: 10 },
  option: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: Radius.pill, borderWidth: 1.5 },
  text: { fontFamily: Fonts.sansMedium, fontSize: 14 },
  textSelected: { fontFamily: Fonts.sansSemiBold, color: Colors.white },
});
