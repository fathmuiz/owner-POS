import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

type HamburgerMenuButtonProps = {
  expanded: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
};

export default function HamburgerMenuButton({
  expanded,
  onPress,
  style,
}: HamburgerMenuButtonProps) {
  return (
    <Pressable
      accessibilityLabel={expanded ? 'Tutup menu' : 'Buka menu'}
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [styles.button, style, pressed && styles.pressed]}
    >
      <View style={styles.line} />
      <View style={[styles.line, styles.middleLine]} />
      <View style={styles.line} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 28,
    height: 40,
    justifyContent: 'center',
    gap: 4,
  },
  line: {
    width: 24,
    height: 2,
    borderRadius: 2,
    backgroundColor: '#DEA70E',
  },
  middleLine: {
    width: 18,
  },
  pressed: {
    opacity: 0.82,
  },
});
