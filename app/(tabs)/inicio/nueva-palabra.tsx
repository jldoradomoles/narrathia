import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { router } from 'expo-router';
import { lookupWord, RaeError, type RaeResult, type RaeSense } from '@/api/rae';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Card, Chip, ScreenHeader } from '@/components/ui';
import { parseSynonyms, WORD_CATEGORIES } from '@/lib/glossary';
import { useGlossary } from '@/store/glossary';
import { Colors, Fonts, Radius, Shadows, Spacing } from '@/theme';

/** Adds a word to the glossary: its details come from the dictionary of the RAE or are written by hand. */
export default function NuevaPalabraScreen() {
  const { status, add } = useGlossary();
  const [word, setWord] = useState('');
  const [meaning, setMeaning] = useState('');
  const [category, setCategory] = useState('');
  const [example, setExample] = useState('');
  const [synonyms, setSynonyms] = useState('');
  const [searching, setSearching] = useState(false);
  const [result, setResult] = useState<RaeResult | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Only the answer to the last search counts, and none does once the word is changed.
  const search = useRef(0);

  const changeWord = (text: string) => {
    search.current += 1;
    setWord(text);
    setSearching(false);
    setResult(null);
    setSearchError(null);
    setError(null);
  };

  const lookUp = async (text: string) => {
    if (!text.trim()) return;
    changeWord(text);
    const mine = search.current;
    setSearching(true);
    try {
      const found = await lookupWord(text);
      if (mine === search.current) setResult(found);
    } catch (e) {
      if (mine !== search.current) return;
      setSearchError(
        e instanceof RaeError && e.limited
          ? 'Has hecho muchas búsquedas. Espera un poco o escribe tú el significado.'
          : 'No se pudo consultar el diccionario. Inténtalo de nuevo o escribe tú el significado.',
      );
    }
    if (mine === search.current) setSearching(false);
  };

  const choose = (sense: RaeSense) => {
    changeWord(sense.word);
    setMeaning(sense.meaning);
    setCategory(sense.category);
    setExample(sense.example);
    setSynonyms(sense.synonyms.join(', '));
  };

  const canSearch = word.trim().length > 0 && !searching;
  const canSave = word.trim().length > 0 && meaning.trim().length > 0 && status === 'ready' && !saving;

  const save = async () => {
    setSaving(true);
    setError(null);
    const outcome = await add({ word, meaning, category, example, synonyms: parseSynonyms(synonyms) });
    setSaving(false);
    if (outcome === 'saved') router.dismissTo('/inicio/glosario');
    else {
      setError(
        outcome === 'duplicate'
          ? 'Ya tienes esta palabra en tu glosario.'
          : 'No se pudo guardar la palabra. Inténtalo de nuevo.',
      );
    }
  };

  return (
    <Screen scroll={false} header={<ScreenHeader title="Añadir palabra" icon="book" />}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Card style={styles.section}>
            <Field
              label="Palabra"
              value={word}
              onChangeText={changeWord}
              maxLength={80}
              placeholder="Ej. efímero"
              autoCapitalize="none"
              returnKeyType="search"
              onSubmitEditing={() => void lookUp(word)}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Buscar en la RAE"
              accessibilityState={{ disabled: !canSearch }}
              disabled={!canSearch}
              onPress={() => void lookUp(word)}
              style={[styles.lookUp, !canSearch && styles.lookUpDisabled]}
            >
              <Icon name="search" size={15} color={Colors.primary} strokeWidth={2} />
              <Text style={styles.lookUpText}>Buscar en la RAE</Text>
            </Pressable>
            {searching ? <ActivityIndicator color={Colors.primary} /> : null}
            {searchError ? <Text style={styles.error}>{searchError}</Text> : null}
            {result?.senses.length ? (
              <View style={styles.senses}>
                {result.corrected ? (
                  <Text style={styles.hint}>
                    {`«${word.trim()}» no está en el diccionario. Te mostramos «${result.corrected}».`}
                  </Text>
                ) : null}
                <Text style={styles.label}>Elige un significado</Text>
                {result.senses.map((sense, i) => (
                  <Pressable
                    key={i}
                    accessibilityRole="button"
                    onPress={() => choose(sense)}
                    style={({ pressed }) => [styles.sense, pressed && styles.pressed]}
                  >
                    {sense.category ? <Text style={styles.senseCategory}>{sense.category}</Text> : null}
                    <Text style={styles.senseText}>{sense.meaning}</Text>
                  </Pressable>
                ))}
              </View>
            ) : result ? (
              <View style={styles.senses}>
                <Text style={styles.hint}>
                  {result.suggestions.length
                    ? `«${word.trim()}» no está en el diccionario. ¿Querías decir…?`
                    : `«${word.trim()}» no está en el diccionario. Revisa cómo está escrita o escribe tú el significado.`}
                </Text>
                <View style={styles.chips}>
                  {result.suggestions.map((s) => (
                    <Chip key={s} label={s} tone="soft" onPress={() => void lookUp(s)} />
                  ))}
                </View>
              </View>
            ) : null}
          </Card>
          <Card style={styles.section}>
            <Field
              label="Significado"
              value={meaning}
              onChangeText={setMeaning}
              maxLength={1000}
              multiline
              placeholder="Explícalo con tus palabras o búscalo en la RAE"
            />
            <View style={styles.field}>
              <Text style={styles.label}>Categoría gramatical (opcional)</Text>
              <View style={styles.chips}>
                {WORD_CATEGORIES.map((c) => (
                  <Chip key={c} label={c} active={category === c} onPress={() => setCategory(category === c ? '' : c)} />
                ))}
              </View>
            </View>
            <Field
              label="Ejemplo"
              optional
              value={example}
              onChangeText={setExample}
              maxLength={500}
              multiline
              placeholder="Una frase con la palabra"
            />
            <Field
              label="Sinónimos"
              optional
              value={synonyms}
              onChangeText={setSynonyms}
              maxLength={300}
              autoCapitalize="none"
              placeholder="Separados por comas"
            />
          </Card>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {status === 'error' ? <Text style={styles.error}>No se pudo cargar tu glosario</Text> : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Guardar palabra"
            accessibilityState={{ disabled: !canSave }}
            disabled={!canSave}
            onPress={() => void save()}
            style={[styles.button, !canSave && styles.buttonDisabled]}
          >
            <Text style={styles.buttonText}>{saving ? 'Guardando…' : 'Guardar palabra'}</Text>
          </Pressable>
          <Text style={styles.note}>Tus palabras se guardan solo en este móvil.</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function Field({ label, optional, ...input }: { label: string; optional?: boolean } & TextInputProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{optional ? `${label} (opcional)` : label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={Colors.placeholder}
        {...input}
        style={[styles.input, input.multiline && styles.multiline]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: Spacing.xxxl, gap: Spacing.md },
  section: { gap: Spacing.md },
  field: { gap: Spacing.xs },
  label: { fontFamily: Fonts.sansMedium, fontSize: 13, color: Colors.textBody },
  input: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.divider,
    borderRadius: Radius.sm + 4,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    fontFamily: Fonts.sans,
    fontSize: 15,
    color: Colors.text,
  },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
  lookUp: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.primary,
  },
  lookUpDisabled: { opacity: 0.45 },
  lookUpText: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.primary },
  senses: { gap: 8 },
  sense: { gap: 3, padding: 12, borderRadius: Radius.md, backgroundColor: Colors.chip },
  senseCategory: { fontFamily: Fonts.sansSemiBold, fontSize: 11, color: Colors.primary },
  senseText: { fontFamily: Fonts.sans, fontSize: 13, lineHeight: 19, color: Colors.text },
  pressed: { opacity: 0.8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hint: { fontFamily: Fonts.sans, fontSize: 13, lineHeight: 19, color: Colors.textSecondary },
  error: { fontFamily: Fonts.sans, fontSize: 13, color: Colors.primary, textAlign: 'center' },
  button: {
    marginTop: Spacing.sm,
    borderRadius: Radius.md,
    paddingVertical: Spacing.md + 2,
    alignItems: 'center',
    backgroundColor: Colors.primary,
    boxShadow: Shadows.raised,
  },
  buttonDisabled: { backgroundColor: Colors.track, boxShadow: 'none' },
  buttonText: { fontFamily: Fonts.sansSemiBold, fontSize: 15, color: Colors.white },
  note: { fontFamily: Fonts.sans, fontSize: 11.5, color: Colors.textMuted, textAlign: 'center' },
});
