import { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { Colors } from '@/theme';

const COLORS = [Colors.primary, Colors.gold, Colors.goldLight, Colors.rosePowder, Colors.sage, Colors.primaryLight];

type Piece = { x: number; delay: number; duration: number; size: number; color: string; star: boolean; spin: number };

function makePieces(count: number, width: number): Piece[] {
  return Array.from({ length: count }, (_, i) => ({
    x: Math.random() * width,
    delay: Math.random() * 1200,
    duration: 2400 + Math.random() * 1400,
    size: 8 + Math.random() * 8,
    color: COLORS[i % COLORS.length],
    star: i % 4 === 0,
    spin: (Math.random() < 0.5 ? -1 : 1) * (180 + Math.random() * 360),
  }));
}

/** Paper pieces and stars falling over the whole screen, again and again while shown. Decorative. */
export function Confetti({ pieces = 48 }: { pieces?: number }) {
  const { width, height } = useWindowDimensions();
  const items = useMemo(() => makePieces(pieces, width), [pieces, width]);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {items.map((p, i) => (
        <FallingPiece key={i} piece={p} height={height} />
      ))}
    </View>
  );
}

function FallingPiece({ piece, height }: { piece: Piece; height: number }) {
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const fall = Animated.loop(
      Animated.sequence([
        Animated.delay(piece.delay),
        Animated.timing(progress, { toValue: 1, duration: piece.duration, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ]),
    );
    fall.start();
    return () => fall.stop();
  }, [piece, progress]);

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [-40, height + 40] });
  const rotate = progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${piece.spin}deg`] });
  return (
    <Animated.View style={[styles.piece, { left: piece.x, transform: [{ translateY }, { rotate }] }]}>
      {piece.star ? (
        <Icon name="star" size={piece.size + 6} color={piece.color} filled />
      ) : (
        <View style={{ width: piece.size, height: piece.size * 0.45, backgroundColor: piece.color, borderRadius: 2 }} />
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  piece: { position: 'absolute', top: 0 },
});
