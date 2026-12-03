import { useState } from 'react';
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
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '@clerk/expo';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Fonts, Spacing, shadow } from '@/theme';

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
const API_URL = process.env.EXPO_PUBLIC_API_URL ?? '';

export default function OnboardingScreen() {
  const { getToken } = useAuth();
  const insets = useSafeAreaInsets();

  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit() {
    const normalizedUsername = username.trim().toLowerCase();

    if (!USERNAME_RE.test(normalizedUsername)) {
      setError('El nombre de usuario debe tener entre 3 y 20 caracteres (letras minúsculas, números y _)');
      return;
    }
    if (displayName.trim().length < 2) {
      setError('El nombre debe tener al menos 2 caracteres');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const token = await getToken();
      const res = await fetch(`${API_URL}/api/users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ username: normalizedUsername, displayName: displayName.trim() }),
      });

      if (res.status === 409) {
        setError('Este nombre de usuario ya está en uso');
        return;
      }
      if (!res.ok) {
        setError('Error al crear el perfil. Inténtalo de nuevo.');
        return;
      }

      router.replace('/(tabs)/inicio' as never);
    } catch {
      setError('Error de conexión. Comprueba tu red e inténtalo de nuevo.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <LinearGradient colors={Colors.heroGradient} style={styles.fill}>
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={[styles.content, { paddingTop: insets.top + Spacing.xl }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Image
            source={require('../../assets/images/logo-wordmark.webp')}
            style={styles.wordmark}
            contentFit="contain"
            accessibilityLabel="Narrathia"
          />

          <Text style={styles.title}>Personaliza tu perfil</Text>
          <Text style={styles.subtitle}>
            Elige cómo te verán el resto de lectoras
          </Text>

          <View style={styles.form}>
            <View>
              <Text style={styles.label}>Nombre de usuario</Text>
              <View style={styles.inputRow}>
                <Text style={styles.atSign}>@</Text>
                <TextInput
                  style={[styles.input, styles.inputWithPrefix]}
                  placeholder="mi_usuario"
                  placeholderTextColor={Colors.placeholder}
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={username}
                  onChangeText={(t) => setUsername(t.toLowerCase())}
                  accessibilityLabel="Nombre de usuario"
                />
              </View>
              <Text style={styles.hint}>Letras minúsculas, números y _ · 3–20 caracteres</Text>
            </View>

            <View>
              <Text style={styles.label}>Nombre visible</Text>
              <TextInput
                style={styles.input}
                placeholder="Cómo te llamarán"
                placeholderTextColor={Colors.placeholder}
                value={displayName}
                onChangeText={setDisplayName}
                accessibilityLabel="Nombre visible"
              />
            </View>

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <Pressable
              style={({ pressed }) => [styles.button, pressed && { opacity: 0.85 }]}
              onPress={handleSubmit}
              disabled={loading}
              accessibilityRole="button"
              accessibilityLabel="Empezar"
            >
              {loading
                ? <ActivityIndicator color={Colors.white} />
                : <Text style={styles.buttonText}>Empezar</Text>}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxxl,
  },
  wordmark: { width: 160, height: 52, alignSelf: 'center', marginBottom: Spacing.xxl },
  title: {
    fontFamily: Fonts.serifBold,
    fontSize: 28,
    color: Colors.text,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    color: Colors.textBody,
    textAlign: 'center',
    marginTop: Spacing.xs,
    marginBottom: Spacing.xl,
  },
  form: { gap: Spacing.lg },
  label: {
    fontFamily: Fonts.sansMedium,
    fontSize: 13,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: 12,
    boxShadow: shadow(0.07, 1, 6),
  },
  atSign: {
    paddingLeft: Spacing.lg,
    fontFamily: Fonts.sansMedium,
    fontSize: 15,
    color: Colors.textMuted,
  },
  input: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 14,
    fontFamily: Fonts.sans,
    fontSize: 15,
    color: Colors.text,
    boxShadow: shadow(0.07, 1, 6),
  },
  inputWithPrefix: {
    flex: 1,
    backgroundColor: 'transparent',
    boxShadow: 'none',
    paddingLeft: Spacing.xs,
  },
  hint: {
    fontFamily: Fonts.sans,
    fontSize: 11,
    color: Colors.textFaint,
    marginTop: Spacing.xs,
  },
  error: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    color: Colors.primary,
    textAlign: 'center',
  },
  button: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    boxShadow: shadow(0.3, 2, 10),
    marginTop: Spacing.xs,
  },
  buttonText: { fontFamily: Fonts.sansSemiBold, fontSize: 16, color: Colors.white },
});
