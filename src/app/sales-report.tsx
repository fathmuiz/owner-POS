import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Stack, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SymbolView } from 'expo-symbols';
import SalesReportChart from '@/components/sales-report-chart';
import HamburgerMenuButton from '@/components/hamburger-menu-button';
import { useSlideMenu } from '@/contexts/slide-menu-context';
import DateTimeFilterSheet, {
  type DateTimeFilterSheetField,
  type DateTimeFilterSheetOption,
} from '@/components/date-time-filter-sheet';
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
  getDateFilterRange,
  type DateFilterPreset,
  type DateFilterSelection,
} from '@/data/date-filter-periods';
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

const REPORT_PERIODS: DateTimeFilterSheetOption[] = [
  { key: 'today', label: 'Hari Ini' },
  { key: 'yesterday', label: 'Kemarin' },
  { key: 'lastSevenDays', label: '7 Hari' },
  { key: 'lastThirtyDays', label: '30 Hari Terakhir' },
  { key: 'thisMonth', label: 'Bulan Ini' },
  { key: 'all', label: 'Semua Periode' },
];

type FilterFieldKey = keyof SalesReportFilter;
type QuickRange = DateFilterPreset;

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

function createDefaultFilter(): SalesReportFilter {
  return {
    ...EMPTY_FILTER,
    ...getDateFilterRange('lastSevenDays'),
  };
}

function createQuickFilter(range: QuickRange): SalesReportFilter {
  return {
    ...EMPTY_FILTER,
    ...getDateFilterRange(range),
  };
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
  const { visible: menuVisible, openMenu } = useSlideMenu();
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
  const [selectedQuickRange, setSelectedQuickRange] = useState<DateFilterSelection>('lastSevenDays');
  const [appliedQuickRange, setAppliedQuickRange] = useState<DateFilterSelection>('lastSevenDays');
  const [pickerField, setPickerField] = useState<FilterFieldKey | null>(null);
  const [pickerValue, setPickerValue] = useState(new Date());
  const reportRequestId = useRef(0);
  const loadedReportKeyRef = useRef<string | null>(null);

  const loadSalesReport = useCallback(async (
    filter: SalesReportFilter,
    period: SalesSummaryPeriodSelection,
  ) => {
    const requestId = ++reportRequestId.current;
    const reportKey = JSON.stringify({ filter, period });
    // Fokus ulang dengan filter dan periode yang sama menyegarkan laporan
    // di latar tanpa mengosongkan tampilan yang sedang dilihat pengguna.
    const keepPrevious = loadedReportKeyRef.current === reportKey;
    if (!keepPrevious) {
      setLoading(true);
      setReport(null);
      setPreviousPeriodSales(null);
    }
    setLoadError(null);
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
        loadedReportKeyRef.current = reportKey;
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

  useEffect(() => {
    if (activeView !== 'summary' || menuVisible) return undefined;

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setActiveView('report');
      return true;
    });

    return () => subscription.remove();
  }, [activeView, menuVisible]);

  const selectSummaryPeriod = (period: Exclude<SalesSummaryPeriodSelection, null>) => {
    if (summaryPeriod === period) return;
    const nextFilter = createSalesSummaryPeriodFilter(period);
    setSummaryPeriod(period);
    setDraftFilter(nextFilter);
    setAppliedFilter(nextFilter);
    const nextQuickRange = period === 'week' ? 'lastSevenDays' : period === 'month' ? 'thisMonth' : 'custom';
    setSelectedQuickRange(nextQuickRange);
    setAppliedQuickRange(nextQuickRange);
    setFilterExpanded(false);
    setValidationError(null);
    setExportError(null);
  };

  const shiftSummaryPeriod = (direction: -1 | 1) => {
    const nextFilter = shiftSalesSummaryPeriodFilter(appliedFilter, summaryPeriod, direction);
    setDraftFilter(nextFilter);
    setAppliedFilter(nextFilter);
    setSelectedQuickRange('custom');
    setAppliedQuickRange('custom');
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

  const openFilter = () => {
    setDraftFilter({ ...appliedFilter });
    setSelectedQuickRange(appliedQuickRange);
    setValidationError(null);
    setFilterExpanded(true);
  };

  const closeFilter = () => {
    setDraftFilter({ ...appliedFilter });
    setSelectedQuickRange(appliedQuickRange);
    setValidationError(null);
    setPickerField(null);
    setFilterExpanded(false);
  };

  const changeDraftField = (field: FilterFieldKey, value: string) => {
    setDraftFilter((current) => ({ ...current, [field]: value }));
    setSelectedQuickRange('custom');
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

  const selectQuickRange = (range: DateFilterSelection) => {
    setSelectedQuickRange(range);
    setValidationError(null);
    if (range === 'custom') return;
    setDraftFilter(createQuickFilter(range));
  };

  const applyFilter = () => {
    if (selectedQuickRange === 'custom' && (!draftFilter.startDate || !draftFilter.endDate)) {
      setValidationError('Pilih tanggal mulai dan tanggal akhir.');
      return;
    }

    const error = getSalesReportFilterError(draftFilter);
    if (error) {
      setValidationError(error);
      return;
    }

    setValidationError(null);
    setAppliedFilter({ ...draftFilter });
    setAppliedQuickRange(selectedQuickRange);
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
    setAppliedQuickRange('lastSevenDays');
    setSummaryPeriod('week');
    setValidationError(null);
    setExportError(null);
    setPickerField(null);
    setFilterExpanded(false);
  };

  const appliedSummary = getFilterSummary(appliedFilter);

  return (
    <ScreenContainer backgroundColor={PAGE_BACKGROUND} style={styles.screen}>
      <Stack.Screen options={{ headerShown: false, title: activeView === 'summary' ? 'Ringkasan' : 'Laporan' }} />

      <View style={styles.header}>
        <HamburgerMenuButton
          expanded={menuVisible}
          onPress={openMenu}
          style={styles.backButton}
        />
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
            onPress={openFilter}
            style={({ pressed }) => [styles.filterToggle, pressed && styles.pressed]}
          >
            <SymbolView name={{ ios: 'slider.horizontal.3', android: 'tune', web: 'tune' }} size={23} tintColor="#1F1F1F" />
            <View style={styles.filterToggleCopy}>
              <Text style={styles.filterToggleLabel}>Filter berdasarkan tanggal & waktu</Text>
              <Text numberOfLines={1} style={styles.filterSummary}>{appliedSummary}</Text>
            </View>
            <SymbolView
              name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
              size={17}
              tintColor="#222222"
            />
          </Pressable>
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

      <DateTimeFilterSheet
        onApply={applyFilter}
        onChangeField={changeDraftField}
        onClose={closeFilter}
        onOpenPicker={(field: DateTimeFilterSheetField) => openPicker(field)}
        onReset={resetFilter}
        onSelectPeriod={selectQuickRange}
        options={REPORT_PERIODS}
        selectedPeriod={selectedQuickRange}
        validationError={validationError}
        values={draftFilter}
        visible={activeView === 'report' && filterExpanded}
      />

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
