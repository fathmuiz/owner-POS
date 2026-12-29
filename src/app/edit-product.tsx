import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { router, Stack, useCanGoBack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import ProductFormFields, { ProductFormHeader } from '@/components/product-form-fields';
import ScreenContainer from '@/components/screen-container';
import { useCart } from '@/contexts/cart-context';
import {
  deleteCatalogProduct,
  getCatalogProductById,
  updateCatalogProduct,
} from '@/data/product-catalog';
import {
  formatAmountInput,
  validateProductForm,
  type ProductFormErrors,
} from '@/data/product-form';
import type { ProductImageSelection } from '@/data/product-image-selection';
import { deleteProductImage, persistProductImage } from '@/data/product-images';
import type { PosProduct, ProductCategory } from '@/data/pos-products';

const BRAND_RED = '#DA291C';
const BRAND_YELLOW = '#DEA70E';

type LoadState = 'loading' | 'ready' | 'not-found' | 'error';

function TrashIcon() {
  return (
    <View accessibilityElementsHidden style={styles.trashIcon}>
      <View style={styles.trashLid} />
      <View style={styles.trashHandle} />
      <View style={styles.trashBody}>
        <View style={styles.trashLine} />
        <View style={styles.trashLine} />
      </View>
    </View>
  );
}

export default function EditProductScreen() {
  const database = useSQLiteContext();
  const canGoBack = useCanGoBack();
  const { removeCatalogProduct, registerProducts } = useCart();
  const { id: idParam } = useLocalSearchParams<{ id?: string | string[] }>();
  const productId = Array.isArray(idParam) ? idParam[0] : idParam;
  const saveLock = useRef(false);
  const deleteLock = useRef(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [product, setProduct] = useState<PosProduct | null>(null);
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
  const [isDeleting, setIsDeleting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<ProductFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [confirmDeleteVisible, setConfirmDeleteVisible] = useState(false);

  useEffect(() => {
    let isActive = true;
    setLoadState('loading');
    setProduct(null);

    if (!productId) {
      setLoadState('not-found');
      return () => {
        isActive = false;
      };
    }

    getCatalogProductById(database, productId)
      .then((loadedProduct) => {
        if (!isActive) return;
        if (!loadedProduct) {
          setLoadState('not-found');
          return;
        }

        setProduct(loadedProduct);
        setName(loadedProduct.name);
        setCategory(loadedProduct.group);
        setPriceText(formatAmountInput(String(loadedProduct.price)));
        setCostPriceText(formatAmountInput(String(loadedProduct.costPrice ?? 0)));
        setSku(loadedProduct.sku ?? '');
        setStockText(String(loadedProduct.stock));
        setSelectedImage(null);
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
  }, [database, loadAttempt, productId]);

  const handleBack = () => {
    if (canGoBack) {
      router.back();
    } else {
      router.replace('/home');
    }
  };

  const clearFieldError = (field: keyof ProductFormErrors) => {
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
    setFormError(null);
  };

  const handlePickPhoto = async () => {
    if (isPickingPhoto || isSubmitting || isDeleting) return;
    setIsPickingPhoto(true);

    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Izin diperlukan', 'Izinkan akses foto agar foto produk dapat dipilih.');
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
    if (saveLock.current || isSubmitting || isDeleting || !product) return;

    const validation = validateProductForm({ name, category, priceText, costPriceText, stockText });
    const { price, costPrice, stock } = validation;
    if (Object.keys(validation.errors).length > 0) {
      setFieldErrors(validation.errors);
      setFormError(null);
      return;
    }
    if (category === null || price === null || costPrice === null) return;

    const normalizedName = name.trim();
    const normalizedSku = sku.trim() || null;
    const currentImageUri = product.image && typeof product.image === 'object'
      ? product.image.uri
      : null;
    const hasChanges = normalizedName !== product.name
      || category !== product.group
      || price !== product.price
      || costPrice !== (product.costPrice ?? 0)
      || normalizedSku !== (product.sku ?? null)
      || stock !== product.stock
      || selectedImage !== null;

    if (!hasChanges) {
      Alert.alert('Tidak ada perubahan', 'Data produk belum diubah.');
      return;
    }

    saveLock.current = true;
    setIsSubmitting(true);
    setFormError(null);
    setCategoryOpen(false);
    let newlyPersistedImageUri: string | null = null;
    let updatedProduct: PosProduct | null = null;

    try {
      const imageUri = selectedImage
        ? await persistProductImage(selectedImage)
        : currentImageUri;
      if (selectedImage && !imageUri) throw new Error('PRODUCT_IMAGE_NOT_SAVED');
      newlyPersistedImageUri = selectedImage ? imageUri : null;

      updatedProduct = await updateCatalogProduct(database, product.id, {
        name: normalizedName,
        category,
        price,
        costPrice,
        sku: normalizedSku,
        stock,
        imageUri,
      });
      registerProducts([updatedProduct]);

      if (selectedImage && currentImageUri && currentImageUri !== imageUri) {
        try {
          await deleteProductImage(currentImageUri);
        } catch (cleanupError) {
          console.warn('Foto produk sebelumnya tidak dapat dihapus.', cleanupError);
        }
      }
    } catch (error) {
      if (newlyPersistedImageUri) {
        try {
          await deleteProductImage(newlyPersistedImageUri);
        } catch (cleanupError) {
          console.warn('Foto produk sementara tidak dapat dihapus.', cleanupError);
        }
      }

      const message = error instanceof Error ? error.message.toLowerCase() : '';
      if (message.includes('product_sku_duplicate') || message.includes('products.sku')) {
        setFormError('SKU tersebut sudah digunakan. Masukkan SKU yang berbeda.');
      } else if (message.includes('product_not_found')) {
        setFormError('Produk ini sudah tidak tersedia. Kembali ke katalog dan pilih produk lain.');
      } else if (message.includes('product_image_not_saved')) {
        setFormError('Foto produk tidak dapat disimpan. Pilih foto lain atau coba lagi.');
      } else {
        setFormError('Perubahan gagal disimpan. Data formulir tetap tersimpan; silakan coba lagi.');
      }
    } finally {
      saveLock.current = false;
      setIsSubmitting(false);
    }

    if (updatedProduct) {
      handleBack();
      Alert.alert('Perubahan disimpan', `${updatedProduct.name} berhasil diperbarui.`);
    }
  };

  const handleConfirmDelete = async () => {
    if (deleteLock.current || isDeleting || isSubmitting || !product) return;

    deleteLock.current = true;
    setIsDeleting(true);
    setDeleteError(null);

    try {
      const result = await deleteCatalogProduct(database, product);
      removeCatalogProduct(product.id);
      if (result.imageUri) {
        try {
          await deleteProductImage(result.imageUri);
        } catch (cleanupError) {
          console.warn('Foto produk yang dihapus tidak dapat dibersihkan.', cleanupError);
        }
      }

      setConfirmDeleteVisible(false);
      handleBack();
      Alert.alert(
        result.archived ? 'Produk dinonaktifkan' : 'Produk dihapus',
        result.archived
          ? `${product.name} dinonaktifkan dan tidak tersedia untuk transaksi baru.`
          : `${product.name} berhasil dihapus.`,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message.toLowerCase() : '';
      setDeleteError(message.includes('product_not_found')
        ? 'Produk ini sudah tidak tersedia atau telah dihapus.'
        : 'Produk gagal dihapus. Data tetap aman; silakan coba lagi.');
    } finally {
      deleteLock.current = false;
      setIsDeleting(false);
    }
  };

  if (loadState !== 'ready' || !product) {
    return (
      <ScreenContainer backgroundColor="#FFFFFF" style={styles.screen}>
        <Stack.Screen options={{ headerShown: false }} />
        <ProductFormHeader title="Edit Produk" onBack={handleBack} />
        <View style={styles.loadState}>
          {loadState === 'loading' ? <ActivityIndicator color={BRAND_YELLOW} /> : null}
          <Text accessibilityLiveRegion="polite" style={styles.loadMessage}>
            {loadState === 'loading'
              ? 'Memuat data produk...'
              : loadState === 'not-found'
                ? 'Produk tidak ditemukan atau sudah tidak tersedia.'
                : 'Data produk gagal dimuat. Periksa kembali koneksi penyimpanan aplikasi.'}
          </Text>
          {loadState === 'error' ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setLoadAttempt((attempt) => attempt + 1)}
              style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
            >
              <Text style={styles.retryLabel}>Coba Lagi</Text>
            </Pressable>
          ) : null}
        </View>
      </ScreenContainer>
    );
  }

  const photoSource = selectedImage
    ? { uri: selectedImage.uri }
    : product.image;

  return (
    <ScreenContainer backgroundColor="#FFFFFF" style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <KeyboardAvoidingView
        behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardAvoider}
      >
        <ProductFormHeader title="Edit Produk" onBack={handleBack} />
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
            isSubmitting={isSubmitting || isDeleting}
            name={name}
            onCategoryChange={setCategory}
            onCostPriceChange={(value) => setCostPriceText(formatAmountInput(value))}
            onFieldChange={clearFieldError}
            onNameChange={setName}
            onPickPhoto={handlePickPhoto}
            onPriceChange={(value) => setPriceText(formatAmountInput(value))}
            onSkuChange={setSku}
            onStockChange={(value) => setStockText(value.replace(/\D/g, ''))}
            photoActionLabel="Choose Photo"
            photoHasSelection={selectedImage !== null}
            photoSelectedActionLabel="Change Photo"
            photoSource={photoSource}
            priceText={priceText}
            costPriceText={costPriceText}
            setCategoryOpen={setCategoryOpen}
            showCurrencyPrefix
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
            accessibilityState={{ disabled: isSubmitting || isDeleting }}
            disabled={isSubmitting || isDeleting}
            onPress={handleSubmit}
            style={({ pressed }) => [
              styles.submitButton,
              pressed && !isSubmitting && !isDeleting && styles.pressed,
              (isSubmitting || isDeleting) && styles.disabled,
            ]}
          >
            <Text style={styles.submitLabel}>
              {isSubmitting ? 'Menyimpan...' : 'Edit Produk'}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Hapus produk ${product.name}`}
            accessibilityState={{ disabled: isSubmitting || isDeleting }}
            disabled={isSubmitting || isDeleting}
            onPress={() => {
              setDeleteError(null);
              setConfirmDeleteVisible(true);
            }}
            style={({ pressed }) => [
              styles.deleteAction,
              pressed && !isSubmitting && !isDeleting && styles.pressed,
              (isSubmitting || isDeleting) && styles.disabled,
            ]}
          >
            <TrashIcon />
            <Text style={styles.deleteActionLabel}>Hapus Produk</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      <Modal
        animationType="fade"
        onRequestClose={() => {
          if (!isDeleting) setConfirmDeleteVisible(false);
        }}
        statusBarTranslucent
        transparent
        visible={confirmDeleteVisible}
      >
        <View accessibilityViewIsModal style={styles.confirmOverlay}>
          <Pressable
            accessibilityLabel="Tutup konfirmasi hapus produk"
            accessibilityRole="button"
            disabled={isDeleting}
            onPress={() => setConfirmDeleteVisible(false)}
            style={styles.confirmBackdrop}
          />
          <View style={styles.confirmDialog}>
            <Text accessibilityRole="header" style={styles.confirmTitle}>Hapus Produk?</Text>
            <Text style={styles.confirmMessage}>
              Apakah kamu yakin ingin menghapus produk ini? Produk yang dihapus tidak akan tersedia lagi untuk transaksi baru.
            </Text>
            {deleteError ? (
              <Text accessibilityLiveRegion="polite" selectable style={styles.deleteError}>
                {deleteError}
              </Text>
            ) : null}
            <View style={styles.confirmActions}>
              <Pressable
                accessibilityRole="button"
                disabled={isDeleting}
                onPress={() => setConfirmDeleteVisible(false)}
                style={({ pressed }) => [styles.cancelButton, pressed && !isDeleting && styles.pressed]}
              >
                <Text style={styles.cancelLabel}>Batal</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: isDeleting }}
                disabled={isDeleting}
                onPress={handleConfirmDelete}
                style={({ pressed }) => [
                  styles.confirmDeleteButton,
                  pressed && !isDeleting && styles.pressed,
                  isDeleting && styles.disabled,
                ]}
              >
                <Text style={styles.confirmDeleteLabel}>
                  {isDeleting ? 'Menghapus...' : 'Ya, Hapus'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  keyboardAvoider: { flex: 1 },
  formScrollContent: { flexGrow: 1 },
  loadState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingHorizontal: 28,
  },
  loadMessage: {
    color: '#555555',
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  retryButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 20,
    borderRadius: 6,
    backgroundColor: BRAND_YELLOW,
  },
  retryLabel: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  footer: {
    paddingHorizontal: 22,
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
  submitLabel: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  deleteAction: {
    minHeight: 42,
    marginTop: 5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  deleteActionLabel: { color: BRAND_RED, fontSize: 13, fontWeight: '500' },
  trashIcon: { width: 15, height: 17, alignItems: 'center', justifyContent: 'flex-end' },
  trashLid: {
    position: 'absolute',
    top: 1,
    width: 13,
    height: 2,
    borderRadius: 1,
    backgroundColor: BRAND_RED,
  },
  trashHandle: {
    position: 'absolute',
    top: 0,
    width: 5,
    height: 2,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
    backgroundColor: BRAND_RED,
  },
  trashBody: {
    width: 10,
    height: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 2,
    paddingTop: 3,
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: BRAND_RED,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  trashLine: { width: 1, height: 6, backgroundColor: BRAND_RED },
  confirmOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    backgroundColor: 'rgba(0, 0, 0, 0.48)',
  },
  confirmBackdrop: { ...StyleSheet.absoluteFill },
  confirmDialog: {
    width: '100%',
    maxWidth: 360,
    padding: 22,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 12px 36px rgba(0, 0, 0, 0.2)',
  },
  confirmTitle: { color: '#111111', fontSize: 20, fontWeight: '700' },
  confirmMessage: { marginTop: 10, color: '#444444', fontSize: 14, lineHeight: 21 },
  deleteError: { marginTop: 10, color: BRAND_RED, fontSize: 13, lineHeight: 18 },
  confirmActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 22 },
  cancelButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#D8D8D8',
    borderRadius: 6,
  },
  cancelLabel: { color: '#333333', fontSize: 14, fontWeight: '600' },
  confirmDeleteButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 6,
    backgroundColor: BRAND_RED,
  },
  confirmDeleteLabel: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.65 },
});
