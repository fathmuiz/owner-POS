import { Pressable, type PressableProps } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

type PressableScaleProps = PressableProps & {
  pressedScale?: number;
};

// Umpan balik sentuh yang cepat dan halus untuk tombol aksi POS:
// tombol sedikit mengecil saat ditekan lalu kembali, tanpa membuat
// kasir menunggu animasi. Menghormati pengaturan reduced motion.
//
// Animasi dipasang pada Animated.View pembungkus, bukan pada Pressable
// itu sendiri: createAnimatedComponent(Pressable) dengan style berupa
// fungsi membuat style dasar tombol hilang di web (tombol tidak tampil).
export default function PressableScale({
  pressedScale = 0.9,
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
    <Animated.View style={animatedStyle}>
      <Pressable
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
      />
    </Animated.View>
  );
}
