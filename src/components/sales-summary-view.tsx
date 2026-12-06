import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SymbolView } from 'expo-symbols';
import type { SalesReport, SalesReportFilter } from '@/data/transactions';
import {
  getSalesSummaryInsights,
  getSalesSummaryPeriodTitle,
  type SalesSummaryPeriodSelection,
} from '@/data/sales-summary';
import SalesSummaryChart from '@/components/sales-summary-chart';

const BRAND_RED = '#DA291C';
const BRAND_YELLOW = '#DEA70E';
const PERIOD_OPTIONS: { key: Exclude<SalesSummaryPeriodSelection, null>; label: string }[] = [
  { key: 'day', label: 'Harian' },
  { key: 'week', label: 'Mingguan' },
  { key: 'month', label: 'Bulanan' },
  { key: 'year', label: 'Tahunan' },
];

function formatRupiah(amount: number) {
  return `Rp${Math.round(amount).toLocaleString('id-ID')}`;
}

function formatDate(dateKey: string, includeYear = false) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return dateKey;
  const date = new Date(0);
  date.setFullYear(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  date.setHours(12, 0, 0, 0);
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    ...(includeYear ? { year: 'numeric' } : {}),
  }).format(date);
}

function getComparisonLabel(period: SalesSummaryPeriodSelection) {
  if (period === 'day') return 'hari sebelumnya';
  if (period === 'week') return 'minggu lalu';
  if (period === 'month') return 'bulan lalu';
  if (period === 'year') return 'tahun lalu';
  return 'periode sebelumnya';
}

type ComparisonIndicator = {
  label: string;
  backgroundColor: string;
  color: string;
  icon: 'up' | 'down' | null;
};

function getComparisonState(
  currentSales: number,
  previousSales: number | null,
  period: SalesSummaryPeriodSelection,
  comparisonError: boolean,
): ComparisonIndicator {
  if (comparisonError) {
    return {
      label: 'Perbandingan tidak dapat dimuat',
      backgroundColor: '#F2F2F2',
      color: '#666666',
      icon: null,
    };
  }

  if (previousSales === null) {
    return {
      label: 'Perbandingan belum tersedia',
      backgroundColor: '#F2F2F2',
      color: '#666666',
      icon: null,
    };
  }

  const comparisonLabel = getComparisonLabel(period);
  if (previousSales === 0) {
    return {
      label: `Belum ada data ${comparisonLabel}`,
      backgroundColor: '#F2F2F2',
      color: '#666666',
      icon: null,
    };
  }

  if (currentSales === previousSales) {
    return {
      label: `Sama dengan ${comparisonLabel}`,
      backgroundColor: '#F2F2F2',
      color: '#555555',
      icon: null,
    };
  }

  const isIncrease = currentSales > previousSales;
  const percentage = Math.round((Math.abs(currentSales - previousSales) / previousSales) * 100);
  return {
    label: isIncrease
      ? `${percentage}% dari ${comparisonLabel}`
      : `${percentage}% lebih rendah dari ${comparisonLabel}`,
    backgroundColor: isIncrease ? '#E6F4EA' : '#FCE8E6',
    color: isIncrease ? '#1E7B34' : BRAND_RED,
    icon: isIncrease ? 'up' : 'down',
  };
}

function SummaryState({
  loading,
  error,
  hasReport,
  onRetry,
}: {
  loading: boolean;
  error: string | null;
  hasReport: boolean;
  onRetry: () => void;
}) {
  if (loading) {
    return (
      <View style={styles.stateContainer}>
        <ActivityIndicator color={BRAND_RED} size="large" />
        <Text style={styles.stateMessage}>Memuat ringkasan dari database...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.stateContainer}>
        <Text style={styles.stateTitle}>Ringkasan belum dapat dimuat</Text>
        <Text selectable style={styles.stateMessage}>{error}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={onRetry}
          style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
        >
          <Text style={styles.retryButtonLabel}>Coba Lagi</Text>
        </Pressable>
      </View>
    );
  }

  if (!hasReport) {
    return (
      <View style={styles.stateContainer}>
        <View style={styles.emptyIcon}>
          <SymbolView
            name={{ ios: 'chart.bar.xaxis', android: 'bar_chart', web: 'bar_chart' }}
            size={27}
            tintColor="#8A8A8A"
          />
        </View>
        <Text style={styles.stateTitle}>Belum ada transaksi pada periode ini</Text>
        <Text style={styles.stateMessage}>
          Transaksi pending dan cancelled tidak dihitung sebagai penjualan. Pilih periode lain atau atur rentang tanggal dari tampilan Laporan.
        </Text>
      </View>
    );
  }

  return null;
}

export default function SalesSummaryView({
  report,
  filter,
  period,
  previousPeriodSales,
  comparisonError,
  loading,
  error,
  exporting,
  exportError,
  onRetry,
  onSelectPeriod,
  onShiftPeriod,
  onExport,
}: {
  report: SalesReport | null;
  filter: SalesReportFilter;
  period: SalesSummaryPeriodSelection;
  previousPeriodSales: number | null;
  comparisonError: boolean;
  loading: boolean;
  error: string | null;
  exporting: boolean;
  exportError: string | null;
  onRetry: () => void;
  onSelectPeriod: (period: Exclude<SalesSummaryPeriodSelection, null>) => void;
  onShiftPeriod: (direction: -1 | 1) => void;
  onExport: () => void;
}) {
  const [showAllDates, setShowAllDates] = useState(false);
  const insights = report ? getSalesSummaryInsights(report, filter) : null;
  const comparison = report
    ? getComparisonState(report.totalSales, previousPeriodSales, period, comparisonError)
    : null;
  const dayRows = report?.dailySales ?? [];
  const displayedRows = showAllDates ? dayRows : dayRows.slice(0, 4);
  const reportHasSales = report !== null && report.transactionCount > 0;

  return (
    <ScrollView
      contentContainerStyle={styles.summaryContent}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <ScrollView
        contentContainerStyle={styles.periodRowContent}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.periodRow}
      >
        {PERIOD_OPTIONS.map((option) => {
          const selected = period === option.key;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected }}
              key={option.key}
              onPress={() => onSelectPeriod(option.key)}
              style={({ pressed }) => [
                styles.periodChip,
                selected && styles.periodChipSelected,
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.periodChipLabel, selected && styles.periodChipLabelSelected]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.periodNavigator}>
        <Pressable
          accessibilityLabel="Periode sebelumnya"
          accessibilityRole="button"
          hitSlop={10}
          onPress={() => onShiftPeriod(-1)}
          style={({ pressed }) => [styles.periodArrowButton, pressed && styles.pressed]}
        >
          <Text style={styles.periodArrow}>‹</Text>
        </Pressable>
        <Text accessibilityRole="header" numberOfLines={1} style={styles.periodTitle}>
          {getSalesSummaryPeriodTitle(filter, period)}
        </Text>
        <Pressable
          accessibilityLabel="Periode berikutnya"
          accessibilityRole="button"
          hitSlop={10}
          onPress={() => onShiftPeriod(1)}
          style={({ pressed }) => [styles.periodArrowButton, pressed && styles.pressed]}
        >
          <Text style={styles.periodArrow}>›</Text>
        </Pressable>
      </View>

      {loading || error || !reportHasSales ? (
        <SummaryState
          error={error}
          hasReport={reportHasSales}
          loading={loading}
          onRetry={onRetry}
        />
      ) : report && insights && comparison ? (
        <>
          <View style={styles.totalCard}>
            <Text style={styles.totalLabel}>Total penjualan</Text>
            <Text adjustsFontSizeToFit numberOfLines={1} selectable style={styles.totalValue}>
              {formatRupiah(report.totalSales)}
            </Text>
            <View style={[styles.comparisonBadge, { backgroundColor: comparison.backgroundColor }]}>
              {comparison.icon ? (
                <SymbolView
                  name={{
                    ios: comparison.icon === 'up' ? 'chart.line.uptrend.xyaxis' : 'chart.line.downtrend.xyaxis',
                    android: comparison.icon === 'up' ? 'trending_up' : 'trending_down',
                    web: comparison.icon === 'up' ? 'trending_up' : 'trending_down',
                  }}
                  size={16}
                  tintColor={comparison.color}
                />
              ) : null}
              <Text style={[styles.comparisonLabel, { color: comparison.color }]}>
                {comparison.label}
              </Text>
            </View>
          </View>

          <View style={styles.metricsRow}>
            <View style={styles.metricCard}>
              <Text style={styles.metricLabel}>Transaksi</Text>
              <Text selectable style={styles.metricValue}>{report.transactionCount.toLocaleString('id-ID')}</Text>
            </View>
            <View style={styles.metricCard}>
              <Text style={styles.metricLabel}>Rata-rata per hari</Text>
              <Text adjustsFontSizeToFit numberOfLines={1} selectable style={styles.metricValue}>
                {formatRupiah(insights.averagePerDay)}
              </Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              {period === 'year' ? 'Penjualan per bulan' : 'Penjualan per tanggal'}
            </Text>
            <SalesSummaryChart
              dailySales={report.dailySales}
              endDate={insights.endDate}
              filter={filter}
              lowestDate={insights.lowestDay?.dateKey ?? null}
              period={period}
              quietPeriod={insights.quietPeriod}
              startDate={insights.startDate}
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>{period === 'month' ? 'Pola bulan ini' : 'Pola periode ini'}</Text>
            <View style={styles.cardDivider} />
            <SummaryInsightRow
              label="Tanggal tertinggi"
              value={insights.highestDay
                ? `${formatDate(insights.highestDay.dateKey)}, ${formatRupiah(insights.highestDay.total)}`
                : 'Belum tersedia'}
            />
            <View style={styles.rowDivider} />
            <SummaryInsightRow
              label="Tanggal terendah"
              value={insights.lowestDay
                ? `${formatDate(insights.lowestDay.dateKey)}, ${formatRupiah(insights.lowestDay.total)}`
                : 'Belum tersedia'}
              valueColor={BRAND_RED}
            />
            <View style={styles.rowDivider} />
            <SummaryInsightRow
              label="Cenderung sepi"
              value={insights.quietPeriod
                ? `Tanggal ${formatDate(insights.quietPeriod.startDate)} - ${formatDate(insights.quietPeriod.endDate)}`
                : 'Belum teridentifikasi'}
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Rincian per tanggal</Text>
            <View style={styles.tableHeader}>
              <Text style={[styles.tableHeading, styles.dateColumn]}>Tanggal</Text>
              <Text style={[styles.tableHeading, styles.transactionColumn]}>Transaksi</Text>
              <Text style={[styles.tableHeading, styles.salesColumn]}>Penjualan</Text>
            </View>
            <View style={styles.cardDivider} />
            {displayedRows.length > 0 ? displayedRows.map((day) => (
              <View key={day.dateKey} style={styles.tableRow}>
                <Text style={[styles.tableDate, styles.dateColumn]}>{formatDate(day.dateKey)}</Text>
                <Text style={[styles.tableValue, styles.transactionColumn]}>{day.transactionCount.toLocaleString('id-ID')}</Text>
                <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.tableValue, styles.salesColumn]}>
                  {formatRupiah(day.total)}
                </Text>
              </View>
            )) : (
              <Text style={styles.noRowsMessage}>Belum ada rincian penjualan per tanggal.</Text>
            )}
            {dayRows.length > 4 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: showAllDates }}
                onPress={() => setShowAllDates((expanded) => !expanded)}
                style={({ pressed }) => [styles.showDatesButton, pressed && styles.pressed]}
              >
                <Text style={styles.showDatesLabel}>
                  {showAllDates ? 'Tampilkan lebih sedikit' : 'Lihat semua tanggal'}
                </Text>
              </Pressable>
            ) : null}
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: exporting, busy: exporting }}
            disabled={exporting}
            onPress={onExport}
            style={({ pressed }) => [styles.exportButton, pressed && styles.pressed, exporting && styles.exportButtonDisabled]}
          >
            {exporting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <SymbolView
                name={{ ios: 'arrow.down.to.line', android: 'download', web: 'download' }}
                size={22}
                tintColor="#FFFFFF"
              />
            )}
            <Text style={styles.exportButtonLabel}>
              {exporting ? 'Menyiapkan spreadsheet...' : 'Ekspor ke spreadsheet'}
            </Text>
          </Pressable>
          {exportError ? (
            <Text accessibilityRole="alert" selectable style={styles.exportError}>{exportError}</Text>
          ) : null}
        </>
      ) : null}
    </ScrollView>
  );
}

function SummaryInsightRow({
  label,
  value,
  valueColor = '#111111',
}: {
  label: string;
  value: string;
  valueColor?: string;
}) {
  return (
    <View style={styles.insightRow}>
      <Text style={styles.insightLabel}>{label}</Text>
      <Text adjustsFontSizeToFit numberOfLines={1} selectable style={[styles.insightValue, { color: valueColor }]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  summaryContent: {
    flexGrow: 1,
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 28,
  },
  periodRow: {
    flexGrow: 0,
    marginHorizontal: -6,
  },
  periodRowContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 6,
  },
  periodChip: {
    minHeight: 30,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: '#F2F2F2',
  },
  periodChipSelected: {
    backgroundColor: BRAND_YELLOW,
  },
  periodChipLabel: {
    color: '#666666',
    fontSize: 12,
  },
  periodChipLabelSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  periodNavigator: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  periodArrowButton: {
    width: 24,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodArrow: {
    color: '#666666',
    fontSize: 30,
    fontWeight: '300',
    lineHeight: 32,
  },
  periodTitle: {
    flex: 1,
    color: '#111111',
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  totalCard: {
    minHeight: 100,
    gap: 5,
    padding: 16,
    borderWidth: 1,
    borderColor: '#999999',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
  },
  totalLabel: {
    color: '#777777',
    fontSize: 12,
  },
  totalValue: {
    color: '#111111',
    fontSize: 26,
    fontWeight: '700',
    lineHeight: 32,
  },
  comparisonBadge: {
    minHeight: 22,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  comparisonLabel: {
    flexShrink: 1,
    fontSize: 11,
    fontWeight: '700',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  metricCard: {
    flex: 1,
    minWidth: 0,
    minHeight: 64,
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#999999',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
  },
  metricLabel: {
    color: '#777777',
    fontSize: 11,
  },
  metricValue: {
    color: '#111111',
    fontSize: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  card: {
    gap: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#999999',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
  },
  cardTitle: {
    color: '#111111',
    fontSize: 14,
    fontWeight: '700',
  },
  cardDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#D5D5D5',
  },
  insightRow: {
    minHeight: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  insightLabel: {
    flexShrink: 0,
    color: '#666666',
    fontSize: 12,
  },
  insightValue: {
    flex: 1,
    color: '#111111',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'right',
  },
  rowDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#D5D5D5',
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingBottom: 2,
  },
  tableHeading: {
    color: '#777777',
    fontSize: 11,
  },
  dateColumn: {
    flex: 1,
    textAlign: 'left',
  },
  transactionColumn: {
    width: 76,
    textAlign: 'center',
  },
  salesColumn: {
    flex: 1,
    textAlign: 'right',
  },
  tableRow: {
    minHeight: 33,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#DADADA',
  },
  tableDate: {
    color: '#111111',
    fontSize: 12,
  },
  tableValue: {
    color: '#111111',
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  noRowsMessage: {
    color: '#777777',
    fontSize: 12,
    lineHeight: 18,
  },
  showDatesButton: {
    minHeight: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  showDatesLabel: {
    color: BRAND_RED,
    fontSize: 12,
    fontWeight: '700',
  },
  exportButton: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 12,
    borderRadius: 9,
    backgroundColor: BRAND_YELLOW,
  },
  exportButtonDisabled: {
    opacity: 0.7,
  },
  exportButtonLabel: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  exportError: {
    color: BRAND_RED,
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
  },
  stateContainer: {
    minHeight: 240,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 18,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 28,
    backgroundColor: '#F1F1F1',
  },
  stateTitle: {
    color: '#222222',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  stateMessage: {
    color: '#666666',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  retryButton: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 18,
    borderRadius: 7,
    backgroundColor: BRAND_RED,
  },
  retryButtonLabel: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.72,
  },
});
