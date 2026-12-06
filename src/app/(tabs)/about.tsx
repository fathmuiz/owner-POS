import { Text, StyleSheet } from 'react-native';
import ScreenContainer from '@/components/screen-container';

export default function AboutScreen() {
  return (
    <ScreenContainer
      backgroundColor="#25292e"
      statusBarStyle="light"
      style={styles.container}
    >
      <Text style={styles.text}>About screen</Text>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,

    justifyContent: 'center',
    alignItems: 'center',
  },
  text: {
    color: '#fff',
  },
});
