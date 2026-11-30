# Narrathia — Base Project Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Crear el esqueleto técnico de Narrathia: proyecto Expo con TypeScript, navegación de 5 tabs, sistema de tema con la paleta de marca y estructura de carpetas lista para escalar.

**Architecture:** Expo SDK 53 (Managed Workflow) con Expo Router v4 para navegación file-based. Las 5 secciones principales (Biblioteca, Diario, Descubrir, Comunidad, Perfil) se montan como tabs dentro del grupo `app/(tabs)/`. El tema vive en `src/theme/` como constantes TypeScript puras, sin dependencias externas, listo para recibir el diseño visual.

**Tech Stack:** Expo SDK 53, Expo Router v4, TypeScript (strict), Zustand 5, expo-camera, Jest + @testing-library/react-native

**Spec:** `docs/superpowers/plans/2026-11-30-narrathia-base.md` (este documento) + descripción en `references/description.docx`

## Global Constraints

- Target: iOS 16+ y Android 10+ (API 29+)
- Lenguaje: TypeScript con `strict: true`; sin `any` explícitos
- Expo Managed Workflow; no ejectar a bare sin motivo
- Nombre de paquete iOS: `com.narrathia.app`; Android: `com.narrathia.app`
- Colores de marca exactos según spec: `#0B2D5C`, `#8B0E2E`, `#E63946`, `#D4A017`, `#F9E8C9`, `#16A6C9`, `#FFC72C`
- Nombres de tabs en español: Biblioteca, Diario, Descubrir, Comunidad, Perfil
- Sin lógica de negocio ni backend en esta fase; solo estructura y placeholders

## Review Focus

- **Rutas de Expo Router mal nombradas:** un archivo `app/(tabs)/biblioteca.tsx` crea tab correctamente, pero `app/(tabs)/biblioteca/index.tsx` crea una subcarpeta navegable — mantener consistencia con subcarpeta para permitir rutas anidadas futuras (ej. `biblioteca/[id]`). Verificar en Task 4 que cada tab usa la estructura `section/index.tsx`.
- **Tipos de colores sin restricción:** exportar los colores como `Record<string, string>` permite usar claves inexistentes sin error. Usar un objeto `as const` y derivar el tipo `ColorKey` para que TypeScript infiera las claves válidas. Verificar en Task 3.
- **Tab bar visible en pantallas de detalle futuras:** Expo Router oculta el tab bar en rutas fuera de `(tabs)` automáticamente, pero un `Stack` mal configurado en el root layout puede sobreponerlo. Verificar en Task 4 que el root `_layout.tsx` usa `<Stack>` sin `headerShown` global que interfiera.
- **Zustand store sin persist:** el store base no persiste datos entre cierres de app. Para el MVP esto es aceptable, pero el store debe estar estructurado para añadir `persist` middleware después sin romper los tipos. Verificar en Task 5 que los stores usan `create<T>()` con tipo explícito.
- **expo-camera permisos no declarados en app.json:** sin los campos `ios.infoPlist.NSCameraUsageDescription` y `android.permissions` correctos, la app es rechazada en revisión de tienda. Incluir en Task 2 aunque la cámara no se use todavía.

---

## File Structure

### Archivos nuevos
```
app/
  _layout.tsx                          — Root layout (Stack + provider de tema)
  (tabs)/
    _layout.tsx                        — Tab bar con 5 tabs
    biblioteca/
      index.tsx                        — Pantalla placeholder Biblioteca
    diario/
      index.tsx                        — Pantalla placeholder Diario
    descubrir/
      index.tsx                        — Pantalla placeholder Descubrir
    comunidad/
      index.tsx                        — Pantalla placeholder Comunidad
    perfil/
      index.tsx                        — Pantalla placeholder Perfil

src/
  theme/
    colors.ts                          — Paleta Narrathia como const
    typography.ts                      — Escala tipográfica
    spacing.ts                         — Escala de espaciado (4, 8, 12, 16, 24, 32, 48)
    index.ts                           — Re-exports
  types/
    index.ts                           — Tipos globales (ReadingStatus, BookType, etc.)
  store/
    books.ts                           — Store Zustand para biblioteca (shell)
    diary.ts                           — Store Zustand para diario (shell)
    index.ts                           — Re-exports de stores
  components/
    index.ts                           — Barrel vacío (listo para componentes)

docs/
  superpowers/
    plans/
      2026-11-30-narrathia-base.md     — Este plan
```

### Archivos modificados
```
app.json           — name, slug, bundle IDs, permisos de cámara, splash
tsconfig.json      — strict: true, paths alias @/*
package.json       — tras instalar dependencias
.gitignore         — estándar Expo + node_modules
```

---

## Task 1: Inicializar proyecto Expo con Expo Router

**Files:**
- Create: `app.json`, `package.json`, `tsconfig.json`, `.gitignore`, `app/_layout.tsx`, `app/(tabs)/_layout.tsx`, `app/(tabs)/index.tsx`, `app/(tabs)/explore.tsx` (generados por template, se reemplazan en Task 4)

**Interfaces:**
- Produces: proyecto Expo arrancable con `npx expo start`; git repo inicializado con primer commit

- [ ] **Step 1: Verificar que el directorio de trabajo es el correcto**

```bash
# Debe mostrar C:\Users\Usuario\Documents\repos\narrathia
pwd
```

Expected: path termina en `narrathia`

- [ ] **Step 2: Crear proyecto Expo con template tabs (incluye Expo Router preconfigurado)**

```bash
npx create-expo-app@latest . --template tabs
```

Cuando pregunte si sobreescribir archivos existentes, responder `y`. El template `tabs` genera una app funcional con Expo Router y dos tabs de ejemplo que reemplazaremos en Task 4.

Expected: `package.json` creado con `expo`, `expo-router`, `react`, `react-native`

- [ ] **Step 3: Verificar que el proyecto arranca**

```bash
npx expo start --no-dev-client
```

Expected: QR code aparece en terminal y la app carga en Expo Go. Ctrl+C para salir.

- [ ] **Step 4: Configurar `app.json`**

Reemplazar el contenido de `app.json` para reflejar la identidad de Narrathia:

```json
{
  "expo": {
    "name": "Narrathia",
    "slug": "narrathia",
    "version": "0.1.0",
    "orientation": "portrait",
    "icon": "./assets/images/icon.png",
    "scheme": "narrathia",
    "userInterfaceStyle": "automatic",
    "splash": {
      "image": "./assets/images/splash-icon.png",
      "resizeMode": "contain",
      "backgroundColor": "#0B2D5C"
    },
    "ios": {
      "supportsTablet": false,
      "bundleIdentifier": "com.narrathia.app",
      "infoPlist": {
        "NSCameraUsageDescription": "Narrathia usa la cámara para escanear el código de barras de tus libros y cómics."
      }
    },
    "android": {
      "adaptiveIcon": {
        "foregroundImage": "./assets/images/adaptive-icon.png",
        "backgroundColor": "#0B2D5C"
      },
      "package": "com.narrathia.app",
      "permissions": ["CAMERA"]
    },
    "web": {
      "bundler": "metro",
      "output": "static",
      "favicon": "./assets/images/favicon.png"
    },
    "plugins": [
      "expo-router",
      "expo-camera"
    ],
    "experiments": {
      "typedRoutes": true
    }
  }
}
```

- [ ] **Step 5: Inicializar git**

```bash
git init
git add .
git commit -m "feat: scaffold Expo project with Expo Router tabs template

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

Expected: commit creado con todos los archivos del template

---

## Task 2: Instalar dependencias y configurar TypeScript strict

**Files:**
- Modify: `package.json`, `tsconfig.json`

**Interfaces:**
- Consumes: proyecto Expo del Task 1
- Produces: `zustand` y `expo-camera` instalados; `tsconfig.json` con `strict: true` y alias `@/*`; el compilador no reporta errores con `npx tsc --noEmit`

- [ ] **Step 1: Instalar Zustand**

```bash
npx expo install zustand
```

Expected: `zustand` aparece en `dependencies` de `package.json`

- [ ] **Step 2: Instalar expo-camera**

```bash
npx expo install expo-camera
```

Expected: `expo-camera` aparece en `dependencies`

- [ ] **Step 3: Configurar TypeScript strict con alias de paths**

Reemplazar `tsconfig.json`:

```json
{
  "extends": "expo/tsconfig.base",
  "compilerOptions": {
    "strict": true,
    "baseUrl": ".",
    "paths": {
      "@/*": ["src/*"]
    }
  },
  "include": [
    "**/*.ts",
    "**/*.tsx",
    ".expo/types/**/*.d.ts",
    "expo-env.d.ts"
  ]
}
```

- [ ] **Step 4: Verificar que TypeScript no reporta errores**

```bash
npx tsc --noEmit
```

Expected: sin errores (puede haber warnings del template que se resolverán al limpiar en Task 4)

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json tsconfig.json
git commit -m "chore: install zustand, expo-camera; enable TypeScript strict mode

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Task 3: Sistema de tema — colores, tipografía y espaciado

**Files:**
- Create: `src/theme/colors.ts`, `src/theme/typography.ts`, `src/theme/spacing.ts`, `src/theme/index.ts`
- Create: `src/theme/__tests__/theme.test.ts`

**Interfaces:**
- Consumes: nada de tasks anteriores
- Produces:
  - `Colors` objeto `as const` exportado desde `src/theme/colors.ts`
  - `ColorKey` tipo derivado: `keyof typeof Colors`
  - `Typography` objeto `as const` exportado desde `src/theme/typography.ts`
  - `Spacing` objeto `as const` exportado desde `src/theme/spacing.ts`
  - Re-export de los tres desde `src/theme/index.ts`

- [ ] **Step 1: Escribir el test de tema**

Crear `src/theme/__tests__/theme.test.ts`:

```typescript
import { Colors, Typography, Spacing } from '../index';

describe('Theme', () => {
  it('Colors contains all brand hex values', () => {
    expect(Colors.nightBlue).toBe('#0B2D5C');
    expect(Colors.burgundy).toBe('#8B0E2E');
    expect(Colors.comicRed).toBe('#E63946');
    expect(Colors.gold).toBe('#D4A017');
    expect(Colors.cream).toBe('#F9E8C9');
    expect(Colors.teal).toBe('#16A6C9');
    expect(Colors.comicYellow).toBe('#FFC72C');
  });

  it('Typography defines body, heading and caption sizes', () => {
    expect(typeof Typography.body).toBe('number');
    expect(typeof Typography.heading1).toBe('number');
    expect(typeof Typography.caption).toBe('number');
    expect(Typography.body).toBeGreaterThan(0);
  });

  it('Spacing values are multiples of 4', () => {
    Object.values(Spacing).forEach((v) => {
      expect(v % 4).toBe(0);
    });
  });
});
```

- [ ] **Step 2: Ejecutar el test para verificar que falla**

```bash
npx jest src/theme/__tests__/theme.test.ts --no-coverage
```

Expected: FAIL — `Cannot find module '../index'`

- [ ] **Step 3: Implementar `src/theme/colors.ts`**

Objeto `as const` con las 7 claves de marca más colores semánticos (`background`, `surface`, `text`, `textSecondary`, `border`):

```typescript
export const Colors = {
  // Brand
  nightBlue: '#0B2D5C',
  burgundy: '#8B0E2E',
  comicRed: '#E63946',
  gold: '#D4A017',
  cream: '#F9E8C9',
  teal: '#16A6C9',
  comicYellow: '#FFC72C',
  // Semantic (modo claro por defecto; el modo oscuro se añadirá con el diseño)
  background: '#F9E8C9',
  surface: '#FFFFFF',
  text: '#0B2D5C',
  textSecondary: '#65727A',
  border: '#D4A017',
} as const;

export type ColorKey = keyof typeof Colors;
```

- [ ] **Step 4: Implementar `src/theme/typography.ts`**

Escala tipográfica en puntos (números enteros):

```typescript
export const Typography = {
  heading1: 28,
  heading2: 22,
  heading3: 18,
  body: 16,
  bodySmall: 14,
  caption: 12,
  lineHeightBody: 24,
  lineHeightHeading: 34,
  fontWeightBold: '700' as const,
  fontWeightRegular: '400' as const,
} as const;
```

- [ ] **Step 5: Implementar `src/theme/spacing.ts`**

Escala de espaciado en múltiplos de 4:

```typescript
export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;
```

- [ ] **Step 6: Crear `src/theme/index.ts`**

```typescript
export { Colors } from './colors';
export type { ColorKey } from './colors';
export { Typography } from './typography';
export { Spacing } from './spacing';
```

- [ ] **Step 7: Ejecutar el test para verificar que pasa**

```bash
npx jest src/theme/__tests__/theme.test.ts --no-coverage
```

Expected: PASS (3 tests)

- [ ] **Step 8: Commit**

```bash
git add src/
git commit -m "feat: add Narrathia theme system (colors, typography, spacing)

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Task 4: Navegación — 5 tabs con pantallas placeholder

**Files:**
- Modify: `app/_layout.tsx`, `app/(tabs)/_layout.tsx`
- Delete: `app/(tabs)/index.tsx`, `app/(tabs)/explore.tsx` (archivos del template)
- Create: `app/(tabs)/biblioteca/index.tsx`, `app/(tabs)/diario/index.tsx`, `app/(tabs)/descubrir/index.tsx`, `app/(tabs)/comunidad/index.tsx`, `app/(tabs)/perfil/index.tsx`
- Create: `src/components/__tests__/placeholders.test.tsx`

**Interfaces:**
- Consumes: `Colors`, `Typography`, `Spacing` de `src/theme/index.ts`
- Produces:
  - `PlaceholderScreen` componente en cada `index.tsx` — recibe `{ title: string }` y renderiza un `View` centrado con un `Text`
  - Tab bar con 5 tabs; `href` de cada tab: `/biblioteca`, `/diario`, `/descubrir`, `/comunidad`, `/perfil`

- [ ] **Step 1: Escribir tests de renderizado de placeholders**

Crear `src/components/__tests__/placeholders.test.tsx`:

```tsx
import React from 'react';
import { render } from '@testing-library/react-native';
import BibliotecaScreen from '../../../app/(tabs)/biblioteca/index';
import DiarioScreen from '../../../app/(tabs)/diario/index';
import DescubrirScreen from '../../../app/(tabs)/descubrir/index';
import ComunidadScreen from '../../../app/(tabs)/comunidad/index';
import PerfilScreen from '../../../app/(tabs)/perfil/index';

describe('Tab placeholder screens', () => {
  it('renders Biblioteca screen', () => {
    const { getByText } = render(<BibliotecaScreen />);
    expect(getByText('Biblioteca')).toBeTruthy();
  });

  it('renders Diario screen', () => {
    const { getByText } = render(<DiarioScreen />);
    expect(getByText('Diario')).toBeTruthy();
  });

  it('renders Descubrir screen', () => {
    const { getByText } = render(<DescubrirScreen />);
    expect(getByText('Descubrir')).toBeTruthy();
  });

  it('renders Comunidad screen', () => {
    const { getByText } = render(<ComunidadScreen />);
    expect(getByText('Comunidad')).toBeTruthy();
  });

  it('renders Perfil screen', () => {
    const { getByText } = render(<PerfilScreen />);
    expect(getByText('Perfil')).toBeTruthy();
  });
});
```

- [ ] **Step 2: Ejecutar tests para verificar que fallan**

```bash
npx jest src/components/__tests__/placeholders.test.tsx --no-coverage
```

Expected: FAIL — módulos no encontrados

- [ ] **Step 3: Instalar @testing-library/react-native si no está**

```bash
npx expo install @testing-library/react-native
```

- [ ] **Step 4: Crear los 5 archivos de pantallas placeholder**

Patrón para cada pantalla — reemplazar `NOMBRE` con el nombre de la sección (Biblioteca, Diario, Descubrir, Comunidad, Perfil):

```tsx
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors, Typography, Spacing } from '@/theme';

export default function NOMBREScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>NOMBRE</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background,
  },
  title: {
    fontSize: Typography.heading1,
    fontWeight: Typography.fontWeightBold,
    color: Colors.text,
    marginBottom: Spacing.md,
  },
});
```

Crear los 5 archivos:
- `app/(tabs)/biblioteca/index.tsx` — title: `'Biblioteca'`
- `app/(tabs)/diario/index.tsx` — title: `'Diario'`
- `app/(tabs)/descubrir/index.tsx` — title: `'Descubrir'`
- `app/(tabs)/comunidad/index.tsx` — title: `'Comunidad'`
- `app/(tabs)/perfil/index.tsx` — title: `'Perfil'`

- [ ] **Step 5: Eliminar pantallas del template**

```bash
rm app/(tabs)/index.tsx app/(tabs)/explore.tsx
```

Si existen carpetas de componentes de ejemplo del template (`components/`), eliminarlas también:

```bash
rm -rf components/
```

- [ ] **Step 6: Reemplazar `app/(tabs)/_layout.tsx` con los 5 tabs de Narrathia**

```tsx
import { Tabs } from 'expo-router';
import React from 'react';
import { Colors } from '@/theme';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors.gold,
        tabBarInactiveTintColor: Colors.textSecondary,
        tabBarStyle: {
          backgroundColor: Colors.nightBlue,
          borderTopColor: Colors.burgundy,
        },
        headerStyle: {
          backgroundColor: Colors.nightBlue,
        },
        headerTintColor: Colors.cream,
        headerTitleStyle: {
          fontWeight: '700',
          color: Colors.gold,
        },
      }}
    >
      <Tabs.Screen name="biblioteca" options={{ title: 'Biblioteca' }} />
      <Tabs.Screen name="diario" options={{ title: 'Diario' }} />
      <Tabs.Screen name="descubrir" options={{ title: 'Descubrir' }} />
      <Tabs.Screen name="comunidad" options={{ title: 'Comunidad' }} />
      <Tabs.Screen name="perfil" options={{ title: 'Perfil' }} />
    </Tabs>
  );
}
```

- [ ] **Step 7: Reemplazar `app/_layout.tsx` con root layout limpio**

```tsx
import { Stack } from 'expo-router';
import React from 'react';
import { StatusBar } from 'expo-status-bar';

export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}
```

- [ ] **Step 8: Ejecutar tests de placeholders**

```bash
npx jest src/components/__tests__/placeholders.test.tsx --no-coverage
```

Expected: PASS (5 tests)

- [ ] **Step 9: Verificar app visualmente**

```bash
npx expo start
```

Abrir en Expo Go y confirmar: tab bar visible con los 5 tabs, colores de marca aplicados (fondo azul noche, texto dorado activo).

- [ ] **Step 10: Commit**

```bash
git add app/ src/components/
git commit -m "feat: set up 5-tab navigation with Narrathia brand colors

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Task 5: Estructura de stores Zustand

**Files:**
- Create: `src/store/books.ts`, `src/store/diary.ts`, `src/store/index.ts`
- Create: `src/types/index.ts`
- Create: `src/store/__tests__/stores.test.ts`

**Interfaces:**
- Consumes: nada de tasks anteriores (store puro)
- Produces:
  - `ReadingStatus`: `'want' | 'reading' | 'finished' | 'abandoned'`
  - `BookType`: `'book' | 'comic' | 'manga' | 'graphic-novel'`
  - `useBooksStore()`: hook Zustand con `books: Book[]` y `addBook(book: Book): void`
  - `useDiaryStore()`: hook Zustand con `entries: DiaryEntry[]` y `addEntry(entry: DiaryEntry): void`

- [ ] **Step 1: Escribir el test de stores**

Crear `src/store/__tests__/stores.test.ts`:

```typescript
import { useBooksStore } from '../books';
import { useDiaryStore } from '../diary';

describe('Books store', () => {
  it('initializes with empty books array', () => {
    const { books } = useBooksStore.getState();
    expect(books).toEqual([]);
  });

  it('addBook adds a book to the store', () => {
    const store = useBooksStore.getState();
    store.addBook({
      id: '1',
      title: 'El nombre del viento',
      author: 'Patrick Rothfuss',
      type: 'book',
      status: 'reading',
      createdAt: new Date().toISOString(),
    });
    expect(useBooksStore.getState().books).toHaveLength(1);
    expect(useBooksStore.getState().books[0].title).toBe('El nombre del viento');
    // Reset para no contaminar otros tests
    useBooksStore.setState({ books: [] });
  });
});

describe('Diary store', () => {
  it('initializes with empty entries array', () => {
    const { entries } = useDiaryStore.getState();
    expect(entries).toEqual([]);
  });

  it('addEntry adds an entry', () => {
    const store = useDiaryStore.getState();
    store.addEntry({
      id: '1',
      bookId: '1',
      date: new Date().toISOString(),
      rating: 5,
      notes: 'Excelente inicio',
    });
    expect(useDiaryStore.getState().entries).toHaveLength(1);
    useDiaryStore.setState({ entries: [] });
  });
});
```

- [ ] **Step 2: Ejecutar test para verificar que falla**

```bash
npx jest src/store/__tests__/stores.test.ts --no-coverage
```

Expected: FAIL — módulos no encontrados

- [ ] **Step 3: Implementar `src/types/index.ts`**

```typescript
export type ReadingStatus = 'want' | 'reading' | 'finished' | 'abandoned';
export type BookType = 'book' | 'comic' | 'manga' | 'graphic-novel';

export interface Book {
  id: string;
  title: string;
  author: string;
  type: BookType;
  status: ReadingStatus;
  coverUrl?: string;
  isbn?: string;
  genre?: string;
  series?: string;
  startDate?: string;
  endDate?: string;
  createdAt: string;
}

export interface DiaryEntry {
  id: string;
  bookId: string;
  date: string;
  rating?: number;      // 1-5
  notes?: string;
  quote?: string;
  emotions?: string[];
}
```

- [ ] **Step 4: Implementar `src/store/books.ts`**

```typescript
import { create } from 'zustand';
import type { Book } from '@/types';

interface BooksState {
  books: Book[];
  addBook: (book: Book) => void;
  updateBook: (id: string, updates: Partial<Book>) => void;
  removeBook: (id: string) => void;
}

export const useBooksStore = create<BooksState>((set) => ({
  books: [],
  addBook: (book) => set((state) => ({ books: [...state.books, book] })),
  updateBook: (id, updates) =>
    set((state) => ({
      books: state.books.map((b) => (b.id === id ? { ...b, ...updates } : b)),
    })),
  removeBook: (id) =>
    set((state) => ({ books: state.books.filter((b) => b.id !== id) })),
}));
```

- [ ] **Step 5: Implementar `src/store/diary.ts`**

```typescript
import { create } from 'zustand';
import type { DiaryEntry } from '@/types';

interface DiaryState {
  entries: DiaryEntry[];
  addEntry: (entry: DiaryEntry) => void;
  updateEntry: (id: string, updates: Partial<DiaryEntry>) => void;
  removeEntry: (id: string) => void;
}

export const useDiaryStore = create<DiaryState>((set) => ({
  entries: [],
  addEntry: (entry) => set((state) => ({ entries: [...state.entries, entry] })),
  updateEntry: (id, updates) =>
    set((state) => ({
      entries: state.entries.map((e) => (e.id === id ? { ...e, ...updates } : e)),
    })),
  removeEntry: (id) =>
    set((state) => ({ entries: state.entries.filter((e) => e.id !== id) })),
}));
```

- [ ] **Step 6: Crear `src/store/index.ts`**

```typescript
export { useBooksStore } from './books';
export { useDiaryStore } from './diary';
```

- [ ] **Step 7: Ejecutar tests de stores**

```bash
npx jest src/store/__tests__/stores.test.ts --no-coverage
```

Expected: PASS (4 tests)

- [ ] **Step 8: Ejecutar todos los tests**

```bash
npx jest --no-coverage
```

Expected: PASS (todos los tests del proyecto)

- [ ] **Step 9: Verificar TypeScript sin errores**

```bash
npx tsc --noEmit
```

Expected: sin errores

- [ ] **Step 10: Commit final**

```bash
git add src/
git commit -m "feat: add Zustand stores for books and diary with TypeScript types

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Resumen de commits esperados

1. `feat: scaffold Expo project with Expo Router tabs template`
2. `chore: install zustand, expo-camera; enable TypeScript strict mode`
3. `feat: add Narrathia theme system (colors, typography, spacing)`
4. `feat: set up 5-tab navigation with Narrathia brand colors`
5. `feat: add Zustand stores for books and diary with TypeScript types`
