import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useSQLiteContext } from 'expo-sqlite';
import ScreenContainer from '@/components/screen-container';
import { createReceiptPdf } from '@/data/receipt-pdf';
import { formatReceiptDate, formatRupiah } from '@/data/receipt-format';
import { getTransactionById, type SaleTransaction } from '@/data/transactions';

const BRAND_YELLOW = '#DEA70E';
const RECEIPT_BACKGROUND = '#FFCF3B';

function ReceiptMetaRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metaRow}>
      <Text selectable style={styles.metaLabel}>{label}</Text>
      <Text selectable style={styles.metaValue}>{value}</Text>
    </View>
  );
}

function ReceiptCard({ transaction }: { transaction: SaleTransaction }) {
  const paymentMethod = transaction.paymentMethod === 'cash' ? 'Tunai' : 'QRIS';

  return (
    <View style={styles.receiptCard}>
      <Text selectable style={styles.businessName}>AYAM GEPUK PORTAL</Text>
      <Text style={styles.receiptSubtitle}>Struk Pembayaran</Text>

      <View style={styles.dashedDivider} />
      <View style={styles.metadata}>
        <ReceiptMetaRow label="Tanggal" value={formatReceiptDate(transaction.createdAt)} />
        <ReceiptMetaRow label="No. transaksi" value={transaction.id} />
        <ReceiptMetaRow label="Metode" value={paymentMethod} />
      </View>
      <View style={styles.dashedDivider} />

      <View style={styles.itemList}>
        {transaction.items.map((item) => (
          <View key={item.productId} style={styles.item}>
            <Text selectable style={styles.productName}>{item.productName}</Text>
            <View style={styles.itemDetailRow}>
              <Text selectable style={styles.itemQuantityPrice}>
                {item.quantity} x {formatRupiah(item.unitPrice)}
              </Text>
              <Text selectable style={styles.itemSubtotal}>{formatRupiah(item.subtotal)}</Text>
            </View>
          </View>
        ))}
      </View>

      <View style={styles.dashedDivider} />
      <View style={styles.totalRow}>
        <Text selectable style={styles.totalLabel}>Total</Text>
        <Text selectable style={styles.totalValue}>{formatRupiah(transaction.total)}</Text>
      </View>
      {transaction.paymentMethod === 'cash' && transaction.cashReceived !== null ? (
        <ReceiptMetaRow label="Tunai" value={formatRupiah(transaction.cashReceived)} />
      ) : null}
      {transaction.paymentMethod === 'cash' && transaction.changeDue !== null ? (
        <ReceiptMetaRow label="Kembalian" value={formatRupiah(transaction.changeDue)} />
      ) : null}

      <View style={styles.dashedDivider} />
      <Text style={styles.thanks}>Terima kasih!</Text>
      <Text style={styles.farewell}>Selamat menikmati</Text>

      <View pointerEvents="none" style={styles.tearNotches}>
        {Array.from({ length: 24 }, (_, index) => (
          <View key={index} style={styles.tearNotch} />
        ))}
      </View>
    </View>
  );
}

export default function ReceiptScreen() {
  const database = useSQLiteContext();
  const { transactionId } = useLocalSearchParams<{ transactionId?: string }>();
  const [transaction, setTransaction] = useState<SaleTransaction | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    let isActive = true;
    setLoading(true);
    setLoadError(null);
    setTransaction(null);

    if (!transactionId) {
      setLoadError('ID transaksi tidak tersedia. Silakan kembali ke halaman sebelumnya.');
      setLoading(false);
      return () => {
        isActive = false;
      };
    }

    void getTransactionById(database, transactionId)
      .then((storedTransaction) => {
        if (!isActive) return;
        if (!storedTransaction || storedTransaction.status !== 'paid') {
          setLoadError('Transaksi tidak ditemukan atau belum berstatus lunas.');
          setLoading(false);
          return;
        }
        setTransaction(storedTransaction);
        setLoading(false);
      })
      .catch(() => {
        if (!isActive) return;
        setLoadError('Data transaksi tidak dapat dibaca dari database. Silakan coba kembali.');
        setLoading(false);
      });

    return () => {
      isActive = false;
    };
  }, [database, transactionId]);

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/home');
  };

  const shareReceipt = async () => {
    if (!transactionId || sharing) return;

    setSharing(true);
    try {
      const storedTransaction = await getTransactionById(database, transactionId);
      if (!storedTransaction || storedTransaction.status !== 'paid') {
        throw new Error('Transaksi tidak ditemukan atau belum berstatus lunas.');
      }

      const pdfUri = await createReceiptPdf(storedTransaction);
      if (!(await Sharing.isAvailableAsync())) {
        throw new Error('Fitur berbagi file tidak tersedia pada perangkat ini.');
      }

      await Sharing.shareAsync(pdfUri, {
        dialogTitle: 'Bagikan struk PDF',
        mimeType: 'application/pdf',
        UTI: 'com.adobe.pdf',
      });
    } catch (error) {
      Alert.alert(
        'Struk tidak dapat dibagikan',
        error instanceof Error ? error.message : 'Terjadi kesalahan saat membuat atau membagikan PDF.',
      );
    } finally {
      setSharing(false);
    }
  };

  return (
    <ScreenContainer backgroundColor={RECEIPT_BACKGROUND} style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.background}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Kembali ke Pembayaran Berhasil"
            onPress={goBack}
            hitSlop={10}
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          >
            <Text style={styles.backArrow}>‹</Text>
          </Pressable>
          <Text accessibilityRole="header" style={styles.headerTitle}>Struk</Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={[styles.scrollContent, !transaction && styles.stateContent]}
          showsVerticalScrollIndicator={false}
        >
          {loading ? (
            <View style={styles.stateCard}>
              <ActivityIndicator color={BRAND_YELLOW} />
              <Text style={styles.stateText}>Memuat data struk...</Text>
            </View>
          ) : transaction ? (
            <>
              <ReceiptCard transaction={transaction} />
              <Text style={styles.deliveryNote}>Struk dikirim sebagai PDF.</Text>
            </>
          ) : (
            <View style={styles.stateCard}>
              <Text style={styles.errorTitle}>Struk belum dapat ditampilkan</Text>
              <Text style={styles.stateText}>{loadError}</Text>
            </View>
          )}
        </ScrollView>

        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={process.env.EXPO_OS === 'web' ? 'Pembuatan PDF struk hanya tersedia di aplikasi Android atau iOS' : 'Bagikan struk dalam format PDF'}
            disabled={!transaction || sharing || process.env.EXPO_OS === 'web'}
            onPress={() => void shareReceipt()}
            style={({ pressed }) => [
              styles.shareButton,
              (pressed || sharing) && styles.pressed,
              (!transaction || process.env.EXPO_OS === 'web') && styles.disabledButton,
            ]}
          >
            <Text style={styles.shareIcon}>⇧</Text>
            <Text style={styles.shareLabel}>{sharing ? 'MENYIAPKAN PDF...' : 'BAGIKAN STRUK (PDF)'}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={goBack}
            style={({ pressed }) => [styles.returnButton, pressed && styles.pressed]}
          >
            <Text style={styles.returnLabel}>KEMBALI</Text>
          </Pressable>
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  background: {
    flex: 1,
    backgroundColor: RECEIPT_BACKGROUND,
    backgroundImage: 'linear-gradient(180deg, #FFCD3D 0%, #FFD45A 52%, #FFDA69 100%)',
  },
  header: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  backButton: {
    width: 40,
    height: 42,
    justifyContent: 'center',
  },
  backArrow: { color: '#2B260F', fontSize: 36, lineHeight: 40, fontWeight: '300' },
  headerTitle: {
    flex: 1,
    color: '#292407',
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  headerSpacer: { width: 40 },
  scrollArea: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    gap: 30,
    paddingHorizontal: 23,
    paddingTop: 16,
    paddingBottom: 22,
  },
  stateContent: { justifyContent: 'center' },
  receiptCard: {
    position: 'relative',
    width: '86%',
    maxWidth: 390,
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 26,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 7px 16px rgba(143, 104, 12, 0.16)',
  },
  businessName: {
    color: '#282828',
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
  },
  receiptSubtitle: {
    marginTop: 4,
    color: '#777777',
    fontSize: 11,
    textAlign: 'center',
  },
  dashedDivider: {
    width: '100%',
    height: 1,
    marginVertical: 10,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#BDBDBD',
  },
  metadata: { gap: 4 },
  metaRow: {
    minHeight: 15,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  metaLabel: { flex: 1, color: '#555555', fontSize: 10, lineHeight: 14 },
  metaValue: {
    flex: 1.2,
    color: '#555555',
    fontSize: 10,
    lineHeight: 14,
    textAlign: 'right',
  },
  itemList: { gap: 10 },
  item: { gap: 2 },
  productName: { color: '#292929', fontSize: 11, lineHeight: 15, fontWeight: '700' },
  itemDetailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  itemQuantityPrice: { flex: 1, color: '#555555', fontSize: 10, lineHeight: 14 },
  itemSubtotal: { color: '#555555', fontSize: 10, lineHeight: 14, textAlign: 'right' },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  totalLabel: { color: '#292929', fontSize: 14, fontWeight: '700' },
  totalValue: { color: '#292929', fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'] },
  thanks: { marginTop: 2, color: '#292929', fontSize: 12, fontWeight: '700', textAlign: 'center' },
  farewell: { marginTop: 3, color: '#777777', fontSize: 10, textAlign: 'center' },
  tearNotches: {
    position: 'absolute',
    right: 2,
    bottom: -5,
    left: 2,
    height: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  tearNotch: {
    width: 11,
    height: 11,
    backgroundColor: '#FFD45A',
    transform: [{ rotate: '45deg' }],
  },
  deliveryNote: { color: '#55420A', fontSize: 12, textAlign: 'center' },
  stateCard: {
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
    gap: 12,
    padding: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
  },
  stateText: { color: '#61521F', fontSize: 13, lineHeight: 19, textAlign: 'center' },
  errorTitle: { color: '#282828', fontSize: 15, fontWeight: '700', textAlign: 'center' },
  actions: { gap: 10, paddingHorizontal: 23, paddingTop: 8, paddingBottom: 10 },
  shareButton: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 8,
    backgroundColor: BRAND_YELLOW,
  },
  shareIcon: { color: '#FFFFFF', fontSize: 23, lineHeight: 25, fontWeight: '500' },
  shareLabel: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  returnButton: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
  },
  returnLabel: { color: BRAND_YELLOW, fontSize: 14, fontWeight: '700' },
  disabledButton: { opacity: 0.55 },
  pressed: { opacity: 0.72 },
});
