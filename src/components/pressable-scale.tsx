import {
  Pressable,
  type PressableProps,
  type PressableStateCallbackType,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type PressableScaleProps = PressableProps & {
  pressedScale?: number;
};

// Umpan balik sentuh yang cepat dan halus untuk tombol aksi POS:
// tombol sedikit mengecil saat ditekan lalu kembali, tanpa membuat
// kasir menunggu animasi. Menghormati pengaturan reduced motion.
export default function PressableScale({
  pressedScale = 0.9,
  style,
  onPressIn,
  onPressOut,
  ...props
}: PressableScaleProps) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      {...props}
      onPressIn={(event) => {
        if (!reducedMotion) {
          scale.value = withTiming(pressedScale, { duration: 70 });
        }
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        if (!reducedMotion) {
          scale.value = withTiming(1, { duration: 120 });
        }
        onPressOut?.(event);
      }}
      style={(state: PressableStateCallbackType) => [
        typeof style === 'function' ? style(state) : style,
        animatedStyle,
      ]}
    />
  );
}
