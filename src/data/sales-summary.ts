import type { SalesReport, SalesReportDailyTotal, SalesReportFilter } from '@/data/transactions';

export type SalesSummaryPeriod = 'day' | 'week' | 'month' | 'year';
export type SalesSummaryPeriodSelection = SalesSummaryPeriod | null;

export type SalesSummaryQuietPeriod = {
  startDate: string;
  endDate: string;
};

export type SalesSummaryInsights = {
  startDate: string | null;
  endDate: string | null;
  periodDays: number;
  averagePerDay: number;
  highestDay: SalesReportDailyTotal | null;
  lowestDay: SalesReportDailyTotal | null;
  quietPeriod: SalesSummaryQuietPeriod | null;
};

const DAY_IN_MS = 24 * 60 * 60 * 1000;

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
  const date = new Date(index * DAY_IN_MS);
  const localDate = new Date(0);
  localDate.setFullYear(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  localDate.setHours(12, 0, 0, 0);
  return localDate;
}

function shiftDateKey(dateKey: string, dayOffset: number) {
  const date = parseDateKey(dateKey);
  if (!date) return dateKey;
  date.setDate(date.getDate() + dayOffset);
  return dateKeyFromDate(date);
}

function getMonthEnd(year: number, month: number) {
  return new Date(year, month + 1, 0, 12);
}

function getCurrentDateKey() {
  return dateKeyFromDate(new Date());
}

function isSameMonth(left: Date, right: Date) {
  return left.getFullYear() === right.getFullYear() && left.getMonth() === right.getMonth();
}

function isSameYear(left: Date, right: Date) {
  return left.getFullYear() === right.getFullYear();
}

function createFilter(startDate: Date, endDate: Date): SalesReportFilter {
  return {
    startDate: dateKeyFromDate(startDate),
    endDate: dateKeyFromDate(endDate),
    startTime: '',
    endTime: '',
  };
}

function periodRange(period: SalesSummaryPeriod, anchorDate: Date) {
  const anchor = new Date(anchorDate);
  anchor.setHours(12, 0, 0, 0);
  const today = new Date();
  today.setHours(12, 0, 0, 0);

  if (period === 'day') {
    return { startDate: anchor, endDate: anchor };
  }

  if (period === 'week') {
    const startDate = new Date(anchor);
    startDate.setDate(startDate.getDate() - 6);
    return { startDate, endDate: anchor };
  }

  if (period === 'month') {
    const startDate = new Date(anchor.getFullYear(), anchor.getMonth(), 1, 12);
    const endDate = isSameMonth(anchor, today) ? today : getMonthEnd(anchor.getFullYear(), anchor.getMonth());
    return { startDate, endDate };
  }

  const startDate = new Date(anchor.getFullYear(), 0, 1, 12);
  const endDate = isSameYear(anchor, today) ? today : new Date(anchor.getFullYear(), 11, 31, 12);
  return { startDate, endDate };
}

export function createSalesSummaryPeriodFilter(period: SalesSummaryPeriod, anchorDate = new Date()) {
  const range = periodRange(period, anchorDate);
  return createFilter(range.startDate, range.endDate);
}

export function shiftSalesSummaryPeriodFilter(
  filter: SalesReportFilter,
  period: SalesSummaryPeriodSelection,
  direction: -1 | 1,
) {
  const start = parseDateKey(filter.startDate);
  const end = parseDateKey(filter.endDate);
  if (!start || !end) return filter;

  if (period === 'month') {
    const anchor = new Date(start.getFullYear(), start.getMonth() + direction, 1, 12);
    const range = periodRange('month', anchor);
    return { ...filter, startDate: dateKeyFromDate(range.startDate), endDate: dateKeyFromDate(range.endDate) };
  }

  if (period === 'year') {
    const anchor = new Date(start.getFullYear() + direction, 0, 1, 12);
    const range = periodRange('year', anchor);
    return { ...filter, startDate: dateKeyFromDate(range.startDate), endDate: dateKeyFromDate(range.endDate) };
  }

  const dayCount = dateIndex(end) - dateIndex(start) + 1;
  const offset = period === 'day' ? 1 : period === 'week' ? 7 : dayCount;
  const nextStartKey = shiftDateKey(filter.startDate, offset * direction);
  const nextEndKey = shiftDateKey(filter.endDate, offset * direction);
  return { ...filter, startDate: nextStartKey, endDate: nextEndKey };
}

function createPreviousMonthFilter(filter: SalesReportFilter, start: Date, end: Date) {
  const previousMonthStart = new Date(start.getFullYear(), start.getMonth() - 1, 1, 12);
  const previousMonthEnd = getMonthEnd(previousMonthStart.getFullYear(), previousMonthStart.getMonth());
  const today = parseDateKey(getCurrentDateKey());
  const isMonthToDate = today !== null
    && isSameMonth(start, today)
    && filter.endDate === getCurrentDateKey();

  if (!isMonthToDate) {
    return {
      ...filter,
      startDate: dateKeyFromDate(previousMonthStart),
      endDate: dateKeyFromDate(previousMonthEnd),
    };
  }

  const comparableDay = Math.min(end.getDate(), previousMonthEnd.getDate());
  const comparableEnd = new Date(previousMonthStart.getFullYear(), previousMonthStart.getMonth(), comparableDay, 12);
  return {
    ...filter,
    startDate: dateKeyFromDate(previousMonthStart),
    endDate: dateKeyFromDate(comparableEnd),
  };
}

function createPreviousYearFilter(filter: SalesReportFilter, start: Date, end: Date) {
  const previousYearStart = new Date(start.getFullYear() - 1, 0, 1, 12);
  const today = parseDateKey(getCurrentDateKey());
  const isYearToDate = today !== null
    && start.getFullYear() === today.getFullYear()
    && filter.endDate === getCurrentDateKey();

  if (!isYearToDate) {
    return {
      ...filter,
      startDate: dateKeyFromDate(previousYearStart),
      endDate: dateKeyFromDate(new Date(previousYearStart.getFullYear(), 11, 31, 12)),
    };
  }

  const targetMonthEnd = getMonthEnd(previousYearStart.getFullYear(), today.getMonth());
  const comparableDay = Math.min(today.getDate(), targetMonthEnd.getDate());
  const comparableEnd = new Date(previousYearStart.getFullYear(), today.getMonth(), comparableDay, 12);
  return {
    ...filter,
    startDate: dateKeyFromDate(previousYearStart),
    endDate: dateKeyFromDate(comparableEnd),
  };
}

export function getPreviousSalesReportFilter(
  filter: SalesReportFilter,
  period: SalesSummaryPeriodSelection,
): SalesReportFilter | null {
  const start = parseDateKey(filter.startDate);
  const end = parseDateKey(filter.endDate);
  if (!start || !end) return null;

  if (period === 'day') {
    return { ...filter, startDate: shiftDateKey(filter.startDate, -1), endDate: shiftDateKey(filter.endDate, -1) };
  }

  if (period === 'week') {
    return { ...filter, startDate: shiftDateKey(filter.startDate, -7), endDate: shiftDateKey(filter.endDate, -7) };
  }

  if (period === 'month' && start.getDate() === 1) {
    return createPreviousMonthFilter(filter, start, end);
  }

  if (period === 'year' && start.getMonth() === 0 && start.getDate() === 1) {
    return createPreviousYearFilter(filter, start, end);
  }

  const dayCount = dateIndex(end) - dateIndex(start) + 1;
  if (dayCount < 1) return null;
  const previousEndKey = shiftDateKey(filter.startDate, -1);
  return {
    ...filter,
    startDate: shiftDateKey(previousEndKey, -(dayCount - 1)),
    endDate: previousEndKey,
  };
}

function getInsightDateRange(filter: SalesReportFilter, report: SalesReport) {
  const salesDates = report.dailySales.map((day) => day.dateKey).sort();
  const startDate = parseDateKey(filter.startDate)
    ? filter.startDate
    : salesDates[0] ?? null;
  const endDate = parseDateKey(filter.endDate)
    ? filter.endDate
    : filter.startDate
      ? getCurrentDateKey()
      : salesDates[salesDates.length - 1] ?? null;

  if (!startDate || !endDate || !parseDateKey(startDate) || !parseDateKey(endDate)) {
    return { startDate: null, endDate: null, periodDays: 0 };
  }

  const start = parseDateKey(startDate);
  const end = parseDateKey(endDate);
  if (!start || !end) return { startDate: null, endDate: null, periodDays: 0 };

  const periodDays = dateIndex(end) - dateIndex(start) + 1;
  return periodDays > 0 ? { startDate, endDate, periodDays } : { startDate: null, endDate: null, periodDays: 0 };
}

export function getSalesSummaryInsights(report: SalesReport, filter: SalesReportFilter): SalesSummaryInsights {
  const range = getInsightDateRange(filter, report);
  const averagePerDay = range.periodDays > 0 ? report.totalSales / range.periodDays : 0;
  const highestDay = report.dailySales.reduce<SalesReportDailyTotal | null>((highest, day) => (
    !highest || day.total > highest.total ? day : highest
  ), null);
  const lowestDay = report.dailySales.reduce<SalesReportDailyTotal | null>((lowest, day) => (
    !lowest || day.total < lowest.total ? day : lowest
  ), null);

  let quietPeriod: SalesSummaryQuietPeriod | null = null;
  if (range.startDate && range.endDate && averagePerDay > 0) {
    const start = parseDateKey(range.startDate);
    const end = parseDateKey(range.endDate);
    if (start && end) {
      const dailyByDate = new Map(report.dailySales.map((day) => [day.dateKey, day.total]));
      let quietStart: string | null = null;
      let quietLength = 0;
      let longestStart: string | null = null;
      let longestEnd: string | null = null;
      let longestLength = 0;
      const firstIndex = dateIndex(start);
      const lastIndex = dateIndex(end);

      for (let index = firstIndex; index <= lastIndex; index += 1) {
        const currentDate = dateKeyFromDate(dateAtIndex(index));
        const isQuiet = (dailyByDate.get(currentDate) ?? 0) < averagePerDay;
        if (isQuiet) {
          if (!quietStart) quietStart = currentDate;
          quietLength += 1;
          if (quietLength > longestLength) {
            longestStart = quietStart;
            longestEnd = currentDate;
            longestLength = quietLength;
          }
        } else {
          quietStart = null;
          quietLength = 0;
        }
      }

      if (longestLength >= 3 && longestStart && longestEnd) {
        quietPeriod = { startDate: longestStart, endDate: longestEnd };
      }
    }
  }

  return {
    ...range,
    averagePerDay,
    highestDay,
    lowestDay,
    quietPeriod,
  };
}

export function getSalesSummaryPeriodTitle(
  filter: SalesReportFilter,
  period: SalesSummaryPeriodSelection,
) {
  const start = parseDateKey(filter.startDate);
  const end = parseDateKey(filter.endDate);
  if (!start || !end) return 'Semua periode';

  if (period === 'month') {
    return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(start);
  }
  if (period === 'year') return String(start.getFullYear());

  const formatDate = (date: Date) => new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    ...(period === 'day' ? { year: 'numeric' } : {}),
  }).format(date);

  if (dateKeyFromDate(start) === dateKeyFromDate(end)) {
    return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(start);
  }
  return `${formatDate(start)} – ${formatDate(end)}`;
}
