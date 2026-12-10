import { useRef } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Stack, router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import regular from 'expo-symbols/androidWeights/regular';
import ScreenContainer from '@/components/screen-container';

const BRAND_RED = '#DA291C';
const BRAND_YELLOW = '#DEA70E';
const EMPTY_VALUE = 'Belum tersedia';

export default function AccountScreen() {
  const logoutInProgress = useRef(false);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/home');
  };

  const handleLogout = () => {
    if (logoutInProgress.current) return;

    Alert.alert(
      'Keluar dari Akun?',
      'Apakah kamu yakin ingin keluar dari akun GepukPOS?',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya, Keluar',
          style: 'destructive',
          onPress: () => {
            if (logoutInProgress.current) return;
            logoutInProgress.current = true;

            try {
              router.replace('/');
            } catch {
              logoutInProgress.current = false;
              Alert.alert(
                'Gagal Keluar',
                'Halaman Welcome tidak dapat dibuka. Silakan coba lagi.',
              );
            }
          },
        },
      ],
      { cancelable: true },
    );
  };

  return (
    <ScreenContainer backgroundColor="#FFFFFF" style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.header}>
        <Pressable
          accessibilityLabel="Kembali"
          accessibilityRole="button"
          onPress={handleBack}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          testID="account-back-button"
        >
          <SymbolView
            name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }}
            size={22}
            tintColor={BRAND_YELLOW}
            weight={{ android: regular, ios: 'regular' }}
          />
        </Pressable>
        <Text accessibilityRole="header" style={styles.headerTitle}>Akun</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Informasi Akun</Text>
          <View style={styles.accountSummary}>
            <View
              accessibilityLabel="Avatar default"
              style={styles.avatar}
            >
              <SymbolView
                name={{ ios: 'person.fill', android: 'person', web: 'person' }}
                size={38}
                tintColor="#FFFFFF"
                weight={{ android: regular, ios: 'regular' }}
              />
            </View>
            <View style={styles.accountDetails}>
              <Text style={styles.fieldLabel}>Nama pengguna</Text>
              <Text selectable style={styles.accountName}>{EMPTY_VALUE}</Text>
              <Text style={[styles.fieldLabel, styles.emailLabel]}>Email</Text>
              <Text selectable style={styles.accountEmail}>{EMPTY_VALUE}</Text>
            </View>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Informasi Toko</Text>
          <View style={styles.storeDetails}>
            <View style={styles.storeField}>
              <Text style={styles.fieldLabel}>Nama toko</Text>
              <Text selectable style={styles.fieldValue}>{EMPTY_VALUE}</Text>
            </View>
            <View style={styles.storeField}>
              <Text style={styles.fieldLabel}>Nomor telepon</Text>
              <Text selectable style={styles.fieldValue}>{EMPTY_VALUE}</Text>
            </View>
          </View>
        </View>
      </ScrollView>

      <View style={styles.bottomAction}>
        <Pressable
          accessibilityRole="button"
          onPress={handleLogout}
          style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}
          testID="account-logout-button"
        >
          <Text style={styles.logoutLabel}>Log Out</Text>
        </Pressable>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    height: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.06)',
    zIndex: 1,
  },
  backButton: {
    position: 'absolute',
    left: 24,
    width: 36,
    height: 40,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  headerTitle: {
    color: BRAND_RED,
    fontSize: 20,
    fontWeight: '600',
  },
  headerSpacer: {
    position: 'absolute',
    right: 24,
    width: 36,
    height: 40,
  },
  content: {
    flexGrow: 1,
    gap: 22,
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 24,
  },
  section: {
    gap: 16,
  },
  sectionTitle: {
    color: '#171717',
    fontSize: 16,
    fontWeight: '600',
  },
  accountSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  avatar: {
    width: 80,
    height: 80,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 40,
    backgroundColor: '#FF806D',
    boxShadow: '0 4px 14px rgba(0, 0, 0, 0.12)',
  },
  accountDetails: {
    flex: 1,
    minWidth: 0,
  },
  fieldLabel: {
    color: '#5E5E5E',
    fontSize: 12,
    lineHeight: 16,
  },
  accountName: {
    flexShrink: 1,
    color: '#111111',
    fontSize: 19,
    fontWeight: '700',
    lineHeight: 25,
  },
  emailLabel: {
    marginTop: 5,
  },
  accountEmail: {
    flexShrink: 1,
    color: '#222222',
    fontSize: 13,
    lineHeight: 18,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#E5E5E5',
  },
  storeDetails: {
    gap: 16,
  },
  storeField: {
    gap: 4,
  },
  fieldValue: {
    flexShrink: 1,
    color: '#111111',
    fontSize: 15,
    lineHeight: 21,
  },
  bottomAction: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
  },
  logoutButton: {
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: BRAND_RED,
    borderRadius: 5,
  },
  logoutLabel: {
    color: BRAND_RED,
    fontSize: 14,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.72,
  },
});
