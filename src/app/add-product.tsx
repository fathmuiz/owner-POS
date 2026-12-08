import { useRef, useState, type PropsWithChildren } from 'react';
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
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, Stack, useCanGoBack } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import ScreenContainer from '@/components/screen-container';
import { useCart } from '@/contexts/cart-context';
import { createSavedProduct } from '@/data/product-catalog';
import type { ProductImageSelection } from '@/data/product-image-selection';
import { deleteProductImage, persistProductImage } from '@/data/product-images';
import type { ProductCategory } from '@/data/pos-products';

const BRAND_RED = '#DA291C';
const BRAND_YELLOW = '#DEA70E';
const CATEGORIES: ProductCategory[] = ['Makanan', 'Minuman', 'Paket Portal'];

type FormFieldName = 'name' | 'category' | 'price' | 'costPrice' | 'stock';
type FormErrors = Partial<Record<FormFieldName, string>>;

function formatAmountInput(value: string) {
  const digits = value.replace(/\D/g, '');
  if (!digits) return '';

  const amount = Number(digits);
  return Number.isSafeInteger(amount) ? amount.toLocaleString('id-ID') : digits;
}

function parseAmount(value: string): number | null {
  const digits = value.replace(/\D/g, '');
  if (!digits) return null;

  const amount = Number(digits);
  return Number.isSafeInteger(amount) ? amount : null;
}

function FormField({
  label,
  error,
  children,
}: PropsWithChildren<{ label: string; error?: string }>) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {children}
      {error ? (
        <Text accessibilityLiveRegion="polite" selectable style={styles.fieldError}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

function BackIcon() {
  return (
    <View style={styles.backIcon}>
      <View style={styles.backArrowTop} />
      <View style={styles.backArrowBottom} />
      <View style={styles.backArrowLine} />
    </View>
  );
}

function DownIcon() {
  return (
    <View style={styles.downIcon}>
      <View style={styles.downArrowLeft} />
      <View style={styles.downArrowRight} />
    </View>
  );
}

function PhotoPlaceholder() {
  return (
    <View style={styles.photoPlaceholder}>
      <View style={styles.photoSun} />
      <View style={styles.photoHill} />
    </View>
  );
}

export default function AddProductScreen() {
  const database = useSQLiteContext();
  const canGoBack = useCanGoBack();
  const { registerProducts } = useCart();
  const saveLock = useRef(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory | null>(null);
  const [priceText, setPriceText] = useState('');
  const [costPriceText, setCostPriceText] = useState('');
  const [sku, setSku] = useState('');
  const [stockText, setStockText] = useState('');
  const [selectedImage, setSelectedImage] = useState<ProductImageSelection | null>(null);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [isPickingPhoto, setIsPickingPhoto] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const clearFieldError = (field: FormFieldName) => {
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
    setFormError(null);
  };

  const handleBack = () => {
    if (canGoBack) {
      router.back();
    } else {
      router.replace('/home');
    }
  };

  const handlePickPhoto = async () => {
    if (isPickingPhoto || isSubmitting) return;
    setIsPickingPhoto(true);

    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Izin diperlukan',
          'Izinkan akses foto agar foto produk dapat dipilih.',
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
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
          });
        }
      }
    } catch {
      Alert.alert('Foto tidak dapat dipilih', 'Coba pilih foto produk kembali.');
    } finally {
      setIsPickingPhoto(false);
    }
  };

  const handleSubmit = async () => {
    if (saveLock.current || isSubmitting) return;

    const nextErrors: FormErrors = {};
    const parsedPrice = parseAmount(priceText);
    const parsedCostPrice = costPriceText.trim() ? parseAmount(costPriceText) : 0;
    const parsedStock = stockText.trim() ? Number(stockText) : 0;

    if (!name.trim()) nextErrors.name = 'Nama produk wajib diisi.';
    if (!category) nextErrors.category = 'Pilih kategori produk.';
    if (parsedPrice === null || parsedPrice <= 0) {
      nextErrors.price = 'Masukkan harga penjualan lebih dari Rp0.';
    }
    if (parsedCostPrice === null || parsedCostPrice < 0) {
      nextErrors.costPrice = 'Harga modal harus berupa nominal yang valid.';
    }
    if (!Number.isSafeInteger(parsedStock) || parsedStock < 0) {
      nextErrors.stock = 'Stok harus berupa bilangan bulat nol atau lebih.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setFormError(null);
      return;
    }

    if (category === null || parsedPrice === null || parsedCostPrice === null) return;

    saveLock.current = true;
    setIsSubmitting(true);
    setFormError(null);
    let imageUri: string | null = null;

    try {
      imageUri = await persistProductImage(selectedImage);
      const savedProduct = await createSavedProduct(database, {
        name,
        category,
        price: parsedPrice,
        costPrice: parsedCostPrice,
        sku: sku.trim() || null,
        stock: parsedStock,
        imageUri,
      });

      registerProducts([savedProduct]);
      if (canGoBack) {
        router.back();
      } else {
        router.replace('/home');
      }
    } catch (error) {
      if (imageUri) {
        try {
          await deleteProductImage(imageUri);
        } catch (cleanupError) {
          console.warn('Foto produk sementara tidak dapat dihapus.', cleanupError);
        }
      }

      const message = error instanceof Error ? error.message.toLowerCase() : '';
      if (message.includes('products.sku') || message.includes('products_sku_unique_idx')) {
        setFormError('SKU tersebut sudah digunakan. Masukkan SKU yang berbeda.');
      } else if (selectedImage && !imageUri) {
        setFormError('Foto produk tidak dapat disimpan. Pilih foto lain atau coba lagi.');
      } else {
        setFormError('Produk gagal disimpan. Data formulir tetap tersimpan; silakan coba lagi.');
      }
    } finally {
      saveLock.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <ScreenContainer backgroundColor="#FFFFFF" style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <KeyboardAvoidingView
        behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardAvoider}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityLabel="Kembali ke Home"
            accessibilityRole="button"
            onPress={handleBack}
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          >
            <BackIcon />
          </Pressable>
          <Text accessibilityRole="header" numberOfLines={1} style={styles.headerTitle}>
            Tambah Produk
          </Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          contentContainerStyle={styles.formContent}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text accessibilityRole="header" style={styles.sectionTitle}>
            Detail Produk
          </Text>

          <FormField error={fieldErrors.name} label="Nama Produk">
            <TextInput
              accessibilityLabel="Nama Produk"
              autoCapitalize="words"
              editable={!isSubmitting}
              onChangeText={(value) => {
                setName(value);
                clearFieldError('name');
              }}
              placeholder="Portal 1"
              placeholderTextColor="#8E96A8"
              returnKeyType="next"
              style={[styles.input, fieldErrors.name && styles.inputError]}
              value={name}
            />
          </FormField>

          <FormField error={fieldErrors.price} label="Harga Penjualan">
            <TextInput
              accessibilityLabel="Harga Penjualan"
              editable={!isSubmitting}
              keyboardType="number-pad"
              onChangeText={(value) => {
                setPriceText(formatAmountInput(value));
                clearFieldError('price');
              }}
              placeholder="35.000"
              placeholderTextColor="#8E96A8"
              returnKeyType="next"
              style={[styles.input, fieldErrors.price && styles.inputError]}
              value={priceText}
            />
          </FormField>

          <Pressable
            accessibilityLabel={selectedImage ? 'Ganti foto produk' : 'Pilih foto produk'}
            accessibilityRole="button"
            disabled={isPickingPhoto || isSubmitting}
            onPress={handlePickPhoto}
            style={({ pressed }) => [
              styles.photoPickerFrame,
              pressed && styles.pressed,
              (isPickingPhoto || isSubmitting) && styles.disabled,
            ]}
          >
            <View style={styles.photoPreview}>
              {selectedImage ? (
                <Image
                  accessibilityLabel="Pratinjau foto produk"
                  contentFit="cover"
                  source={{ uri: selectedImage.uri }}
                  style={styles.previewImage}
                />
              ) : (
                <PhotoPlaceholder />
              )}
            </View>
            <View style={styles.photoPickerButton}>
              <Text style={styles.photoPickerLabel}>
                {isPickingPhoto ? 'Memilih...' : selectedImage ? 'Ganti Foto' : 'Pilih Foto'}
              </Text>
            </View>
          </Pressable>

          <FormField error={fieldErrors.category} label="Kategori">
            <Pressable
              accessibilityLabel={category ? `Kategori, ${category}` : 'Pilih Kategori'}
              accessibilityRole="button"
              accessibilityState={{ expanded: categoryOpen }}
              disabled={isSubmitting}
              onPress={() => setCategoryOpen((open) => !open)}
              style={({ pressed }) => [styles.input, styles.categoryButton, pressed && styles.pressed]}
            >
              <Text style={[styles.categoryValue, !category && styles.placeholder]}>
                {category ?? 'Pilih Kategori'}
              </Text>
              <DownIcon />
            </Pressable>
            {categoryOpen ? (
              <View style={styles.categoryOptions}>
                {CATEGORIES.map((item) => (
                  <Pressable
                    key={item}
                    accessibilityRole="button"
                    accessibilityState={{ selected: category === item }}
                    onPress={() => {
                      setCategory(item);
                      setCategoryOpen(false);
                      clearFieldError('category');
                    }}
                    style={({ pressed }) => [styles.categoryOption, pressed && styles.pressed]}
                  >
                    <Text style={styles.categoryOptionLabel}>{item}</Text>
                    {category === item ? <Text style={styles.categoryCheck}>✓</Text> : null}
                  </Pressable>
                ))}
              </View>
            ) : null}
          </FormField>

          <FormField error={fieldErrors.costPrice} label="Harga Modal">
            <TextInput
              accessibilityLabel="Harga Modal"
              editable={!isSubmitting}
              keyboardType="number-pad"
              onChangeText={(value) => {
                setCostPriceText(formatAmountInput(value));
                clearFieldError('costPrice');
              }}
              placeholder="23.000"
              placeholderTextColor="#8E96A8"
              returnKeyType="next"
              style={[styles.input, fieldErrors.costPrice && styles.inputError]}
              value={costPriceText}
            />
          </FormField>

          <FormField label="SKU (Stock Keeping Unit)">
            <TextInput
              accessibilityLabel="SKU (Stock Keeping Unit)"
              autoCapitalize="characters"
              autoCorrect={false}
              editable={!isSubmitting}
              onChangeText={setSku}
              placeholder="PTL - 4"
              placeholderTextColor="#8E96A8"
              returnKeyType="next"
              style={styles.input}
              value={sku}
            />
          </FormField>

          <FormField error={fieldErrors.stock} label="Stok">
            <TextInput
              accessibilityLabel="Stok"
              editable={!isSubmitting}
              keyboardType="number-pad"
              onChangeText={(value) => {
                setStockText(value.replace(/\D/g, ''));
                clearFieldError('stock');
              }}
              placeholder="Isi stok"
              placeholderTextColor="#8E96A8"
              returnKeyType="done"
              style={[styles.input, fieldErrors.stock && styles.inputError]}
              value={stockText}
            />
          </FormField>
        </ScrollView>

        <View style={styles.footer}>
          {formError ? (
            <Text accessibilityLiveRegion="polite" selectable style={styles.formError}>
              {formError}
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: isSubmitting }}
            disabled={isSubmitting}
            onPress={handleSubmit}
            style={({ pressed }) => [
              styles.submitButton,
              pressed && !isSubmitting && styles.pressed,
              isSubmitting && styles.disabled,
            ]}
          >
            <Text style={styles.submitLabel}>
              {isSubmitting ? 'Menyimpan...' : 'Tambah Produk Baru'}
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  keyboardAvoider: {
    flex: 1,
  },
  header: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 3px 12px rgba(0, 0, 0, 0.06)',
    zIndex: 1,
  },
  backButton: {
    width: 36,
    height: 44,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  backIcon: {
    width: 16,
    height: 18,
    justifyContent: 'center',
  },
  backArrowTop: {
    position: 'absolute',
    left: 1,
    top: 2,
    width: 9,
    height: 2,
    borderRadius: 2,
    backgroundColor: BRAND_YELLOW,
    transform: [{ rotate: '-45deg' }],
  },
  backArrowBottom: {
    position: 'absolute',
    left: 1,
    bottom: 2,
    width: 9,
    height: 2,
    borderRadius: 2,
    backgroundColor: BRAND_YELLOW,
    transform: [{ rotate: '45deg' }],
  },
  backArrowLine: {
    position: 'absolute',
    left: 1,
    width: 14,
    height: 2,
    borderRadius: 2,
    backgroundColor: BRAND_YELLOW,
  },
  headerTitle: {
    flex: 1,
    color: BRAND_RED,
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
  },
  headerSpacer: {
    width: 36,
    height: 44,
  },
  formContent: {
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 28,
    gap: 18,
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
  photoPickerFrame: {
    height: 74,
    marginTop: 2,
    marginBottom: 16,
    padding: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#171717',
    borderRadius: 5,
  },
  photoPreview: {
    width: 62,
    height: 62,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 7,
    backgroundColor: '#F2F2F2',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  photoPlaceholder: {
    width: 26,
    height: 24,
    overflow: 'hidden',
    borderRadius: 3,
    backgroundColor: '#F2F2F2',
  },
  photoSun: {
    position: 'absolute',
    top: 2,
    right: 4,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#273257',
  },
  photoHill: {
    position: 'absolute',
    left: 2,
    bottom: 2,
    width: 23,
    height: 14,
    borderTopWidth: 11,
    borderRightWidth: 11,
    borderColor: '#273257',
    transform: [{ rotate: '45deg' }],
  },
  photoPickerButton: {
    minWidth: 116,
    height: 30,
    marginRight: 16,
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
  categoryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  categoryValue: {
    color: '#191919',
    fontSize: 14,
  },
  placeholder: {
    color: '#191919',
  },
  downIcon: {
    width: 15,
    height: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  downArrowLeft: {
    position: 'absolute',
    left: 2,
    width: 8,
    height: 2,
    borderRadius: 2,
    backgroundColor: '#171717',
    transform: [{ rotate: '45deg' }],
  },
  downArrowRight: {
    position: 'absolute',
    right: 1,
    width: 8,
    height: 2,
    borderRadius: 2,
    backgroundColor: '#171717',
    transform: [{ rotate: '-45deg' }],
  },
  categoryOptions: {
    overflow: 'hidden',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 3px 10px rgba(0, 0, 0, 0.12)',
  },
  categoryOption: {
    minHeight: 48,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E7E7E7',
  },
  categoryOptionLabel: {
    color: '#191919',
    fontSize: 14,
  },
  categoryCheck: {
    color: BRAND_RED,
    fontSize: 17,
    fontWeight: '700',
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
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    backgroundColor: BRAND_YELLOW,
    boxShadow: '0 6px 14px rgba(0, 0, 0, 0.08)',
  },
  submitLabel: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.75,
  },
  disabled: {
    opacity: 0.65,
  },
});
