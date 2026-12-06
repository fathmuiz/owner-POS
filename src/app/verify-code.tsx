import { useEffect, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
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

const CODE_LENGTH = 6;
const RESEND_DELAY_SECONDS = 45;

function maskEmail(email: string) {
  const [localPart, domain] = email.split('@');

  if (!localPart || !domain) {
    return email;
  }

  return `${localPart[0]}***@${domain}`;
}

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`;
}

export default function VerifyCodeScreen() {
  const { email: emailParam } = useLocalSearchParams<{ email?: string }>();
  const email = Array.isArray(emailParam) ? emailParam[0] : emailParam;
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [code, setCode] = useState('');
  const [secondsRemaining, setSecondsRemaining] = useState(RESEND_DELAY_SECONDS);

  useEffect(() => {
    if (secondsRemaining === 0) {
      return;
    }

    const timer = setTimeout(() => {
      setSecondsRemaining((seconds) => Math.max(0, seconds - 1));
    }, 1000);

    return () => clearTimeout(timer);
  }, [secondsRemaining]);

  const handleVerify = () => {
    if (code.length !== CODE_LENGTH) {
      Alert.alert('Kode belum lengkap', 'Masukkan 6 digit kode verifikasi.');
      return;
    }

    Alert.alert(
      'Verifikasi belum tersedia',
      'Proses verifikasi kode belum terhubung ke backend.',
    );
  };

  const handleResend = () => {
    Alert.alert(
      'Kirim ulang belum tersedia',
      'Pengiriman ulang kode belum terhubung ke backend.',
    );
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace({
      pathname: '/forgot-password',
      params: email ? { email } : undefined,
    });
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
            accessibilityLabel="Kembali ke Lupa Password"
            onPress={handleBack}
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          >
            <Text style={styles.backArrow}>‹</Text>
          </Pressable>
          <Text style={styles.title}>Verifikasi</Text>
        </View>

        {email ? (
          <Text style={styles.emailDescription}>
            Kode dikirim ke {maskEmail(email)}
          </Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Kode verifikasi, ${code.length} dari ${CODE_LENGTH} digit terisi`}
          onPress={() => inputRef.current?.focus()}
          style={styles.codeInputArea}
        >
          <View pointerEvents="none" style={styles.codeBoxes}>
            {Array.from({ length: CODE_LENGTH }, (_, index) => (
              <View
                key={index}
                style={[
                  styles.codeBox,
                  index === code.length && styles.activeCodeBox,
                ]}
              >
                <Text style={styles.codeDigit}>{code[index] ?? ''}</Text>
              </View>
            ))}
          </View>
          <TextInput
            ref={inputRef}
            accessibilityLabel="Masukkan kode verifikasi 6 digit"
            autoComplete="one-time-code"
            caretHidden
            keyboardType="number-pad"
            maxLength={CODE_LENGTH}
            onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, CODE_LENGTH))}
            onSubmitEditing={handleVerify}
            returnKeyType="done"
            style={styles.hiddenInput}
            value={code}
          />
        </Pressable>

        {secondsRemaining > 0 ? (
          <View style={styles.resendPrompt}>
            <Text style={styles.resendText}>Kirim ulang kode dalam</Text>
            <Text style={styles.timerText}>{formatTime(secondsRemaining)}</Text>
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            onPress={handleResend}
            style={({ pressed }) => [styles.resendPrompt, pressed && styles.pressed]}
          >
            <Text style={styles.resendLink}>Kirim ulang kode</Text>
          </Pressable>
        )}

        <Pressable
          accessibilityRole="button"
          onPress={handleVerify}
          style={({ pressed }) => [styles.submitButton, pressed && styles.pressed]}
        >
          <Text style={styles.submitLabel}>Verifikasi</Text>
        </Pressable>

        <View style={styles.emailPrompt}>
          <Text style={styles.promptText}>Salah email?</Text>
          <Pressable
            accessibilityRole="link"
            onPress={handleBack}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <Text style={styles.emailLink}>Ubah email</Text>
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
  emailDescription: {
    marginTop: 24,
    color: '#6B6B6B',
    fontSize: 13,
    lineHeight: 16,
    textAlign: 'center',
  },
  codeInputArea: {
    height: 44,
    marginTop: 30,
    alignSelf: 'center',
    position: 'relative',
    width: '100%',
    maxWidth: 270,
    transform: [{ translateX: -6 }],
  },
  codeBoxes: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  codeBox: {
    width: 38,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#D9D9D9',
    borderRadius: 9,
    backgroundColor: '#F2F2F2',
  },
  activeCodeBox: {
    borderWidth: 2,
    borderColor: '#DEA70E',
    borderRadius: 9,
  },
  codeDigit: {
    color: '#111111',
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 24,
    textAlign: 'center',
  },
  hiddenInput: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
  },
  resendPrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 20,
    minHeight: 18,
  },
  resendText: {
    color: '#6B6B6B',
    fontSize: 12,
    lineHeight: 15,
  },
  timerText: {
    color: '#111111',
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    lineHeight: 15,
  },
  resendLink: {
    color: '#DA291C',
    fontSize: 12,
    fontWeight: '700',
  },
  submitButton: {
    height: 48,
    marginTop: 31,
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
  emailPrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 15,
    marginTop: 13,
  },
  promptText: {
    color: '#6B6B6B',
    fontSize: 13,
    lineHeight: 16,
  },
  emailLink: {
    color: '#DA291C',
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 16,
  },
  pressed: {
    opacity: 0.82,
  },
});
