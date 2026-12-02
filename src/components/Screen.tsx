import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { Colors } from '@/theme';

type Props = {
  children: ReactNode;
  header?: ReactNode;
  variant?: 'plain' | 'hero';
  scroll?: boolean;
};

export function Screen({ children, header, variant = 'plain', scroll = true }: Props) {
  const insets = useSafeAreaInsets();
  const body = scroll ? (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      {children}
    </ScrollView>
  ) : (
    <View style={styles.fill}>{children}</View>
  );

  const inner = (
    <View style={[styles.fill, { paddingTop: insets.top }]}>
      {header}
      {body}
    </View>
  );

  if (variant === 'hero') {
    return (
      <LinearGradient colors={Colors.heroGradient} style={styles.fill}>
        <Waves />
        {inner}
      </LinearGradient>
    );
  }
  return <View style={[styles.fill, { backgroundColor: Colors.background }]}>{inner}</View>;
}

function Waves() {
  const [a, b, c] = Colors.waves;
  return (
    <View pointerEvents="none" style={styles.waves}>
      <Svg width="100%" height="100%" viewBox="0 0 390 160" preserveAspectRatio="none">
        <Path d="M0,55 C80,10 220,120 390,55 L390,160 L0,160 Z" fill={a} opacity={0.45} />
        <Path d="M0,80 C80,35 220,145 390,80 L390,160 L0,160 Z" fill={b} opacity={0.55} />
        <Path d="M0,108 C80,70 220,160 390,108 L390,160 L0,160 Z" fill={c} opacity={0.65} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingBottom: 24 },
  waves: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 160 },
});
