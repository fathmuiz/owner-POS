import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { router, Stack, useFocusEffect, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import ScreenContainer from '@/components/screen-container';
import ProductActionSheet from '@/components/product-action-sheet';
import HamburgerMenuButton from '@/components/hamburger-menu-button';
import { useCart } from '@/contexts/cart-context';
import { useSlideMenu } from '@/contexts/slide-menu-context';
import { getAccountProfile } from '@/data/account-profile';
import { getCatalogProducts } from '@/data/product-catalog';
import type { HomeCategory, PosProduct } from '@/data/pos-products';

const BRAND_RED = '#DA291C';
const BRAND_YELLOW = '#DEA70E';
const CATEGORIES: HomeCategory[] = ['Makanan', 'Minuman'];
type ActiveTab = 'home' | 'favorites';
type ViewMode = 'grid' | 'list';

function formatRupiah(amount: number) {
  return `Rp${amount.toLocaleString('id-ID')}`;
}

function SearchIcon() {
  return (
    <View style={styles.searchIcon}>
      <View style={styles.searchLens} />
      <View style={styles.searchHandle} />
    </View>
  );
}

function ChevronDownIcon() {
  return (
    <View style={styles.chevron}>
      <View style={[styles.chevronStroke, styles.chevronStrokeLeft]} />
      <View style={[styles.chevronStroke, styles.chevronStrokeRight]} />
    </View>
  );
}

function GridIcon({ active = false, muted = false }: { active?: boolean; muted?: boolean }) {
  const color = active ? BRAND_RED : muted ? '#B7B7B7' : '#111111';

  return (
    <View style={styles.gridIcon}>
      {[0, 1, 2, 3].map((item) => (
        <View key={item} style={[styles.gridCell, { backgroundColor: color }]} />
      ))}
    </View>
  );
}

function ListIcon() {
  return (
    <View style={styles.listIcon}>
      {[0, 1, 2].map((item) => (
        <View key={item} style={styles.listIconRow}>
          <View style={styles.listDot} />
          <View style={styles.listLine} />
        </View>
      ))}
    </View>
  );
}

function StarIcon({ active }: { active: boolean }) {
  const rayStyles = [
    styles.starRayTop,
    styles.starRayRight,
    styles.starRayBottom,
    styles.starRayLeft,
    styles.starRayTopLeft,
    styles.starRayTopRight,
    styles.starRayBottomLeft,
    styles.starRayBottomRight,
  ];

  return (
    <View style={styles.starWrap}>
      {rayStyles.map((rayStyle, index) => (
        <View
          key={index}
          style={[styles.starRay, rayStyle, active && styles.activeStarRay]}
        />
      ))}
      <Text style={[styles.star, active && styles.activeStar]}>★</Text>
    </View>
  );
}

function ProductPhoto({
  product,
  compact,
  horizontal,
}: {
  product: PosProduct;
  compact: boolean;
  horizontal: boolean;
}) {
  if (product.image) {
    return (
      <Image
        source={product.image}
        contentFit="cover"
        accessibilityLabel={`Foto ${product.name}`}
        style={[
          styles.productPhoto,
          compact && styles.compactPhoto,
          horizontal && styles.horizontalPhoto,
        ]}
      />
    );
  }

  return (
    <View
      style={[
        styles.photoPlaceholder,
        compact && styles.compactPhoto,
        horizontal && styles.horizontalPhoto,
      ]}
    >
      <View style={styles.placeholderImageIcon}>
        <View style={styles.placeholderSun} />
        <View style={styles.placeholderHill} />
      </View>
      <Text style={styles.photoPlaceholderLabel}>Foto belum tersedia</Text>
    </View>
  );
}

function AddButton({
  compact,
  list,
  productName,
  onAdd,
}: {
  compact: boolean;
  list: boolean;
  productName: string;
  onAdd: () => void;
}) {
  return (
    <Pressable
      accessibilityHint="Menambahkan satu produk ke keranjang"
      accessibilityLabel={`Tambah ${productName} ke keranjang`}
      accessibilityRole="button"
      hitSlop={10}
      onLongPress={(event) => {
        event.stopPropagation();
      }}
      onPress={(event) => {
        event.stopPropagation();
        onAdd();
      }}
      style={({ pressed }) => [
        styles.addButton,
        compact && styles.compactAddButton,
        list && styles.listAddButton,
        pressed && styles.pressed,
      ]}
    >
      <Text style={styles.addButtonLabel}>+</Text>
    </Pressable>
  );
}

function ProductCard({
  product,
  availableStock,
  compact,
  grid,
  onAdd,
  onLongPress,
}: {
  product: PosProduct;
  availableStock: number;
  compact: boolean;
  grid: boolean;
  onAdd: () => void;
  onLongPress: () => void;
}) {
  const longPressTriggered = useRef(false);

  return (
    <Pressable
      accessibilityHint="Tekan dan tahan untuk mengatur jumlah. Gunakan tombol tambah untuk menambahkan produk ke keranjang."
      accessibilityLabel={`${product.name}, ${product.group}, ${formatRupiah(product.price)}, stok tersedia ${availableStock}`}
      onLongPress={() => {
        longPressTriggered.current = true;
        onLongPress();
      }}
      onPress={() => {
        // Ketukan pada card sengaja tidak menambahkan produk, supaya tidak
        // kepencet. Penambahan hanya lewat tombol +.
        longPressTriggered.current = false;
      }}
      onPressIn={() => {
        longPressTriggered.current = false;
      }}
      style={[
        styles.productCard,
        compact && styles.compactCard,
        grid ? styles.gridCard : styles.listCard,
      ]}
    >
      <ProductPhoto product={product} compact={compact} horizontal={!grid} />
      <View
        style={[
          styles.productDetails,
          compact && styles.compactProductDetails,
          !grid && styles.listDetails,
        ]}
      >
        <Text numberOfLines={2} style={[styles.productName, compact && styles.compactProductName]}>
          {product.name}
        </Text>
        <Text style={[styles.stockText, compact && styles.compactStockText]}>Stok tersedia: {availableStock}</Text>
        <View style={[styles.priceRow, compact && styles.compactPriceRow]}>
          <Text style={[styles.priceText, compact && styles.compactPriceText, !grid && styles.listPriceText]}>
            {formatRupiah(product.price)}
          </Text>
          <AddButton
            compact={compact}
            list={!grid}
            onAdd={onAdd}
            productName={product.name}
          />
        </View>
      </View>
    </Pressable>
  );
}

export default function HomeScreen() {
  const [selectedProduct, setSelectedProduct] = useState<PosProduct | null>(null);
  const [actionQuantity, setActionQuantity] = useState(0);
  const addActionLock = useRef(false);
  const database = useSQLiteContext();
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [category, setCategory] = useState<HomeCategory>('Makanan');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [searchVisible, setSearchVisible] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [storeName, setStoreName] = useState<string | null>(null);
  const {
    visible: menuOpen,
    openMenu,
    setCashierActive,
    registerCashierSelection,
  } = useSlideMenu();
  const {
    cart,
    catalogProducts,
    itemCount,
    total,
    addProduct: addToCart,
    changeQuantity,
    replaceCatalogProducts,
  } = useCart();

  useEffect(() => registerCashierSelection(() => {
    setActiveTab('home');
    setCategoryOpen(false);
  }), [registerCashierSelection]);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      getCatalogProducts(database)
        .then((savedProducts) => {
          if (isActive) replaceCatalogProducts(savedProducts);
        })
        .catch((error: unknown) => {
          console.warn('Produk tersimpan tidak dapat dimuat.', error);
        });

      getAccountProfile(database)
        .then((profile) => {
          if (isActive) setStoreName(profile?.storeName || null);
        })
        .catch(() => {
          // Judul memakai nama bawaan kalau profil gagal dimuat.
        });

      return () => {
        isActive = false;
      };
    }, [database, replaceCatalogProducts]),
  );

  const currentProducts = useMemo(() => {
    const products = activeTab === 'favorites'
      ? catalogProducts.filter((product) => product.group === 'Paket Portal')
      : catalogProducts.filter((product) => product.group === category);
    const query = searchText.trim().toLocaleLowerCase('id-ID');

    return query
      ? products.filter((product) => product.name.toLocaleLowerCase('id-ID').includes(query))
      : products;
  }, [activeTab, catalogProducts, category, searchText]);


  // Nama toko selalu ditampilkan dua warna seperti judul bawaan
  // (AyamGepuk kuning, Portal merah): sekitar 60% bagian awal kuning,
  // sisanya merah. Nama ber-spasi dipotong di batas kata terdekat,
  // nama satu kata dipotong di tengah kata, jadi pendek atau panjang
  // tetap ada kuning dan merahnya.
  const storeNameTitle = (() => {
    const name = (storeName ?? '').trim().replace(/\s+/g, ' ');
    if (name.length <= 1) return { gold: name, red: '' };

    const target = Math.round(name.length * 0.6);
    const boundaries = [...name]
      .map((char, index) => (char === ' ' ? index : -1))
      .filter((index) => index > 0 && index < name.length - 1);

    if (boundaries.length > 0) {
      const splitAt = boundaries.reduce((closest, index) =>
        Math.abs(index - target) < Math.abs(closest - target) ? index : closest,
      );
      return { gold: name.slice(0, splitAt + 1), red: name.slice(splitAt + 1) };
    }

    const splitAt = Math.min(name.length - 1, Math.max(1, Math.floor(name.length * 0.6)));
    return { gold: name.slice(0, splitAt), red: name.slice(splitAt) };
  })();

  const isGrid = viewMode === 'grid';
  const isFavorite = activeTab === 'favorites';
  const isCompactGrid = isFavorite && isGrid;

  const addProduct = (product: PosProduct) => {
    if (!addToCart(product)) {
      Alert.alert('Stok tidak cukup', `${product.name} sudah mencapai stok yang tersedia.`);
    }
  };

  const availableActionQuantity = selectedProduct
    ? Math.max(0, selectedProduct.stock - (cart[selectedProduct.id] ?? 0))
    : 0;

  const openProductActionSheet = (product: PosProduct) => {
    addActionLock.current = false;
    setActionQuantity(0);
    setSelectedProduct(product);
  };

  const closeProductActionSheet = () => {
    setSelectedProduct(null);
    setActionQuantity(0);
  };

  const editSelectedProduct = () => {
    if (!selectedProduct) return;

    const productId = selectedProduct.id;
    closeProductActionSheet();
    router.push({ pathname: '/edit-product', params: { id: productId } } as Href);
  };

  const addSelectedProduct = () => {
    if (!selectedProduct || actionQuantity <= 0 || addActionLock.current) return;

    addActionLock.current = true;
    const product = selectedProduct;
    const quantity = actionQuantity;
    const remainingStock = Math.max(0, product.stock - (cart[product.id] ?? 0));

    if (quantity > remainingStock || !changeQuantity(product, quantity)) {
      addActionLock.current = false;
      Alert.alert('Stok tidak cukup', `${product.name} sudah mencapai stok yang tersedia.`);
      return;
    }

    closeProductActionSheet();
    Alert.alert('Produk ditambahkan', `${product.name} sebanyak ${quantity} berhasil ditambahkan ke keranjang.`);
  };

  const chooseCategory = (nextCategory: HomeCategory) => {
    setCategory(nextCategory);
    setActiveTab('home');
    setCashierActive(true);
    setCategoryOpen(false);
  };

  const showFavorites = () => {
    setActiveTab('favorites');
    setCashierActive(false);
    setCategoryOpen(false);
  };

  const showHome = () => {
    setActiveTab('home');
    setCashierActive(true);
    setCategoryOpen(false);
  };

  return (
    <ScreenContainer backgroundColor="#FFFFFF" style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.header}>
        <HamburgerMenuButton
          expanded={menuOpen}
          onPress={() => {
            Keyboard.dismiss();
            openMenu();
            setCategoryOpen(false);
          }}
        />
        <Text accessibilityRole="header" numberOfLines={1} style={styles.brandName}>
          {storeName ? (
            <>
              <Text style={styles.brandGold}>{storeNameTitle.gold}</Text>
              {storeNameTitle.red ? (
                <Text style={styles.brandRed}>{storeNameTitle.red}</Text>
              ) : null}
            </>
          ) : (
            <>
              <Text style={styles.brandGold}>AyamGepuk</Text>
              <Text style={styles.brandRed}>Portal</Text>
            </>
          )}
        </Text>
        <View style={styles.headerEndSpace} />
      </View>

      <View style={styles.toolbar}>
        {isFavorite ? (
          <View style={styles.categoryButton}>
            <Text numberOfLines={1} style={styles.categoryLabel}>
              Paket Portal
            </Text>
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Pilih kategori, ${category}`}
            onPress={() => setCategoryOpen((open) => !open)}
            style={({ pressed }) => [styles.categoryButton, pressed && styles.pressed]}
          >
            <Text numberOfLines={1} style={styles.categoryLabel}>
              {category}
            </Text>
            <ChevronDownIcon />
          </Pressable>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tambah produk"
          onPress={() => router.navigate('/add-product' as Href)}
          style={({ pressed }) => [styles.toolbarButton, styles.toolbarAdd, pressed && styles.pressed]}
        >
          <View style={styles.toolbarAddLabelWrap}>
            <Text style={styles.toolbarAddLabel}>Add</Text>
            <Text style={styles.toolbarPlus}>+</Text>
          </View>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={searchVisible ? 'Tutup pencarian' : 'Cari produk'}
          accessibilityState={{ selected: searchVisible }}
          onPress={() => {
            setSearchVisible((visible) => !visible);
            setSearchText('');
          }}
          style={({ pressed }) => [styles.toolbarButton, pressed && styles.pressed]}
        >
          <SearchIcon />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isGrid ? 'Tampilkan daftar produk' : 'Tampilkan grid produk'}
          onPress={() => setViewMode((mode) => mode === 'grid' ? 'list' : 'grid')}
          style={({ pressed }) => [styles.toolbarButton, styles.viewModeButton, pressed && styles.pressed]}
        >
          {isGrid ? <ListIcon /> : <GridIcon />}
        </Pressable>
      </View>

      {categoryOpen ? (
        <View style={styles.dropdown}>
          {CATEGORIES.map((item) => (
            <Pressable
              key={item}
              accessibilityRole="button"
              accessibilityState={{ selected: category === item && activeTab === 'home' }}
              onPress={() => chooseCategory(item)}
              style={({ pressed }) => [styles.dropdownItem, pressed && styles.pressed]}
            >
              <Text style={styles.dropdownLabel}>{item}</Text>
              {item === category && activeTab === 'home' ? <Text style={styles.dropdownCheck}>✓</Text> : null}
            </Pressable>
          ))}
        </View>
      ) : null}


      {searchVisible ? (
        <View style={styles.searchField}>
          <SearchIcon />
          <TextInput
            accessibilityLabel="Cari nama produk"
            autoCapitalize="none"
            autoCorrect={false}
            onChangeText={setSearchText}
            placeholder="Cari produk"
            placeholderTextColor="#777777"
            returnKeyType="search"
            style={styles.searchInput}
            value={searchText}
          />
          {searchText.length > 0 ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Hapus pencarian" onPress={() => setSearchText('')}>
              <Text style={styles.clearSearch}>×</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <View style={styles.mainContent}>
        <FlatList
          key={`${viewMode}-${activeTab}-${category}`}
          accessibilityLabel={isFavorite ? 'Daftar Paket Portal' : `Daftar produk ${category}`}
          contentContainerStyle={[
            styles.productsContent,
            !isGrid && styles.listProductsContent,
            currentProducts.length === 0 && styles.emptyListContent,
          ]}
          columnWrapperStyle={isGrid ? styles.productColumns : undefined}
          data={currentProducts}
          keyExtractor={(product) => product.id}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={(
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>
                {searchText.trim() ? 'Produk tidak ditemukan' : 'Belum ada produk'}
              </Text>
              <Text style={styles.emptyDescription}>
                {searchText.trim()
                  ? 'Coba kata kunci lain pada kategori yang sedang dipilih.'
                  : 'Produk akan muncul di sini setelah katalog usaha tersedia.'}
              </Text>
            </View>
          )}
          numColumns={isGrid ? 2 : 1}
          renderItem={({ item }) => (
            <ProductCard
              availableStock={Math.max(0, item.stock - (cart[item.id] ?? 0))}
              compact={isCompactGrid}
              grid={isGrid}
              onAdd={() => addProduct(item)}
              onLongPress={() => openProductActionSheet(item)}
              product={item}
            />
          )}
          showsVerticalScrollIndicator={false}
        />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Buka keranjang, ${itemCount} item, total ${formatRupiah(total)}`}
        onPress={() => router.push('/cart')}
        style={({ pressed }) => [styles.cartSummary, pressed && styles.pressed]}
      >
        <View style={styles.cartIcon}>
          <View style={styles.cartBasket} />
          <View style={styles.cartWheelOne} />
          <View style={styles.cartWheelTwo} />
        </View>
        <Text style={styles.cartSummaryItems}>
          {itemCount === 0 ? 'Keranjang' : `${itemCount} item`}
        </Text>
        <Text style={styles.cartSummaryTotal}>{formatRupiah(total)}</Text>
      </Pressable>

      <View style={styles.bottomNavigation}>
        <Pressable
          accessibilityRole="tab"
          accessibilityLabel="Home"
          accessibilityState={{ selected: activeTab === 'home' }}
          onPress={showHome}
          style={({ pressed }) => [styles.tabButton, pressed && styles.pressed]}
        >
          <GridIcon
            active={activeTab === 'home'}
            muted={activeTab !== 'home'}
          />
        </Pressable>
        <Pressable
          accessibilityRole="tab"
          accessibilityLabel="Favorit, Paket Portal"
          accessibilityState={{ selected: isFavorite }}
          onPress={showFavorites}
          style={({ pressed }) => [styles.tabButton, pressed && styles.pressed]}
        >
          <StarIcon active={isFavorite} />
        </Pressable>
      </View>

      <ProductActionSheet
        availableQuantity={availableActionQuantity}
        onAdd={addSelectedProduct}
        onClose={closeProductActionSheet}
        onDecrease={() => setActionQuantity((quantity) => Math.max(0, quantity - 1))}
        onEditProduct={editSelectedProduct}
        onIncrease={() => setActionQuantity((quantity) => Math.min(availableActionQuantity, quantity + 1))}
        product={selectedProduct}
        quantity={actionQuantity}
      />

    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    overflow: 'hidden',
  },
  header: {
    minHeight: 66,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    backgroundColor: '#FFFFFF',
  },
  brandName: {
    flex: 1,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.7,
  },
  brandGold: { color: BRAND_YELLOW },
  brandRed: { color: BRAND_RED },
  headerEndSpace: { width: 28 },
  toolbar: {
    height: 56,
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: '#777777',
    backgroundColor: '#FFFFFF',
  },
  categoryButton: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  categoryLabel: {
    color: '#111111',
    fontSize: 15,
    fontWeight: '500',
  },
  chevron: {
    width: 14,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 5,
  },
  chevronStroke: {
    position: 'absolute',
    top: 5,
    width: 2,
    height: 7,
    borderRadius: 1,
    backgroundColor: '#111111',
  },
  chevronStrokeLeft: { left: 4, transform: [{ rotate: '-45deg' }] },
  chevronStrokeRight: { left: 8, transform: [{ rotate: '45deg' }] },
  toolbarButton: {
    width: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: '#777777',
  },
  toolbarAdd: { width: 68 },
  toolbarAddLabelWrap: { position: 'relative', paddingRight: 4 },
  toolbarAddLabel: {
    color: '#111111',
    fontSize: 15,
    fontWeight: '700',
  },
  toolbarPlus: {
    position: 'absolute',
    right: -10,
    top: -14,
    color: '#111111',
    fontSize: 23,
    fontWeight: '700',
  },
  viewModeButton: { width: 54 },
  searchIcon: {
    width: 25,
    height: 25,
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
  },
  searchLens: {
    width: 18,
    height: 18,
    borderWidth: 2.3,
    borderColor: '#273354',
    borderRadius: 10,
  },
  searchHandle: {
    position: 'absolute',
    width: 9,
    height: 2.3,
    top: 18,
    left: 16,
    borderRadius: 2,
    backgroundColor: '#273354',
    transform: [{ rotate: '48deg' }],
  },
  listIcon: { gap: 3 },
  listIconRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  listDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#111111' },
  listLine: { width: 17, height: 2, borderRadius: 2, backgroundColor: '#111111' },
  gridIcon: {
    width: 24,
    height: 24,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 3,
  },
  gridCell: { width: 10, height: 10, borderRadius: 2 },
  dropdown: {
    position: 'absolute',
    top: 122,
    left: 0,
    zIndex: 5,
    width: '50%',
    borderBottomRightRadius: 12,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 3px 8px rgba(0, 0, 0, 0.16)',
  },
  dropdownItem: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E0E0E0',
  },
  dropdownLabel: { color: '#111111', fontSize: 15 },
  dropdownCheck: { color: BRAND_RED, fontSize: 17, fontWeight: '700' },

  searchField: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 20,
    marginTop: 12,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
  },
  searchInput: { flex: 1, minHeight: 42, color: '#111111', fontSize: 14 },
  clearSearch: { color: '#666666', fontSize: 23, paddingHorizontal: 4 },
  mainContent: { flex: 1, minHeight: 0, backgroundColor: '#F5F6F8' },
  productsContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 18,
    gap: 22,
  },
  listProductsContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    gap: 12,
  },
  productColumns: { gap: 22 },
  productCard: {
    overflow: 'hidden',
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 4px 14px rgba(0, 0, 0, 0.045)',
  },
  gridCard: { flex: 1, minWidth: 0 },
  listCard: {
    minHeight: 88,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 6,
    borderRadius: 16,
  },
  compactCard: { borderRadius: 18 },
  productPhoto: { width: '100%', height: 90 },
  compactPhoto: { height: 88 },
  horizontalPhoto: { width: 72, height: 72, flexShrink: 0, borderRadius: 14 },
  photoPlaceholder: {
    width: '100%',
    height: 90,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 8,
    backgroundColor: '#F0F0F0',
  },
  placeholderImageIcon: {
    width: 30,
    height: 24,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#B7B7B7',
    borderRadius: 4,
  },
  placeholderSun: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#B7B7B7',
  },
  placeholderHill: {
    position: 'absolute',
    left: 3,
    bottom: -3,
    width: 19,
    height: 12,
    borderTopWidth: 1.5,
    borderRightWidth: 1.5,
    borderColor: '#B7B7B7',
    transform: [{ rotate: '-28deg' }],
  },
  photoPlaceholderLabel: { color: '#777777', fontSize: 11, textAlign: 'center' },
  productDetails: { paddingHorizontal: 8, paddingTop: 6, paddingBottom: 8 },
  compactProductDetails: { paddingHorizontal: 8, paddingTop: 12, paddingBottom: 10 },
  listDetails: { flex: 1, minWidth: 0, paddingHorizontal: 10, paddingVertical: 3 },
  productName: { color: '#111111', fontSize: 14, fontWeight: '700' },
  compactProductName: { fontSize: 13 },
  stockText: { marginTop: 3, color: '#111111', fontSize: 11 },
  compactStockText: { marginTop: 2, fontSize: 11 },
  priceRow: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
    marginTop: 2,
  },
  priceText: { flex: 1, minWidth: 0, color: '#111111', fontSize: 13, fontWeight: '700' },
  compactPriceRow: { minHeight: 32, gap: 4 },
  compactPriceText: { fontSize: 14 },
  listPriceText: { fontSize: 14 },
  addButton: {
    width: 34,
    height: 34,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
    backgroundColor: BRAND_YELLOW,
  },
  compactAddButton: { width: 32, height: 32, borderRadius: 11 },
  listAddButton: { width: 32, height: 32, borderRadius: 11 },
  addButtonLabel: { color: '#FFFFFF', fontSize: 28, fontWeight: '300', lineHeight: 31 },
  pressed: { opacity: 0.72 },
  emptyListContent: { justifyContent: 'center' },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 30,
  },
  emptyTitle: { color: '#222222', fontSize: 17, fontWeight: '700', textAlign: 'center' },
  emptyDescription: {
    maxWidth: 270,
    marginTop: 8,
    color: '#6D6D6D',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  emptyAction: {
    marginTop: 16,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 9,
    backgroundColor: BRAND_YELLOW,
  },
  emptyActionLabel: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },

  cartSummary: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 24,
    marginBottom: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: BRAND_YELLOW,
  },
  cartIcon: { width: 30, height: 24, marginRight: 8 },
  cartBasket: {
    position: 'absolute',
    left: 5,
    top: 4,
    width: 20,
    height: 12,
    borderWidth: 2,
    borderTopWidth: 0,
    borderColor: '#FFFFFF',
    transform: [{ skewX: '-12deg' }],
  },
  cartWheelOne: { position: 'absolute', left: 8, bottom: 2, width: 5, height: 5, borderRadius: 3, backgroundColor: '#FFFFFF' },
  cartWheelTwo: { position: 'absolute', left: 22, bottom: 2, width: 5, height: 5, borderRadius: 3, backgroundColor: '#FFFFFF' },
  cartSummaryItems: { flex: 1, minWidth: 0, color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  cartSummaryTotal: {
    flexShrink: 0,
    marginLeft: 12,
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  bottomNavigation: {
    height: 72,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#D7D7D7',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    backgroundColor: '#FFFFFF',
  },
  tabButton: { width: '40%', height: 60, alignItems: 'center', justifyContent: 'center' },
  starWrap: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  star: { color: '#B8B8B8', fontSize: 23, lineHeight: 27 },
  activeStar: { color: BRAND_YELLOW },
  starRay: { position: 'absolute', width: 2, height: 6, borderRadius: 1, backgroundColor: '#B8B8B8' },
  activeStarRay: { backgroundColor: BRAND_YELLOW },
  starRayTop: { top: 0, left: 16 },
  starRayRight: { top: 14, right: 0, width: 6, height: 2 },
  starRayBottom: { bottom: 0, left: 16 },
  starRayLeft: { top: 14, left: 0, width: 6, height: 2 },
  starRayTopLeft: { top: 3, left: 4, transform: [{ rotate: '-45deg' }] },
  starRayTopRight: { top: 3, right: 4, transform: [{ rotate: '45deg' }] },
  starRayBottomLeft: { bottom: 3, left: 4, transform: [{ rotate: '45deg' }] },
  starRayBottomRight: { bottom: 3, right: 4, transform: [{ rotate: '-45deg' }] },
});
