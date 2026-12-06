import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import ScreenContainer from '@/components/screen-container';
import PaymentSuccessIllustration from '@/components/payment-success-illustration';
import { getTransactionById, type SaleTransaction } from '@/data/transactions';

const BRAND_YELLOW = '#DEA70E';

export default function PaymentSuccessScreen() {
  const database = useSQLiteContext();
  const { transactionId } = useLocalSearchParams<{ transactionId?: string }>();
  const [transaction, setTransaction] = useState<SaleTransaction | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let isActive = true;

    if (!transactionId) {
      router.replace('/home');
      return () => {
        isActive = false;
      };
    }

    void getTransactionById(database, transactionId)
      .then((storedTransaction) => {
        if (!isActive) return;
        if (!storedTransaction || storedTransaction.status !== 'paid') {
          router.replace('/home');
          return;
        }
        setTransaction(storedTransaction);
        setLoading(false);
      })
      .catch(() => {
        if (!isActive) return;
        setLoadError(true);
        setLoading(false);
      });

    return () => {
      isActive = false;
    };
  }, [database, transactionId]);


  if (loading || !transaction) {
    return (
      <ScreenContainer backgroundColor="#FFCF3B" style={styles.screen}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.background}>
          <View style={styles.loadingState}>
            {loading ? (
              <>
                <ActivityIndicator color={BRAND_YELLOW} />
                <Text style={styles.loadingText}>Memverifikasi transaksi...</Text>
              </>
            ) : (
              <>
                <Text style={styles.errorTitle}>Transaksi belum dapat diverifikasi</Text>
                <Text style={styles.loadingText}>
                  {loadError ? 'Periksa koneksi database, lalu kembali ke kasir.' : 'Transaksi ini belum berstatus paid.'}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.navigate('/home')}
                  style={styles.errorButton}
                >
                  <Text style={styles.errorButtonLabel}>KEMBALI KE KASIR</Text>
                </Pressable>
              </>
            )}
          </View>
        </View>
      </ScreenContainer>
    );
  }

  const secondDetail = transaction.paymentMethod === 'cash'
    ? `Perubahan Uang: Rp${(transaction.changeDue ?? 0).toLocaleString('id-ID')}`
    : `Total Pembayaran: Rp${transaction.total.toLocaleString('id-ID')}`;

  return (
    <ScreenContainer backgroundColor="#FFCF3B" style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.background}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.cardStack}>
            <View accessibilityElementsHidden style={styles.backPlateLower} />
            <View accessibilityElementsHidden style={styles.backPlateUpper} />
            <View style={styles.successCard}>
              <PaymentSuccessIllustration />
              <Text accessibilityRole="header" style={styles.successTitle}>
                Transaksi Berhasil!
              </Text>
              <View style={styles.transactionDetails}>
                <Text selectable numberOfLines={1} adjustsFontSizeToFit style={styles.detailText}>
                  Metode Pembayaran: {transaction.paymentMethod === 'cash' ? 'Tunai' : 'QRIS'}
                </Text>
                <View style={styles.detailDivider} />
                <Text selectable numberOfLines={1} adjustsFontSizeToFit style={styles.detailText}>
                  {secondDetail}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  router.push({
                    pathname: '/receipt',
                    params: { transactionId: transaction.id },
                  });
                }}
                style={({ pressed }) => [styles.sendReceiptButton, pressed && styles.pressed]}
              >
                <Text style={styles.sendReceiptLabel}>KIRIM STRUK</Text>
              </Pressable>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.navigate('/home')}
            style={({ pressed }) => [styles.nextOrderButton, pressed && styles.pressed]}
          >
            <Text style={styles.nextOrderLabel}>PESANAN BERIKUTNYA</Text>
          </Pressable>
        </ScrollView>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  background: {
    flex: 1,
    backgroundColor: '#FFCF3B',
    backgroundImage: 'linear-gradient(180deg, #FFCD3D 0%, #FFD45A 52%, #FFDA69 100%)',
  },
  content: {
    flexGrow: 1,
    justifyContent: 'space-between',
    gap: 56,
    paddingHorizontal: 23,
    paddingTop: 52,
    paddingBottom: 10,
  },
  cardStack: { position: 'relative' },
  backPlateLower: {
    position: 'absolute',
    left: '21%',
    right: '8%',
    bottom: -35,
    height: 48,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
    backgroundColor: '#FFBE24',
  },
  backPlateUpper: {
    position: 'absolute',
    left: '13%',
    right: '4%',
    bottom: -16,
    height: 44,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
    backgroundColor: '#FFCA31',
  },
  successCard: {
    minHeight: 440,
    alignItems: 'center',
    paddingTop: 30,
    paddingBottom: 44,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 12px 28px rgba(174, 124, 13, 0.12)',
  },
  successTitle: {
    marginTop: 10,
    color: BRAND_YELLOW,
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
  },
  transactionDetails: {
    width: '70%',
    minHeight: 72,
    justifyContent: 'center',
    gap: 9,
    marginTop: 38,
    paddingHorizontal: 12,
    borderRadius: 5,
    backgroundColor: BRAND_YELLOW,
  },
  detailText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  detailDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255, 255, 255, 0.75)',
  },
  sendReceiptButton: {
    width: '70%',
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 21,
    borderRadius: 5,
    backgroundColor: '#F7FAE9',
  },
  sendReceiptLabel: { color: '#FFC629', fontSize: 12, fontWeight: '700' },
  nextOrderButton: {
    minHeight: 55,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
  },
  nextOrderLabel: { color: BRAND_YELLOW, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  loadingState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingHorizontal: 28,
  },
  loadingText: { color: '#664D08', fontSize: 14, textAlign: 'center' },
  errorTitle: { color: BRAND_YELLOW, fontSize: 18, fontWeight: '700', textAlign: 'center' },
  errorButton: {
    minHeight: 48,
    justifyContent: 'center',
    marginTop: 10,
    paddingHorizontal: 24,
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
  },
  errorButtonLabel: { color: BRAND_YELLOW, fontSize: 14, fontWeight: '700' },
  pressed: { opacity: 0.72 },
});
