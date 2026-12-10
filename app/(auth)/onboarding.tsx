import { useEffect, useState } from 'react';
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
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useAuth, useUser } from '@clerk/expo';
import { USERNAME_FORMAT_ERROR, isValidUsername } from '@/lib/username';
import { Colors, Fonts, Spacing } from '@/theme';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? '';

export default function OnboardingScreen() {
  const { getToken } = useAuth();
  const { user } = useUser();

  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [usernameError, setUsernameError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user?.fullName) setDisplayName(user.fullName);
  }, [user?.fullName]);

  const handleComplete = async () => {
    setUsernameError('');
    if (!isValidUsername(username.trim())) {
      setUsernameError(USERNAME_FORMAT_ERROR);
      return;
    }
    setLoading(true);
    try {
      const token = await getToken();
      const res = await fetch(`${API_URL}/api/users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          username: username.trim(),
          displayName: displayName.trim(),
        }),
      });

      if (res.ok) {
        router.replace('/(tabs)/inicio' as any);
      } else if (res.status === 409) {
        setUsernameError('El nombre de usuario ya está en uso');
      } else {
        setUsernameError('Error al crear el perfil. Inténtalo de nuevo.');
      }
    } catch {
      setUsernameError('Error de conexión. Inténtalo de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  const isReady = username.trim().length > 0 && displayName.trim().length > 0;

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Text style={styles.title}>Tu perfil</Text>
            <Text style={styles.subtitle}>Elige cómo aparecerás en Narrathia</Text>
          </View>

          <View style={styles.form}>
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Nombre visible</Text>
              <TextInput
                style={styles.input}
                placeholder="Ej. María García"
                placeholderTextColor={Colors.placeholder}
                value={displayName}
                onChangeText={setDisplayName}
                autoCapitalize="words"
                autoComplete="name"
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Nombre de usuario</Text>
              <TextInput
                style={[styles.input, usernameError ? styles.inputError : null]}
                placeholder="Ej. mariagarcia"
                placeholderTextColor={Colors.placeholder}
                value={username}
                onChangeText={(v) => {
                  setUsername(v.toLowerCase());
                  setUsernameError('');
                }}
                autoCapitalize="none"
                autoCorrect={false}
              />
              {usernameError ? (
                <Text style={styles.fieldError}>{usernameError}</Text>
              ) : (
                <Text style={styles.hint}>
                  Entre 3 y 20 letras minúsculas, números o _. Podrás cambiarlo desde tu perfil.
                </Text>
              )}
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.button,
                !isReady && styles.buttonDisabled,
                pressed && isReady && styles.pressed,
              ]}
              onPress={handleComplete}
              disabled={loading || !isReady}
            >
              {loading ? (
                <ActivityIndicator color={Colors.white} size="small" />
              ) : (
                <Text style={styles.buttonText}>Empezar a leer</Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.xxxl,
  },
  header: { alignItems: 'center', marginBottom: Spacing.xxxl },
  title: {
    fontFamily: Fonts.serifBold,
    fontSize: 32,
    color: Colors.text,
  },
  subtitle: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    color: Colors.textMuted,
    marginTop: Spacing.sm,
    textAlign: 'center',
  },
  form: { gap: Spacing.lg },
  fieldGroup: { gap: Spacing.xs },
  label: {
    fontFamily: Fonts.sansMedium,
    fontSize: 13,
    color: Colors.textBody,
  },
  input: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.divider,
    borderRadius: 12,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    fontFamily: Fonts.sans,
    fontSize: 15,
    color: Colors.text,
  },
  inputError: { borderColor: Colors.primary },
  hint: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    color: Colors.textFaint,
  },
  fieldError: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    color: Colors.primary,
  },
  button: {
    marginTop: Spacing.sm,
    borderRadius: 12,
    paddingVertical: Spacing.md + 2,
    alignItems: 'center',
    backgroundColor: Colors.primary,
  },
  buttonDisabled: { backgroundColor: Colors.track },
  pressed: { opacity: 0.75 },
  buttonText: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 15,
    color: Colors.white,
  },
});
