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
import { useAuth, useSignUp } from '@clerk/expo';
import { Link, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Fonts, Spacing, shadow } from '@/theme';

type Step = 'credentials' | 'verify';

export default function SignUpScreen() {
  const { signUp } = useSignUp();
  const { isLoaded } = useAuth();
  const insets = useSafeAreaInsets();

  const [step, setStep] = useState<Step>('credentials');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleCreate() {
    if (!isLoaded) return;
    setLoading(true);
    setError('');
    try {
      const { error: createError } = await signUp.password({ emailAddress: email.trim(), password });
      if (createError) {
        setError(createError.longMessage ?? createError.message);
        return;
      }
      const { error: sendError } = await signUp.verifications.sendEmailCode();
      if (sendError) {
        setError(sendError.longMessage ?? sendError.message);
        return;
      }
      setStep('verify');
    } catch (err: any) {
      setError(err?.message ?? 'Error al crear la cuenta');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify() {
    if (!isLoaded) return;
    setLoading(true);
    setError('');
    try {
      const { error: verifyError } = await signUp.verifications.verifyEmailCode({ code: code.trim() });
      if (verifyError) {
        setError(verifyError.longMessage ?? verifyError.message);
        return;
      }
      const { error: finalizeError } = await signUp.finalize();
      if (finalizeError) {
        setError(finalizeError.longMessage ?? finalizeError.message ?? 'Error al finalizar el registro');
        return;
      }
      router.replace('/(auth)/onboarding' as never);
    } catch (err: any) {
      setError(err?.message ?? 'Código incorrecto');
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

          {step === 'credentials' ? (
            <>
              <Text style={styles.title}>Crear cuenta</Text>
              <Text style={styles.subtitle}>Empieza tu aventura lectora</Text>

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
                  placeholder="Contraseña (mínimo 8 caracteres)"
                  placeholderTextColor={Colors.placeholder}
                  secureTextEntry
                  value={password}
                  onChangeText={setPassword}
                  accessibilityLabel="Contraseña"
                />
                {error ? <Text style={styles.error}>{error}</Text> : null}
                <Pressable
                  style={({ pressed }) => [styles.button, pressed && { opacity: 0.85 }]}
                  onPress={handleCreate}
                  disabled={loading}
                  accessibilityRole="button"
                  accessibilityLabel="Continuar con el registro"
                >
                  {loading
                    ? <ActivityIndicator color={Colors.white} />
                    : <Text style={styles.buttonText}>Continuar</Text>}
                </Pressable>
              </View>
            </>
          ) : (
            <>
              <Text style={styles.title}>Verifica tu email</Text>
              <Text style={styles.subtitle}>
                Hemos enviado un código a{'\n'}
                <Text style={styles.emailHighlight}>{email}</Text>
              </Text>

              <View style={styles.form}>
                <TextInput
                  style={[styles.input, styles.codeInput]}
                  placeholder="Código de 6 dígitos"
                  placeholderTextColor={Colors.placeholder}
                  keyboardType="number-pad"
                  maxLength={6}
                  value={code}
                  onChangeText={setCode}
                  onSubmitEditing={handleVerify}
                  returnKeyType="go"
                  accessibilityLabel="Código de verificación"
                />
                {error ? <Text style={styles.error}>{error}</Text> : null}
                <Pressable
                  style={({ pressed }) => [styles.button, pressed && { opacity: 0.85 }]}
                  onPress={handleVerify}
                  disabled={loading}
                  accessibilityRole="button"
                  accessibilityLabel="Verificar código"
                >
                  {loading
                    ? <ActivityIndicator color={Colors.white} />
                    : <Text style={styles.buttonText}>Verificar</Text>}
                </Pressable>
                <Pressable
                  onPress={() => setStep('credentials')}
                  accessibilityRole="button"
                  style={styles.backRow}
                >
                  <Text style={styles.backText}>Cambiar correo electrónico</Text>
                </Pressable>
              </View>
            </>
          )}

          <Link href={'/(auth)/sign-in' as never} asChild>
            <Pressable accessibilityRole="link" style={styles.linkRow}>
              <Text style={styles.linkText}>
                ¿Ya tienes cuenta?{' '}
                <Text style={styles.linkCta}>Accede</Text>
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
    lineHeight: 20,
    marginTop: Spacing.xs,
    marginBottom: Spacing.xl,
  },
  emailHighlight: { fontFamily: Fonts.sansSemiBold, color: Colors.primary },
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
  codeInput: { textAlign: 'center', fontSize: 22, letterSpacing: 6, fontFamily: Fonts.sansSemiBold },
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
  backRow: { alignItems: 'center', paddingVertical: Spacing.sm },
  backText: { fontFamily: Fonts.sans, fontSize: 13, color: Colors.textMuted },
  linkRow: { marginTop: Spacing.xl, alignItems: 'center' },
  linkText: { fontFamily: Fonts.sans, fontSize: 14, color: Colors.textBody },
  linkCta: { fontFamily: Fonts.sansSemiBold, color: Colors.primary },
});
