import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Icon } from '@/components/Icon';
import { clubEmblemOf, isClubPhoto } from '@/lib/clubEmblems';
import { Colors } from '@/theme';

/** A club's round badge: its photo, its emblem, or the users icon when it has neither. */
export function ClubEmblem({ coverUrl, size }: { coverUrl: string | null; size: number }) {
  const emblem = clubEmblemOf(coverUrl);
  const round = { width: size, height: size, borderRadius: size / 2 };
  if (isClubPhoto(coverUrl)) {
    return (
      <View style={[styles.badge, styles.photo, round]}>
        <Image source={{ uri: coverUrl }} accessibilityLabel="Foto del club" contentFit="cover" style={styles.fill} />
      </View>
    );
  }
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
  photo: { overflow: 'hidden', backgroundColor: Colors.chip },
  fill: { width: '100%', height: '100%' },
});
