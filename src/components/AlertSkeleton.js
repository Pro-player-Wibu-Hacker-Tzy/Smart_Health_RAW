import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

export default function AlertSkeleton() {
  const opacity = useSharedValue(0.45);
  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  useEffect(() => {
    // Reanimated shared values are intentionally mutated to start the UI-thread loop.
    // eslint-disable-next-line react-hooks/immutability
    opacity.value = withRepeat(
      withTiming(0.9, { duration: 700 }),
      -1,
      true,
    );

    return () => cancelAnimation(opacity);
  }, [opacity]);

  return (
    <View
      accessible
      accessibilityLabel="Memuat notifikasi"
      style={styles.container}
    >
      {[0, 1].map((item) => (
        <View key={item} style={styles.card}>
          <View style={styles.header}>
            <Animated.View
              style={[styles.title, animatedStyle]}
            />
            <Animated.View
              style={[styles.badge, animatedStyle]}
            />
          </View>
          <Animated.View
            style={[styles.message, animatedStyle]}
          />
          <Animated.View
            style={[styles.shortMessage, animatedStyle]}
          />
          <View style={styles.divider} />
          <Animated.View
            style={[styles.date, animatedStyle]}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 5,
    borderLeftColor: '#DCE5E9',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: {
    width: '48%',
    height: 16,
    borderRadius: 5,
    backgroundColor: '#E3E9ED',
  },
  badge: {
    width: 64,
    height: 22,
    borderRadius: 6,
    backgroundColor: '#E3E9ED',
  },
  message: {
    width: '100%',
    height: 12,
    borderRadius: 5,
    backgroundColor: '#E3E9ED',
    marginTop: 16,
  },
  shortMessage: {
    width: '72%',
    height: 12,
    borderRadius: 5,
    backgroundColor: '#E3E9ED',
    marginTop: 8,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#EDF2F5',
    marginTop: 14,
  },
  date: {
    width: 110,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#E3E9ED',
    marginTop: 12,
  },
});
