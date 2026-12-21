import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { QuoteMark } from '@/components/ui';
import { Colors, Fonts, Spacing } from '@/theme';

/** The app logo and slogan that open the sign-in and sign-up screens. */
export function AuthHeader() {
  return (
    <View style={styles.header}>
      <Image
        source={require('../../assets/images/narrathia-logo-transparente.png')}
        style={styles.logo}
        contentFit="contain"
        accessibilityLabel="Narrathia"
      />
      <View style={styles.sloganRow}>
        <View testID="slogan-open-quote" style={styles.openQuote}>
          <QuoteMark size={14} />
        </View>
        <Text style={styles.slogan}>Cada historia abre un mundo</Text>
        <View testID="slogan-close-quote" style={styles.closeQuote}>
          <QuoteMark close size={14} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', marginBottom: Spacing.xxxl },
  logo: { width: 220, height: 220 },
  sloganRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  openQuote: { alignSelf: 'flex-start' },
  closeQuote: { alignSelf: 'flex-end' },
  slogan: {
    flexShrink: 1,
    fontFamily: Fonts.sansItalic,
    fontSize: 16,
    color: Colors.textBody,
    textAlign: 'center',
  },
});
