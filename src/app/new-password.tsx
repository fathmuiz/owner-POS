import { useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import ScreenContainer from '@/components/screen-container';

type PasswordField = 'password' | 'confirmation' | 'mismatch';

type PasswordError = {
  field: PasswordField;
  message: string;
};

export default function NewPasswordScreen() {
  const { email: emailParam, token: tokenParam, resetToken: resetTokenParam } =
    useLocalSearchParams<{
      email?: string;
      token?: string;
      resetToken?: string;
    }>();
  const email = Array.isArray(emailParam) ? emailParam[0] : emailParam;
  const passwordInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const confirmationInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmationVisible, setConfirmationVisible] = useState(false);
  const [error, setError] = useState<PasswordError | null>(null);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace({
      pathname: '/verify-code',
      params: email ? { email } : undefined,
    });
  };

  const handlePasswordChange = (value: string) => {
    setPassword(value);
    if (error?.field === 'password' || error?.field === 'mismatch') {
      setError(null);
    }
  };

  const handleConfirmationChange = (value: string) => {
    setConfirmation(value);
    if (error?.field === 'confirmation' || error?.field === 'mismatch') {
      setError(null);
    }
  };

  const handleSavePassword = () => {
    if (password.length === 0) {
      setError({ field: 'password', message: 'Password baru harus diisi.' });
      passwordInputRef.current?.focus();
      return;
    }

    if (password.length < 8) {
      setError({
        field: 'password',
        message: 'Password minimal harus terdiri dari 8 karakter.',
      });
      passwordInputRef.current?.focus();
      return;
    }

    if (confirmation.length === 0) {
      setError({
        field: 'confirmation',
        message: 'Konfirmasi password harus diisi.',
      });
      confirmationInputRef.current?.focus();
      return;
    }

    if (password !== confirmation) {
      setError({
        field: 'mismatch',
        message: 'Password tidak cocok. Silakan periksa kembali.',
      });
      confirmationInputRef.current?.focus();
      return;
    }

    setError(null);
    Alert.alert(
      'Password belum disimpan',
      'Form password baru sudah valid, tetapi proses penyimpanan belum terhubung ke backend.',
    );
  };

  const passwordMeetsLength = password.length >= 8;
  const errorForPassword =
    error?.field === 'password' || error?.field === 'mismatch';
  const errorForConfirmation =
    error?.field === 'confirmation' || error?.field === 'mismatch';

  return (
    <ScreenContainer>
      <Stack.Screen options={{ headerShown: false }} />
      <KeyboardAvoidingView behavior="padding" style={styles.keyboardAvoidingView}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Kembali"
              onPress={handleBack}
              style={({ pressed }) => [
                styles.backButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.backArrow}>‹</Text>
            </Pressable>
            <Text style={styles.title}>Password Baru</Text>
          </View>

          <Text style={styles.description}>
            Gunakan password yang belum pernah kamu pakai.
          </Text>

          <View style={styles.form}>
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Password baru</Text>
              <View style={[styles.passwordField, errorForPassword && styles.invalidField]}>
                <TextInput
                  ref={passwordInputRef}
                  accessibilityLabel="Password baru"
                  autoCapitalize="none"
                  autoComplete="new-password"
                  autoCorrect={false}
                  onChangeText={handlePasswordChange}
                  onSubmitEditing={() => confirmationInputRef.current?.focus()}
                  returnKeyType="next"
                  secureTextEntry={!passwordVisible}
                  style={styles.passwordInput}
                  value={password}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    passwordVisible ? 'Sembunyikan password baru' : 'Tampilkan password baru'
                  }
                  accessibilityState={{ selected: passwordVisible }}
                  onPress={() => setPasswordVisible((visible) => !visible)}
                  style={({ pressed }) => [
                    styles.visibilityButton,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.eyeIcon}>
                    <View style={styles.eyePupil} />
                    {passwordVisible ? <View style={styles.eyeSlash} /> : null}
                  </View>
                </Pressable>
              </View>
              {errorForPassword && error ? (
                <Text accessibilityLiveRegion="polite" style={styles.errorText}>
                  {error.message}
                </Text>
              ) : null}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Ulangi password</Text>
              <View
                style={[
                  styles.passwordField,
                  errorForConfirmation && styles.invalidField,
                ]}
              >
                <TextInput
                  ref={confirmationInputRef}
                  accessibilityLabel="Ulangi password"
                  autoCapitalize="none"
                  autoComplete="new-password"
                  autoCorrect={false}
                  onChangeText={handleConfirmationChange}
                  onSubmitEditing={handleSavePassword}
                  returnKeyType="done"
                  secureTextEntry={!confirmationVisible}
                  style={styles.passwordInput}
                  value={confirmation}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    confirmationVisible
                      ? 'Sembunyikan konfirmasi password'
                      : 'Tampilkan konfirmasi password'
                  }
                  accessibilityState={{ selected: confirmationVisible }}
                  onPress={() => setConfirmationVisible((visible) => !visible)}
                  style={({ pressed }) => [
                    styles.visibilityButton,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.eyeIcon}>
                    <View style={styles.eyePupil} />
                    {confirmationVisible ? <View style={styles.eyeSlash} /> : null}
                  </View>
                </Pressable>
              </View>
              {errorForConfirmation && error ? (
                <Text accessibilityLiveRegion="polite" style={styles.errorText}>
                  {error.message}
                </Text>
              ) : null}
            </View>
          </View>

          <View style={styles.passwordRequirement}>
            <View
              style={[
                styles.requirementIcon,
                passwordMeetsLength && styles.requirementIconMet,
              ]}
            >
              <Text
                style={[
                  styles.requirementCheck,
                  passwordMeetsLength && styles.requirementCheckMet,
                ]}
              >
                ✓
              </Text>
            </View>
            <Text style={styles.requirementText}>Minimal 8 karakter</Text>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={handleSavePassword}
            style={({ pressed }) => [
              styles.submitButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.submitLabel}>Simpan password</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  keyboardAvoidingView: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 23,
    paddingTop: 28,
    paddingBottom: 24,
  },
  header: {
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButton: {
    position: 'absolute',
    left: -3,
    top: 0,
    width: 32,
    height: 32,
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
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 22,
  },
  description: {
    marginTop: 24,
    color: '#777777',
    fontSize: 14,
    fontWeight: '400',
    lineHeight: 19,
    textAlign: 'center',
  },
  form: {
    gap: 20,
    marginTop: 22,
  },
  fieldGroup: {
    gap: 7,
  },
  label: {
    color: '#333333',
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 16,
  },
  passwordField: {
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    paddingRight: 14,
    borderRadius: 9,
    backgroundColor: '#F2F2F2',
  },
  passwordInput: {
    flex: 1,
    height: '100%',
    padding: 0,
    color: '#444444',
    fontSize: 20,
  },
  invalidField: {
    borderWidth: 1,
    borderColor: '#DA291C',
  },
  visibilityButton: {
    width: 38,
    height: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  eyeIcon: {
    width: 24,
    height: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#7A7A7A',
    borderRadius: 12,
  },
  eyePupil: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#7A7A7A',
  },
  eyeSlash: {
    position: 'absolute',
    width: 28,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#7A7A7A',
    transform: [{ rotate: '-35deg' }],
  },
  errorText: {
    color: '#DA291C',
    fontSize: 12,
    lineHeight: 16,
  },
  passwordRequirement: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 18,
  },
  requirementIcon: {
    width: 12,
    height: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    backgroundColor: '#E6E6E6',
  },
  requirementIconMet: {
    backgroundColor: '#E5F2E8',
  },
  requirementCheck: {
    color: '#8A8A8A',
    fontSize: 10,
    fontWeight: '700',
    lineHeight: 12,
  },
  requirementCheckMet: {
    color: '#218644',
  },
  requirementText: {
    color: '#777777',
    fontSize: 13,
    lineHeight: 18,
  },
  submitButton: {
    height: 46,
    marginTop: 24,
    marginHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#DEA70E',
  },
  submitLabel: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.82,
  },
});
