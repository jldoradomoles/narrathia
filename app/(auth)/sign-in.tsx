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
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useAuth, useSignIn, useSSO } from '@clerk/expo';
import { Link, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Fonts, Spacing, shadow } from '@/theme';

WebBrowser.maybeCompleteAuthSession();

export default function SignInScreen() {
  const { signIn } = useSignIn();
  const { startSSOFlow } = useSSO();
  const { isLoaded } = useAuth();
  const insets = useSafeAreaInsets();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSignIn() {
    if (!isLoaded) return;
    setLoading(true);
    setError('');
    try {
      const { error: signInError } = await signIn.password({ emailAddress: email.trim(), password });
      if (signInError) {
        setError(signInError.longMessage ?? signInError.message);
        return;
      }
      if (signIn.status === 'complete') {
        const { error: finalizeError } = await signIn.finalize();
        if (finalizeError) {
          setError(finalizeError.longMessage ?? finalizeError.message ?? 'Error al finalizar la sesión');
          return;
        }
        router.replace('/(tabs)/inicio' as never);
      }
    } catch (err: any) {
      setError(err?.message ?? 'Error al iniciar sesión');
    } finally {
      setLoading(false);
    }
  }

  async function handleOAuth(strategy: 'oauth_google' | 'oauth_apple') {
    setError('');
    try {
      const redirectUrl = Linking.createURL('/oauth-native-callback', { scheme: 'narrathia' });
      const result = await startSSOFlow({ strategy, redirectUrl });
      if (!result.createdSessionId || !result.setActive) return;
      await result.setActive({ session: result.createdSessionId });
      const isNewUser = result.signUp?.createdUserId != null;
      router.replace(isNewUser ? '/(auth)/onboarding' as never : '/(tabs)/inicio' as never);
    } catch (err: any) {
      setError(err?.message ?? 'Error al conectar');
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

          <Text style={styles.title}>Bienvenida</Text>
          <Text style={styles.subtitle}>Accede a tu cuenta</Text>

          <View style={styles.form}>
            <TextInput
              style={styles.input}
              placeholder="Correo electrónico"
              placeholderTextColor={Colors.placeholder}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              value={email}
              onChangeText={setEmail}
              accessibilityLabel="Correo electrónico"
            />
            <TextInput
              style={styles.input}
              placeholder="Contraseña"
              placeholderTextColor={Colors.placeholder}
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              onSubmitEditing={handleSignIn}
              returnKeyType="go"
              accessibilityLabel="Contraseña"
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Pressable
              style={({ pressed }) => [styles.button, pressed && { opacity: 0.85 }]}
              onPress={handleSignIn}
              disabled={loading}
              accessibilityRole="button"
              accessibilityLabel="Iniciar sesión"
            >
              {loading
                ? <ActivityIndicator color={Colors.white} />
                : <Text style={styles.buttonText}>Entrar</Text>}
            </Pressable>
          </View>

          <View style={styles.dividerRow}>
            <View style={styles.divider} />
            <Text style={styles.dividerText}>o continúa con</Text>
            <View style={styles.divider} />
          </View>

          <View style={styles.oauthRow}>
            <Pressable
              style={({ pressed }) => [styles.oauthButton, pressed && { opacity: 0.8 }]}
              onPress={() => handleOAuth('oauth_google')}
              accessibilityRole="button"
              accessibilityLabel="Continuar con Google"
            >
              <Text style={styles.oauthText}>Google</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.oauthButton, pressed && { opacity: 0.8 }]}
              onPress={() => handleOAuth('oauth_apple')}
              accessibilityRole="button"
              accessibilityLabel="Continuar con Apple"
            >
              <Text style={styles.oauthText}>Apple</Text>
            </Pressable>
          </View>

          <Link href={'/(auth)/sign-up' as never} asChild>
            <Pressable accessibilityRole="link" style={styles.linkRow}>
              <Text style={styles.linkText}>
                ¿Sin cuenta?{' '}
                <Text style={styles.linkCta}>Regístrate</Text>
              </Text>
            </Pressable>
          </Link>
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
  form: { gap: Spacing.md },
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
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: Spacing.xl,
    gap: Spacing.md,
  },
  divider: { flex: 1, height: 1, backgroundColor: Colors.divider },
  dividerText: { fontFamily: Fonts.sans, fontSize: 12, color: Colors.textMuted },
  oauthRow: { flexDirection: 'row', gap: Spacing.md },
  oauthButton: {
    flex: 1,
    backgroundColor: Colors.white,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    boxShadow: shadow(0.07, 1, 6),
  },
  oauthText: { fontFamily: Fonts.sansMedium, fontSize: 14, color: Colors.text },
  linkRow: { marginTop: Spacing.xl, alignItems: 'center' },
  linkText: { fontFamily: Fonts.sans, fontSize: 14, color: Colors.textBody },
  linkCta: { fontFamily: Fonts.sansSemiBold, color: Colors.primary },
});
