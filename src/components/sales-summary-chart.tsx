import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { SalesReportDailyTotal, SalesReportFilter } from '@/data/transactions';
import type { SalesSummaryPeriodSelection, SalesSummaryQuietPeriod } from '@/data/sales-summary';

const CHART_YELLOW = '#DEA70E';
const CHART_HEIGHT = 142;
const PLOT_TOP = 10;
const PLOT_BOTTOM = 7;
const DAY_IN_MS = 24 * 60 * 60 * 1000;

type ChartPoint = {
  startDate: string;
  endDate: string;
  label: string;
  total: number;
};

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

function dateKeyFromDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function dateIndex(date: Date) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_IN_MS);
}

function dateAtIndex(index: number) {
  const utcDate = new Date(index * DAY_IN_MS);
  const date = new Date(0);
  date.setFullYear(utcDate.getUTCFullYear(), utcDate.getUTCMonth(), utcDate.getUTCDate());
  date.setHours(12, 0, 0, 0);
  return date;
}

function formatShortDate(dateKey: string) {
  const date = parseDateKey(dateKey);
  return date ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(date) : dateKey;
}

function getMonthPoints(start: Date, end: Date, dailyByDate: Map<string, SalesReportDailyTotal>): ChartPoint[] {
  const points: ChartPoint[] = [];
  const cursor = new Date(start.getFullYear(), start.getMonth(), 1, 12);

  while (cursor <= end) {
    const monthStart = new Date(cursor);
    const monthEnd = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0, 12);
    const bucketStart = monthStart < start ? start : monthStart;
    const bucketEnd = monthEnd > end ? end : monthEnd;
    const startDate = dateKeyFromDate(bucketStart);
    const endDate = dateKeyFromDate(bucketEnd);
    let total = 0;

    for (const [dateKey, daily] of dailyByDate) {
      if (dateKey >= startDate && dateKey <= endDate) total += daily.total;
    }

    points.push({
      startDate,
      endDate,
      label: new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(monthStart),
      total,
    });
    cursor.setMonth(cursor.getMonth() + 1);
  }

  return points;
}

function getDailyPoints(start: Date, end: Date, dailyByDate: Map<string, SalesReportDailyTotal>) {
  const firstIndex = dateIndex(start);
  const lastIndex = dateIndex(end);
  const dayCount = lastIndex - firstIndex + 1;
  if (dayCount < 1) return [];

  const bucketCount = Math.min(dayCount, dayCount <= 31 ? dayCount : 12);
  const points: ChartPoint[] = [];

  for (let index = 0; index < bucketCount; index += 1) {
    const startOffset = Math.floor((index * dayCount) / bucketCount);
    const endOffset = Math.floor(((index + 1) * dayCount) / bucketCount) - 1;
    const bucketStart = dateAtIndex(firstIndex + startOffset);
    const bucketEnd = dateAtIndex(firstIndex + Math.max(startOffset, endOffset));
    const startDate = dateKeyFromDate(bucketStart);
    const endDate = dateKeyFromDate(bucketEnd);
    let total = 0;

    for (const [dateKey, daily] of dailyByDate) {
      if (dateKey >= startDate && dateKey <= endDate) total += daily.total;
    }

    const label = dayCount <= 31
      ? String(bucketStart.getDate())
      : formatShortDate(startDate);
    points.push({ startDate, endDate, label, total });
  }

  return points;
}

function createChartPoints(
  dailySales: SalesReportDailyTotal[],
  filter: SalesReportFilter,
  period: SalesSummaryPeriodSelection,
  startDate: string | null,
  endDate: string | null,
) {
  const start = parseDateKey(startDate ?? filter.startDate);
  const end = parseDateKey(endDate ?? filter.endDate);
  if (!start || !end) return [];

  const dailyLookup = new Map(dailySales.map((day) => [day.dateKey, day]));
  if (period === 'year') return getMonthPoints(start, end, dailyLookup);
  return getDailyPoints(start, end, dailyLookup);
}

export default function SalesSummaryChart({
  dailySales,
  filter,
  period,
  quietPeriod,
  lowestDate,
  startDate,
  endDate,
}: {
  dailySales: SalesReportDailyTotal[];
  filter: SalesReportFilter;
  period: SalesSummaryPeriodSelection;
  quietPeriod: SalesSummaryQuietPeriod | null;
  lowestDate: string | null;
  startDate: string | null;
  endDate: string | null;
}) {
  const [plotWidth, setPlotWidth] = useState(0);
  const points = createChartPoints(dailySales, filter, period, startDate, endDate);
  const maxValue = Math.max(0, ...points.map((point) => point.total)) || 1;
  const plotHeight = CHART_HEIGHT - PLOT_TOP - PLOT_BOTTOM;
  const baseline = CHART_HEIGHT - PLOT_BOTTOM;
  const cellWidth = points.length > 0 ? plotWidth / points.length : 0;
  const coordinates = points.map((point, index) => ({
    ...point,
    x: (index + 0.5) * cellWidth,
    y: PLOT_TOP + (1 - point.total / maxValue) * plotHeight,
  }));
  const quietPointIndexes = quietPeriod
    ? coordinates
      .map((point, index) => (point.endDate >= quietPeriod.startDate && point.startDate <= quietPeriod.endDate ? index : -1))
      .filter((index) => index >= 0)
    : [];
  const quietStart = quietPointIndexes.length > 0 ? quietPointIndexes[0] : null;
  const quietEnd = quietPointIndexes.length > 0 ? quietPointIndexes[quietPointIndexes.length - 1] : null;
  const lowestPoint = lowestDate
    ? coordinates.find((point) => point.startDate <= lowestDate && point.endDate >= lowestDate)
    : null;
  const showLabelsEveryFiveDays = period === 'month' && points.length > 7 && points.length <= 31;
  const chartAccessibilityLabel = points
    .map((point) => `${formatShortDate(point.startDate)}: Rp${Math.round(point.total).toLocaleString('id-ID')}`)
    .join(', ');

  return (
    <View style={styles.chart}>
      <View
        accessibilityLabel={chartAccessibilityLabel}
        accessibilityRole="image"
        onLayout={(event) => setPlotWidth(event.nativeEvent.layout.width)}
        style={styles.plot}
      >
        {quietStart !== null && quietEnd !== null ? (
          <>
            <View
              style={[
                styles.quietZone,
                {
                  left: quietStart * cellWidth,
                  width: (quietEnd - quietStart + 1) * cellWidth,
                },
              ]}
            />
            <Text
              numberOfLines={1}
              style={[
                styles.quietLabel,
                {
                  left: quietStart * cellWidth,
                  width: (quietEnd - quietStart + 1) * cellWidth,
                },
              ]}
            >
              Sepi
            </Text>
          </>
        ) : null}

        {coordinates.map((point) => (
          <View
            key={`area-${point.startDate}-${point.endDate}`}
            style={[
              styles.area,
              {
                left: point.x - cellWidth / 2,
                top: point.y,
                width: cellWidth + 1,
                height: Math.max(0, baseline - point.y),
              },
            ]}
          />
        ))}

        {coordinates.slice(1).map((point, index) => {
          const previous = coordinates[index];
          const length = Math.hypot(point.x - previous.x, point.y - previous.y);
          const angle = Math.atan2(point.y - previous.y, point.x - previous.x);
          return (
            <View
              key={`line-${point.startDate}-${point.endDate}`}
              style={[
                styles.trendLine,
                {
                  left: (previous.x + point.x - length) / 2,
                  top: (previous.y + point.y) / 2 - 1,
                  width: length,
                  transform: [{ rotate: `${angle}rad` }],
                },
              ]}
            />
          );
        })}

        {lowestPoint ? (
          <View
            accessibilityLabel={`Tanggal terendah: ${formatShortDate(lowestPoint.startDate)}, Rp${Math.round(lowestPoint.total).toLocaleString('id-ID')}`}
            style={[styles.lowestPoint, { left: lowestPoint.x - 5, top: lowestPoint.y - 5 }]}
          />
        ) : null}
        <View style={styles.baseline} />
      </View>

      <View style={styles.dateLabels}>
        {points.map((point, index) => {
          const pointDate = parseDateKey(point.startDate);
          const day = pointDate?.getDate() ?? 0;
          const isVisible = period === 'year'
            || points.length <= 7
            || !showLabelsEveryFiveDays
            || day === 1
            || day % 5 === 0
            || index === points.length - 1;
          return (
            <Text
              key={`label-${point.startDate}-${point.endDate}`}
              numberOfLines={1}
              style={[styles.dateLabel, !isVisible && styles.hiddenDateLabel]}
            >
              {point.label}
            </Text>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: {
    gap: 7,
  },
  plot: {
    height: CHART_HEIGHT,
    position: 'relative',
    overflow: 'hidden',
  },
  quietZone: {
    position: 'absolute',
    top: 0,
    bottom: PLOT_BOTTOM,
    backgroundColor: 'rgba(226, 75, 74, 0.1)',
  },
  quietLabel: {
    position: 'absolute',
    top: 8,
    color: '#DA291C',
    fontSize: 11,
    textAlign: 'center',
  },
  area: {
    position: 'absolute',
    backgroundColor: 'rgba(222, 167, 14, 0.2)',
  },
  trendLine: {
    position: 'absolute',
    height: 2.5,
    borderRadius: 2,
    backgroundColor: CHART_YELLOW,
  },
  lowestPoint: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#E24B4A',
  },
  baseline: {
    position: 'absolute',
    right: 0,
    bottom: PLOT_BOTTOM,
    left: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#BDBDBD',
  },
  dateLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dateLabel: {
    flex: 1,
    color: '#777777',
    fontSize: 10,
    textAlign: 'center',
  },
  hiddenDateLabel: {
    opacity: 0,
  },
});
