import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { SalesReportDailyTotal } from '@/data/transactions';

const CHART_LINE = '#DEA70E';
const CHART_HEIGHT = 118;
const PLOT_TOP = 11;
const PLOT_BOTTOM = 8;
const DAY_IN_MS = 24 * 60 * 60 * 1000;

type ChartPoint = {
  label: string;
  accessibilityLabel: string;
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

function formatDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function dateIndex(date: Date) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_IN_MS);
}

function dateAtIndex(index: number) {
  const date = new Date(index * DAY_IN_MS);
  const localDate = new Date(0);
  localDate.setFullYear(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  localDate.setHours(12, 0, 0, 0);
  return localDate;
}

function formatDateLabel(date: Date) {
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short' }).format(date);
}

function formatCurrencyAxis(value: number) {
  if (value >= 1_000_000) return `Rp${(value / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`;
  if (value >= 1_000) return `Rp${Math.round(value / 1_000)} rb`;
  return `Rp${Math.round(value)}`;
}

function createChartPoints(
  dailySales: SalesReportDailyTotal[],
  startDate: string,
  endDate: string,
): ChartPoint[] {
  const today = new Date();
  const firstSale = dailySales[0]?.dateKey;
  const start = parseDateKey(startDate) ?? parseDateKey(firstSale ?? '') ?? parseDateKey(endDate) ?? today;
  const end = parseDateKey(endDate) ?? today;
  const firstIndex = dateIndex(start);
  const lastIndex = dateIndex(end);
  const dayCount = lastIndex - firstIndex + 1;

  if (dayCount < 1) return [];

  const bucketCount = Math.min(7, dayCount);
  const points: ChartPoint[] = [];
  const totals = Array.from({ length: bucketCount }, () => 0);
  const dailyByIndex = new Map<number, number>();

  for (const day of dailySales) {
    const date = parseDateKey(day.dateKey);
    if (date) dailyByIndex.set(dateIndex(date), day.total);
  }

  for (let index = 0; index < bucketCount; index += 1) {
    const startOffset = Math.floor((index * dayCount) / bucketCount);
    const endOffset = Math.floor(((index + 1) * dayCount) / bucketCount) - 1;
    const bucketStart = firstIndex + startOffset;
    const bucketEnd = firstIndex + Math.max(startOffset, endOffset);

    for (const [saleIndex, total] of dailyByIndex) {
      if (saleIndex >= bucketStart && saleIndex <= bucketEnd) totals[index] += total;
    }

    const startDay = dateAtIndex(bucketStart);
    const endDay = dateAtIndex(bucketEnd);
    const isSingleDay = bucketStart === bucketEnd;
    const weekday = new Intl.DateTimeFormat('id-ID', { weekday: 'short' }).format(startDay);
    const dateLabel = isSingleDay ? weekday.slice(0, 1).toLocaleUpperCase('id-ID') : `${formatDateLabel(startDay)}–${formatDateLabel(endDay)}`;
    const accessibleLabel = isSingleDay
      ? new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(startDay)
      : `${formatDateLabel(startDay)} sampai ${formatDateLabel(endDay)}`;

    points.push({ label: dateLabel, accessibilityLabel: accessibleLabel, total: totals[index] });
  }

  return points;
}

export default function SalesReportChart({
  dailySales,
  startDate,
  endDate,
}: {
  dailySales: SalesReportDailyTotal[];
  startDate: string;
  endDate: string;
}) {
  const [plotWidth, setPlotWidth] = useState(0);
  const points = createChartPoints(dailySales, startDate, endDate);
  const maximumValue = Math.max(0, ...points.map((point) => point.total));
  const chartMaximum = maximumValue || 1;
  const plotHeight = CHART_HEIGHT - PLOT_TOP - PLOT_BOTTOM;
  const baseline = CHART_HEIGHT - PLOT_BOTTOM;
  const coordinates = points.map((point, index) => ({
    ...point,
    x: ((index + 0.5) / points.length) * plotWidth,
    y: PLOT_TOP + (1 - point.total / chartMaximum) * plotHeight,
  }));
  const gridValues = [chartMaximum, chartMaximum / 2, 0];

  return (
    <View style={styles.container}>
      <View style={styles.plotRow}>
        <View style={styles.axisLabels}>
          {gridValues.map((value) => (
            <Text key={value} numberOfLines={1} style={styles.axisLabel}>{formatCurrencyAxis(value)}</Text>
          ))}
        </View>
        <View onLayout={(event) => setPlotWidth(event.nativeEvent.layout.width)} style={styles.plot}>
          {gridValues.map((_value, index) => (
            <View
              key={index}
              style={[styles.gridLine, { top: PLOT_TOP + (index / (gridValues.length - 1)) * plotHeight }]}
            />
          ))}

          {coordinates.map((point, index) => {
            const bucketWidth = plotWidth / Math.max(1, coordinates.length);
            const barWidth = Math.max(5, bucketWidth * 0.34);
            return (
              <View
                key={`area-${point.accessibilityLabel}`}
                style={[
                  styles.areaBar,
                  {
                    left: point.x - barWidth / 2,
                    top: point.y,
                    width: barWidth,
                    height: Math.max(0, baseline - point.y),
                  },
                ]}
              />
            );
          })}

          {coordinates.slice(1).map((point, index) => {
            const previous = coordinates[index];
            const length = Math.hypot(point.x - previous.x, point.y - previous.y);
            const angle = Math.atan2(point.y - previous.y, point.x - previous.x);
            return (
              <View
                key={`line-${point.accessibilityLabel}`}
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

          {coordinates.map((point) => (
            <View
              key={`point-${point.accessibilityLabel}`}
              accessibilityLabel={`${point.accessibilityLabel}: ${formatCurrencyAxis(point.total)}`}
              style={[styles.point, { left: point.x - 5, top: point.y - 5 }]}
            />
          ))}
        </View>
      </View>
      <View style={styles.dateLabels}>
        {points.map((point) => (
          <Text
            key={point.accessibilityLabel}
            numberOfLines={1}
            style={styles.dateLabel}
          >
            {point.label}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  plotRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 8,
  },
  axisLabels: {
    width: 42,
    height: CHART_HEIGHT,
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  axisLabel: {
    color: '#666666',
    fontSize: 9,
    textAlign: 'right',
  },
  plot: {
    flex: 1,
    height: CHART_HEIGHT,
    position: 'relative',
    overflow: 'visible',
  },
  gridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#E6E7E9',
  },
  areaBar: {
    position: 'absolute',
    backgroundColor: 'rgba(222, 167, 14, 0.12)',
  },
  trendLine: {
    position: 'absolute',
    height: 2,
    borderRadius: 1,
    backgroundColor: CHART_LINE,
  },
  point: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: CHART_LINE,
  },
  dateLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingLeft: 50,
  },
  dateLabel: {
    flex: 1,
    color: '#666666',
    fontSize: 10,
    textAlign: 'center',
  },
});
