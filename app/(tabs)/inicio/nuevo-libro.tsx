import { useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { coverColors, type BookType, type IsbnLookup, type NewBook, type SimilarBook } from '@/api/books';
import { ApiError, BANNED_MESSAGE, isBanned } from '@/api/client';
import { useGenres } from '@/api/genres';
import { useNewBook } from '@/api/newBook';
import { useUploadImage } from '@/api/uploads';
import { Icon, type IconName } from '@/components/Icon';
import { ImagePickerButton } from '@/components/ImagePickerButton';
import { Screen } from '@/components/Screen';
import { Card, Cover, ScreenHeader, SectionBanner } from '@/components/ui';
import type { PickedImage } from '@/lib/imagePicker';
import { normalizeIsbn } from '@/lib/isbn';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

type Mode = 'scan' | 'manual';
type Existing = NonNullable<IsbnLookup['book']>;

const TYPES: { value: BookType; label: string }[] = [
  { value: 'book', label: 'Libro' },
  { value: 'comic', label: 'Cómic' },
  { value: 'manga', label: 'Manga' },
  { value: 'graphic_novel', label: 'Novela gráfica' },
];

const MAX_GENRES = 5;

type Form = {
  isbn: string;
  title: string;
  author: string;
  type: BookType;
  pages: string;
  year: string;
  publisher: string;
  synopsis: string;
  genres: string[];
  /** The cover found by a lookup (the person can remove it); kept as it came. */
  coverUrl: string | null;
  /** From a lookup: kept as it came, the form has no field for it. */
  publishedDate: string | null;
};

const EMPTY: Form = {
  isbn: '',
  title: '',
  author: '',
  type: 'book',
  pages: '',
  year: '',
  publisher: '',
  synopsis: '',
  genres: [],
  coverUrl: null,
  publishedDate: null,
};

const orNull = (value: string) => value.trim() || null;

/** The book to send, or the message that explains what to fix. */
function toNewBook(form: Form): NewBook | string {
  const title = form.title.trim();
  const author = form.author.trim();
  if (!title || !author) return 'Escribe el título y el autor o autora.';
  const isbn = form.isbn.trim() ? normalizeIsbn(form.isbn) : null;
  if (form.isbn.trim() && !isbn) return 'El ISBN no es válido.';
  const pages = form.pages.trim();
  if (pages && !(/^\d+$/.test(pages) && Number(pages) > 0)) return 'Las páginas deben ser un número mayor que 0.';
  const year = form.year.trim();
  if (year && !/^\d{4}$/.test(year)) return 'Escribe el año con cuatro cifras.';
  return {
    title,
    author,
    type: form.type,
    isbn,
    pageCount: pages ? Number(pages) : null,
    // The full date found by the lookup, unless the year was changed.
    publishedDate: !year ? null : form.publishedDate?.startsWith(year) ? form.publishedDate : year,
    publisher: orNull(form.publisher),
    synopsis: orNull(form.synopsis),
    coverUrl: form.coverUrl,
    genres: form.genres,
  };
}

export default function NewBookScreen() {
  const { lookup, create, similar, addIsbn } = useNewBook();
  const { upload } = useUploadImage();
  // Picked on the device; uploaded when the book is saved.
  const [cover, setCover] = useState<PickedImage | null>(null);
  // Set once uploaded, so trying again does not upload it twice.
  const [coverUploaded, setCoverUploaded] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('scan');
  const [form, setForm] = useState<Form>(EMPTY);
  const [notice, setNotice] = useState<string | null>(null);
  const [existing, setExisting] = useState<Existing | null>(null);
  const [searching, setSearching] = useState(false);
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  /** Catalogue books that seem to be the one being added: the person says whether it is one of them. */
  const [matches, setMatches] = useState<{ book: NewBook; items: SimilarBook[] } | null>(null);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  const chooseCover = (picked: PickedImage | null) => {
    setCover(picked);
    setCoverUploaded(null);
  };

  /** The book with the cover the person picked, uploaded now; null (with the error shown) if the upload fails. */
  const withOwnCover = async (book: NewBook): Promise<NewBook | null> => {
    if (!cover) return book;
    let url = coverUploaded;
    if (!url) {
      try {
        url = await upload('book-cover', cover.base64);
        setCoverUploaded(url);
      } catch (e) {
        setError(isBanned(e) ? BANNED_MESSAGE : 'No se pudo subir la portada. Inténtalo de nuevo.');
        return null;
      }
    }
    return { ...book, coverUrl: url };
  };

  /** Looks an ISBN up: points to the catalogue book, or fills the form with what was found. */
  const search = async (isbn: string) => {
    setSearching(true);
    setScanMessage(null);
    setError(null);
    try {
      const result = await lookup(isbn);
      if (result.book) {
        setExisting(result.book);
        return;
      }
      const found = result.found;
      setForm((f) => ({
        ...(found ? EMPTY : f),
        isbn: result.isbn,
        ...(found
          ? {
              title: found.title,
              author: found.author,
              pages: found.pageCount ? String(found.pageCount) : '',
              year: found.publishedDate?.slice(0, 4) ?? '',
              publisher: found.publisher ?? '',
              synopsis: found.synopsis ?? '',
              coverUrl: found.coverUrl,
              publishedDate: found.publishedDate,
            }
          : {}),
      }));
      setNotice(
        found
          ? 'Hemos rellenado los datos que encontramos. Revísalos antes de guardar.'
          : 'No hemos encontrado este ISBN. Rellena los datos a mano.',
      );
      setMode('manual');
    } catch (e) {
      const text =
        e instanceof ApiError && e.status === 429
          ? 'Has buscado muchos libros en poco tiempo. Espera un rato o rellena los datos a mano.'
          : 'No se pudo buscar el libro. Comprueba tu conexión e inténtalo de nuevo.';
      if (mode === 'scan') setScanMessage(text);
      else setError(text);
    } finally {
      setSearching(false);
    }
  };

  const onSave = async () => {
    const book = toNewBook(form);
    if (typeof book === 'string') {
      setError(book);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      // A book imported without ISBN would be added twice when someone scans it: ask first.
      let items: SimilarBook[] = [];
      try {
        items = await similar(book.title, book.author);
      } catch {
        // The check must not stop the person from adding the book.
      }
      if (items.length) setMatches({ book, items });
      else await addNew(book);
    } finally {
      setSaving(false);
    }
  };

  const addNew = async (book: NewBook) => {
    const full = await withOwnCover(book);
    if (!full) return;
    try {
      const id = await create(full);
      router.replace(`/biblioteca/${id}`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && book.isbn) {
        // The API deleted the uploaded cover: it is not used.
        setCoverUploaded(null);
        // Someone added it meanwhile: show that book instead.
        try {
          const result = await lookup(book.isbn);
          if (result.book) {
            setMatches(null);
            setExisting(result.book);
            return;
          }
        } catch {
          // Fall through to the generic message.
        }
      }
      setError(
        isBanned(e)
          ? BANNED_MESSAGE
          : e instanceof ApiError && e.status === 429
          ? 'Has dado de alta muchos libros hoy. Podrás añadir más mañana.'
          : 'No se pudo dar de alta el libro. Inténtalo de nuevo.',
      );
    }
  };

  /** It is this catalogue book: it gets the ISBN if it had none, and its page opens. */
  const chooseMatch = async (match: SimilarBook) => {
    if (!matches) return;
    const { book } = matches;
    setError(null);
    setSaving(true);
    try {
      if (book.isbn && !match.isbn) {
        const full = await withOwnCover(book);
        if (!full) return;
        await addIsbn(match.id, full);
      }
      router.replace(`/biblioteca/${match.id}`);
    } catch (e) {
      // 409: someone gave it an ISBN meanwhile. The book is still the right one.
      if (e instanceof ApiError && e.status === 409) router.replace(`/biblioteca/${match.id}`);
      else setError('No se pudo guardar. Inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  const addAnyway = async () => {
    if (!matches) return;
    setError(null);
    setSaving(true);
    try {
      await addNew(matches.book);
    } finally {
      setSaving(false);
    }
  };

  const startOver = () => {
    setExisting(null);
    setMatches(null);
    setForm(EMPTY);
    chooseCover(null);
    setNotice(null);
    setError(null);
    setScanMessage(null);
  };

  return (
    <Screen header={<ScreenHeader title="Dar de alta un libro" icon="plus" />}>
      <View style={styles.pad}>
        <View accessibilityRole="tablist" style={styles.tabs}>
          <ModeTab
            icon="barcode"
            label="Escanear código"
            tone={MODE_TONES.scan}
            active={mode === 'scan'}
            onPress={() => setMode('scan')}
          />
          <ModeTab
            icon="edit"
            label="Introducir a mano"
            tone={MODE_TONES.manual}
            active={mode === 'manual'}
            onPress={() => setMode('manual')}
          />
        </View>

        {existing ? (
          <ExistingBook book={existing} onAnother={startOver} />
        ) : matches ? (
          <PossibleMatches
            items={matches.items}
            saving={saving}
            error={error}
            onChoose={chooseMatch}
            onAddAnyway={addAnyway}
            onBack={() => {
              setMatches(null);
              setError(null);
              setMode('manual');
            }}
          />
        ) : mode === 'scan' ? (
          <Scanner searching={searching} message={scanMessage} onMessage={setScanMessage} onIsbn={search} />
        ) : (
          <>
            {notice ? <Text style={styles.notice}>{notice}</Text> : null}
            <BookForm
              form={form}
              set={set}
              cover={cover}
              onCover={chooseCover}
              searching={searching}
              onSearch={() => {
                const isbn = normalizeIsbn(form.isbn);
                if (isbn) search(isbn);
                else setError('El ISBN no es válido.');
              }}
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dar de alta"
              accessibilityState={{ busy: saving, disabled: saving }}
              onPress={onSave}
              disabled={saving}
              style={({ pressed }) => [styles.save, (pressed || saving) && { opacity: 0.9 }]}
            >
              {saving ? (
                <ActivityIndicator color={Colors.white} />
              ) : (
                <Icon name="check" size={18} color={Colors.white} strokeWidth={2.4} />
              )}
              <Text style={styles.saveText}>Dar de alta</Text>
            </Pressable>
          </>
        )}
      </View>
    </Screen>
  );
}

/** The same colours as the sections of Comunidad (`SectionSwitch`): scanning blue, typing by hand wine. */
const MODE_TONES = {
  scan: { normal: Colors.blue, selected: Colors.blueDark },
  manual: { normal: Colors.primary, selected: Colors.primaryDark },
} as const;

type ModeTone = (typeof MODE_TONES)[keyof typeof MODE_TONES];

/** The open mode is filled with the darker shade; the other only has the border and text of its colour. */
function ModeTab({
  icon,
  label,
  tone,
  active,
  onPress,
}: {
  icon: IconName;
  label: string;
  tone: ModeTone;
  active: boolean;
  onPress: () => void;
}) {
  const color = active ? Colors.white : tone.normal;
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[
        styles.tab,
        active
          ? { backgroundColor: tone.selected, borderColor: tone.selected, boxShadow: Shadows.raised }
          : { backgroundColor: Colors.card, borderColor: tone.normal },
      ]}
    >
      <Icon name={icon} size={16} color={color} />
      <Text style={[styles.tabText, { color }, active && styles.tabTextActive]}>{label}</Text>
    </Pressable>
  );
}

/** The camera, reading EAN-13 barcodes until one is a book's ISBN. */
function Scanner({
  searching,
  message,
  onMessage,
  onIsbn,
}: {
  searching: boolean;
  message: string | null;
  onMessage: (text: string | null) => void;
  onIsbn: (isbn: string) => void;
}) {
  const [permission, requestPermission] = useCameraPermissions();
  // The camera reports the same code many times a second: handle each one once.
  const last = useRef<string | null>(null);

  if (!permission) {
    return (
      <Card style={styles.block}>
        <ActivityIndicator color={Colors.primary} />
      </Card>
    );
  }

  if (!permission.granted) {
    return (
      <Card style={[styles.block, styles.center]}>
        <Icon name="barcode" size={34} color={Colors.primary} />
        <Text style={styles.centerText}>
          {permission.canAskAgain
            ? 'Necesitamos la cámara para leer el código de barras del libro.'
            : 'Activa el permiso de cámara de Narrathia en los ajustes del móvil para escanear libros.'}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => (permission.canAskAgain ? requestPermission() : Linking.openSettings())}
          style={({ pressed }) => [styles.secondary, pressed && { opacity: 0.85 }]}
        >
          <Text style={styles.secondaryText}>{permission.canAskAgain ? 'Permitir cámara' : 'Abrir ajustes'}</Text>
        </Pressable>
      </Card>
    );
  }

  const onScanned = ({ data }: BarcodeScanningResult) => {
    if (data === last.current) return;
    last.current = data;
    const isbn = normalizeIsbn(data);
    if (!isbn) {
      onMessage('Ese código no es el ISBN de un libro.');
      return;
    }
    // Allow the same code again if this search fails.
    last.current = null;
    onIsbn(isbn);
  };

  return (
    <View style={styles.block}>
      <View style={styles.cameraFrame}>
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['ean13'] }}
          onBarcodeScanned={searching ? undefined : onScanned}
        />
        <View pointerEvents="none" style={styles.aim} />
        {searching ? (
          <View style={styles.searching}>
            <ActivityIndicator color={Colors.white} />
            <Text style={styles.searchingText}>Buscando el libro…</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.hint}>Apunta al código de barras de la contraportada.</Text>
      {message ? <Text style={styles.error}>{message}</Text> : null}
    </View>
  );
}

function ExistingBook({ book, onAnother }: { book: Existing; onAnother: () => void }) {
  return (
    <Card style={[styles.block, styles.center]}>
      <Cover colors={coverColors(book.id)} width={70} height={96} />
      <Text style={styles.existingTitle}>Este libro ya está en Narrathia</Text>
      <Text style={styles.centerText}>
        {book.title} · {book.author}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Ver ficha"
        onPress={() => router.replace(`/biblioteca/${book.id}`)}
        style={({ pressed }) => [styles.save, styles.full, pressed && { opacity: 0.9 }]}
      >
        <Icon name="book" size={18} color={Colors.white} />
        <Text style={styles.saveText}>Ver ficha</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onAnother} hitSlop={8}>
        <Text style={styles.link}>Dar de alta otro libro</Text>
      </Pressable>
    </Card>
  );
}

function PossibleMatches({
  items,
  saving,
  error,
  onChoose,
  onAddAnyway,
  onBack,
}: {
  items: SimilarBook[];
  saving: boolean;
  error: string | null;
  onChoose: (book: SimilarBook) => void;
  onAddAnyway: () => void;
  onBack: () => void;
}) {
  return (
    <Card style={[styles.block, styles.center]}>
      <Text style={styles.existingTitle}>¿Es alguno de estos libros?</Text>
      <Text style={styles.centerText}>
        Ya hay en Narrathia libros con el mismo título y autor. Si es uno de ellos, no hace falta darlo de alta.
      </Text>
      {items.map((book) => (
        <View key={book.id} style={styles.matchRow}>
          <Cover colors={coverColors(book.id)} width={44} height={60} />
          <View style={styles.flex}>
            <Text style={styles.matchTitle} numberOfLines={2}>
              {book.title}
            </Text>
            <Text style={styles.matchAuthor} numberOfLines={1}>
              {book.author}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Es este: ${book.title}`}
            accessibilityState={{ disabled: saving }}
            disabled={saving}
            onPress={() => onChoose(book)}
            style={({ pressed }) => [styles.matchButton, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.secondaryText}>Es este</Text>
          </Pressable>
        </View>
      ))}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="No, es otro libro"
        accessibilityState={{ busy: saving, disabled: saving }}
        disabled={saving}
        onPress={onAddAnyway}
        style={({ pressed }) => [styles.save, styles.full, (pressed || saving) && { opacity: 0.9 }]}
      >
        {saving ? <ActivityIndicator color={Colors.white} /> : <Icon name="plus" size={18} color={Colors.white} />}
        <Text style={styles.saveText}>No, es otro libro</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Volver al formulario" onPress={onBack} hitSlop={8}>
        <Text style={styles.link}>Volver al formulario</Text>
      </Pressable>
    </Card>
  );
}

function BookForm({
  form,
  set,
  cover,
  onCover,
  searching,
  onSearch,
}: {
  form: Form;
  set: <K extends keyof Form>(key: K, value: Form[K]) => void;
  /** The cover picked on the device, shown instead of the one found. */
  cover: PickedImage | null;
  onCover: (picked: PickedImage | null) => void;
  searching: boolean;
  onSearch: () => void;
}) {
  const genres = useGenres();
  const toggleGenre = (slug: string) =>
    set('genres', form.genres.includes(slug) ? form.genres.filter((g) => g !== slug) : [...form.genres, slug]);

  return (
    <>
      <Card style={styles.block}>
        <SectionBanner icon="book" title="Datos del libro" />
        <View style={styles.coverRow}>
          <View
            accessible={!!(cover || form.coverUrl)}
            accessibilityLabel={cover ? 'Portada elegida' : form.coverUrl ? 'Portada encontrada' : undefined}
          >
            <Cover colors={coverColors(form.isbn || form.title)} uri={cover?.uri ?? form.coverUrl} width={70} height={96} />
          </View>
          <View style={styles.coverActions}>
            <ImagePickerButton
              kind="book-cover"
              label={cover || form.coverUrl ? 'Cambiar portada' : 'Añadir portada'}
              onPicked={onCover}
              style={styles.coverButton}
            />
            {cover || form.coverUrl ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Quitar portada"
                onPress={() => (cover ? onCover(null) : set('coverUrl', null))}
                hitSlop={8}
              >
                <Text style={styles.link}>Quitar portada</Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        <Field label="ISBN">
          <View style={styles.isbnRow}>
            <Input
              label="ISBN"
              value={form.isbn}
              onChangeText={(v) => set('isbn', v)}
              keyboardType="numeric"
              placeholder="978…"
              style={styles.flex}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Buscar ISBN"
              accessibilityState={{ busy: searching, disabled: searching }}
              disabled={searching}
              onPress={onSearch}
              style={({ pressed }) => [styles.searchButton, pressed && { opacity: 0.85 }]}
            >
              {searching ? (
                <ActivityIndicator color={Colors.primary} />
              ) : (
                <Icon name="search" size={17} color={Colors.primary} />
              )}
            </Pressable>
          </View>
        </Field>
        <Field label="Título *">
          <Input label="Título" value={form.title} onChangeText={(v) => set('title', v)} />
        </Field>
        <Field label="Autor o autora *">
          <Input label="Autor o autora" value={form.author} onChangeText={(v) => set('author', v)} />
        </Field>

        <Field label="Tipo">
          <View accessibilityRole="radiogroup" style={styles.options}>
            {TYPES.map((t) => (
              <Option
                key={t.value}
                role="radio"
                label={t.label}
                selected={form.type === t.value}
                onPress={() => set('type', t.value)}
              />
            ))}
          </View>
        </Field>

        <View style={styles.pair}>
          <Field label="Páginas" style={styles.flex}>
            <Input label="Páginas" value={form.pages} onChangeText={(v) => set('pages', v)} keyboardType="numeric" />
          </Field>
          <Field label="Año de publicación" style={styles.flex}>
            <Input
              label="Año de publicación"
              value={form.year}
              onChangeText={(v) => set('year', v)}
              keyboardType="numeric"
              maxLength={4}
              placeholder="aaaa"
            />
          </Field>
        </View>
        <Field label="Editorial">
          <Input label="Editorial" value={form.publisher} onChangeText={(v) => set('publisher', v)} />
        </Field>
      </Card>

      <Card style={styles.block}>
        <SectionBanner icon="bookmark" title="Géneros" />
        <Text style={styles.hint}>Elige hasta {MAX_GENRES}.</Text>
        {genres.state === 'ready' ? (
          <View style={styles.options}>
            {genres.data.map((g) => {
              const selected = form.genres.includes(g.slug);
              return (
                <Option
                  key={g.slug}
                  role="checkbox"
                  label={g.name}
                  selected={selected}
                  disabled={!selected && form.genres.length >= MAX_GENRES}
                  onPress={() => toggleGenre(g.slug)}
                />
              );
            })}
          </View>
        ) : genres.state === 'loading' ? (
          <ActivityIndicator color={Colors.primary} />
        ) : (
          <Pressable accessibilityRole="button" onPress={genres.reload} hitSlop={8}>
            <Text style={styles.link}>No se pudieron cargar los géneros. Reintentar</Text>
          </Pressable>
        )}
      </Card>

      <Card style={styles.block}>
        <SectionBanner icon="fileText" title="Sinopsis" />
        <Input
          label="Sinopsis"
          value={form.synopsis}
          onChangeText={(v) => set('synopsis', v)}
          multiline
          style={styles.synopsis}
        />
      </Card>
    </>
  );
}

function Field({ label, children, style }: { label: string; children: ReactNode; style?: object }) {
  return (
    <View style={[styles.field, style]}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {children}
    </View>
  );
}

function Input({
  label,
  style,
  ...props
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  keyboardType?: 'numeric';
  placeholder?: string;
  maxLength?: number;
  multiline?: boolean;
  style?: object;
}) {
  return (
    <TextInput
      accessibilityLabel={label}
      placeholderTextColor={Colors.placeholder}
      textAlignVertical={props.multiline ? 'top' : 'center'}
      style={[styles.input, style]}
      {...props}
    />
  );
}

function Option({
  role,
  label,
  selected,
  disabled = false,
  onPress,
}: {
  role: 'radio' | 'checkbox';
  label: string;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={role === 'radio' ? { selected, disabled } : { checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.option, selected && styles.optionActive, disabled && styles.optionDisabled]}
    >
      <Text style={[styles.optionText, selected && styles.optionTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 8 },
  block: { marginTop: 14 },
  tabs: { flexDirection: 'row', gap: 10 },
  tab: {
    flex: 1,
    height: 40,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  tabText: { fontFamily: Fonts.sansMedium, fontSize: 13 },
  tabTextActive: { fontFamily: Fonts.sansSemiBold },
  cameraFrame: {
    height: 280,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    backgroundColor: Colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aim: {
    width: '78%',
    height: 110,
    borderRadius: Radius.md,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.85)',
  },
  searching: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(42,18,24,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  searchingText: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.white },
  hint: { marginTop: 8, fontFamily: Fonts.sansItalic, fontSize: 12, color: Colors.textMuted, textAlign: 'center' },
  center: { alignItems: 'center', gap: 12 },
  centerText: { fontFamily: Fonts.sans, fontSize: 14, lineHeight: 20, color: Colors.textBody, textAlign: 'center' },
  matchRow: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    backgroundColor: Colors.white,
  },
  matchTitle: { fontFamily: Fonts.serifSemiBold, fontSize: 15, color: Colors.text },
  matchAuthor: { marginTop: 2, fontFamily: Fonts.sans, fontSize: 12.5, color: Colors.textMuted },
  matchButton: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.chipBorderStrong,
    backgroundColor: Colors.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  existingTitle: { fontFamily: Fonts.serifSemiBold, fontSize: 18, color: Colors.primary, textAlign: 'center' },
  notice: {
    marginTop: 14,
    padding: 12,
    borderRadius: Radius.md,
    backgroundColor: Colors.chip,
    fontFamily: Fonts.sansMedium,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.textSecondary,
  },
  coverRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 12 },
  coverActions: { flex: 1, alignItems: 'flex-start', gap: 10 },
  coverButton: { alignSelf: 'flex-start' },
  field: { marginBottom: 12, gap: 6 },
  fieldLabel: { fontFamily: Fonts.sansSemiBold, fontSize: 12.5, color: Colors.text },
  input: {
    minHeight: 42,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.chipBorder,
    backgroundColor: Colors.white,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontFamily: Fonts.sans,
    fontSize: 14,
    color: Colors.text,
  },
  synopsis: { minHeight: 120 },
  isbnRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: Colors.chipBorderStrong,
    backgroundColor: Colors.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pair: { flexDirection: 'row', gap: 10 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  option: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.chipBorder,
    backgroundColor: Colors.card,
  },
  optionActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  optionDisabled: { opacity: 0.45 },
  optionText: { fontFamily: Fonts.sansMedium, fontSize: 12.5, color: Colors.textSecondary },
  optionTextActive: { color: Colors.white, fontFamily: Fonts.sansSemiBold },
  error: { marginTop: 12, fontFamily: Fonts.sansMedium, fontSize: 13, color: Colors.primary, textAlign: 'center' },
  save: {
    marginTop: 16,
    height: 50,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    boxShadow: Shadows.raised,
  },
  full: { alignSelf: 'stretch', marginTop: 4 },
  saveText: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.white },
  secondary: {
    height: 44,
    paddingHorizontal: 22,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.chipBorderStrong,
    backgroundColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: { fontFamily: Fonts.sansSemiBold, fontSize: 14, color: Colors.primary },
  link: { fontFamily: Fonts.sansSemiBold, fontSize: 13.5, color: Colors.primary, textAlign: 'center' },
});
