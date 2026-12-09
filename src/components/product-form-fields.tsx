import type { Dispatch, PropsWithChildren, SetStateAction } from 'react';
import { Image } from 'expo-image';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { ProductFormErrors } from '@/data/product-form';
import { PRODUCT_CATEGORIES } from '@/data/product-form';
import type { ProductImageSource, ProductCategory } from '@/data/pos-products';

const BRAND_RED = '#DA291C';
const BRAND_YELLOW = '#DEA70E';

export function ProductFormHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityLabel="Kembali"
        accessibilityRole="button"
        onPress={onBack}
        style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
      >
        <View style={styles.backIcon}>
          <View style={styles.backArrowTop} />
          <View style={styles.backArrowBottom} />
          <View style={styles.backArrowLine} />
        </View>
      </Pressable>
      <Text accessibilityRole="header" numberOfLines={1} style={styles.headerTitle}>
        {title}
      </Text>
      <View style={styles.headerSpacer} />
    </View>
  );
}

type ProductFormFieldsProps = {
  name: string;
  category: ProductCategory | null;
  priceText: string;
  costPriceText: string;
  sku: string;
  stockText: string;
  photoSource: ProductImageSource;
  photoHasSelection: boolean;
  photoActionLabel?: string;
  photoSelectedActionLabel?: string;
  showCurrencyPrefix?: boolean;
  categoryOpen: boolean;
  setCategoryOpen: Dispatch<SetStateAction<boolean>>;
  isPickingPhoto: boolean;
  isSubmitting: boolean;
  fieldErrors: ProductFormErrors;
  onNameChange: (value: string) => void;
  onPriceChange: (value: string) => void;
  onCostPriceChange: (value: string) => void;
  onSkuChange: (value: string) => void;
  onStockChange: (value: string) => void;
  onCategoryChange: (value: ProductCategory) => void;
  onPickPhoto: () => void;
  onFieldChange: (field: keyof ProductFormErrors) => void;
};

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

export default function ProductFormFields({
  name,
  category,
  priceText,
  costPriceText,
  sku,
  stockText,
  photoSource,
  photoHasSelection,
  photoActionLabel = 'Pilih Foto',
  photoSelectedActionLabel = 'Ganti Foto',
  showCurrencyPrefix = false,
  categoryOpen,
  setCategoryOpen,
  isPickingPhoto,
  isSubmitting,
  fieldErrors,
  onNameChange,
  onPriceChange,
  onCostPriceChange,
  onSkuChange,
  onStockChange,
  onCategoryChange,
  onPickPhoto,
  onFieldChange,
}: ProductFormFieldsProps) {
  return (
    <View style={styles.formContent}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        Detail Produk
      </Text>

      <FormField error={fieldErrors.name} label="Nama Produk">
        <TextInput
          accessibilityLabel="Nama Produk"
          autoCapitalize="words"
          editable={!isSubmitting}
          onChangeText={(value) => {
            onNameChange(value);
            onFieldChange('name');
          }}
          placeholder="Portal 1"
          placeholderTextColor="#8E96A8"
          returnKeyType="next"
          style={[styles.input, fieldErrors.name && styles.inputError]}
          value={name}
        />
      </FormField>

      <FormField error={fieldErrors.price} label="Harga Penjualan">
        {showCurrencyPrefix ? (
          <View style={[styles.input, styles.currencyInput, fieldErrors.price && styles.inputError]}>
            <Text style={styles.currencyPrefix}>Rp</Text>
            <TextInput
              accessibilityLabel="Harga Penjualan"
              editable={!isSubmitting}
              keyboardType="number-pad"
              onChangeText={(value) => {
                onPriceChange(value);
                onFieldChange('price');
              }}
              placeholder="35.000"
              placeholderTextColor="#8E96A8"
              returnKeyType="next"
              style={styles.currencyValue}
              value={priceText}
            />
          </View>
        ) : (
          <TextInput
            accessibilityLabel="Harga Penjualan"
            editable={!isSubmitting}
            keyboardType="number-pad"
            onChangeText={(value) => {
              onPriceChange(value);
              onFieldChange('price');
            }}
            placeholder="35.000"
            placeholderTextColor="#8E96A8"
            returnKeyType="next"
            style={[styles.input, fieldErrors.price && styles.inputError]}
            value={priceText}
          />
        )}
      </FormField>

      <Pressable
        accessibilityLabel={photoHasSelection ? 'Ganti foto produk' : 'Pilih foto produk'}
        accessibilityRole="button"
        disabled={isPickingPhoto || isSubmitting}
        onPress={onPickPhoto}
        style={({ pressed }) => [
          styles.photoPickerFrame,
          pressed && styles.pressed,
          (isPickingPhoto || isSubmitting) && styles.disabled,
        ]}
      >
        <View style={styles.photoPreview}>
          {photoSource ? (
            <Image
              accessibilityLabel="Pratinjau foto produk"
              contentFit="cover"
              source={photoSource}
              style={styles.previewImage}
            />
          ) : (
            <PhotoPlaceholder />
          )}
        </View>
        <View style={styles.photoPickerButton}>
          <Text style={styles.photoPickerLabel}>
            {isPickingPhoto
              ? 'Memilih...'
              : photoHasSelection
                ? photoSelectedActionLabel
                : photoActionLabel}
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
            {PRODUCT_CATEGORIES.map((item) => (
              <Pressable
                key={item}
                accessibilityRole="button"
                accessibilityState={{ selected: category === item }}
                disabled={isSubmitting}
                onPress={() => {
                  onCategoryChange(item);
                  setCategoryOpen(false);
                  onFieldChange('category');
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
        {showCurrencyPrefix ? (
          <View style={[styles.input, styles.currencyInput, fieldErrors.costPrice && styles.inputError]}>
            <Text style={styles.currencyPrefix}>Rp</Text>
            <TextInput
              accessibilityLabel="Harga Modal"
              editable={!isSubmitting}
              keyboardType="number-pad"
              onChangeText={(value) => {
                onCostPriceChange(value);
                onFieldChange('costPrice');
              }}
              placeholder="23.000"
              placeholderTextColor="#8E96A8"
              returnKeyType="next"
              style={styles.currencyValue}
              value={costPriceText}
            />
          </View>
        ) : (
          <TextInput
            accessibilityLabel="Harga Modal"
            editable={!isSubmitting}
            keyboardType="number-pad"
            onChangeText={(value) => {
              onCostPriceChange(value);
              onFieldChange('costPrice');
            }}
            placeholder="23.000"
            placeholderTextColor="#8E96A8"
            returnKeyType="next"
            style={[styles.input, fieldErrors.costPrice && styles.inputError]}
            value={costPriceText}
          />
        )}
      </FormField>

      <FormField label="SKU (Stock Keeping Unit)">
        <TextInput
          accessibilityLabel="SKU (Stock Keeping Unit)"
          autoCapitalize="characters"
          autoCorrect={false}
          editable={!isSubmitting}
          onChangeText={onSkuChange}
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
            onStockChange(value);
            onFieldChange('stock');
          }}
          placeholder="Isi stok"
          placeholderTextColor="#8E96A8"
          returnKeyType="done"
          style={[styles.input, fieldErrors.stock && styles.inputError]}
          value={stockText}
        />
      </FormField>
    </View>
  );
}

const styles = StyleSheet.create({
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
  currencyInput: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  currencyPrefix: {
    marginRight: 5,
    color: '#191919',
    fontSize: 14,
  },
  currencyValue: {
    flex: 1,
    minHeight: 56,
    padding: 0,
    color: '#191919',
    fontSize: 14,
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
  pressed: {
    opacity: 0.75,
  },
  disabled: {
    opacity: 0.65,
  },
});
