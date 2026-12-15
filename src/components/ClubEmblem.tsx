import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Icon } from '@/components/Icon';
import { clubEmblemOf } from '@/lib/clubEmblems';
import { Colors } from '@/theme';

/** A club's round badge: its emblem, or the users icon when it has none. */
export function ClubEmblem({ coverUrl, size }: { coverUrl: string | null; size: number }) {
  const emblem = clubEmblemOf(coverUrl);
  const round = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={[styles.badge, round, { backgroundColor: emblem?.bg ?? Colors.chip }]}>
      {emblem ? (
        <Image
          source={emblem.icon}
          accessibilityLabel={`Emblema ${emblem.label}`}
          contentFit="contain"
          style={{ width: size * 0.72, height: size * 0.72 }}
        />
      ) : (
        <Icon name="users" size={size * 0.48} color={Colors.primary} strokeWidth={1.6} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { borderWidth: 1.5, borderColor: Colors.goldLight, alignItems: 'center', justifyContent: 'center' },
});
