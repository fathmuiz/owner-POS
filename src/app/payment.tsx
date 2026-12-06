import { useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, Stack, useCanGoBack } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import ScreenContainer from '@/components/screen-container';
import { useCart } from '@/contexts/cart-context';
import {
  markTransactionCancelled,
  markTransactionPaid,
  saveTransaction,
  type PaymentMethod,
  type SaleTransaction,
} from '@/data/transactions';

const BRAND_RED = '#DA291C';
const BRAND_YELLOW = '#DEA70E';

type PaymentHeaderProps = {
  title: string;
  onBack: () => void;
};

function formatRupiah(amount: number) {
  return `Rp${amount.toLocaleString('id-ID')}`;
}

function createTransactionId() {
  return `gp-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function BackChevron() {
  return (
    <View style={styles.backChevron}>
      <View style={[styles.backChevronStroke, styles.backChevronTop]} />
      <View style={[styles.backChevronStroke, styles.backChevronBottom]} />
    </View>
  );
}

function WalletIcon() {
  return (
    <View accessibilityElementsHidden style={styles.walletIcon}>
      <View style={styles.walletNote}>
        <Text style={styles.walletNoteLabel}>Rp</Text>
      </View>
      <View style={styles.walletBody}>
        <View style={styles.walletPocket}>
          <View style={styles.walletButton} />
        </View>
      </View>
    </View>
  );
}

function PaymentHeader({ title, onBack }: PaymentHeaderProps) {
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityLabel="Kembali ke keranjang"
        accessibilityRole="button"
        onPress={onBack}
        style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
      >
        <BackChevron />
      </Pressable>
      <Text accessibilityRole="header" style={styles.headerTitle}>{title}</Text>
    </View>
  );
}

function KeyButton({
  label,
  onPress,
  accessibilityLabel,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.keyButton, pressed && styles.pressed, disabled && styles.keyDisabled]}
    >
      <Text style={styles.keyLabel}>{label}</Text>
    </Pressable>
  );
}


export default function PaymentScreen() {
  const database = useSQLiteContext();
  const { cart, cartProducts, total, clearCart } = useCart();
  const canGoBack = useCanGoBack();
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [amountInput, setAmountInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [pendingTransaction, setPendingTransaction] = useState<SaleTransaction | null>(null);
  const savingRef = useRef(false);

  const enteredAmount = amountInput.length > 0 ? Number(amountInput) : 0;
  const changeDue = enteredAmount - total;
  const canEnter = pendingTransaction !== null
    || (method === 'cash'
      ? amountInput.length > 0 && enteredAmount >= total && total > 0
      : amountInput.length > 0 && enteredAmount === total && total > 0);

  const returnToCart = () => {
    if (canGoBack) {
      router.back();
      return;
    }
    router.replace('/cart');
  };

  const handleBack = () => {
    if (!pendingTransaction) {
      returnToCart();
      return;
    }

    Alert.alert(
      'Pembayaran masih pending',
      'Batalkan transaksi QRIS yang menunggu sebelum kembali ke keranjang?',
      [
        { text: 'Tetap di halaman', style: 'cancel' },
        {
          text: 'Batalkan & kembali',
          style: 'destructive',
          onPress: () => { void cancelPendingTransaction(true); },
        },
      ],
    );
  };

  const selectMethod = (nextMethod: PaymentMethod) => {
    if (pendingTransaction || saving) return;
    setMethod(nextMethod);
    setAmountInput('');
  };

  const appendAmount = (value: string) => {
    if (saving || pendingTransaction) return;
    setAmountInput((current) => {
      if (current.length >= 12) return current;
      if (current === '' && value === '000') return '0';
      if (current === '0' && value !== '000') return value;
      return `${current}${value}`;
    });
  };

  const removeLastDigit = () => {
    if (saving || pendingTransaction) return;
    setAmountInput((current) => current.slice(0, -1));
  };

  const clearAmount = () => {
    if (saving || pendingTransaction) return;
    setAmountInput('');
  };

  const buildTransaction = (
    paymentMethod: PaymentMethod,
    status: SaleTransaction['status'],
    cashReceived: number | null,
    transactionChange: number | null,
  ): SaleTransaction => ({
    id: createTransactionId(),
    createdAt: new Date().toISOString(),
    items: cartProducts.map((product) => {
      const quantity = cart[product.id] ?? 0;
      return {
        productId: product.id,
        productName: product.name,
        quantity,
        unitPrice: product.price,
        subtotal: product.price * quantity,
      };
    }),
    total,
    paymentMethod,
    status,
    cashReceived,
    changeDue: transactionChange,
  });

  const completeCashPayment = async () => {
    if (savingRef.current) return;
    if (amountInput.length === 0) {
      Alert.alert('Nominal belum diisi', 'Masukkan uang yang diterima menggunakan keypad.');
      return;
    }
    if (enteredAmount < total) {
      Alert.alert('Uang belum cukup', 'Nominal uang yang diterima tidak boleh kurang dari total tagihan.');
      return;
    }
    if (cartProducts.length === 0 || total <= 0) {
      Alert.alert('Keranjang kosong', 'Tambahkan produk sebelum membuat transaksi.');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    const transaction = buildTransaction('cash', 'paid', enteredAmount, changeDue);
    try {
      await saveTransaction(database, transaction);
      clearCart();
      router.replace({
        pathname: '/payment-success',
        params: { transactionId: transaction.id },
      });
    } catch (error) {
      Alert.alert(
        'Transaksi belum tersimpan',
        error instanceof Error ? error.message : 'Terjadi kesalahan saat menyimpan transaksi.',
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const startQrisPayment = async () => {
    if (savingRef.current) return;
    if (amountInput.length === 0 || enteredAmount !== total) {
      Alert.alert('Nominal tidak sesuai', 'Masukkan nominal yang sama dengan total tagihan.');
      return;
    }
    if (cartProducts.length === 0 || total <= 0) {
      Alert.alert('Keranjang kosong', 'Tambahkan produk sebelum membuat transaksi.');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    const transaction = buildTransaction('qris', 'pending', null, null);
    try {
      await saveTransaction(database, transaction);
      setPendingTransaction(transaction);
    } catch (error) {
      Alert.alert(
        'Transaksi belum tersimpan',
        error instanceof Error ? error.message : 'Terjadi kesalahan saat menyimpan transaksi.',
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const completeQrisPayment = async () => {
    if (savingRef.current || !pendingTransaction) return;

    savingRef.current = true;
    setSaving(true);
    try {
      const paidAt = new Date().toISOString();
      await markTransactionPaid(database, pendingTransaction.id, paidAt);
      clearCart();
      setPendingTransaction(null);
      router.replace({
        pathname: '/payment-success',
        params: { transactionId: pendingTransaction.id },
      });
    } catch (error) {
      Alert.alert(
        'Konfirmasi belum tersimpan',
        error instanceof Error ? error.message : 'Terjadi kesalahan saat mengonfirmasi pembayaran.',
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const confirmQrisPayment = () => {
    if (!pendingTransaction || savingRef.current) return;
    Alert.alert(
      'Verifikasi pembayaran QRIS',
      'Pastikan pembayaran sebesar total tagihan benar-benar terlihat pada notifikasi atau riwayat aplikasi merchant sebelum mengonfirmasi.',
      [
        { text: 'Belum terverifikasi', style: 'cancel' },
        {
          text: 'Sudah diterima',
          onPress: () => { void completeQrisPayment(); },
        },
      ],
    );
  };

  const cancelPendingTransaction = async (goBackAfterCancel = false) => {
    if (savingRef.current || !pendingTransaction) return;

    savingRef.current = true;
    setSaving(true);
    try {
      await markTransactionCancelled(database, pendingTransaction.id);
      setPendingTransaction(null);
      setAmountInput('');
      if (goBackAfterCancel) returnToCart();
    } catch (error) {
      Alert.alert(
        'Pembatalan belum tersimpan',
        error instanceof Error ? error.message : 'Terjadi kesalahan saat membatalkan transaksi.',
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const askToCancelQris = () => {
    if (!pendingTransaction || savingRef.current) return;
    Alert.alert(
      'Batalkan pembayaran QRIS?',
      'Transaksi akan disimpan dengan status cancelled dan keranjang tetap tersedia.',
      [
        { text: 'Lanjut menunggu', style: 'cancel' },
        {
          text: 'Batalkan pembayaran',
          style: 'destructive',
          onPress: () => { void cancelPendingTransaction(); },
        },
      ],
    );
  };

  const handleEnter = () => {
    if (saving) return;
    if (method === 'cash') {
      void completeCashPayment();
      return;
    }
    if (pendingTransaction) {
      confirmQrisPayment();
      return;
    }
    void startQrisPayment();
  };


  return (
    <ScreenContainer backgroundColor="#F5F6F8" style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <PaymentHeader title="Metode Pembayaran" onBack={handleBack} />

      <View style={styles.totalRow}>
        <Text style={styles.totalCaption}>Total Tagihan:</Text>
        <Text selectable style={styles.totalAmount}>{formatRupiah(total)}</Text>
      </View>

      <View style={styles.methodTabs}>
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: method === 'cash', disabled: pendingTransaction !== null }}
          disabled={pendingTransaction !== null}
          onPress={() => selectMethod('cash')}
          style={({ pressed }) => [styles.methodTab, pressed && styles.pressed]}
        >
          <Text style={[styles.methodLabel, method === 'cash' ? styles.methodSelected : styles.methodUnselected]}>Tunai</Text>
          {method === 'cash' && <View style={styles.methodUnderline} />}
        </Pressable>
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: method === 'qris', disabled: pendingTransaction !== null }}
          disabled={pendingTransaction !== null}
          onPress={() => selectMethod('qris')}
          style={({ pressed }) => [styles.methodTab, pressed && styles.pressed]}
        >
          <Text style={[styles.methodLabel, method === 'qris' ? styles.methodSelected : styles.methodUnselected]}>Non Tunai</Text>
          {method === 'qris' && <View style={styles.methodUnderline} />}
        </Pressable>
      </View>

      <View style={styles.paymentContent}>
        <View style={styles.customerLabel}>
          <WalletIcon />
          <Text style={styles.customerLabelText}>Uang Pelanggan</Text>
        </View>

        <View style={styles.amountPanel}>
          <Text selectable style={styles.amountValue}>
            {amountInput.length > 0 ? formatRupiah(enteredAmount) : ''}
          </Text>
          {amountInput.length === 0 && (
            <Text style={styles.amountPlaceholder}>
              {method === 'cash' ? 'Masukkan nominal' : 'Masukkan nominal di aplikasi merchant'}
            </Text>
          )}
          {method === 'cash' ? (
            amountInput.length > 0 && (
              <Text style={[styles.amountFeedback, changeDue >= 0 ? styles.changeText : styles.shortText]}>
                {changeDue >= 0
                  ? `Kembalian ${formatRupiah(changeDue)}`
                  : `Kurang ${formatRupiah(Math.abs(changeDue))}`}
              </Text>
            )
          ) : pendingTransaction ? (
            <Text style={styles.pendingText}>PENDING · Cek notifikasi atau riwayat aplikasi merchant.</Text>
          ) : amountInput.length > 0 ? (
            <Text style={[styles.amountFeedback, enteredAmount === total ? styles.matchText : styles.shortText]}>
              {enteredAmount === total
                ? 'Nominal sesuai total; pembayaran belum diverifikasi.'
                : 'Nominal harus sama dengan total tagihan.'}
            </Text>
          ) : null}
        </View>

        {method === 'qris' && (
          <View style={styles.qrisPanel}>
            <Text accessibilityLabel="QRIS" style={styles.qrisWordmark}>QRIS</Text>
            <View style={styles.qrisInstructions}>
              <Text style={styles.qrisInstructionTitle}>
                {pendingTransaction ? 'Pembayaran masih pending' : 'Gunakan QRIS fisik UMKM'}
              </Text>
              <Text numberOfLines={2} style={styles.qrisInstructionText}>
                {pendingTransaction
                  ? 'Pastikan dana diterima di aplikasi merchant sebelum konfirmasi.'
                  : 'Minta pelanggan scan QRIS fisik, lalu cocokkan pembayaran di aplikasi merchant.'}
              </Text>
            </View>
            {pendingTransaction && (
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={askToCancelQris}
                style={({ pressed }) => [styles.cancelQrisButton, pressed && styles.pressed]}
              >
                <Text style={styles.cancelQrisLabel}>Batalkan</Text>
              </Pressable>
            )}
          </View>
        )}

        <View style={styles.keypad}>
          <View style={styles.numberKeys}>
            {[
              ['1', '2', '3'],
              ['4', '5', '6'],
              ['7', '8', '9'],
              ['C', '0', '000'],
            ].map((row, rowIndex) => (
              <View key={`row-${rowIndex}`} style={styles.keyRow}>
                {row.map((key) => (
                  <KeyButton
                    key={key}
                    label={key}
                    disabled={saving || pendingTransaction !== null}
                    onPress={() => {
                      if (key === 'C') clearAmount();
                      else appendAmount(key);
                    }}
                    accessibilityLabel={key === 'C' ? 'Hapus nominal' : `Angka ${key}`}
                  />
                ))}
              </View>
            ))}
          </View>

          <View style={styles.actionKeys}>
            <Pressable
              accessibilityLabel="Hapus satu angka"
              accessibilityRole="button"
              accessibilityState={{ disabled: saving || pendingTransaction !== null }}
              disabled={saving || pendingTransaction !== null}
              onPress={removeLastDigit}
              style={({ pressed }) => [styles.actionKey, pressed && styles.pressed, styles.deleteKey, (saving || pendingTransaction !== null) && styles.keyDisabled]}
            >
              <Text style={styles.deleteIcon}>⌫</Text>
            </Pressable>
            <Pressable
              accessibilityLabel={method === 'qris' && pendingTransaction ? 'Konfirmasi pembayaran QRIS' : 'Enter pembayaran'}
              accessibilityRole="button"
              accessibilityState={{ disabled: saving || !canEnter, busy: saving }}
              disabled={saving || !canEnter}
              onPress={handleEnter}
              style={({ pressed }) => [
                styles.actionKey,
                styles.enterKey,
                pressed && styles.pressed,
                (saving || !canEnter) && styles.enterDisabled,
              ]}
            >
              <Text style={styles.enterLabel}>{saving ? '...' : 'ENTER'}</Text>
            </Pressable>
          </View>
        </View>
      </View>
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
    borderBottomColor: '#8D8D8D',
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
  totalRow: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 26,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#8D8D8D',
    backgroundColor: '#FFFFFF',
  },
  totalCaption: { color: '#111111', fontSize: 16 },
  totalAmount: { color: '#000000', fontSize: 21, fontWeight: '700', fontVariant: ['tabular-nums'] },
  methodTabs: {
    height: 56,
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
  },
  methodTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  methodLabel: { fontSize: 20, fontWeight: '700' },
  methodSelected: { color: '#000000' },
  methodUnselected: { color: '#CBCBCB' },
  methodUnderline: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    left: 0,
    height: 2,
    backgroundColor: '#000000',
  },
  paymentContent: {
    flex: 1,
    minHeight: 0,
    gap: 5,
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 0,
  },
  customerLabel: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
  },
  walletIcon: { width: 24, height: 25, justifyContent: 'center' },
  walletNote: {
    position: 'absolute',
    top: 1,
    left: 0,
    width: 16,
    height: 13,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#000000',
    backgroundColor: '#FFFFFF',
  },
  walletNoteLabel: { color: '#000000', fontSize: 7, fontWeight: '700' },
  walletBody: {
    position: 'absolute',
    right: 0,
    bottom: 2,
    width: 20,
    height: 16,
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#000000',
    borderRadius: 2,
    backgroundColor: '#FFFFFF',
  },
  walletPocket: {
    position: 'absolute',
    right: -1,
    top: 4,
    width: 9,
    height: 8,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#000000',
    borderRadius: 2,
    backgroundColor: '#FFFFFF',
  },
  walletButton: { alignSelf: 'center', width: 2, height: 2, borderRadius: 1, backgroundColor: '#000000' },
  customerLabelText: { color: '#111111', fontSize: 16, fontWeight: '700' },
  amountPanel: {
    flex: 1,
    minHeight: 100,
    justifyContent: 'space-between',
    paddingHorizontal: 9,
    paddingTop: 10,
    paddingBottom: 12,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
  },
  amountValue: { color: '#000000', fontSize: 24, fontWeight: '700', fontVariant: ['tabular-nums'] },
  amountPlaceholder: { color: '#A2A2A2', fontSize: 14 },
  amountFeedback: { fontSize: 14, fontWeight: '600' },
  changeText: { color: '#333333' },
  shortText: { color: BRAND_RED },
  matchText: { color: '#333333' },
  pendingText: { color: BRAND_RED, fontSize: 14, fontWeight: '700' },
  qrisPanel: {
    height: 66,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 10,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
  },
  qrisWordmark: { color: '#000000', fontSize: 25, fontWeight: '900', letterSpacing: -1.2 },
  qrisInstructions: { flex: 1, minWidth: 0, gap: 2 },
  qrisInstructionTitle: { color: '#111111', fontSize: 12, fontWeight: '700' },
  qrisInstructionText: { color: '#555555', fontSize: 10, lineHeight: 13 },
  cancelQrisButton: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 7,
    borderRadius: 4,
    backgroundColor: '#F5F5F5',
  },
  cancelQrisLabel: { color: BRAND_RED, fontSize: 11, fontWeight: '700' },
  keypad: {
    height: 238,
    flexDirection: 'row',
    gap: 5,
  },
  numberKeys: { flex: 3, gap: 5 },
  keyRow: { flex: 1, flexDirection: 'row', gap: 5 },
  keyButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
  },
  keyLabel: { color: '#111111', fontSize: 26, fontWeight: '400' },
  keyDisabled: { opacity: 0.55 },
  actionKeys: { flex: 1, gap: 5 },
  actionKey: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
  },
  deleteKey: { flex: 2 },
  deleteIcon: { color: '#B8191F', fontSize: 34, lineHeight: 42 },
  enterKey: { flex: 2, backgroundColor: BRAND_RED },
  enterDisabled: { opacity: 0.55 },
  enterLabel: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },

  pressed: { opacity: 0.72 },
});
