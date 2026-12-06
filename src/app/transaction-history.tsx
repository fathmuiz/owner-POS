import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, Stack, useCanGoBack, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SymbolView } from 'expo-symbols';
import ScreenContainer from '@/components/screen-container';
import TransactionHistoryDateTimePicker from '../components/transaction-history-date-time-picker';
import {
  getTransactionHistory,
  getTransactionHistoryFilterError,
  type TransactionHistoryEntry,
  type TransactionHistoryFilter,
} from '@/data/transactions';

const BRAND_RED = '#DA291C';
const BRAND_YELLOW = '#DEA70E';
const PAGE_BACKGROUND = '#F5F6F8';

const EMPTY_FILTER: TransactionHistoryFilter = {
  startDate: '',
  endDate: '',
  startTime: '',
  endTime: '',
};

type FilterFieldKey = keyof TransactionHistoryFilter;
type HistorySection = {
  dateKey: string;
  dateLabel: string;
  paidTotal: number;
  data: TransactionHistoryEntry[];
};

function formatRupiah(amount: number) {
  return `Rp${amount.toLocaleString('id-ID')}`;
}

function dateKeyFromDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseDateKey(dateKey: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(12, 0, 0, 0);

  if (
    date.getFullYear() !== year
    || date.getMonth() !== month - 1
    || date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

function formatDateLabel(dateKey: string) {
  const date = parseDateKey(dateKey);
  if (!date) return dateKey;

  const label = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
  return label.charAt(0).toLocaleUpperCase('id-ID') + label.slice(1);
}

function formatDayLabel(date: Date) {
  const label = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(date);
  return label.charAt(0).toLocaleUpperCase('id-ID') + label.slice(1);
}

function formatTimeKey(date: Date) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function formatTransactionTime(createdAt: string) {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return 'Waktu tidak valid';
  return date
    .toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
    .replace(':', '.');
}

function shiftDateKey(dateKey: string, dayOffset: number) {
  const date = parseDateKey(dateKey);
  if (!date) return dateKey;
  date.setDate(date.getDate() + dayOffset);
  return dateKeyFromDate(date);
}

function getDateTimeFieldLabel(value: string, mode: 'date' | 'time') {
  if (!value) return mode === 'date' ? 'Pilih tanggal' : 'Pilih waktu';
  if (mode === 'date') return formatDateLabel(value);

  const [hour, minute] = value.split(':').map(Number);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return value;
  return new Date(2000, 0, 1, hour, minute)
    .toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
    .replace(':', '.');
}

function getFilterSummary(filter: TransactionHistoryFilter) {
  const dates = [
    filter.startDate ? `Mulai ${formatDateLabel(filter.startDate)}` : '',
    filter.endDate ? `s.d. ${formatDateLabel(filter.endDate)}` : '',
  ].filter(Boolean);
  const times = [
    filter.startTime ? `Mulai ${getDateTimeFieldLabel(filter.startTime, 'time')}` : '',
    filter.endTime ? `s.d. ${getDateTimeFieldLabel(filter.endTime, 'time')}` : '',
  ].filter(Boolean);
  return [...(dates.length ? [dates.join(' ')] : []), ...(times.length ? [times.join(' ')] : [])].join(' · ');
}

function groupTransactions(entries: TransactionHistoryEntry[]): HistorySection[] {
  const sections = new Map<string, HistorySection>();

  for (const entry of entries) {
    const date = new Date(entry.createdAt);
    const validDate = !Number.isNaN(date.getTime());
    const dateKey = validDate ? dateKeyFromDate(date) : `invalid-${entry.createdAt}`;
    let section = sections.get(dateKey);

    if (!section) {
      section = {
        dateKey,
        dateLabel: validDate ? formatDayLabel(date) : 'Tanggal tidak valid',
        paidTotal: 0,
        data: [],
      };
      sections.set(dateKey, section);
    }

    section.data.push(entry);
    if (entry.status === 'paid') section.paidTotal += entry.total;
  }

  return Array.from(sections.values());
}

function getPaymentMethodLabel(method: TransactionHistoryEntry['paymentMethod']) {
  return method === 'cash' ? 'Tunai' : 'QRIS';
}

function getStatusLabel(status: TransactionHistoryEntry['status']) {
  if (status === 'paid') return 'BERHASIL';
  if (status === 'pending') return 'MENUNGGU KONFIRMASI';
  return 'DIBATALKAN';
}

function StatusBadge({ status }: { status: TransactionHistoryEntry['status'] }) {
  const statusStyle = status === 'paid'
    ? styles.statusPaid
    : status === 'pending'
      ? styles.statusPending
      : styles.statusCancelled;
  const labelStyle = status === 'paid'
    ? styles.statusPaidLabel
    : status === 'pending'
      ? styles.statusPendingLabel
      : styles.statusCancelledLabel;

  return (
    <View style={[styles.statusBadge, statusStyle]}>
      <Text style={[styles.statusLabel, labelStyle]}>{getStatusLabel(status)}</Text>
    </View>
  );
}

function FilterField({
  label,
  mode,
  value,
  displayValue,
  placeholder,
  onPress,
  onChangeText,
}: {
  label: string;
  mode: 'date' | 'time';
  value: string;
  displayValue: string;
  placeholder: string;
  onPress: () => void;
  onChangeText: (value: string) => void;
}) {
  const isWeb = process.env.EXPO_OS === 'web';
  const iconName = mode === 'date'
    ? { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' } as const
    : { ios: 'clock', android: 'schedule', web: 'schedule' } as const;

  return (
    <View style={styles.filterField}>
      <Text style={styles.filterFieldLabel}>{label}</Text>
      <View style={styles.filterFieldControl}>
        <SymbolView name={iconName} size={18} tintColor="#777777" />
        {isWeb ? (
          <TextInput
            accessibilityLabel={label}
            autoCapitalize="none"
            keyboardType={mode === 'time' ? 'numbers-and-punctuation' : 'default'}
            maxLength={mode === 'time' ? 5 : 10}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor="#999999"
            style={styles.filterFieldInput}
            value={value}
          />
        ) : (
          <Pressable
            accessibilityLabel={`${label}, ${displayValue}`}
            accessibilityRole="button"
            onPress={onPress}
            style={styles.filterFieldValueButton}
          >
            <Text numberOfLines={1} style={[styles.filterFieldValue, !value && styles.filterFieldPlaceholder]}>
              {displayValue}
            </Text>
          </Pressable>
        )}
        {value ? (
          <Pressable
            accessibilityLabel={`Hapus ${label.toLocaleLowerCase('id-ID')}`}
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => onChangeText('')}
            style={styles.clearFieldButton}
          >
            <Text style={styles.clearFieldLabel}>×</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function TransactionCard({ entry }: { entry: TransactionHistoryEntry }) {
  const openReceipt = () => {
    router.push({ pathname: '/receipt', params: { transactionId: entry.id } });
  };

  return (
    <View style={styles.transactionCard}>
      <View style={styles.transactionCopy}>
        <Text selectable style={styles.transactionAmount}>{formatRupiah(entry.total)}</Text>
        <Text selectable numberOfLines={1} style={styles.transactionMeta}>
          {formatTransactionTime(entry.createdAt)} · {getPaymentMethodLabel(entry.paymentMethod)} · {entry.itemCount} item
        </Text>
        <View style={styles.transactionFooter}>
          <Text accessibilityLabel={`ID transaksi ${entry.id}`} numberOfLines={1} selectable style={styles.transactionId}>
            ID {entry.id}
          </Text>
          <StatusBadge status={entry.status} />
        </View>
      </View>
      {entry.status === 'paid' ? (
        <Pressable
          accessibilityLabel={`Lihat struk transaksi ${entry.id}`}
          accessibilityRole="button"
          onPress={openReceipt}
          style={({ pressed }) => [styles.receiptButton, pressed && styles.pressed]}
        >
          <Text style={styles.receiptButtonLabel}>STRUK</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function EmptyState({
  loading,
  error,
  hasFilter,
  onRetry,
  onReset,
}: {
  loading: boolean;
  error: string | null;
  hasFilter: boolean;
  onRetry: () => void;
  onReset: () => void;
}) {
  if (loading) {
    return (
      <View style={styles.stateContainer}>
        <ActivityIndicator color={BRAND_YELLOW} size="large" />
        <Text style={styles.stateMessage}>Memuat riwayat transaksi...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.stateContainer}>
        <Text style={styles.stateTitle}>Riwayat belum dapat dimuat</Text>
        <Text selectable style={styles.stateMessage}>{error}</Text>
        <Pressable accessibilityRole="button" onPress={onRetry} style={styles.stateButton}>
          <Text style={styles.stateButtonLabel}>Coba Lagi</Text>
        </Pressable>
      </View>
    );
  }

  if (!hasFilter) {
    return (
      <View style={styles.stateContainer}>
        <Text style={styles.stateTitle}>Belum ada transaksi.</Text>
        <Text style={styles.stateMessage}>Transaksi yang tersimpan akan muncul di sini.</Text>
      </View>
    );
  }

  return (
    <View style={styles.stateContainer}>
      <Text style={styles.stateTitle}>Tidak ada transaksi pada tanggal dan waktu yang dipilih.</Text>
      <Text style={styles.stateMessage}>Ubah rentang filter atau tampilkan semua transaksi.</Text>
      <Pressable accessibilityRole="button" onPress={onReset} style={styles.stateButton}>
        <Text style={styles.stateButtonLabel}>Reset Filter</Text>
      </Pressable>
    </View>
  );
}

export default function TransactionHistoryScreen() {
  const database = useSQLiteContext();
  const canGoBack = useCanGoBack();
  const [transactions, setTransactions] = useState<TransactionHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filterExpanded, setFilterExpanded] = useState(false);
  const [draftFilter, setDraftFilter] = useState<TransactionHistoryFilter>({ ...EMPTY_FILTER });
  const [appliedFilter, setAppliedFilter] = useState<TransactionHistoryFilter>({ ...EMPTY_FILTER });
  const [validationError, setValidationError] = useState<string | null>(null);
  const [pickerField, setPickerField] = useState<FilterFieldKey | null>(null);
  const [pickerValue, setPickerValue] = useState(new Date());
  const historyRequestId = useRef(0);

  const loadHistory = useCallback(async (filter: TransactionHistoryFilter) => {
    const requestId = ++historyRequestId.current;
    setLoading(true);
    setLoadError(null);
    setTransactions([]);

    try {
      const result = await getTransactionHistory(database, filter);
      if (historyRequestId.current === requestId) setTransactions(result);
    } catch {
      if (historyRequestId.current === requestId) {
        setLoadError('Periksa database, lalu coba muat ulang riwayat transaksi.');
      }
    } finally {
      if (historyRequestId.current === requestId) setLoading(false);
    }
  }, [database]);

  useFocusEffect(
    useCallback(() => {
      void loadHistory(appliedFilter);
      return () => {
        historyRequestId.current += 1;
      };
    }, [appliedFilter, loadHistory]),
  );

  const sections = useMemo(() => groupTransactions(transactions), [transactions]);
  const hasAppliedFilter = Boolean(
    appliedFilter.startDate || appliedFilter.endDate || appliedFilter.startTime || appliedFilter.endTime,
  );
  const isWeb = process.env.EXPO_OS === 'web';

  const goBack = () => {
    if (canGoBack) {
      router.back();
      return;
    }
    router.replace('/home');
  };

  const changeDraftField = (field: FilterFieldKey, value: string) => {
    setDraftFilter((current) => ({ ...current, [field]: value }));
    setValidationError(null);
  };

  const openPicker = (field: FilterFieldKey) => {
    const value = draftFilter[field];
    let nextDate = new Date();

    if (field.endsWith('Date')) {
      nextDate = parseDateKey(value) ?? nextDate;
    } else if (/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) {
      const [hour, minute] = value.split(':').map(Number);
      nextDate.setHours(hour, minute, 0, 0);
    }

    setPickerValue(nextDate);
    setPickerField(field);
  };

  const confirmPicker = (selectedDate: Date) => {
    if (!pickerField) return;
    const selectedValue = pickerField.endsWith('Date')
      ? dateKeyFromDate(selectedDate)
      : formatTimeKey(selectedDate);
    changeDraftField(pickerField, selectedValue);
    setPickerField(null);
  };

  const applyFilter = (nextFilter = draftFilter) => {
    const error = getTransactionHistoryFilterError(nextFilter);
    if (error) {
      setValidationError(error);
      return;
    }

    setValidationError(null);
    setAppliedFilter({ ...nextFilter });
    setFilterExpanded(false);
  };

  const resetFilter = () => {
    setDraftFilter({ ...EMPTY_FILTER });
    setAppliedFilter({ ...EMPTY_FILTER });
    setValidationError(null);
    setPickerField(null);
  };

  const applyQuickDateRange = (preset: 'today' | 'yesterday' | 'lastSevenDays' | 'all') => {
    if (preset === 'all') {
      const nextFilter = { ...EMPTY_FILTER };
      setDraftFilter(nextFilter);
      applyFilter(nextFilter);
      return;
    }

    const today = dateKeyFromDate(new Date());
    const endDate = preset === 'yesterday' ? shiftDateKey(today, -1) : today;
    const startDate = preset === 'lastSevenDays'
      ? shiftDateKey(today, -6)
      : endDate;
    const nextFilter = { ...draftFilter, startDate, endDate };
    setDraftFilter(nextFilter);
    applyFilter(nextFilter);
  };

  const hasDraftFilter = Boolean(
    draftFilter.startDate || draftFilter.endDate || draftFilter.startTime || draftFilter.endTime,
  );
  const appliedSummary = hasAppliedFilter ? getFilterSummary(appliedFilter) : '';
  const emptyState = (
    <EmptyState
      error={loadError}
      hasFilter={hasAppliedFilter}
      loading={loading}
      onReset={resetFilter}
      onRetry={() => { void loadHistory(appliedFilter); }}
    />
  );

  return (
    <ScreenContainer backgroundColor={PAGE_BACKGROUND} style={styles.screen}>
      <Stack.Screen options={{ headerShown: false, title: 'Riwayat Transaksi' }} />

      <View style={styles.header}>
        <Pressable
          accessibilityLabel="Kembali ke halaman sebelumnya"
          accessibilityRole="button"
          hitSlop={8}
          onPress={goBack}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
        >
          <Text style={styles.backArrow}>‹</Text>
        </Pressable>
        <Text accessibilityRole="header" style={styles.headerTitle}>Riwayat Transaksi</Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.filterArea}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: filterExpanded }}
          onPress={() => setFilterExpanded((expanded) => !expanded)}
          style={({ pressed }) => [styles.filterToggle, pressed && styles.pressed]}
        >
          <SymbolView
            name={{ ios: 'slider.horizontal.3', android: 'tune', web: 'tune' }}
            size={23}
            tintColor="#1F1F1F"
          />
          <View style={styles.filterToggleCopy}>
            <Text style={styles.filterToggleLabel}>Filter berdasarkan tanggal & waktu</Text>
            {!filterExpanded && appliedSummary ? (
              <Text numberOfLines={1} style={styles.filterSummary}>{appliedSummary}</Text>
            ) : null}
          </View>
          <SymbolView
            name={filterExpanded
              ? { ios: 'chevron.up', android: 'expand_less', web: 'expand_less' }
              : { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
            size={17}
            tintColor="#222222"
          />
        </Pressable>

        {filterExpanded ? (
          <View style={styles.filterPanel}>
            <Text style={styles.filterSectionTitle}>Rentang Tanggal</Text>
            <View style={styles.filterFieldRow}>
              <FilterField
                displayValue={getDateTimeFieldLabel(draftFilter.startDate, 'date')}
                label="Tanggal Mulai"
                mode="date"
                onChangeText={(value) => changeDraftField('startDate', value)}
                onPress={() => openPicker('startDate')}
                placeholder="YYYY-MM-DD"
                value={draftFilter.startDate}
              />
              <FilterField
                displayValue={getDateTimeFieldLabel(draftFilter.endDate, 'date')}
                label="Tanggal Akhir"
                mode="date"
                onChangeText={(value) => changeDraftField('endDate', value)}
                onPress={() => openPicker('endDate')}
                placeholder="YYYY-MM-DD"
                value={draftFilter.endDate}
              />
            </View>

            <Text style={styles.filterSectionTitle}>Rentang Waktu</Text>
            <View style={styles.filterFieldRow}>
              <FilterField
                displayValue={getDateTimeFieldLabel(draftFilter.startTime, 'time')}
                label="Waktu Mulai"
                mode="time"
                onChangeText={(value) => changeDraftField('startTime', value)}
                onPress={() => openPicker('startTime')}
                placeholder="HH:mm"
                value={draftFilter.startTime}
              />
              <FilterField
                displayValue={getDateTimeFieldLabel(draftFilter.endTime, 'time')}
                label="Waktu Akhir"
                mode="time"
                onChangeText={(value) => changeDraftField('endTime', value)}
                onPress={() => openPicker('endTime')}
                placeholder="HH:mm"
                value={draftFilter.endTime}
              />
            </View>

            <ScrollView
              contentContainerStyle={styles.quickFilterRow}
              horizontal
              showsHorizontalScrollIndicator={false}
            >
              <Pressable onPress={() => applyQuickDateRange('today')} style={styles.quickFilterChip}>
                <Text style={styles.quickFilterLabel}>Hari Ini</Text>
              </Pressable>
              <Pressable onPress={() => applyQuickDateRange('yesterday')} style={styles.quickFilterChip}>
                <Text style={styles.quickFilterLabel}>Kemarin</Text>
              </Pressable>
              <Pressable onPress={() => applyQuickDateRange('lastSevenDays')} style={styles.quickFilterChip}>
                <Text style={styles.quickFilterLabel}>7 Hari Terakhir</Text>
              </Pressable>
              <Pressable onPress={() => applyQuickDateRange('all')} style={styles.quickFilterChip}>
                <Text style={styles.quickFilterLabel}>Semua Transaksi</Text>
              </Pressable>
            </ScrollView>

            {validationError ? (
              <Text accessibilityRole="alert" selectable style={styles.validationError}>{validationError}</Text>
            ) : null}
            <View style={styles.filterActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => applyFilter()}
                style={({ pressed }) => [styles.applyButton, pressed && styles.pressed]}
              >
                <Text style={styles.applyButtonLabel}>Terapkan Filter</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={!hasDraftFilter && !hasAppliedFilter}
                onPress={resetFilter}
                style={({ pressed }) => [
                  styles.resetButton,
                  pressed && styles.pressed,
                  !hasDraftFilter && !hasAppliedFilter && styles.resetButtonDisabled,
                ]}
              >
                <Text style={styles.resetButtonLabel}>Reset Filter</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>

      <SectionList<TransactionHistoryEntry, HistorySection>
        contentContainerStyle={styles.listContent}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyExtractor={(item) => item.id}
        ListEmptyComponent={emptyState}
        renderItem={({ item }) => <TransactionCard entry={item} />}
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionDate}>{section.dateLabel}</Text>
            <View style={styles.sectionTotal}>
              <Text style={styles.sectionTotalCaption}>LUNAS</Text>
              <Text selectable style={styles.sectionTotalValue}>{formatRupiah(section.paidTotal)}</Text>
            </View>
          </View>
        )}
        sections={sections}
        showsVerticalScrollIndicator={false}
        stickySectionHeadersEnabled={false}
      />

      {!isWeb && pickerField ? (
        <TransactionHistoryDateTimePicker
          mode={pickerField.endsWith('Date') ? 'date' : 'time'}
          onCancel={() => setPickerField(null)}
          onConfirm={confirmPicker}
          value={pickerValue}
        />
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#8E8E8E',
    backgroundColor: '#FFFFFF',
  },
  backButton: {
    width: 38,
    height: 48,
    justifyContent: 'center',
  },
  backArrow: {
    color: BRAND_YELLOW,
    fontSize: 38,
    fontWeight: '300',
    lineHeight: 42,
  },
  headerTitle: {
    flex: 1,
    color: '#B51F1B',
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
  },
  headerSpacer: {
    width: 38,
  },
  filterArea: {
    zIndex: 1,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 3px 10px rgba(0, 0, 0, 0.08)',
  },
  filterToggle: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 24,
  },
  filterToggleCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  filterToggleLabel: {
    color: '#171717',
    fontSize: 15,
    fontWeight: '500',
  },
  filterSummary: {
    color: '#747474',
    fontSize: 10,
  },
  filterPanel: {
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 5,
    paddingBottom: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E6E6E6',
  },
  filterSectionTitle: {
    color: '#383838',
    fontSize: 12,
    fontWeight: '700',
  },
  filterFieldRow: {
    flexDirection: 'row',
    gap: 10,
  },
  filterField: {
    flex: 1,
    minWidth: 0,
    gap: 5,
  },
  filterFieldLabel: {
    color: '#666666',
    fontSize: 11,
    fontWeight: '500',
  },
  filterFieldControl: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 9,
    borderWidth: 1,
    borderColor: '#E2E2E2',
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
  },
  filterFieldValueButton: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    minHeight: 40,
  },
  filterFieldValue: {
    color: '#222222',
    fontSize: 12,
  },
  filterFieldPlaceholder: {
    color: '#999999',
  },
  filterFieldInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 40,
    padding: 0,
    color: '#222222',
    fontSize: 12,
  },
  clearFieldButton: {
    width: 22,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearFieldLabel: {
    color: '#777777',
    fontSize: 20,
    lineHeight: 22,
  },
  quickFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  quickFilterChip: {
    minHeight: 30,
    justifyContent: 'center',
    paddingHorizontal: 11,
    borderRadius: 16,
    backgroundColor: '#FFF5D8',
  },
  quickFilterLabel: {
    color: '#765800',
    fontSize: 11,
    fontWeight: '600',
  },
  validationError: {
    color: '#B3261E',
    fontSize: 12,
    lineHeight: 17,
  },
  filterActions: {
    flexDirection: 'row',
    gap: 10,
  },
  applyButton: {
    flex: 1,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
    backgroundColor: BRAND_YELLOW,
  },
  applyButtonLabel: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  resetButton: {
    flex: 1,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: BRAND_YELLOW,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
  },
  resetButtonDisabled: {
    opacity: 0.55,
  },
  resetButtonLabel: {
    color: '#8C6700',
    fontSize: 13,
    fontWeight: '700',
  },
  listContent: {
    flexGrow: 1,
    gap: 10,
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 24,
  },
  sectionHeader: {
    minHeight: 25,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 3,
    marginBottom: 5,
  },
  sectionDate: {
    flex: 1,
    color: '#111111',
    fontSize: 12,
    fontWeight: '500',
  },
  sectionTotal: {
    alignItems: 'flex-end',
    gap: 1,
  },
  sectionTotalCaption: {
    color: '#8A6A13',
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  sectionTotalValue: {
    color: '#111111',
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  transactionCard: {
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 3px 10px rgba(24, 33, 44, 0.06)',
  },
  transactionCopy: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  transactionAmount: {
    color: '#111111',
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  transactionMeta: {
    color: '#252525',
    fontSize: 11,
  },
  transactionFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  transactionId: {
    flex: 1,
    color: '#777777',
    fontSize: 9,
  },
  statusBadge: {
    flexShrink: 0,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 9,
  },
  statusLabel: {
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  statusPaid: {
    backgroundColor: '#E6F4EA',
  },
  statusPaidLabel: {
    color: '#267142',
  },
  statusPending: {
    backgroundColor: '#FFF3D0',
  },
  statusPendingLabel: {
    color: '#8D6500',
  },
  statusCancelled: {
    backgroundColor: '#EEEEEE',
  },
  statusCancelledLabel: {
    color: '#666666',
  },
  receiptButton: {
    width: 90,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 7,
    backgroundColor: BRAND_YELLOW,
  },
  receiptButtonLabel: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  stateContainer: {
    flex: 1,
    minHeight: 220,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 26,
  },
  stateTitle: {
    color: '#292929',
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  stateMessage: {
    color: '#6B6B6B',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  stateButton: {
    minHeight: 38,
    justifyContent: 'center',
    paddingHorizontal: 18,
    borderRadius: 8,
    backgroundColor: BRAND_YELLOW,
  },
  stateButtonLabel: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.74,
  },
});
