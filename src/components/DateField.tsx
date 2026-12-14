import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { dateOfIsoDay, formatDay, toIsoDay } from '@/lib/dates';
import { Colors, Fonts, Radius } from '@/theme';
import { Icon } from './Icon';

/**
 * A day picked with the native picker: a dialog on Android, an inline calendar on iOS.
 * `value` and `onChange` use 'YYYY-MM-DD'; null means no day chosen.
 */
export function DateField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string | null;
  onChange: (day: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Date>(() => (value ? dateOfIsoDay(value) : new Date()));
  const today = new Date();

  const show = () => {
    const current = value ? dateOfIsoDay(value) : new Date();
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: current,
        mode: 'date',
        maximumDate: today,
        onValueChange: (_event, date) => onChange(toIsoDay(date)),
      });
      return;
    }
    setDraft(current);
    setOpen((o) => !o);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.field}>
        <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={show} style={styles.press}>
          <Text style={[styles.value, !value && styles.placeholder]}>{value ? formatDay(value) : 'dd/mm/aaaa'}</Text>
          <Icon name="calendarDots" size={18} color={Colors.primary} />
        </Pressable>
        {value ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Borrar ${label.toLowerCase()}`}
            onPress={() => onChange(null)}
            hitSlop={8}
            style={styles.clear}
          >
            <Icon name="x" size={14} color={Colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
      {open ? (
        <View style={styles.inline}>
          <DateTimePicker
            testID="date-picker"
            value={draft}
            mode="date"
            display="inline"
            maximumDate={today}
            locale="es-ES"
            accentColor={Colors.primary}
            onValueChange={(_event, date) => {
              setDraft(date);
              onChange(toIsoDay(date));
            }}
          />
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              onChange(toIsoDay(draft));
              setOpen(false);
            }}
            hitSlop={8}
            style={styles.done}
          >
            <Text style={styles.doneText}>Listo</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  field: {
    height: 40,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.chipBorderStrong,
    backgroundColor: Colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 8,
  },
  press: { flex: 1, height: '100%', flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingRight: 6, gap: 6 },
  value: { flex: 1, fontFamily: Fonts.sans, fontSize: 13.5, color: Colors.text },
  placeholder: { color: Colors.placeholder },
  clear: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.chip },
  inline: { marginTop: 8, borderRadius: Radius.md, backgroundColor: Colors.white, borderWidth: 1, borderColor: Colors.cardBorder },
  done: { alignSelf: 'flex-end', paddingHorizontal: 14, paddingVertical: 8 },
  doneText: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.primary },
});
