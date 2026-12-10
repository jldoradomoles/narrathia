import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '@/theme';

type Props = {
  children: ReactNode;
  header?: ReactNode;
  scroll?: boolean;
};

// Every screen sits on the same flat ivory background.
export function Screen({ children, header, scroll = true }: Props) {
  const insets = useSafeAreaInsets();
  const body = scroll ? (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      {children}
    </ScrollView>
  ) : (
    <View style={styles.fill}>{children}</View>
  );

  return (
    <View style={[styles.fill, styles.background, { paddingTop: insets.top }]}>
      {header}
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  background: { backgroundColor: Colors.background },
  content: { paddingBottom: 24 },
});
