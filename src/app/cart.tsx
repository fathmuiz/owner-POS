
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router, Stack, useCanGoBack } from 'expo-router';
import ScreenContainer from '@/components/screen-container';
import PressableScale from '@/components/pressable-scale';
import { useCart } from '@/contexts/cart-context';
import type { PosProduct } from '@/data/pos-products';

const BRAND_RED = '#DA291C';
const BRAND_YELLOW = '#DEA70E';

function formatRupiah(amount: number) {
  return `Rp${amount.toLocaleString('id-ID')}`;
}

function ProductPhoto({ product }: { product: PosProduct }) {
  if (product.image) {
    return (
      <Image
        accessibilityLabel={`Foto ${product.name}`}
        contentFit="contain"
        source={product.image}
        style={styles.productPhoto}
      />
    );
  }

  return (
    <View accessibilityLabel={`Foto ${product.name} belum tersedia`} style={styles.photoPlaceholder}>
      <View style={styles.placeholderFrame}>
        <View style={styles.placeholderSun} />
        <View style={styles.placeholderHill} />
      </View>
    </View>
  );
}

function BackChevron() {
  return (
    <View style={styles.backChevron}>
      <View style={[styles.backChevronStroke, styles.backChevronTop]} />
      <View style={[styles.backChevronStroke, styles.backChevronBottom]} />
    </View>
  );
}

function TrashIcon() {
  return (
    <View style={styles.trashIcon}>
      <View style={styles.trashLid} />
      <View style={styles.trashHandle} />
      <View style={styles.trashBody}>
        <View style={styles.trashLine} />
        <View style={styles.trashLine} />
      </View>
    </View>
  );
}

function EmptyCartIcon() {
  return (
    <View style={styles.emptyCartIcon}>
      <View style={styles.emptyCartHandle} />
      <View style={styles.emptyCartBasket} />
      <View style={[styles.emptyCartWheel, styles.emptyCartWheelLeft]} />
      <View style={[styles.emptyCartWheel, styles.emptyCartWheelRight]} />
    </View>
  );
}

export default function CartScreen() {
  const { cart, cartProducts, itemCount, total, changeQuantity, removeProduct } = useCart();
  const canGoBack = useCanGoBack();

  const goBack = () => {
    if (canGoBack) {
      router.back();
      return;
    }
    router.replace('/home');
  };

  const handlePayment = () => {
    if (itemCount === 0) return;
    router.push('/payment');
  };

  return (
    <ScreenContainer backgroundColor="#F5F6F8" style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.header}>
        <Pressable
          accessibilityLabel="Kembali"
          accessibilityRole="button"
          onPress={goBack}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
        >
          <BackChevron />
        </Pressable>
        <Text accessibilityRole="header" style={styles.headerTitle}>Keranjang</Text>
      </View>

      {cartProducts.length === 0 ? (
        <View style={styles.emptyState}>
          <EmptyCartIcon />
          <Text style={styles.emptyTitle}>Keranjang masih kosong</Text>
          <Text style={styles.emptyDescription}>
            Pilih produk dari Home atau Favorit untuk mulai berbelanja.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace('/home')}
            style={({ pressed }) => [styles.emptyAction, pressed && styles.pressed]}
          >
            <Text style={styles.emptyActionLabel}>Mulai pilih produk</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <ScrollView
            contentContainerStyle={styles.listContent}
            style={styles.list}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.cartCard}>
              {cartProducts.map((product) => {
                const quantity = cart[product.id] ?? 0;
                return (
                  <View key={product.id} style={styles.cartRow}>
                    <ProductPhoto product={product} />
                    <View style={styles.productInfo}>
                      <Text numberOfLines={1} style={styles.productName}>{product.name}</Text>
                      <Text numberOfLines={1} style={styles.unitPrice}>
                        {formatRupiah(product.price)} / item
                      </Text>
                      <Text style={styles.lineTotal}>
                        {formatRupiah(product.price * quantity)}
                      </Text>
                    </View>
                    <View style={styles.rowControls}>
                      <View style={styles.quantityControls}>
                        <PressableScale
                          accessibilityLabel={`Kurangi ${product.name}`}
                          accessibilityRole="button"
                          onPress={() => changeQuantity(product, -1)}
                          style={({ pressed }) => [styles.quantityButton, pressed && styles.pressed]}
                        >
                          <Text style={styles.quantityButtonLabel}>−</Text>
                        </PressableScale>
                        <Text style={styles.quantityValue}>{quantity}</Text>
                        <PressableScale
                          accessibilityLabel={`Tambah ${product.name}`}
                          accessibilityRole="button"
                          onPress={() => {
                            if (!changeQuantity(product, 1)) {
                              Alert.alert('Stok tidak cukup', `${product.name} sudah mencapai stok yang tersedia.`);
                            }
                          }}
                          style={({ pressed }) => [styles.quantityButton, pressed && styles.pressed]}
                        >
                          <Text style={styles.quantityButtonLabel}>+</Text>
                        </PressableScale>
                      </View>
                      <Pressable
                        accessibilityLabel={`Hapus ${product.name} dari keranjang`}
                        accessibilityRole="button"
                        onPress={() => removeProduct(product.id)}
                        style={({ pressed }) => [styles.removeButton, pressed && styles.pressed]}
                      >
                        <TrashIcon />
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <View style={styles.totalLine}>
              <Text style={styles.subtotalLabel}>Subtotal</Text>
              <Text style={styles.subtotalValue}>{formatRupiah(total)}</Text>
            </View>
            <View style={styles.totalLine}>
              <Text style={styles.totalLabel}>Total transaksi</Text>
              <Text style={styles.totalValue}>{formatRupiah(total)}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={handlePayment}
              style={({ pressed }) => [styles.payButton, pressed && styles.pressed]}
            >
              <Text style={styles.payButtonLabel}>Bayar</Text>
            </Pressable>
          </View>
        </>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    height: 66,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#BFC0C2',
    backgroundColor: '#FFFFFF',
  },
  backButton: {
    position: 'absolute',
    left: 22,
    width: 34,
    height: 48,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  backChevron: { width: 13, height: 18, justifyContent: 'center' },
  backChevronStroke: {
    position: 'absolute',
    left: 3,
    width: 10,
    height: 2,
    borderRadius: 1,
    backgroundColor: BRAND_YELLOW,
  },
  backChevronTop: { top: 5, transform: [{ rotate: '-48deg' }] },
  backChevronBottom: { bottom: 5, transform: [{ rotate: '48deg' }] },
  headerTitle: { color: BRAND_RED, fontSize: 22, fontWeight: '700' },
  list: { flex: 1, minHeight: 0 },
  listContent: { paddingBottom: 16 },
  cartCard: {
    paddingVertical: 5,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 7px 20px rgba(0, 0, 0, 0.08)',
  },
  cartRow: {
    minHeight: 82,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  productPhoto: {
    width: 58,
    height: 58,
    flexShrink: 0,
    borderRadius: 29,
    backgroundColor: '#F1F2F3',
  },
  photoPlaceholder: {
    width: 58,
    height: 58,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 29,
    backgroundColor: '#ECEDEF',
  },
  placeholderFrame: {
    width: 27,
    height: 22,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#A7A9AC',
    borderRadius: 4,
  },
  placeholderSun: {
    position: 'absolute',
    top: 3,
    right: 3,
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#A7A9AC',
  },
  placeholderHill: {
    position: 'absolute',
    left: 3,
    bottom: -4,
    width: 18,
    height: 12,
    borderTopWidth: 1.5,
    borderRightWidth: 1.5,
    borderColor: '#A7A9AC',
    transform: [{ rotate: '-28deg' }],
  },
  productInfo: { flex: 1, minWidth: 0 },
  productName: { color: '#111111', fontSize: 14, fontWeight: '700' },
  unitPrice: { marginTop: 2, color: '#777777', fontSize: 12 },
  lineTotal: { marginTop: 3, color: '#111111', fontSize: 14, fontWeight: '700' },
  rowControls: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  quantityControls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  quantityButton: {
    width: 22,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    backgroundColor: '#F0F0F0',
  },
  quantityButtonLabel: { color: '#111111', fontSize: 17, lineHeight: 21 },
  quantityValue: {
    minWidth: 17,
    color: '#333333',
    fontSize: 12,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  removeButton: { width: 22, height: 32, alignItems: 'center', justifyContent: 'center' },
  trashIcon: { width: 18, height: 22, alignItems: 'center' },
  trashLid: { width: 16, height: 2, borderRadius: 1, backgroundColor: BRAND_RED },
  trashHandle: {
    position: 'absolute',
    top: -2,
    width: 6,
    height: 3,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: BRAND_RED,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
  },
  trashBody: {
    width: 13,
    height: 16,
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    marginTop: 2,
    paddingTop: 3,
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: BRAND_RED,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
  },
  trashLine: { width: 1, height: 8, backgroundColor: BRAND_RED },
  footer: { gap: 10, paddingHorizontal: 24, paddingTop: 10, paddingBottom: 18 },
  totalLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  subtotalLabel: { color: '#777777', fontSize: 12 },
  subtotalValue: { color: '#777777', fontSize: 12, fontVariant: ['tabular-nums'] },
  totalLabel: { color: '#111111', fontSize: 14, fontWeight: '700' },
  totalValue: { color: '#111111', fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  payButton: {
    minHeight: 60,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 3,
    borderRadius: 6,
    backgroundColor: BRAND_YELLOW,
  },
  payButtonLabel: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  emptyCartIcon: { width: 72, height: 60, marginBottom: 24 },
  emptyCartHandle: {
    position: 'absolute',
    left: 9,
    top: 5,
    width: 20,
    height: 25,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderColor: '#B7B8BA',
    transform: [{ rotate: '-12deg' }],
  },
  emptyCartBasket: {
    position: 'absolute',
    left: 26,
    top: 17,
    width: 39,
    height: 25,
    borderWidth: 3,
    borderTopWidth: 0,
    borderColor: '#B7B8BA',
    borderBottomLeftRadius: 7,
    borderBottomRightRadius: 7,
    transform: [{ skewX: '-10deg' }],
  },
  emptyCartWheel: {
    position: 'absolute',
    top: 48,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#B7B8BA',
  },
  emptyCartWheelLeft: { left: 33 },
  emptyCartWheelRight: { right: 8 },
  emptyTitle: { color: '#111111', fontSize: 18, fontWeight: '700', textAlign: 'center' },
  emptyDescription: {
    maxWidth: 280,
    marginTop: 8,
    color: '#777777',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  emptyAction: {
    minHeight: 46,
    justifyContent: 'center',
    marginTop: 22,
    paddingHorizontal: 22,
    borderRadius: 8,
    backgroundColor: BRAND_YELLOW,
  },
  emptyActionLabel: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  pressed: { opacity: 0.72 },
});
