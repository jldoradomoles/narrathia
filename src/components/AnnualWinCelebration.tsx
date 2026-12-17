import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import type { AnnualWin } from '@/api/challenges';
import { Crown } from '@/components/art/ChallengeArt';
import { Confetti } from '@/components/Confetti';
import { Colors, Fonts, Radius, Shadows } from '@/theme';

/** Confetti and the message for the winner of the annual challenge. */
export function AnnualWinCelebration({ win, onClose }: { win: AnnualWin; onClose: () => void }) {
  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Confetti />
        <View style={styles.card} accessibilityViewIsModal>
          <Crown size={64} />
          <Text accessibilityRole="header" style={styles.title}>
            ¡Enhorabuena!
          </Text>
          <Text style={styles.text}>
            {`Has ganado el reto anual de más libros leídos de ${win.year} con ${win.books} ${win.books === 1 ? 'libro' : 'libros'}.`}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={onClose}
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}
          >
            <Text style={styles.buttonText}>¡Genial!</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: Colors.overlay },
  card: {
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 24,
    paddingVertical: 28,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.gold,
    boxShadow: Shadows.card,
  },
  title: { fontFamily: Fonts.serifBold, fontSize: 26, color: Colors.primary, textAlign: 'center' },
  text: { fontFamily: Fonts.sans, fontSize: 16, lineHeight: 23, color: Colors.text, textAlign: 'center' },
  button: {
    marginTop: 6,
    backgroundColor: Colors.primary,
    borderRadius: Radius.pill,
    paddingHorizontal: 30,
    paddingVertical: 12,
    boxShadow: Shadows.raised,
  },
  buttonText: { fontFamily: Fonts.sansSemiBold, fontSize: 15, color: Colors.white },
  pressed: { opacity: 0.85 },
});
