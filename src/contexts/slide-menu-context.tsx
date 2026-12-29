import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { StyleSheet, View } from 'react-native';
import { router, usePathname, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import SlideMenu from '@/components/slide-menu';
import { getAccountProfile, type AccountProfile } from '@/data/account-profile';

type MainRoute = '/home' | '/transaction-history' | '/sales-report' | '/account';
type ActiveMenuItem = 'cashier' | 'history' | 'reports' | 'account' | null;

type SlideMenuContextValue = {
  visible: boolean;
  setCashierActive: (active: boolean) => void;
  registerCashierSelection: (handler: () => void) => () => void;
  openMenu: () => void;
};

const SlideMenuContext = createContext<SlideMenuContextValue | null>(null);

function getActiveMenuItem(pathname: string, cashierActive: boolean): ActiveMenuItem {
  if (pathname === '/home') return cashierActive ? 'cashier' : null;
  if (pathname === '/transaction-history') return 'history';
  if (pathname === '/sales-report') return 'reports';
  if (pathname === '/account') return 'account';
  return null;
}

export function SlideMenuProvider({ children }: PropsWithChildren) {
  const database = useSQLiteContext();
  const pathname = usePathname();
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [visible, setVisible] = useState(false);
  const [cashierActive, setCashierActive] = useState(true);
  const cashierSelectionHandler = useRef<(() => void) | null>(null);
  const activeItem = getActiveMenuItem(pathname, cashierActive);

  // Profil dimuat ulang saat menu dibuka dan saat pindah layar, supaya nama
  // toko, nama pengguna, dan foto di slide menu selalu mengikuti hasil edit.
  useEffect(() => {
    let isActive = true;
    getAccountProfile(database)
      .then((loadedProfile) => {
        if (isActive) setProfile(loadedProfile);
      })
      .catch(() => {
        // Slide menu tetap memakai tampilan cadangan kalau profil gagal dimuat.
      });
    return () => {
      isActive = false;
    };
  }, [database, pathname, visible]);

  const openMenu = useCallback(() => setVisible(true), []);
  const closeMenu = useCallback(() => setVisible(false), []);

  const navigateTo = useCallback((route: MainRoute) => {
    setVisible(false);
    if (pathname !== route) router.navigate(route as Href);
  }, [pathname]);

  const registerCashierSelection = useCallback((handler: () => void) => {
    cashierSelectionHandler.current = handler;
    return () => {
      if (cashierSelectionHandler.current === handler) {
        cashierSelectionHandler.current = null;
      }
    };
  }, []);

  const selectCashier = useCallback(() => {
    cashierSelectionHandler.current?.();
    setCashierActive(true);
    navigateTo('/home');
  }, [navigateTo]);
  const selectHistory = useCallback(() => navigateTo('/transaction-history'), [navigateTo]);
  const selectReports = useCallback(() => navigateTo('/sales-report'), [navigateTo]);
  const selectAccount = useCallback(() => navigateTo('/account'), [navigateTo]);

  const contextValue = useMemo(
    () => ({ visible, setCashierActive, registerCashierSelection, openMenu }),
    [openMenu, registerCashierSelection, setCashierActive, visible],
  );

  return (
    <SlideMenuContext.Provider value={contextValue}>
      <View style={styles.root}>
        <View style={styles.content}>{children}</View>
        <SlideMenu
          activeItem={activeItem}
          profile={profile}
          onClose={closeMenu}
          onSelectAccount={selectAccount}
          onSelectCashier={selectCashier}
          onSelectHistory={selectHistory}
          onSelectReports={selectReports}
          visible={visible}
        />
      </View>
    </SlideMenuContext.Provider>
  );
}

export function useSlideMenu() {
  const context = useContext(SlideMenuContext);
  if (!context) {
    throw new Error('useSlideMenu harus digunakan di dalam SlideMenuProvider.');
  }
  return context;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
});
