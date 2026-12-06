import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, Stack, useCanGoBack, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SymbolView } from 'expo-symbols';
import SalesReportChart from '@/components/sales-report-chart';
import SalesReportDateTimePicker from '@/components/sales-report-date-time-picker';
import SalesSummaryView from '@/components/sales-summary-view';
import ScreenContainer from '@/components/screen-container';
import {
  createSalesSummaryPeriodFilter,
  getPreviousSalesReportFilter,
  getSalesSummaryInsights,
  shiftSalesSummaryPeriodFilter,
  type SalesSummaryPeriodSelection,
} from '@/data/sales-summary';
import { exportSalesSummary } from '@/data/sales-summary-export';
import {
  getSalesReport,
  getSalesReportFilterError,
  type SalesReport,
  type SalesReportFilter,
  type SalesReportPaymentMethod,
  type SalesReportProduct,
} from '@/data/transactions';

const BRAND_RED = '#DA291C';
const BRAND_YELLOW = '#DEA70E';
const PAGE_BACKGROUND = '#F5F6F8';

const EMPTY_FILTER: SalesReportFilter = {
  startDate: '',
  endDate: '',
  startTime: '',
  endTime: '',
};

type FilterFieldKey = keyof SalesReportFilter;
type QuickRange = 'today' | 'yesterday' | 'lastSevenDays' | 'lastThirtyDays' | 'thisMonth' | 'all';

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

  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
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

function formatTimeKey(date: Date) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function formatFilterField(value: string, mode: 'date' | 'time') {
  if (!value) return mode === 'date' ? 'Pilih tanggal' : 'Pilih waktu';
  if (mode === 'date') return formatDateLabel(value);
  return value;
}

function shiftDateKey(dateKey: string, dayOffset: number) {
  const date = parseDateKey(dateKey);
  if (!date) return dateKey;
  date.setDate(date.getDate() + dayOffset);
  return dateKeyFromDate(date);
}

function createDefaultFilter(): SalesReportFilter {
  const endDate = dateKeyFromDate(new Date());
  return {
    startDate: shiftDateKey(endDate, -6),
    endDate,
    startTime: '',
    endTime: '',
  };
}

function createQuickFilter(range: QuickRange): SalesReportFilter {
  if (range === 'all') return { ...EMPTY_FILTER };

  const today = dateKeyFromDate(new Date());
  if (range === 'today') return { ...EMPTY_FILTER, startDate: today, endDate: today };
  if (range === 'yesterday') {
    const yesterday = shiftDateKey(today, -1);
    return { ...EMPTY_FILTER, startDate: yesterday, endDate: yesterday };
  }
  if (range === 'lastThirtyDays') {
    return { ...EMPTY_FILTER, startDate: shiftDateKey(today, -29), endDate: today };
  }
  if (range === 'thisMonth') {
    const currentDate = parseDateKey(today) ?? new Date();
    currentDate.setDate(1);
    return { ...EMPTY_FILTER, startDate: dateKeyFromDate(currentDate), endDate: today };
  }
  return { ...EMPTY_FILTER, startDate: shiftDateKey(today, -6), endDate: today };
}

function filtersAreEqual(left: SalesReportFilter, right: SalesReportFilter) {
  return left.startDate === right.startDate
    && left.endDate === right.endDate
    && left.startTime === right.startTime
    && left.endTime === right.endTime;
}

function getFilterSummary(filter: SalesReportFilter) {
  const dates = [
    filter.startDate ? `Mulai ${formatDateLabel(filter.startDate)}` : '',
    filter.endDate ? `s.d. ${formatDateLabel(filter.endDate)}` : '',
  ].filter(Boolean);
  const times = [
    filter.startTime ? `Mulai ${filter.startTime}` : '',
    filter.endTime ? `s.d. ${filter.endTime}` : '',
  ].filter(Boolean);
  return [...dates, ...times].length > 0 ? [...dates, ...times].join(' · ') : 'Semua Periode';
}

function formatRupiah(amount: number) {
  return `Rp${Math.round(amount).toLocaleString('id-ID')}`;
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

function ReportMetric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text adjustsFontSizeToFit numberOfLines={1} selectable style={styles.metricValue}>{value}</Text>
    </View>
  );
}

function ProductRow({
  product,
  rank,
  totalQuantity,
}: {
  product: SalesReportProduct;
  rank: number;
  totalQuantity: number;
}) {
  const percentage = totalQuantity > 0 ? (product.quantity / totalQuantity) * 100 : 0;
  const color = rank === 0 ? BRAND_RED : rank === 1 ? BRAND_YELLOW : '#34C759';

  return (
    <View style={styles.productRow}>
      <View style={styles.productMainRow}>
        <Text numberOfLines={1} style={styles.productName}>{product.productName}</Text>
        <Text adjustsFontSizeToFit numberOfLines={1} selectable style={styles.productRevenue}>
          {formatRupiah(product.revenue)}
        </Text>
      </View>
      <View style={styles.productMetaRow}>
        <Text style={[styles.productPercentage, { color }]}>{Math.round(percentage)}%</Text>
        <Text style={styles.productCount}>{product.quantity} Terjual</Text>
      </View>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${percentage}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

function PaymentMethodRow({
  item,
}: {
  item: SalesReportPaymentMethod;
}) {
  const label = item.paymentMethod === 'cash' ? 'Tunai' : 'QRIS';
  const color = item.paymentMethod === 'cash' ? BRAND_RED : BRAND_YELLOW;

  return (
    <View style={styles.paymentMethodRow}>
      <View style={styles.paymentMethodCopy}>
        <Text adjustsFontSizeToFit numberOfLines={1} style={styles.paymentMethodName}>
          {label} - {formatRupiah(item.total)}
        </Text>
        <Text style={styles.paymentMethodCount}>{item.transactionCount} Transaksi</Text>
      </View>
      <Text style={[styles.paymentPercentage, { color }]}>{item.percentage}%</Text>
    </View>
  );
}

function EmptyState({
  hasCustomFilter,
  onOpenSummary,
  onReset,
}: {
  hasCustomFilter: boolean;
  onOpenSummary: () => void;
  onReset: () => void;
}) {
  return (
    <View style={styles.stateContainer}>
      <View style={styles.emptyIcon}>
        <SymbolView
          name={{ ios: 'chart.bar.xaxis', android: 'bar_chart', web: 'bar_chart' }}
          size={27}
          tintColor="#8A8A8A"
        />
      </View>
      <Text style={styles.stateTitle}>Belum ada data penjualan pada periode ini.</Text>
      <Text style={styles.stateMessage}>
        {hasCustomFilter
          ? 'Coba pilih rentang tanggal lain atau reset filter untuk melihat periode 7 hari terakhir.'
          : 'Transaksi yang belum dibayar atau dibatalkan tidak masuk ke laporan.'}
      </Text>
      <Pressable
        accessibilityLabel="Buka Ringkasan penjualan"
        accessibilityRole="button"
        onPress={onOpenSummary}
        style={({ pressed }) => [styles.stateButton, pressed && styles.pressed]}
      >
        <Text style={styles.stateButtonLabel}>Buka Ringkasan</Text>
      </Pressable>
      {hasCustomFilter ? (
        <Pressable
          accessibilityRole="button"
          onPress={onReset}
          style={({ pressed }) => [styles.stateButton, pressed && styles.pressed]}
        >
          <Text style={styles.stateButtonLabel}>Reset Filter</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function LoadErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={styles.stateContainer}>
      <Text style={styles.stateTitle}>Laporan belum dapat dimuat</Text>
      <Text selectable style={styles.stateMessage}>
        Periksa database SQLite, lalu coba muat ulang laporan.
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={onRetry}
        style={({ pressed }) => [styles.stateButton, pressed && styles.pressed]}
      >
        <Text style={styles.stateButtonLabel}>Coba Lagi</Text>
      </Pressable>
    </View>
  );
}

export default function SalesReportScreen() {
  const database = useSQLiteContext();
  const canGoBack = useCanGoBack();
  const [defaultFilter] = useState(createDefaultFilter);
  const [report, setReport] = useState<SalesReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<'report' | 'summary'>('report');
  const [summaryPeriod, setSummaryPeriod] = useState<SalesSummaryPeriodSelection>('week');
  const [previousPeriodSales, setPreviousPeriodSales] = useState<number | null>(null);
  const [comparisonError, setComparisonError] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [filterExpanded, setFilterExpanded] = useState(false);
  const [draftFilter, setDraftFilter] = useState<SalesReportFilter>(defaultFilter);
  const [appliedFilter, setAppliedFilter] = useState<SalesReportFilter>(defaultFilter);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [selectedQuickRange, setSelectedQuickRange] = useState<QuickRange | null>('lastSevenDays');
  const [pickerField, setPickerField] = useState<FilterFieldKey | null>(null);
  const [pickerValue, setPickerValue] = useState(new Date());
  const reportRequestId = useRef(0);

  const loadSalesReport = useCallback(async (
    filter: SalesReportFilter,
    period: SalesSummaryPeriodSelection,
  ) => {
    const requestId = ++reportRequestId.current;
    setLoading(true);
    setLoadError(null);
    setReport(null);
    setPreviousPeriodSales(null);
    setComparisonError(false);

    try {
      const previousFilter = getPreviousSalesReportFilter(filter, period);
      const currentRequest = getSalesReport(database, filter);
      const previousRequest = previousFilter
        ? getSalesReport(database, previousFilter)
          .then((previousReport) => ({ report: previousReport, failed: false }))
          .catch(() => ({ report: null, failed: true }))
        : Promise.resolve({ report: null, failed: false });
      const [result, comparison] = await Promise.all([currentRequest, previousRequest]);

      if (reportRequestId.current === requestId) {
        setReport(result);
        setPreviousPeriodSales(comparison.report?.totalSales ?? null);
        setComparisonError(comparison.failed);
      }
    } catch {
      if (reportRequestId.current === requestId) {
        setLoadError('Periksa database SQLite, lalu coba muat ulang laporan.');
      }
    } finally {
      if (reportRequestId.current === requestId) setLoading(false);
    }
  }, [database]);

  useFocusEffect(
    useCallback(() => {
      void loadSalesReport(appliedFilter, summaryPeriod);
      return () => {
        reportRequestId.current += 1;
      };
    }, [appliedFilter, loadSalesReport, summaryPeriod]),
  );

  const isWeb = process.env.EXPO_OS === 'web';
  const hasCustomFilter = !filtersAreEqual(appliedFilter, defaultFilter);
  const canResetFilter = hasCustomFilter || !filtersAreEqual(draftFilter, defaultFilter);

  const goBack = () => {
    if (canGoBack) {
      router.back();
      return;
    }
    router.replace('/home');
  };

  const handleHeaderBack = () => {
    if (activeView === 'summary') {
      setActiveView('report');
      return;
    }
    goBack();
  };

  const selectSummaryPeriod = (period: Exclude<SalesSummaryPeriodSelection, null>) => {
    if (summaryPeriod === period) return;
    const nextFilter = createSalesSummaryPeriodFilter(period);
    setSummaryPeriod(period);
    setDraftFilter(nextFilter);
    setAppliedFilter(nextFilter);
    setSelectedQuickRange(period === 'week' ? 'lastSevenDays' : period === 'month' ? 'thisMonth' : null);
    setFilterExpanded(false);
    setValidationError(null);
    setExportError(null);
  };

  const shiftSummaryPeriod = (direction: -1 | 1) => {
    const nextFilter = shiftSalesSummaryPeriodFilter(appliedFilter, summaryPeriod, direction);
    setDraftFilter(nextFilter);
    setAppliedFilter(nextFilter);
    setSelectedQuickRange(null);
    setValidationError(null);
    setExportError(null);
  };

  const exportSummary = async () => {
    if (!report || report.transactionCount === 0 || exporting) return;

    setExporting(true);
    setExportError(null);
    try {
      const insights = getSalesSummaryInsights(report, appliedFilter);
      await exportSalesSummary({
        report,
        filter: appliedFilter,
        averagePerDay: insights.averagePerDay,
      });
    } catch (error) {
      setExportError(error instanceof Error
        ? `Spreadsheet tidak dapat diekspor: ${error.message}`
        : 'Spreadsheet tidak dapat diekspor. Coba lagi.');
    } finally {
      setExporting(false);
    }
  };

  const changeDraftField = (field: FilterFieldKey, value: string) => {
    setDraftFilter((current) => ({ ...current, [field]: value }));
    setSelectedQuickRange(null);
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

  const selectQuickRange = (range: QuickRange) => {
    setDraftFilter(createQuickFilter(range));
    setSelectedQuickRange(range);
    setValidationError(null);
  };

  const applyFilter = () => {
    const error = getSalesReportFilterError(draftFilter);
    if (error) {
      setValidationError(error);
      return;
    }

    setValidationError(null);
    setAppliedFilter({ ...draftFilter });
    setSummaryPeriod(selectedQuickRange === 'today' || selectedQuickRange === 'yesterday'
      ? 'day'
      : selectedQuickRange === 'lastSevenDays'
        ? 'week'
        : selectedQuickRange === 'thisMonth'
          ? 'month'
          : null);
    setFilterExpanded(false);
    setExportError(null);
  };

  const resetFilter = () => {
    setDraftFilter({ ...defaultFilter });
    setAppliedFilter({ ...defaultFilter });
    setSelectedQuickRange('lastSevenDays');
    setSummaryPeriod('week');
    setValidationError(null);
    setExportError(null);
    setPickerField(null);
    setFilterExpanded(false);
  };

  const appliedSummary = getFilterSummary(appliedFilter);
  const quickRanges: { key: QuickRange; label: string }[] = [
    { key: 'today', label: 'Hari Ini' },
    { key: 'yesterday', label: 'Kemarin' },
    { key: 'lastSevenDays', label: '7 Hari Terakhir' },
    { key: 'lastThirtyDays', label: '30 Hari Terakhir' },
    { key: 'thisMonth', label: 'Bulan Ini' },
    { key: 'all', label: 'Semua Periode' },
  ];

  return (
    <ScreenContainer backgroundColor={PAGE_BACKGROUND} style={styles.screen}>
      <Stack.Screen options={{ headerShown: false, title: activeView === 'summary' ? 'Ringkasan' : 'Laporan' }} />

      <View style={styles.header}>
        <Pressable
          accessibilityLabel={activeView === 'summary' ? 'Kembali ke Laporan' : 'Kembali ke halaman sebelumnya'}
          accessibilityRole="button"
          hitSlop={8}
          onPress={handleHeaderBack}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
        >
          <Text style={styles.backArrow}>‹</Text>
        </Pressable>
        <Text accessibilityRole="header" style={styles.headerTitle}>
          {activeView === 'summary' ? 'Ringkasan' : 'Laporan'}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      {activeView === 'report' ? (
      <View style={styles.filterArea}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: filterExpanded }}
          onPress={() => setFilterExpanded((expanded) => !expanded)}
          style={({ pressed }) => [styles.filterToggle, pressed && styles.pressed]}
        >
          <SymbolView name={{ ios: 'slider.horizontal.3', android: 'tune', web: 'tune' }} size={23} tintColor="#1F1F1F" />
          <View style={styles.filterToggleCopy}>
            <Text style={styles.filterToggleLabel}>Filter berdasarkan tanggal & waktu</Text>
            {!filterExpanded ? (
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
                displayValue={formatFilterField(draftFilter.startDate, 'date')}
                label="Tanggal Mulai"
                mode="date"
                onChangeText={(value) => changeDraftField('startDate', value)}
                onPress={() => openPicker('startDate')}
                placeholder="YYYY-MM-DD"
                value={draftFilter.startDate}
              />
              <FilterField
                displayValue={formatFilterField(draftFilter.endDate, 'date')}
                label="Tanggal Akhir"
                mode="date"
                onChangeText={(value) => changeDraftField('endDate', value)}
                onPress={() => openPicker('endDate')}
                placeholder="YYYY-MM-DD"
                value={draftFilter.endDate}
              />
            </View>

            <Text style={styles.filterSectionTitle}>Rentang Waktu (Opsional)</Text>
            <View style={styles.filterFieldRow}>
              <FilterField
                displayValue={formatFilterField(draftFilter.startTime, 'time')}
                label="Waktu Mulai"
                mode="time"
                onChangeText={(value) => changeDraftField('startTime', value)}
                onPress={() => openPicker('startTime')}
                placeholder="HH:mm"
                value={draftFilter.startTime}
              />
              <FilterField
                displayValue={formatFilterField(draftFilter.endTime, 'time')}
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
              keyboardShouldPersistTaps="handled"
              showsHorizontalScrollIndicator={false}
            >
              {quickRanges.map((range) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: selectedQuickRange === range.key }}
                  key={range.key}
                  onPress={() => selectQuickRange(range.key)}
                  style={({ pressed }) => [
                    styles.quickFilterChip,
                    selectedQuickRange === range.key && styles.quickFilterChipSelected,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={[styles.quickFilterLabel, selectedQuickRange === range.key && styles.quickFilterLabelSelected]}>
                    {range.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            {validationError ? (
              <Text accessibilityRole="alert" selectable style={styles.validationError}>{validationError}</Text>
            ) : null}
            <View style={styles.filterActions}>
              <Pressable
                accessibilityRole="button"
                onPress={applyFilter}
                style={({ pressed }) => [styles.applyButton, pressed && styles.pressed]}
              >
                <Text style={styles.applyButtonLabel}>Terapkan Filter</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={!canResetFilter}
                onPress={resetFilter}
                style={({ pressed }) => [
                  styles.resetButton,
                  pressed && styles.pressed,
                  !canResetFilter && styles.resetButtonDisabled,
                ]}
              >
                <Text style={styles.resetButtonLabel}>Reset Filter</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>
      ) : null}

      <View style={[styles.reportViewport, activeView !== 'report' && styles.hiddenViewport]}>
      <ScrollView
        contentContainerStyle={styles.reportContent}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <View style={styles.stateContainer}>
            <ActivityIndicator color={BRAND_RED} size="large" />
            <Text style={styles.stateMessage}>Memuat laporan dari database...</Text>
          </View>
        ) : loadError ? (
          <LoadErrorState onRetry={() => { void loadSalesReport(appliedFilter, summaryPeriod); }} />
        ) : report && report.transactionCount === 0 ? (
          <EmptyState
            hasCustomFilter={hasCustomFilter}
            onOpenSummary={() => setActiveView('summary')}
            onReset={resetFilter}
          />
        ) : report ? (
          <>
            <View style={styles.card}>
              <Pressable
                accessibilityLabel="Buka Ringkasan penjualan"
                accessibilityRole="button"
                onPress={() => setActiveView('summary')}
                style={({ pressed }) => [styles.cardHeader, pressed && styles.pressed]}
              >
                <Text style={styles.cardTitle}>Ringkasan</Text>
                <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={16} tintColor="#1F1F1F" />
              </Pressable>
              <View style={styles.cardDivider} />
              <View style={styles.summaryBody}>
                <View style={styles.transactionBadge}>
                  <Text style={styles.transactionBadgeText}>{report.transactionCount} Transaksi</Text>
                </View>
                <SalesReportChart
                  dailySales={report.dailySales}
                  endDate={appliedFilter.endDate}
                  startDate={appliedFilter.startDate}
                />
                <View style={styles.metricsRow}>
                  <ReportMetric label="Total penjualan" value={formatRupiah(report.totalSales)} />
                  <ReportMetric label="Rata-rata transaksi" value={formatRupiah(report.averageTransaction)} />
                </View>
                <View style={styles.metricsDivider} />
                <ReportMetric label="Produk terjual" value={`${report.soldQuantity} produk`} />
              </View>
            </View>

            <View style={styles.card}>
              <View style={styles.sectionCardHeader}>
                <Text style={styles.cardTitle}>Terlaris</Text>
              </View>
              <View style={styles.cardDivider} />
              <View style={styles.productList}>
                {report.topProducts.length > 0 ? report.topProducts.slice(0, 3).map((product, index) => (
                  <ProductRow
                    key={product.productId}
                    product={product}
                    rank={index}
                    totalQuantity={report.soldQuantity}
                  />
                )) : (
                  <Text style={styles.noDetailsText}>Rincian produk belum tersedia untuk periode ini.</Text>
                )}
              </View>
            </View>

            <View style={styles.card}>
              <View style={styles.sectionCardHeader}>
                <Text style={styles.cardTitle}>Metode Pembayaran</Text>
              </View>
              <View style={styles.cardDivider} />
              <View style={styles.paymentMethodList}>
                {report.paymentMethods.map((item) => (
                  <PaymentMethodRow item={item} key={item.paymentMethod} />
                ))}
              </View>
            </View>
          </>
        ) : null}
      </ScrollView>
      </View>

      <View style={[styles.summaryViewport, activeView !== 'summary' && styles.hiddenViewport]}>
        <SalesSummaryView
          comparisonError={comparisonError}
          error={loadError}
          exportError={exportError}
          exporting={exporting}
          filter={appliedFilter}
          loading={loading}
          onExport={() => { void exportSummary(); }}
          onRetry={() => { void loadSalesReport(appliedFilter, summaryPeriod); }}
          onSelectPeriod={selectSummaryPeriod}
          onShiftPeriod={shiftSummaryPeriod}
          period={summaryPeriod}
          previousPeriodSales={previousPeriodSales}
          report={report}
        />
      </View>

      {activeView === 'report' && !isWeb && pickerField ? (
        <SalesReportDateTimePicker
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
  reportViewport: {
    flex: 1,
  },
  summaryViewport: {
    flex: 1,
  },
  hiddenViewport: {
    display: 'none',
  },
  header: {
    height: 66,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#777777',
    backgroundColor: '#FFFFFF',
  },
  backButton: {
    width: 36,
    height: 42,
    justifyContent: 'center',
  },
  backArrow: {
    color: BRAND_YELLOW,
    fontSize: 34,
    fontWeight: '300',
    lineHeight: 38,
  },
  headerTitle: {
    flex: 1,
    color: BRAND_RED,
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
  },
  headerSpacer: {
    width: 36,
  },
  filterArea: {
    zIndex: 1,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 5px 16px rgba(0, 0, 0, 0.08)',
  },
  filterToggle: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 24,
  },
  filterToggleCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  filterToggleLabel: {
    color: '#111111',
    fontSize: 15,
    fontWeight: '400',
  },
  filterSummary: {
    color: '#777777',
    fontSize: 11,
  },
  filterPanel: {
    gap: 10,
    paddingHorizontal: 24,
    paddingTop: 4,
    paddingBottom: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E2E2E2',
  },
  filterSectionTitle: {
    color: '#303030',
    fontSize: 12,
    fontWeight: '700',
  },
  filterFieldRow: {
    flexDirection: 'row',
    gap: 9,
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
    gap: 6,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: '#D7D7D7',
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
  },
  filterFieldValueButton: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    minHeight: 38,
  },
  filterFieldValue: {
    color: '#202020',
    fontSize: 11,
  },
  filterFieldPlaceholder: {
    color: '#999999',
  },
  filterFieldInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 38,
    padding: 0,
    color: '#202020',
    fontSize: 11,
  },
  clearFieldButton: {
    width: 20,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearFieldLabel: {
    color: '#777777',
    fontSize: 19,
    lineHeight: 22,
  },
  quickFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 2,
  },
  quickFilterChip: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: 16,
    backgroundColor: '#F0F1F2',
  },
  quickFilterChipSelected: {
    backgroundColor: '#FCE9E7',
  },
  quickFilterLabel: {
    color: '#4C4C4C',
    fontSize: 11,
    fontWeight: '500',
  },
  quickFilterLabelSelected: {
    color: BRAND_RED,
  },
  validationError: {
    color: BRAND_RED,
    fontSize: 12,
    lineHeight: 17,
  },
  filterActions: {
    flexDirection: 'row',
    gap: 9,
  },
  applyButton: {
    flex: 1,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 5,
    backgroundColor: BRAND_RED,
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
    borderColor: '#D5D5D5',
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
  },
  resetButtonDisabled: {
    opacity: 0.5,
  },
  resetButtonLabel: {
    color: '#333333',
    fontSize: 13,
    fontWeight: '600',
  },
  reportContent: {
    flexGrow: 1,
    gap: 20,
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 28,
  },
  card: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#858585',
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 6px 20px rgba(0, 0, 0, 0.04)',
  },
  cardHeader: {
    minHeight: 43,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
  },
  sectionCardHeader: {
    minHeight: 42,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  cardTitle: {
    color: '#111111',
    fontSize: 14,
    fontWeight: '600',
  },
  cardDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#BDBDBD',
  },
  summaryBody: {
    gap: 14,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 18,
  },
  transactionBadge: {
    alignSelf: 'center',
    minWidth: 102,
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 1px 8px rgba(20, 121, 211, 0.1)',
  },
  transactionBadgeText: {
    color: BRAND_RED,
    fontSize: 11,
    fontWeight: '500',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  metric: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  metricLabel: {
    color: '#666666',
    fontSize: 11,
  },
  metricValue: {
    color: '#111111',
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  metricsDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#EEEEEE',
  },
  productList: {
    gap: 14,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 18,
  },
  productRow: {
    gap: 4,
  },
  productMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  productName: {
    flex: 1,
    color: '#111111',
    fontSize: 13,
    fontWeight: '600',
  },
  productRevenue: {
    flexShrink: 0,
    color: '#111111',
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  productMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  productPercentage: {
    fontSize: 11,
    fontWeight: '500',
  },
  productCount: {
    color: '#777777',
    fontSize: 11,
  },
  progressTrack: {
    height: 7,
    overflow: 'hidden',
    borderRadius: 4,
    backgroundColor: '#D2D7E0',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  noDetailsText: {
    color: '#777777',
    fontSize: 12,
    lineHeight: 18,
  },
  paymentMethodList: {
    gap: 12,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 17,
  },
  paymentMethodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  paymentMethodCopy: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  paymentMethodName: {
    color: '#111111',
    fontSize: 13,
    fontWeight: '600',
  },
  paymentMethodCount: {
    color: '#777777',
    fontSize: 11,
  },
  paymentPercentage: {
    minWidth: 52,
    fontSize: 21,
    fontWeight: '700',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  stateContainer: {
    flex: 1,
    minHeight: 260,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 20,
  },
  emptyIcon: {
    width: 54,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 27,
    backgroundColor: '#ECEDEF',
  },
  stateTitle: {
    color: '#222222',
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  stateMessage: {
    color: '#777777',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  stateButton: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 18,
    borderRadius: 5,
    backgroundColor: BRAND_RED,
  },
  stateButtonLabel: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.74,
  },
});
