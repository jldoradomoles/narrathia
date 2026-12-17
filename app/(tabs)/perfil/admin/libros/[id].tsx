import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useAdminActionsApi, useAdminBook, type AdminBookDetail, type BookPatch } from '@/api/admin';
import { ApiError } from '@/api/client';
import { coverColors } from '@/api/books';
import { useGenres } from '@/api/genres';
import { useUploadImage } from '@/api/uploads';
import { AdminButton, AdminGate, adminStyles } from '@/components/admin';
import { ImagePickerButton } from '@/components/ImagePickerButton';
import { Screen } from '@/components/Screen';
import { Chip, Cover, ScreenHeader } from '@/components/ui';
import type { PickedImage } from '@/lib/imagePicker';
import { Colors, Fonts, Radius } from '@/theme';

const MAX_GENRES = 5;

export default function AdminEditBookScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Screen scroll={false} header={<ScreenHeader title="Editar libro" icon="book" />}>
      <AdminGate>
        <EditBook id={id} />
      </AdminGate>
    </Screen>
  );
}

/** The form's text fields, as typed. */
type Form = {
  title: string;
  author: string;
  isbn: string;
  pageCount: string;
  publisher: string;
  publishedDate: string;
  synopsis: string;
  coverUrl: string | null;
  genres: string[];
};

const formOf = (b: AdminBookDetail): Form => ({
  title: b.title,
  author: b.author,
  isbn: b.isbn ?? '',
  pageCount: b.pageCount != null ? String(b.pageCount) : '',
  publisher: b.publisher ?? '',
  publishedDate: b.publishedDate ? b.publishedDate.slice(0, 10) : '',
  synopsis: b.synopsis ?? '',
  coverUrl: b.coverUrl,
  genres: b.genres.map((g) => g.slug).sort(),
});

const orNull = (text: string) => (text.trim() ? text.trim() : null);

/** What changed between the saved book and the form, as PATCH /api/admin/books/:id takes it; a string when a value is wrong. */
function patchOf(saved: Form, form: Form): BookPatch | string {
  const patch: BookPatch = {};
  if (form.title.trim() !== saved.title) patch.title = form.title.trim();
  if (form.author.trim() !== saved.author) patch.author = form.author.trim();
  if (form.isbn.trim() !== saved.isbn) patch.isbn = orNull(form.isbn);
  if (form.pageCount.trim() !== saved.pageCount) {
    const n = form.pageCount.trim() ? Number(form.pageCount.trim()) : null;
    if (n !== null && !(Number.isInteger(n) && n > 0)) return 'Las páginas deben ser un número entero mayor que 0.';
    patch.pageCount = n;
  }
  if (form.publisher.trim() !== saved.publisher) patch.publisher = orNull(form.publisher);
  if (form.publishedDate.trim() !== saved.publishedDate) {
    const d = form.publishedDate.trim();
    if (d && !/^\d{4}(-\d{2}-\d{2})?$/.test(d)) return 'La fecha debe ser un año (1963) o una fecha (1963-06-28).';
    patch.publishedDate = d || null;
  }
  if (form.synopsis.trim() !== saved.synopsis) patch.synopsis = orNull(form.synopsis);
  if (form.coverUrl !== saved.coverUrl) patch.coverUrl = form.coverUrl;
  const genres = [...form.genres].sort();
  if (genres.join() !== saved.genres.join()) patch.genres = genres;
  if (patch.title === '' || patch.author === '') return 'El título y el autor no pueden quedar vacíos.';
  return patch;
}

function EditBook({ id }: { id: string }) {
  const book = useAdminBook(id);
  const genres = useGenres();
  const api = useAdminActionsApi();
  const { upload, uploading } = useUploadImage();
  const [saved, setSaved] = useState<Form | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [cover, setCover] = useState<PickedImage | null>(null);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  const loaded = book.state === 'ready' ? book.data : null;
  useEffect(() => {
    if (!loaded) return;
    setSaved(formOf(loaded));
    setForm(formOf(loaded));
  }, [loaded]);

  if (book.state === 'loading' || (book.state === 'ready' && !form)) {
    return <ActivityIndicator color={Colors.primary} style={styles.status} accessibilityLabel="Cargando" />;
  }
  if (book.state === 'error' || !form || !saved) {
    return <Text style={styles.statusText}>{book.state === 'error' && book.status === 404 ? 'Este libro no existe' : 'No se pudo cargar el libro'}</Text>;
  }

  const set = (key: keyof Form) => (value: string) => {
    setForm({ ...form, [key]: value });
    setMessage(null);
  };
  const toggleGenre = (slug: string) => {
    const has = form.genres.includes(slug);
    if (!has && form.genres.length >= MAX_GENRES) return;
    setForm({ ...form, genres: has ? form.genres.filter((g) => g !== slug) : [...form.genres, slug] });
    setMessage(null);
  };

  const save = async () => {
    setMessage(null);
    let next = form;
    if (cover) {
      try {
        next = { ...form, coverUrl: await upload('book-cover', cover.base64) };
      } catch {
        setMessage({ text: 'No se pudo subir la portada. Inténtalo de nuevo.', ok: false });
        return;
      }
    }
    const patch = patchOf(saved, next);
    if (typeof patch === 'string') {
      setMessage({ text: patch, ok: false });
      return;
    }
    if (Object.keys(patch).length === 0) {
      setMessage({ text: 'No has cambiado nada', ok: true });
      return;
    }
    try {
      const result = await api.editBook(id, patch);
      const fresh = formOf(result);
      setSaved(fresh);
      setForm(fresh);
      setCover(null);
      setMessage({ text: 'Cambios guardados', ok: true });
    } catch (e) {
      // The uploaded cover was not saved: the API removes it on 409; keep the picked one to try again.
      setMessage({
        text:
          e instanceof ApiError && e.status === 409
            ? 'Ese ISBN ya lo tiene otro libro'
            : e instanceof ApiError && e.status === 400
              ? 'Revisa los datos: alguno no es válido.'
              : 'No se pudieron guardar los cambios. Inténtalo de nuevo.',
        ok: false,
      });
    }
  };

  const coverUri = cover?.uri ?? form.coverUrl;
  const field = (label: string, key: keyof Form, opts: { multiline?: boolean; numeric?: boolean; placeholder?: string } = {}) => (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={form[key] as string}
        onChangeText={set(key)}
        placeholder={opts.placeholder}
        placeholderTextColor={Colors.textSecondary}
        keyboardType={opts.numeric ? 'number-pad' : 'default'}
        multiline={opts.multiline}
        style={[styles.input, opts.multiline && styles.multiline]}
      />
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={adminStyles.content} keyboardShouldPersistTaps="handled">
        <View style={[adminStyles.card, styles.coverRow]}>
          <Cover colors={coverColors(id)} width={84} height={124} uri={coverUri} />
          <View style={styles.coverActions}>
            <ImagePickerButton
              kind="book-cover"
              label={coverUri ? 'Cambiar portada' : 'Añadir portada'}
              onPicked={(image) => {
                setCover(image);
                setMessage(null);
              }}
            />
            {coverUri ? (
              <AdminButton
                label="Quitar portada"
                onPress={() => {
                  setCover(null);
                  setForm({ ...form, coverUrl: null });
                  setMessage(null);
                }}
              />
            ) : null}
          </View>
        </View>

        <View style={adminStyles.card}>
          {field('Título', 'title')}
          {field('Autor', 'author')}
          {field('ISBN', 'isbn', { numeric: true })}
          {field('Páginas', 'pageCount', { numeric: true })}
          {field('Editorial', 'publisher')}
          {field('Fecha de publicación', 'publishedDate', { placeholder: '1963 o 1963-06-28' })}
          {field('Sinopsis', 'synopsis', { multiline: true })}
        </View>

        <View style={adminStyles.card}>
          <Text style={styles.label}>{`Géneros (hasta ${MAX_GENRES})`}</Text>
          {genres.state === 'ready' ? (
            <View style={adminStyles.chips}>
              {genres.data.map((g) => (
                <Chip key={g.slug} label={g.name} active={form.genres.includes(g.slug)} onPress={() => toggleGenre(g.slug)} />
              ))}
            </View>
          ) : genres.state === 'loading' ? (
            <ActivityIndicator color={Colors.primary} />
          ) : (
            <Text style={adminStyles.meta}>No se pudieron cargar los géneros</Text>
          )}
        </View>

        {message ? <Text style={[adminStyles.error, message.ok && styles.ok]}>{message.text}</Text> : null}
        <View style={styles.saveRow}>
          <AdminButton label="Guardar cambios" tone="primary" disabled={api.busy || uploading} onPress={save} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  status: { marginTop: 24 },
  statusText: { marginTop: 24, fontFamily: Fonts.sans, fontSize: 14, color: Colors.textSecondary, textAlign: 'center' },
  coverRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  coverActions: { flex: 1, gap: 8, alignItems: 'flex-start' },
  field: { gap: 4, marginBottom: 8 },
  label: { fontFamily: Fonts.sansSemiBold, fontSize: 13, color: Colors.text },
  input: {
    borderWidth: 1,
    borderColor: Colors.chipBorder,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontFamily: Fonts.sans,
    fontSize: 14,
    color: Colors.text,
  },
  multiline: { minHeight: 110, textAlignVertical: 'top' },
  ok: { color: Colors.textSecondary },
  saveRow: { alignItems: 'center' },
});
