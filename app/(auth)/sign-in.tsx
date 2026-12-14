import { useState, createElement, type ReactNode } from 'react';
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
import * as Linking from 'expo-linking';
import { useSignIn, useSSO } from '@clerk/expo';
import { SignedOutOnly } from '@/components/SignedOutOnly';
import { clerkErrorMessage } from '@/lib/clerkErrors';
import { useFreshAttempt } from '@/lib/useFreshAttempt';
import { Colors, Fonts, Spacing } from '@/theme';

function FormWrapper({ children, onSubmit, style }: {
  children: ReactNode;
  onSubmit: () => void;
  style: any;
}) {
  if (Platform.OS === 'web') {
    return createElement(
      'form',
      {
        onSubmit: (e: Event) => { e.preventDefault(); onSubmit(); },
        style: { display: 'flex', flexDirection: 'column', gap: style?.gap },
      },
      children,
    );
  }
  return <View style={style}>{children}</View>;
}

export default function SignInScreenRoute() {
  return (
    <SignedOutOnly>
      <SignInScreen />
    </SignedOutOnly>
  );
}

function SignInScreen() {
  const { signIn, errors } = useSignIn();
  const { startSSOFlow } = useSSO();
  const withFreshSignIn = useFreshAttempt(signIn);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const globalError = errors.global?.[0] ? clerkErrorMessage(errors.global[0]) : '';

  const handleSignIn = async () => {
    setLoading(true);
    setErrorMsg('');
    const { error } = await signIn.password({ emailAddress: email.trim(), password });
    if (error) {
      setErrorMsg(clerkErrorMessage(error));
      setLoading(false);
      return;
    }
    if (signIn.status === 'complete') {
      await signIn.finalize();
      router.replace('/(tabs)/inicio' as any);
    }
    setLoading(false);
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setErrorMsg('');
    if (Platform.OS === 'web') {
      // A leftover attempt (say, a failed password one) makes sso() do nothing.
      await withFreshSignIn(async (fresh) => {
        const callbackUrl = Linking.createURL('/sso-callback');
        const { error } = await fresh.sso({
          strategy: 'oauth_google',
          redirectUrl: callbackUrl,
          redirectCallbackUrl: callbackUrl,
        });
        if (error) setErrorMsg(clerkErrorMessage(error, 'Error al iniciar sesión con Google'));
        setLoading(false);
      });
      return;
    }
    try {
      const { createdSessionId, setActive, signUp } = await startSSOFlow({
        strategy: 'oauth_google',
        redirectUrl: Linking.createURL('/'),
      });
      if (createdSessionId && setActive) {
        await setActive({ session: createdSessionId });
        if (signUp?.createdUserId) {
          router.replace('/(auth)/onboarding' as any);
        } else {
          router.replace('/(tabs)/inicio' as any);
        }
      }
    } catch (err: any) {
      setErrorMsg(clerkErrorMessage(err, 'Error al iniciar sesión con Google'));
    } finally {
      setLoading(false);
    }
  };

  const displayError = errorMsg || globalError || '';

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
            <Text style={styles.appTitle}>Narrathia</Text>
            <Text style={styles.appSubtitle}>Cada historia abre un mundo</Text>
          </View>

          <FormWrapper style={styles.form} onSubmit={handleSignIn}>
            <TextInput
              style={styles.input}
              placeholder="Correo electrónico"
              placeholderTextColor={Colors.placeholder}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
            />
            <TextInput
              style={styles.input}
              placeholder="Contraseña"
              placeholderTextColor={Colors.placeholder}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="password"
            />

            {displayError ? <Text style={styles.error}>{displayError}</Text> : null}

            <Pressable
              style={({ pressed }) => [styles.button, styles.buttonPrimary, pressed && styles.pressed]}
              onPress={handleSignIn}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={Colors.white} size="small" />
              ) : (
                <Text style={styles.buttonTextPrimary}>Entrar</Text>
              )}
            </Pressable>

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerLabel}>o</Text>
              <View style={styles.dividerLine} />
            </View>

            <Pressable
              style={({ pressed }) => [styles.button, styles.buttonOutline, pressed && styles.pressed]}
              onPress={handleGoogleSignIn}
              disabled={loading}
            >
              <Text style={styles.buttonTextOutline}>Continuar con Google</Text>
            </Pressable>
          </FormWrapper>

          <Pressable onPress={() => router.push('/(auth)/sign-up' as any)} style={styles.linkRow}>
            <Text style={styles.linkText}>
              ¿No tienes cuenta?{' '}
              <Text style={styles.linkTextBold}>Regístrate</Text>
            </Text>
          </Pressable>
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
  appTitle: {
    fontFamily: Fonts.serifBold,
    fontSize: 36,
    color: Colors.primary,
  },
  appSubtitle: {
    fontFamily: Fonts.sansItalic,
    fontSize: 14,
    color: Colors.textMuted,
    marginTop: Spacing.xs,
  },
  form: { gap: Spacing.md },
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
  error: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    color: Colors.primary,
    textAlign: 'center',
  },
  button: {
    borderRadius: 12,
    paddingVertical: Spacing.md + 2,
    alignItems: 'center',
  },
  buttonPrimary: { backgroundColor: Colors.primary },
  buttonOutline: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.divider,
  },
  pressed: { opacity: 0.75 },
  buttonTextPrimary: {
    fontFamily: Fonts.sansSemiBold,
    fontSize: 15,
    color: Colors.white,
  },
  buttonTextOutline: {
    fontFamily: Fonts.sansMedium,
    fontSize: 15,
    color: Colors.text,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  dividerLine: { flex: 1, height: 1, backgroundColor: Colors.divider },
  dividerLabel: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    color: Colors.textMuted,
  },
  linkRow: { marginTop: Spacing.xl, alignItems: 'center' },
  linkText: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    color: Colors.textBody,
  },
  linkTextBold: {
    fontFamily: Fonts.sansSemiBold,
    color: Colors.primary,
  },
});
