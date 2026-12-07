import { TouchableOpacity } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

const ReanimatedTouchableOpacity =
  Animated.createAnimatedComponent(TouchableOpacity);

export default function AnimatedPressable({
  children,
  style,
  ...props
}) {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <ReanimatedTouchableOpacity
      {...props}
      style={[style, animatedStyle]}
      onPressIn={() => {
        // Reanimated shared values are intentionally mutated by press events.
        // eslint-disable-next-line react-hooks/immutability
        scale.value = withSpring(0.97, {
          damping: 16,
          stiffness: 240,
        });
      }}
      onPressOut={() => {
        // eslint-disable-next-line react-hooks/immutability
        scale.value = withSpring(1, {
          damping: 16,
          stiffness: 240,
        });
      }}
    >
      {children}
    </ReanimatedTouchableOpacity>
  );
}
