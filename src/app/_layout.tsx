import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { CartProvider } from '@/contexts/cart-context';
import { initializeDatabase } from '@/data/database';
import { SlideMenuProvider } from '@/contexts/slide-menu-context';
import { SQLiteProvider } from 'expo-sqlite';

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName="gepukpos.db" onInit={initializeDatabase}>
      <CartProvider>
        <SlideMenuProvider>
          <>
            <StatusBar style="dark" />
            <Stack
              screenOptions={{
                animation: 'slide_from_right',
                animationDuration: 200,
              }}
            >
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="home" options={{ headerShown: false }} />
              <Stack.Screen name="add-product" options={{ headerShown: false }} />
              <Stack.Screen name="edit-product" options={{ headerShown: false }} />
              <Stack.Screen name="transaction-history" options={{ headerShown: false }} />
              <Stack.Screen name="sales-report" options={{ headerShown: false }} />
              <Stack.Screen name="account" options={{ headerShown: false }} />
              <Stack.Screen name="edit-account" options={{ headerShown: false }} />
              <Stack.Screen name="cart" options={{ headerShown: false }} />
              <Stack.Screen name="payment" options={{ headerShown: false }} />
              <Stack.Screen
                name="payment-success"
                options={{ headerShown: false, animation: 'fade', animationDuration: 180 }}
              />
              <Stack.Screen name="index" options={{ title: 'Home' }} />
              <Stack.Screen name="about" options={{ title: 'About' }} />
            </Stack>
          </>
        </SlideMenuProvider>
      </CartProvider>
    </SQLiteProvider>
  );
}
