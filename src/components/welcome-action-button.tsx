import { Pressable, StyleSheet, Text } from 'react-native';

type WelcomeActionButtonProps = {
  label: string;
  variant: 'filled' | 'outlined';
  onPress?: () => void;
};

export default function WelcomeActionButton({
  label,
  variant,
  onPress,
}: WelcomeActionButtonProps) {
  const isFilled = variant === 'filled';

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        isFilled ? styles.filled : styles.outlined,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.label, isFilled ? styles.filledLabel : styles.outlinedLabel]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: '100%',
    height: 57,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
  },
  filled: {
    backgroundColor: '#DEA70E',
  },
  outlined: {
    backgroundColor: '#FFFFFF',
    borderColor: '#DEA70E',
    borderWidth: 1,
  },
  label: {
    fontSize: 16,
    fontWeight: '500',
  },
  filledLabel: {
    color: '#FFFFFF',
  },
  outlinedLabel: {
    color: '#DEA70E',
  },
  pressed: {
    opacity: 0.85,
  },
});
