import { useReducedMotion } from 'react-native-reanimated';
import { Image } from 'expo-image';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { PosProduct } from '@/data/pos-products';

const BRAND_YELLOW = '#DEA70E';

function formatRupiah(amount: number) {
  return `Rp${amount.toLocaleString('id-ID')}`;
}

type ProductActionSheetProps = {
  product: PosProduct | null;
  quantity: number;
  availableQuantity: number;
  onClose: () => void;
  onDecrease: () => void;
  onIncrease: () => void;
  onAdd: () => void;
  onEditProduct: () => void;
};

export default function ProductActionSheet({
  product,
  quantity,
  availableQuantity,
  onClose,
  onDecrease,
  onIncrease,
  onAdd,
  onEditProduct,
}: ProductActionSheetProps) {
  const reducedMotion = useReducedMotion();

  return (
    <Modal
      animationType={reducedMotion ? 'none' : 'fade'}
      onRequestClose={onClose}
      statusBarTranslucent
      transparent
      visible={product !== null}
    >
      <View accessibilityViewIsModal style={styles.overlay}>
        <Pressable
          accessibilityLabel="Tutup panel aksi produk"
          accessibilityRole="button"
          onPress={onClose}
          style={styles.backdrop}
        />

        {product ? (
          <View style={styles.dialog}>
            <ScrollView
              bounces={false}
              contentContainerStyle={styles.dialogContent}
              showsVerticalScrollIndicator={false}
              style={styles.dialogScroll}
            >
              <View style={styles.productHeader}>
                {product.image ? (
                  <Image
                    accessibilityLabel={`Foto ${product.name}`}
                    contentFit="cover"
                    source={product.image}
                    style={styles.productImage}
                  />
                ) : (
                  <View style={[styles.productImage, styles.imagePlaceholder]}>
                    <Text style={styles.imagePlaceholderLabel}>Foto belum tersedia</Text>
                  </View>
                )}

                <View style={styles.productInfo}>
                  <Text selectable style={styles.productName}>{product.name}</Text>
                  <Text style={styles.productCategory}>{product.group}</Text>
                  <Text selectable style={styles.productPrice}>{formatRupiah(product.price)}</Text>
                  <Text style={styles.stockText}>Stok tersedia: {availableQuantity}</Text>
                </View>
              </View>

              <View style={styles.quantitySection}>
                <Text style={styles.quantityCaption}>Jumlah ditambahkan</Text>
                <View style={styles.quantityControls}>
                  <Pressable
                    accessibilityLabel={`Kurangi jumlah ${product.name}`}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: quantity === 0 }}
                    disabled={quantity === 0}
                    onPress={onDecrease}
                    style={({ pressed }) => [
                      styles.quantityButton,
                      quantity === 0 && styles.disabledButton,
                      pressed && quantity > 0 && styles.pressed,
                    ]}
                  >
                    <Text style={[styles.quantityButtonLabel, quantity === 0 && styles.disabledLabel]}>−</Text>
                  </Pressable>
                  <Text accessibilityLiveRegion="polite" style={styles.quantityValue}>
                    {quantity}
                  </Text>
                  <Pressable
                    accessibilityLabel={`Tambah jumlah ${product.name}`}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: quantity >= availableQuantity }}
                    disabled={quantity >= availableQuantity}
                    onPress={onIncrease}
                    style={({ pressed }) => [
                      styles.quantityButton,
                      quantity >= availableQuantity && styles.disabledButton,
                      pressed && quantity < availableQuantity && styles.pressed,
                    ]}
                  >
                    <Text style={[styles.quantityButtonLabel, quantity >= availableQuantity && styles.disabledLabel]}>+</Text>
                  </Pressable>
                </View>
              </View>

              <Pressable
                accessibilityLabel={`Tambah ${product.name} sebanyak ${quantity} ke keranjang`}
                accessibilityRole="button"
                accessibilityState={{ disabled: quantity === 0 }}
                disabled={quantity === 0}
                onPress={onAdd}
                style={({ pressed }) => [
                  styles.addAction,
                  quantity === 0 && styles.addActionDisabled,
                  pressed && quantity > 0 && styles.pressed,
                ]}
              >
                <Text style={styles.addActionLabel}>Tambah ke Keranjang</Text>
              </Pressable>

              <View style={styles.footerActions}>
                <Pressable
                  accessibilityLabel="Edit produk (fitur belum tersedia)"
                  accessibilityRole="button"
                  onPress={onEditProduct}
                  style={({ pressed }) => [styles.editAction, pressed && styles.pressed]}
                >
                  <Text style={styles.editActionLabel}>EDIT PRODUK</Text>
                </Pressable>
                <Pressable
                  accessibilityLabel="OK, tutup panel aksi produk"
                  accessibilityRole="button"
                  onPress={onClose}
                  style={({ pressed }) => [styles.okAction, pressed && styles.pressed]}
                >
                  <Text style={styles.okActionLabel}>OK</Text>
                </Pressable>
              </View>
            </ScrollView>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    backgroundColor: 'rgba(0, 0, 0, 0.62)',
  },
  backdrop: { ...StyleSheet.absoluteFill },
  dialog: {
    width: '100%',
    maxWidth: 360,
    maxHeight: '88%',
    padding: 22,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 12px 36px rgba(0, 0, 0, 0.2)',
  },
  dialogScroll: { flexShrink: 1 },
  dialogContent: { gap: 20 },
  productHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  productImage: { width: 78, height: 78, flexShrink: 0, borderRadius: 39 },
  imagePlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    backgroundColor: '#F0F0F0',
  },
  imagePlaceholderLabel: { color: '#777777', fontSize: 10, textAlign: 'center' },
  productInfo: { flex: 1, minWidth: 0, gap: 3 },
  productName: { color: '#111111', fontSize: 15, fontWeight: '700' },
  productCategory: { color: '#686868', fontSize: 12 },
  productPrice: { color: '#111111', fontSize: 15, fontWeight: '700' },
  stockText: { color: '#686868', fontSize: 11 },
  quantitySection: { alignItems: 'center', gap: 10 },
  quantityCaption: { color: '#555555', fontSize: 13, fontWeight: '600' },
  quantityControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 34,
  },
  quantityButton: {
    width: 58,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
    backgroundColor: '#F1F1F1',
  },
  quantityButtonLabel: { color: '#111111', fontSize: 30, fontWeight: '400', lineHeight: 34 },
  quantityValue: {
    minWidth: 28,
    color: '#111111',
    fontSize: 25,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  disabledButton: { backgroundColor: '#F6F6F6' },
  disabledLabel: { color: '#B8B8B8' },
  addAction: {
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: BRAND_YELLOW,
  },
  addActionDisabled: { backgroundColor: '#E8D9AE' },
  addActionLabel: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  footerActions: { flexDirection: 'row', gap: 16 },
  editAction: {
    flex: 1,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: 6,
    backgroundColor: '#EEEEEE',
  },
  editActionLabel: { color: '#111111', fontSize: 11, fontWeight: '700' },
  okAction: {
    flex: 1,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: BRAND_YELLOW,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
  },
  okActionLabel: { color: BRAND_YELLOW, fontSize: 14, fontWeight: '700' },
  pressed: { opacity: 0.72 },
});
