import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Stack, router, useFocusEffect, type Href } from 'expo-router';
import { Image } from 'expo-image';
import { useSQLiteContext } from 'expo-sqlite';
import { SymbolView } from 'expo-symbols';
import regular from 'expo-symbols/androidWeights/regular';
import ScreenContainer from '@/components/screen-container';
import HamburgerMenuButton from '@/components/hamburger-menu-button';
import { useSlideMenu } from '@/contexts/slide-menu-context';
import { getAccountProfile, type AccountProfile } from '@/data/account-profile';
import { logoutUser } from '@/data/auth';

const BRAND_RED = '#DA291C';
const EMPTY_VALUE = 'Belum tersedia';

export default function AccountScreen() {
  const database = useSQLiteContext();
  const logoutInProgress = useRef(false);
  const { visible: menuVisible, openMenu } = useSlideMenu();
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileLoadError, setProfileLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [avatarLoadFailed, setAvatarLoadFailed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      setProfileLoading(true);
      setProfileLoadError(false);

      getAccountProfile(database)
        .then((loadedProfile) => {
          if (isActive) setProfile(loadedProfile);
        })
        .catch(() => {
          if (isActive) setProfileLoadError(true);
        })
        .finally(() => {
          if (isActive) setProfileLoading(false);
        });

      return () => {
        isActive = false;
      };
    }, [database, loadAttempt]),
  );

  useEffect(() => {
    setAvatarLoadFailed(false);
  }, [profile?.photoUri]);

  const accountValue = profileLoading
    ? 'Memuat...'
    : profileLoadError
      ? 'Tidak dapat dimuat'
      : profile?.username || EMPTY_VALUE;
  const emailValue = profileLoading
    ? 'Memuat...'
    : profileLoadError
      ? 'Tidak dapat dimuat'
      : profile?.email || EMPTY_VALUE;
  const storeNameValue = profileLoading
    ? 'Memuat...'
    : profileLoadError
      ? 'Tidak dapat dimuat'
      : profile?.storeName || EMPTY_VALUE;
  const phoneValue = profileLoading
    ? 'Memuat...'
    : profileLoadError
      ? 'Tidak dapat dimuat'
      : profile?.phone || EMPTY_VALUE;

  const performLogout = async () => {
    if (logoutInProgress.current) return;
    logoutInProgress.current = true;

    try {
      await logoutUser(database);
      router.replace('/');
    } catch {
      logoutInProgress.current = false;
      Alert.alert(
        'Gagal Keluar',
        'Sesi tidak dapat diakhiri. Silakan coba lagi.',
      );
    }
  };

  const handleLogout = () => {
    if (logoutInProgress.current) return;

    // Alert bawaan tidak tampil di web, jadi konfirmasi memakai dialog
    // browser di sana dan Alert native di perangkat.
    if (Platform.OS === 'web') {
      if (globalThis.confirm('Apakah kamu yakin ingin keluar dari akun GepukPOS?')) {
        void performLogout();
      }
      return;
    }

    Alert.alert(
      'Keluar dari Akun?',
      'Apakah kamu yakin ingin keluar dari akun GepukPOS?',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya, Keluar',
          style: 'destructive',
          onPress: () => {
            void performLogout();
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
        <HamburgerMenuButton
          expanded={menuVisible}
          onPress={openMenu}
          style={styles.backButton}
        />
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
            <View style={styles.avatar}>
              {profile?.photoUri && !avatarLoadFailed ? (
                <Image
                  accessibilityLabel="Foto profil"
                  contentFit="cover"
                  onError={() => setAvatarLoadFailed(true)}
                  source={{ uri: profile.photoUri }}
                  style={styles.avatarImage}
                />
              ) : (
                <View accessibilityLabel="Avatar default" style={styles.avatarFallback}>
                  <SymbolView
                    name={{ ios: 'person.fill', android: 'person', web: 'person' }}
                    size={38}
                    tintColor="#FFFFFF"
                    weight={{ android: regular, ios: 'regular' }}
                  />
                </View>
              )}
            </View>
            <View style={styles.accountDetails}>
              <Text style={styles.fieldLabel}>Nama pengguna</Text>
              <Text selectable style={styles.accountName}>{accountValue}</Text>
              <Text style={[styles.fieldLabel, styles.emailLabel]}>Email</Text>
              <Text selectable style={styles.accountEmail}>{emailValue}</Text>
            </View>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Informasi Toko</Text>
          <View style={styles.storeDetails}>
            <View style={styles.storeField}>
              <Text style={styles.fieldLabel}>Nama toko</Text>
              <Text selectable style={styles.fieldValue}>{storeNameValue}</Text>
            </View>
            <View style={styles.storeField}>
              <Text style={styles.fieldLabel}>Nomor telepon</Text>
              <Text selectable style={styles.fieldValue}>{phoneValue}</Text>
            </View>
          </View>
        </View>
        {profileLoadError ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setLoadAttempt((attempt) => attempt + 1)}
            style={({ pressed }) => [styles.loadErrorButton, pressed && styles.pressed]}
          >
            <Text selectable style={styles.loadErrorLabel}>
              Informasi akun gagal dimuat. Ketuk untuk mencoba lagi.
            </Text>
          </Pressable>
        ) : null}
      </ScrollView>

      <View style={styles.bottomAction}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: profileLoading }}
          disabled={profileLoading}
          onPress={() => router.push('/edit-account' as Href)}
          style={({ pressed }) => [
            styles.editButton,
            pressed && !profileLoading && styles.pressed,
            profileLoading && styles.disabled,
          ]}
          testID="account-edit-button"
        >
          <Text style={styles.editLabel}>Edit Akun</Text>
        </Pressable>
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
    overflow: 'hidden',
    borderRadius: 40,
    backgroundColor: '#FF806D',
    boxShadow: '0 4px 14px rgba(0, 0, 0, 0.12)',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarFallback: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FF806D',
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
    gap: 10,
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
  },
  editButton: {
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 5,
    backgroundColor: '#DEA70E',
  },
  editLabel: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  loadErrorButton: {
    paddingVertical: 6,
  },
  loadErrorLabel: {
    color: BRAND_RED,
    fontSize: 13,
    lineHeight: 18,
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
  disabled: {
    opacity: 0.65,
  },
});
