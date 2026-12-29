import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, Stack, useCanGoBack, usePreventRemove } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SymbolView } from 'expo-symbols';
import regular from 'expo-symbols/androidWeights/regular';
import { ProductFormHeader } from '@/components/product-form-fields';
import ScreenContainer from '@/components/screen-container';
import {
  getAccountProfile,
  saveAccountProfile,
  validateAccountProfile,
  type AccountProfile,
  type AccountProfileErrors,
  type AccountProfileField,
} from '@/data/account-profile';
import type { ProductImageSelection } from '@/data/product-image-selection';
import { deleteProfileImage, persistProfileImage } from '@/data/profile-images';

const BRAND_RED = '#DA291C';
const BRAND_YELLOW = '#DEA70E';

type LoadState = 'loading' | 'ready' | 'error';

function FormField({
  label,
  error,
  helper,
  children,
}: {
  label: string;
  error?: string;
  helper?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {children}
      {helper ? <Text selectable style={styles.helper}>{helper}</Text> : null}
      {error ? (
        <Text accessibilityLiveRegion="polite" selectable style={styles.fieldError}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

function AvatarPlaceholder() {
  return (
    <View accessibilityLabel="Avatar default" style={styles.avatarPlaceholder}>
      <SymbolView
        name={{ ios: 'person.fill', android: 'person', web: 'person' }}
        size={38}
        tintColor="#FFFFFF"
        weight={{ android: regular, ios: 'regular' }}
      />
    </View>
  );
}

export default function EditAccountScreen() {
  const database = useSQLiteContext();
  const canGoBack = useCanGoBack();
  const saveLock = useRef(false);
  const photoPickerLock = useRef(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [storeName, setStoreName] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedImage, setSelectedImage] = useState<ProductImageSelection | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [photoPreviewFailed, setPhotoPreviewFailed] = useState(false);
  const [isPickingPhoto, setIsPickingPhoto] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<AccountProfileErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [allowRemoval, setAllowRemoval] = useState(false);

  useEffect(() => {
    let isActive = true;
    setLoadState('loading');

    getAccountProfile(database)
      .then((loadedProfile) => {
        if (!isActive) return;
        setProfile(loadedProfile);
        setUsername(loadedProfile?.username ?? '');
        setEmail(loadedProfile?.email ?? '');
        setStoreName(loadedProfile?.storeName ?? '');
        setPhone(loadedProfile?.phone ?? '');
        setSelectedImage(null);
        setRemovePhoto(false);
        setPhotoPreviewFailed(false);
        setFieldErrors({});
        setFormError(null);
        setLoadState('ready');
      })
      .catch(() => {
        if (isActive) setLoadState('error');
      });

    return () => {
      isActive = false;
    };
  }, [database, loadAttempt]);

  const photoUri = removePhoto
    ? null
    : selectedImage?.uri ?? profile?.photoUri ?? null;
  const hasUnsavedChanges = loadState === 'ready' && (
    username.trim() !== (profile?.username ?? '')
    || email.trim().toLowerCase() !== (profile?.email ?? '').toLowerCase()
    || storeName.trim() !== (profile?.storeName ?? '')
    || phone.trim() !== (profile?.phone ?? '')
    || selectedImage !== null
    || (removePhoto && profile?.photoUri != null)
  );

  const resetDraft = () => {
    setUsername(profile?.username ?? '');
    setEmail(profile?.email ?? '');
    setStoreName(profile?.storeName ?? '');
    setPhone(profile?.phone ?? '');
    setSelectedImage(null);
    setRemovePhoto(false);
    setFieldErrors({});
    setFormError(null);
    setPhotoPreviewFailed(false);
  };

  usePreventRemove(hasUnsavedChanges && !allowRemoval, ({ repeat }) => {
    const discardChanges = () => {
      setAllowRemoval(true);
      resetDraft();
      repeat();
    };

    if (process.env.EXPO_OS === 'web') {
      if (
        typeof window !== 'undefined'
        && window.confirm('Buang Perubahan?\n\nKamu memiliki perubahan yang belum disimpan. Apakah ingin meninggalkan halaman ini?')
      ) {
        discardChanges();
      }
      return;
    }

    Alert.alert(
      'Buang Perubahan?',
      'Kamu memiliki perubahan yang belum disimpan. Apakah ingin meninggalkan halaman ini?',
      [
        { text: 'Tetap Edit', style: 'cancel' },
        { text: 'Buang Perubahan', style: 'destructive', onPress: discardChanges },
      ],
      { cancelable: true },
    );
  });

  const handleBack = () => {
    if (canGoBack) {
      router.back();
    } else {
      router.replace('/account');
    }
  };

  const clearFieldError = (field: AccountProfileField) => {
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
    setFormError(null);
  };

  const handlePickPhoto = async () => {
    if (photoPickerLock.current || saveLock.current || isPickingPhoto || isSubmitting) return;
    photoPickerLock.current = true;
    setIsPickingPhoto(true);

    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Izin diperlukan',
          'Izinkan akses foto agar foto profil dapat dipilih.',
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
        base64: process.env.EXPO_OS === 'web',
      });

      if (!result.canceled) {
        const image = result.assets[0];
        if (image?.type === 'image' || image?.type == null) {
          setSelectedImage({
            uri: image.uri,
            base64: image.base64,
            mimeType: image.mimeType,
            width: image.width,
            height: image.height,
          });
          setRemovePhoto(false);
          setPhotoPreviewFailed(false);
          setFormError(null);
        }
      }
    } catch {
      Alert.alert('Foto tidak dapat dipilih', 'Coba pilih foto profil kembali.');
    } finally {
      photoPickerLock.current = false;
      setIsPickingPhoto(false);
    }
  };

  const handleSubmit = async () => {
    if (photoPickerLock.current || saveLock.current || isSubmitting || loadState !== 'ready') return;

    const validation = validateAccountProfile({ username, email, storeName, phone });
    if (Object.keys(validation.errors).length > 0) {
      setFieldErrors(validation.errors);
      setFormError(null);
      return;
    }

    const currentProfile = profile;
    const currentPhotoUri = currentProfile?.photoUri ?? null;
    const photoChanged = selectedImage !== null || (removePhoto && currentPhotoUri !== null);
    const hasChanges = validation.value.username !== (currentProfile?.username ?? '')
      || validation.value.email !== (currentProfile?.email ?? '').toLowerCase()
      || validation.value.storeName !== (currentProfile?.storeName ?? '')
      || validation.value.phone !== (currentProfile?.phone ?? '')
      || photoChanged;

    if (!hasChanges) {
      Alert.alert('Tidak ada perubahan', 'Informasi akun belum diubah.');
      return;
    }

    saveLock.current = true;
    setIsSubmitting(true);
    setFormError(null);
    let newlyPersistedImageUri: string | null = null;

    try {
      let nextPhotoUri = currentPhotoUri;
      if (selectedImage) {
        newlyPersistedImageUri = await persistProfileImage(selectedImage);
        if (!newlyPersistedImageUri) throw new Error('PROFILE_IMAGE_NOT_SAVED');
        nextPhotoUri = newlyPersistedImageUri;
      } else if (removePhoto) {
        nextPhotoUri = null;
      }

      const savedProfile = await saveAccountProfile(database, {
        ...validation.value,
        photoUri: nextPhotoUri,
      });

      setProfile(savedProfile);
      setUsername(savedProfile.username);
      setEmail(savedProfile.email);
      setStoreName(savedProfile.storeName);
      setPhone(savedProfile.phone);
      setSelectedImage(null);
      setRemovePhoto(false);
      setFieldErrors({});
      setAllowRemoval(true);
      setPhotoPreviewFailed(false);

      if (currentPhotoUri && currentPhotoUri !== savedProfile.photoUri) {
        try {
          await deleteProfileImage(currentPhotoUri);
        } catch (cleanupError) {
          console.warn('Foto profil sebelumnya tidak dapat dihapus.', cleanupError);
        }
      }

      Alert.alert(
        'Perubahan tersimpan',
        'Informasi akun dan toko berhasil diperbarui.',
        [{ text: 'OK', onPress: handleBackAfterSave }],
      );
    } catch {
      if (newlyPersistedImageUri) {
        try {
          await deleteProfileImage(newlyPersistedImageUri);
        } catch (cleanupError) {
          console.warn('Foto profil sementara tidak dapat dihapus.', cleanupError);
        }
      }
      setFormError('Perubahan gagal disimpan. Data sebelumnya tetap aman; silakan coba lagi.');
    } finally {
      saveLock.current = false;
      setIsSubmitting(false);
    }
  };

  const handleBackAfterSave = () => {
    if (canGoBack) {
      router.back();
    } else {
      router.replace('/account');
    }
  };

  return (
    <ScreenContainer backgroundColor="#FFFFFF" style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <KeyboardAvoidingView
        behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardAvoider}
      >
        <ProductFormHeader title="Edit Akun" onBack={handleBack} />

        {loadState === 'loading' ? (
          <View style={styles.stateContent}>
            <ActivityIndicator color={BRAND_YELLOW} size="large" />
            <Text style={styles.stateLabel}>Memuat informasi akun...</Text>
          </View>
        ) : loadState === 'error' ? (
          <View style={styles.stateContent}>
            <Text style={styles.stateLabel}>Informasi akun gagal dimuat.</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setLoadAttempt((attempt) => attempt + 1)}
              style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
            >
              <Text style={styles.retryLabel}>Coba Lagi</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <ScrollView
              contentContainerStyle={styles.formScrollContent}
              contentInsetAdjustmentBehavior="automatic"
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.formContent}>
                <Text accessibilityRole="header" style={styles.sectionTitle}>
                  Informasi Akun
                </Text>

                <View style={styles.photoSection}>
                  <Pressable
                    accessibilityLabel={photoUri ? 'Ganti foto profil' : 'Pilih foto profil'}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: isPickingPhoto || isSubmitting }}
                    disabled={isPickingPhoto || isSubmitting}
                    onPress={handlePickPhoto}
                    style={({ pressed }) => [
                      styles.photoPickerFrame,
                      pressed && styles.pressed,
                      (isPickingPhoto || isSubmitting) && styles.disabled,
                    ]}
                  >
                    <View style={styles.photoPreview}>
                      {photoUri && !photoPreviewFailed ? (
                        <Image
                          accessibilityLabel="Pratinjau foto profil"
                          contentFit="cover"
                          onError={() => setPhotoPreviewFailed(true)}
                          source={{ uri: photoUri }}
                          style={styles.previewImage}
                        />
                      ) : (
                        <AvatarPlaceholder />
                      )}
                    </View>
                    <View style={styles.photoCopy}>
                      <Text style={styles.fieldLabel}>Foto Profil</Text>
                      <View style={styles.photoPickerButton}>
                        <Text style={styles.photoPickerLabel}>
                          {isPickingPhoto ? 'Memilih...' : photoUri ? 'Ganti Foto' : 'Pilih Foto'}
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                  {photoUri ? (
                    <Pressable
                      accessibilityRole="button"
                      disabled={isSubmitting || isPickingPhoto}
                      onPress={() => {
                        setSelectedImage(null);
                        setRemovePhoto(true);
                        setPhotoPreviewFailed(false);
                        setFormError(null);
                      }}
                      style={({ pressed }) => [styles.removePhotoButton, pressed && styles.pressed]}
                    >
                      <Text style={styles.removePhotoLabel}>Hapus Foto</Text>
                    </Pressable>
                  ) : null}
                </View>

                <FormField error={fieldErrors.username} label="Nama pengguna">
                  <TextInput
                    accessibilityLabel="Nama pengguna"
                    autoCapitalize="words"
                    autoCorrect={false}
                    editable={!isSubmitting}
                    onChangeText={(value) => {
                      setUsername(value);
                      clearFieldError('username');
                    }}
                    placeholder="Masukkan nama pengguna"
                    placeholderTextColor="#8E96A8"
                    returnKeyType="next"
                    style={[styles.input, fieldErrors.username && styles.inputError]}
                    value={username}
                  />
                </FormField>

                <FormField
                  error={fieldErrors.email}
                  helper="Email disimpan sebagai profil lokal; login aplikasi belum terhubung ke autentikasi."
                  label="Email"
                >
                  <TextInput
                    accessibilityLabel="Email"
                    autoCapitalize="none"
                    autoComplete="email"
                    autoCorrect={false}
                    editable={!isSubmitting}
                    keyboardType="email-address"
                    onChangeText={(value) => {
                      setEmail(value);
                      clearFieldError('email');
                    }}
                    placeholder="nama@email.com"
                    placeholderTextColor="#8E96A8"
                    returnKeyType="next"
                    style={[styles.input, fieldErrors.email && styles.inputError]}
                    value={email}
                  />
                </FormField>

                <View style={styles.sectionDivider} />
                <Text accessibilityRole="header" style={styles.sectionTitle}>
                  Informasi Toko
                </Text>

                <FormField error={fieldErrors.storeName} label="Nama toko">
                  <TextInput
                    accessibilityLabel="Nama toko"
                    autoCapitalize="words"
                    autoCorrect={false}
                    editable={!isSubmitting}
                    onChangeText={(value) => {
                      setStoreName(value);
                      clearFieldError('storeName');
                    }}
                    placeholder="Masukkan nama toko"
                    placeholderTextColor="#8E96A8"
                    returnKeyType="next"
                    style={[styles.input, fieldErrors.storeName && styles.inputError]}
                    value={storeName}
                  />
                </FormField>

                <FormField error={fieldErrors.phone} label="Nomor telepon toko">
                  <TextInput
                    accessibilityLabel="Nomor telepon toko"
                    autoComplete="tel"
                    editable={!isSubmitting}
                    keyboardType="phone-pad"
                    onChangeText={(value) => {
                      setPhone(value);
                      clearFieldError('phone');
                    }}
                    placeholder="Masukkan nomor telepon"
                    placeholderTextColor="#8E96A8"
                    returnKeyType="done"
                    style={[styles.input, fieldErrors.phone && styles.inputError]}
                    value={phone}
                  />
                </FormField>
              </View>
            </ScrollView>

            <View style={styles.footer}>
              {formError ? (
                <Text accessibilityLiveRegion="polite" selectable style={styles.formError}>
                  {formError}
                </Text>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: isSubmitting || isPickingPhoto }}
                disabled={isSubmitting || isPickingPhoto}
                onPress={handleSubmit}
                style={({ pressed }) => [
                  styles.submitButton,
                  pressed && !isSubmitting && !isPickingPhoto && styles.pressed,
                  (isSubmitting || isPickingPhoto) && styles.disabled,
                ]}
                testID="edit-account-save-button"
              >
                {isSubmitting ? <ActivityIndicator color="#FFFFFF" /> : null}
                <Text style={styles.submitLabel}>
                  {isSubmitting ? 'Menyimpan...' : 'Simpan Perubahan'}
                </Text>
              </Pressable>
            </View>
          </>
        )}
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  keyboardAvoider: { flex: 1 },
  formScrollContent: { flexGrow: 1 },
  stateContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingHorizontal: 24,
  },
  stateLabel: {
    color: '#5E5E5E',
    fontSize: 14,
    textAlign: 'center',
  },
  retryButton: {
    minHeight: 42,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 5,
    backgroundColor: BRAND_YELLOW,
  },
  retryLabel: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  formContent: {
    gap: 18,
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 28,
  },
  sectionTitle: {
    color: '#111111',
    fontSize: 22,
    fontWeight: '700',
    marginBottom: -4,
  },
  field: {
    gap: 8,
  },
  fieldLabel: {
    color: '#171717',
    fontSize: 16,
    fontWeight: '400',
  },
  input: {
    minHeight: 56,
    paddingHorizontal: 24,
    paddingVertical: 0,
    borderWidth: 0,
    borderRadius: 16,
    backgroundColor: '#F2F2F2',
    color: '#191919',
    fontSize: 14,
  },
  inputError: {
    borderWidth: 1,
    borderColor: BRAND_RED,
  },
  fieldError: {
    color: BRAND_RED,
    fontSize: 12,
    lineHeight: 16,
  },
  helper: {
    color: '#6B6B6B',
    fontSize: 12,
    lineHeight: 17,
  },
  photoSection: {
    gap: 8,
  },
  photoPickerFrame: {
    minHeight: 100,
    padding: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: 1,
    borderColor: '#171717',
    borderRadius: 5,
  },
  photoPreview: {
    width: 82,
    height: 82,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 41,
    backgroundColor: '#FF806D',
  },
  previewImage: {
    width: '100%',
    height: '100%',
    borderRadius: 41,
  },
  avatarPlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FF806D',
  },

  photoCopy: {
    flex: 1,
    gap: 8,
  },
  photoPickerButton: {
    minWidth: 104,
    minHeight: 32,
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 5,
    backgroundColor: '#000000',
  },
  photoPickerLabel: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '500',
  },
  removePhotoButton: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  removePhotoLabel: {
    color: BRAND_RED,
    fontSize: 13,
    fontWeight: '500',
  },
  sectionDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#E5E5E5',
  },
  footer: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 8,
    backgroundColor: '#FFFFFF',
  },
  formError: {
    marginBottom: 10,
    color: BRAND_RED,
    fontSize: 13,
    lineHeight: 18,
  },
  submitButton: {
    minHeight: 57,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    borderRadius: 6,
    backgroundColor: BRAND_YELLOW,
    boxShadow: '0 6px 14px rgba(0, 0, 0, 0.08)',
  },
  submitLabel: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.65 },
});
