import { useState } from 'react';
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Stack, router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { AuthError, loginUser } from '@/data/auth';
import ScreenContainer from '@/components/screen-container';

export default function LoginScreen() {
  const database = useSQLiteContext();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (submitting) return;
    const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

    if (!isValidEmail) {
      Alert.alert('Email tidak valid', 'Masukkan alamat email yang benar.');
      return;
    }

    if (password.length < 8) {
      Alert.alert('Password belum valid', 'Password minimal 8 karakter.');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      await loginUser(database, email, password);
      router.replace('/home');
    } catch (error) {
      const message = error instanceof AuthError
        ? error.message
        : `Terjadi kendala saat login. Coba lagi ya. (${
            error instanceof Error ? error.message : 'error tidak dikenal'
          })`;
      // Alert bawaan tidak tampil di web, jadi pesan juga ditampilkan
      // langsung di form supaya pengguna tahu apa yang salah.
      setFormError(message);
      Alert.alert('Login gagal', message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/');
  };

  return (
    <ScreenContainer>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.content}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Kembali"
            onPress={handleBack}
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          >
            <Text style={styles.backArrow}>‹</Text>
          </Pressable>
          <Text style={styles.title}>Login</Text>
        </View>

        <View style={styles.form}>
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              accessibilityLabel="Email"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              placeholder="Email"
              placeholderTextColor="#2A3256"
              returnKeyType="next"
              style={styles.input}
              value={email}
              onChangeText={setEmail}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Password</Text>
            <View style={styles.passwordField}>
              <TextInput
                accessibilityLabel="Password"
                autoCapitalize="none"
                autoComplete="current-password"
                placeholder="Minimal 8 karakter"
                placeholderTextColor="#2A3256"
                returnKeyType="done"
                secureTextEntry={!passwordVisible}
                style={styles.passwordInput}
                value={password}
                onChangeText={setPassword}
                onSubmitEditing={handleSubmit}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={passwordVisible ? 'Sembunyikan password' : 'Tampilkan password'}
                accessibilityState={{ selected: passwordVisible }}
                onPress={() => setPasswordVisible((visible) => !visible)}
                style={({ pressed }) => [styles.visibilityButton, pressed && styles.pressed]}
              >
                <View style={passwordVisible ? styles.openEye : styles.closedEye}>
                  {passwordVisible ? (
                    <View style={styles.eyePupil} />
                  ) : (
                    <>
                      <View style={[styles.lash, styles.leftLash]} />
                      <View style={[styles.lash, styles.middleLash]} />
                      <View style={[styles.lash, styles.rightLash]} />
                    </>
                  )}
                </View>
              </Pressable>
            </View>
          </View>
        </View>

        {formError ? (
          <Text accessibilityRole="alert" style={styles.formError}>{formError}</Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: submitting }}
          disabled={submitting}
          onPress={handleSubmit}
          style={({ pressed }) => [styles.submitButton, pressed && styles.pressed]}
        >
          <Text style={styles.submitLabel}>{submitting ? 'Memproses...' : 'Login'}</Text>
        </Pressable>

        {__DEV__ ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Buka Home untuk melihat tampilan development"
            onPress={() => router.push('/home')}
            style={({ pressed }) => [styles.devHomeLink, pressed && styles.pressed]}
          >
            <Text style={styles.devHomeText}>Lihat Home (DEV)</Text>
          </Pressable>
        ) : null}

        <Pressable
          accessibilityRole="link"
          onPress={() => router.push('/forgot-password')}
          style={({ pressed }) => [styles.forgotPasswordLink, pressed && styles.pressed]}
        >
          <Text style={styles.forgotPasswordText}>Lupa Password?</Text>
        </Pressable>

      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 20,
  },
  header: {
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButton: {
    position: 'absolute',
    left: 0,
    top: 3,
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#DEA70E',
  },
  backArrow: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '300',
    lineHeight: 34,
    transform: [{ translateY: -4 }],
  },
  title: {
    color: '#DA291C',
    fontSize: 19,
    fontWeight: '600',
  },
  form: {
    gap: 16,
    marginTop: 39,
  },
  fieldGroup: {
    gap: 9,
  },
  label: {
    color: '#2A3256',
    fontSize: 16,
    lineHeight: 20,
  },
  input: {
    height: 56,
    paddingHorizontal: 24,
    borderRadius: 16,
    backgroundColor: '#F2F2F2',
    color: '#000000',
    fontSize: 12,
  },
  passwordField: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 24,
    paddingRight: 18,
    borderRadius: 16,
    backgroundColor: '#F2F2F2',
  },
  passwordInput: {
    flex: 1,
    height: '100%',
    padding: 0,
    color: '#000000',
    fontSize: 12,
  },
  visibilityButton: {
    width: 28,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closedEye: {
    width: 16,
    height: 8,
    alignItems: 'center',
    justifyContent: 'flex-end',
    borderBottomWidth: 2,
    borderBottomColor: '#000000',
    borderRadius: 10,
  },
  lash: {
    position: 'absolute',
    top: -2,
    width: 2,
    height: 5,
    borderRadius: 1,
    backgroundColor: '#000000',
  },
  leftLash: {
    left: 1,
    transform: [{ rotate: '-40deg' }],
  },
  middleLash: {
    left: 7,
    transform: [{ rotate: '0deg' }],
  },
  rightLash: {
    right: 1,
    transform: [{ rotate: '40deg' }],
  },
  openEye: {
    width: 16,
    height: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#000000',
    borderRadius: 10,
  },
  eyePupil: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#000000',
  },
  formError: {
    color: '#DA291C',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  submitButton: {
    height: 57,
    marginTop: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: '#DEA70E',
  },
  submitLabel: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '500',
  },
  devHomeLink: {
    alignSelf: 'center',
    marginTop: 14,
    paddingVertical: 7,
  },
  devHomeText: {
    color: '#DA291C',
    fontSize: 13,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  forgotPasswordLink: {
    alignSelf: 'center',
    marginTop: 16,
    paddingVertical: 4,
  },
  forgotPasswordText: {
    color: '#000000',
    fontSize: 13,
    fontWeight: '500',
    textDecorationLine: 'underline',
  },

  pressed: {
    opacity: 0.82,
  },
});
