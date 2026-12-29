import { useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { router, Stack, useCanGoBack } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import ScreenContainer from '@/components/screen-container';
import { useCart } from '@/contexts/cart-context';
import { createSavedProduct } from '@/data/product-catalog';
import type { ProductImageSelection } from '@/data/product-image-selection';
import { deleteProductImage, persistProductImage } from '@/data/product-images';
import ProductFormFields, { ProductFormHeader } from '@/components/product-form-fields';
import {
  formatAmountInput,
  validateProductForm,
  type ProductFormErrors,
} from '@/data/product-form';
import type { ProductCategory } from '@/data/pos-products';

const BRAND_RED = '#DA291C';
const BRAND_YELLOW = '#DEA70E';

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
  const [fieldErrors, setFieldErrors] = useState<ProductFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const clearFieldError = (field: keyof ProductFormErrors) => {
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
            width: image.width,
            height: image.height,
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

    const validation = validateProductForm({ name, category, priceText, costPriceText, stockText });
    const { price: parsedPrice, costPrice: parsedCostPrice, stock: parsedStock } = validation;

    if (Object.keys(validation.errors).length > 0) {
      setFieldErrors(validation.errors);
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
        <ProductFormHeader title="Tambah Produk" onBack={handleBack} />
        <ScrollView
          contentContainerStyle={styles.formScrollContent}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <ProductFormFields
            category={category}
            categoryOpen={categoryOpen}
            fieldErrors={fieldErrors}
            isPickingPhoto={isPickingPhoto}
            isSubmitting={isSubmitting}
            name={name}
            onCategoryChange={setCategory}
            onCostPriceChange={(value) => setCostPriceText(formatAmountInput(value))}
            onFieldChange={clearFieldError}
            onNameChange={setName}
            onPickPhoto={handlePickPhoto}
            onPriceChange={(value) => setPriceText(formatAmountInput(value))}
            onSkuChange={setSku}
            onStockChange={(value) => setStockText(value.replace(/\D/g, ''))}
            photoHasSelection={selectedImage !== null}
            photoSource={selectedImage ? { uri: selectedImage.uri } : null}
            priceText={priceText}
            costPriceText={costPriceText}
            setCategoryOpen={setCategoryOpen}
            sku={sku}
            stockText={stockText}
          />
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
  screen: { flex: 1 },
  keyboardAvoider: { flex: 1 },
  formScrollContent: { flexGrow: 1 },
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
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.65 },
});
