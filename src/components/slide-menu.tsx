import { useEffect } from 'react';
import {
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import regular from 'expo-symbols/androidWeights/regular';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

const BRAND_YELLOW = '#DEA70E';
const MENU_ITEMS = [
  {
    key: 'cashier',
    label: 'Kasir',
    symbol: { ios: 'storefront', android: 'point_of_sale', web: 'point_of_sale' },
  },
  {
    key: 'history',
    label: 'Riwayat Transaksi',
    symbol: { ios: 'clock.arrow.circlepath', android: 'history', web: 'history' },
  },
  {
    key: 'reports',
    label: 'Laporan',
    symbol: { ios: 'chart.bar', android: 'bar_chart', web: 'bar_chart' },
  },
  {
    key: 'account',
    label: 'Akun',
    symbol: { ios: 'person.crop.circle', android: 'person_outline', web: 'person_outline' },
  },
] as const;

type SlideMenuProps = {
  visible: boolean;
  activeItem: 'cashier' | 'history' | 'reports' | 'account' | null;
  onClose: () => void;
  onSelectCashier: () => void;
  onSelectHistory: () => void;
  onSelectReports: () => void;
  onSelectAccount: () => void;
};

export default function SlideMenu({
  visible,
  activeItem,
  onClose,
  onSelectCashier,
  onSelectHistory,
  onSelectReports,
  onSelectAccount,
}: SlideMenuProps) {
  const { width: screenWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const drawerWidth = Math.min(screenWidth * 0.7, 320);
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(visible ? 1 : 0);

  useEffect(() => {
    progress.set(
      withTiming(visible ? 1 : 0, {
        duration: reduceMotion ? 100 : 260,
        easing: Easing.bezier(0.23, 1, 0.32, 1),
      }),
    );
  }, [progress, reduceMotion, visible]);

  useEffect(() => {
    if (!visible) {
      return undefined;
    }

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });

    return () => subscription.remove();
  }, [onClose, visible]);

  const overlayAnimatedStyle = useAnimatedStyle(() => ({
    opacity: progress.get() * 0.58,
  }));

  const drawerAnimatedStyle = useAnimatedStyle(() => {
    const visibility = progress.get();

    return {
      opacity: visibility,
      transform: [{ translateX: reduceMotion ? 0 : (visibility - 1) * drawerWidth }],
    };
  });

  return (
    <View
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
      pointerEvents={visible ? 'auto' : 'none'}
      style={styles.layer}
      testID="slide-menu"
    >
      <Animated.View style={[styles.overlay, { top: insets.top }, overlayAnimatedStyle]}>
        <Pressable
          accessibilityLabel="Tutup menu"
          accessibilityRole="button"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
          testID="slide-menu-overlay"
        />
      </Animated.View>

      <Animated.View
        style={[styles.drawer, { width: drawerWidth, top: insets.top }, drawerAnimatedStyle]}
        testID="slide-menu-drawer"
      >
        <View style={styles.brandHeader}>
          <Image
            accessibilityLabel="Logo GepukPOS"
            contentFit="contain"
            source={require('../../assets/images/logo.png')}
            style={styles.logo}
          />
          <Text style={styles.brandTitle}>Kasir Gepuk</Text>
        </View>

        <View style={styles.brandSection}>
          <Text style={styles.brandName}>AyamGepukPortal</Text>
        </View>

        <ScrollView
          bounces={false}
          contentContainerStyle={styles.menuItems}
          showsVerticalScrollIndicator={false}
          style={styles.menuScroll}
        >
          {MENU_ITEMS.map((item) => {
            const active = item.key === activeItem;
            const enabled = item.key === 'cashier' || item.key === 'history' || item.key === 'reports' || item.key === 'account';

            return (
              <Pressable
                key={item.key}
                accessibilityLabel={item.label}
                accessibilityRole="button"
                accessibilityState={{ selected: active, disabled: !enabled }}
                disabled={!enabled}
                onPress={() => {
                  if (item.key === 'cashier') onSelectCashier();
                  if (item.key === 'history') onSelectHistory();
                  if (item.key === 'reports') onSelectReports();
                  if (item.key === 'account') onSelectAccount();
                }}
                style={({ pressed }) => [
                  styles.menuItem,
                  active && styles.menuItemActive,
                  pressed && styles.menuItemPressed,
                ]}
                testID={`slide-menu-item-${item.key}`}
              >
                {active ? <View style={styles.activeIndicator} /> : null}
                <View style={styles.menuIcon}>
                  <SymbolView
                    name={item.symbol}
                    size={24}
                    tintColor="#FFFFFF"
                    weight={{ android: regular, ios: 'regular' }}
                  />
                </View>
                <Text style={styles.menuLabel}>{item.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.loginFooter}>
          <View style={styles.loginIconBox}>
            <SymbolView
              name={{ ios: 'arrow.clockwise', android: 'sync', web: 'sync' }}
              size={25}
              tintColor="#FFFFFF"
              weight={{ android: regular, ios: 'regular' }}
            />
          </View>
          <View style={styles.loginCopy}>
            <Text style={styles.loginTitle}>Terakhir Login:</Text>
            <Text style={styles.loginDetails}>Senin, 02 Juli 2026</Text>
            <Text style={styles.loginDetails}>(12.00 AM)</Text>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    ...StyleSheet.absoluteFill,
    zIndex: 20,
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#000000',
  },
  drawer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    backgroundColor: BRAND_YELLOW,
  },
  brandHeader: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 15,
    paddingTop: 8,
  },
  logo: {
    width: 30,
    height: 36,
    flexShrink: 0,
  },
  brandTitle: {
    flexShrink: 1,
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '700',
  },
  brandSection: {
    marginHorizontal: 24,
    marginTop: 8,
    paddingBottom: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.34)',
  },
  brandName: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '700',
    textAlign: 'center',
  },
  menuScroll: {
    flex: 1,
  },
  menuItems: {
    gap: 2,
    paddingHorizontal: 12,
    paddingTop: 5,
    paddingBottom: 12,
  },
  menuItem: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    paddingHorizontal: 12,
    borderRadius: 7,
  },
  menuItemActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  menuItemPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  activeIndicator: {
    position: 'absolute',
    left: 5,
    width: 3,
    height: 24,
    borderRadius: 2,
    backgroundColor: '#FFFFFF',
  },
  menuIcon: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuLabel: {
    flexShrink: 1,
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '500',
  },
  loginFooter: {
    minHeight: 90,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 30,
    paddingVertical: 10,
    backgroundColor: '#E7B327',
  },
  loginIconBox: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  loginCopy: {
    flex: 1,
    minWidth: 0,
  },
  loginTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 18,
  },
  loginDetails: {
    color: '#FFFFFF',
    fontSize: 10.5,
    lineHeight: 14,
  },
});
