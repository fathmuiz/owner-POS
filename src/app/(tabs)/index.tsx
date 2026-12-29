import { useCallback } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { getCurrentUser } from '@/data/auth';
import ScreenContainer from '@/components/screen-container';
import WelcomeActionButton from '@/components/welcome-action-button';

export default function WelcomeScreen() {
  const database = useSQLiteContext();

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      getCurrentUser(database)
        .then((user) => {
          if (isActive && user) router.replace('/home');
        })
        .catch(() => {
          // Tanpa sesi yang terbaca, pengguna tetap di halaman Welcome.
        });
      return () => {
        isActive = false;
      };
    }, [database]),
  );

  return (
    <ScreenContainer>
      <View style={styles.content}>
        <Text style={styles.heading}>
          <Text style={styles.redText}>Selamat datang </Text>
          <Text style={styles.yellowText}>di{'\n'}Kasir Gepuk!</Text>
        </Text>

        <Image
                  source={require('../../../assets/images/logo.png')}
                  resizeMode="cover"
                  style={styles.logo}
                />

        <View style={styles.spacer} />

        <View style={styles.actions}>
          <WelcomeActionButton
            label="Create new account"
            variant="filled"
            onPress={() => router.push('/sign-up')}
          />
          <WelcomeActionButton
            label="Log in"
            variant="outlined"
            onPress={() => router.push('/login')}
          />
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({

  content: {
    flex: 1,
    paddingHorizontal: 24,
  },
  heading: {
    width: 236,
    height: 56,
    marginTop: 18,
    marginLeft: 16,
    fontSize: 24,
    fontWeight: '500',
    lineHeight: 28,
  },
  redText: {
    color: '#DA291C',
  },
  yellowText: {
    color: '#DEA70E',
  },
  logo: {
    width: 231,
    height: 280,
    alignSelf: 'center',
    marginTop: 74,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  spacer: {
    flex: 1,
    minHeight: 16,
  },
  actions: {
    gap: 20,
    marginBottom: 16,
  },
});
