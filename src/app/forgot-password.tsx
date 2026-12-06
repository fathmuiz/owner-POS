import { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import ScreenContainer from '@/components/screen-container';

export default function ForgotPasswordScreen() {
  const { email: emailParam } = useLocalSearchParams<{ email?: string }>();
  const initialEmail = Array.isArray(emailParam) ? emailParam[0] : emailParam;
  const [email, setEmail] = useState(initialEmail ?? '');

  const handleSubmit = () => {
    const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

    if (!isValidEmail) {
      Alert.alert('Email tidak valid', 'Masukkan alamat email yang benar.');
      return;
    }

    router.push({
      pathname: '/verify-code',
      params: { email: email.trim() },
    });
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/login');
  };

  return (
    <ScreenContainer>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Kembali ke Login"
            onPress={handleBack}
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          >
            <Text style={styles.backArrow}>‹</Text>
          </Pressable>
          <Text style={styles.title}>Lupa Password</Text>
        </View>

        <Text style={styles.description}>
          Masukkan email akunmu. Kami akan mengirim{'\n'}
          kode 6 digit untuk membuat password baru.
        </Text>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Email</Text>
          <TextInput
            accessibilityLabel="Email"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            onChangeText={setEmail}
            onSubmitEditing={handleSubmit}
            placeholder="nama@email.com"
            placeholderTextColor="#9A9A9A"
            returnKeyType="done"
            style={styles.input}
            value={email}
          />
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={handleSubmit}
          style={({ pressed }) => [styles.submitButton, pressed && styles.pressed]}
        >
          <Text style={styles.submitLabel}>Kirim kode</Text>
        </Pressable>

        <View style={styles.loginPrompt}>
          <Text style={styles.promptText}>Ingat password?</Text>
          <Pressable
            accessibilityRole="link"
            onPress={handleBack}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <Text style={styles.loginLink}>Login</Text>
          </Pressable>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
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
    color: '#6B6B6B',
    fontSize: 13,
    fontWeight: '400',
    lineHeight: 18,
  },
  fieldGroup: {
    gap: 5,
    marginTop: 22,
  },
  label: {
    color: '#333333',
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 15,
  },
  input: {
    height: 48,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: '#F2F2F2',
    color: '#000000',
    fontSize: 13,
  },
  submitButton: {
    height: 48,
    marginTop: 35,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#DEA70E',
  },
  submitLabel: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  loginPrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 15,
    marginTop: 26,
  },
  promptText: {
    color: '#6B6B6B',
    fontSize: 13,
    lineHeight: 16,
  },
  loginLink: {
    color: '#DA291C',
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 16,
  },
  pressed: {
    opacity: 0.82,
  },
});
