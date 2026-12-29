import { useEffect, useState } from 'react';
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
import type { AccountProfile } from '@/data/account-profile';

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
  profile: AccountProfile | null;
  activeItem: 'cashier' | 'history' | 'reports' | 'account' | null;
  onClose: () => void;
  onSelectCashier: () => void;
  onSelectHistory: () => void;
  onSelectReports: () => void;
  onSelectAccount: () => void;
};

export default function SlideMenu({
  visible,
  profile,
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
  const [avatarLoadFailed, setAvatarLoadFailed] = useState(false);

  useEffect(() => {
    setAvatarLoadFailed(false);
  }, [profile?.photoUri]);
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
        <View style={styles.profileHeader}>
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
              <SymbolView
                name={{ ios: 'person.fill', android: 'person', web: 'person' }}
                size={30}
                tintColor="#FFFFFF"
                weight={{ android: regular, ios: 'regular' }}
              />
            )}
          </View>
          <Text numberOfLines={1} style={styles.storeName}>
            {profile?.storeName || 'AyamGepukPortal'}
          </Text>
        </View>

        <View style={styles.nameSection}>
          <Text numberOfLines={1} style={styles.username}>
            {profile?.username || 'Kasir Gepuk'}
          </Text>
        </View>

        <ScrollView
          bounces={false}
          contentContainerStyle={styles.menuItems}
          showsVerticalScrollIndicator={false}
          style={styles.menuScroll}
        >
          {MENU_ITEMS.map((item) => {
            const active = item.key === activeItem;

            return (
              <Pressable
                key={item.key}
                accessibilityLabel={item.label}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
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
  profileHeader: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  nameSection: {
    marginHorizontal: 18,
    marginTop: 6,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.34)',
  },
  avatar: {
    width: 52,
    height: 52,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: 26,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.65)',
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  storeName: {
    flex: 1,
    minWidth: 0,
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '700',
  },
  username: {
    color: 'rgba(255, 255, 255, 0.92)',
    fontSize: 16,
    fontWeight: '600',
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
});
