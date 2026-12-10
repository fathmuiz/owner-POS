export type DateFilterPreset =
  | 'today'
  | 'yesterday'
  | 'lastSevenDays'
  | 'lastThirtyDays'
  | 'thisMonth'
  | 'all';

export type DateFilterSelection = DateFilterPreset | 'custom';

export type DateFilterRange = {
  startDate: string;
  endDate: string;
};

function dateKeyFromDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function shiftDateKey(dateKey: string, dayOffset: number) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + dayOffset);
  return dateKeyFromDate(date);
}

export function getDateFilterRange(
  preset: DateFilterPreset,
  now = new Date(),
): DateFilterRange {
  if (preset === 'all') return { startDate: '', endDate: '' };

  const today = dateKeyFromDate(now);
  if (preset === 'today') return { startDate: today, endDate: today };

  if (preset === 'yesterday') {
    const yesterday = shiftDateKey(today, -1);
    return { startDate: yesterday, endDate: yesterday };
  }

  if (preset === 'lastSevenDays') {
    return { startDate: shiftDateKey(today, -6), endDate: today };
  }

  if (preset === 'lastThirtyDays') {
    return { startDate: shiftDateKey(today, -29), endDate: today };
  }

  return { startDate: `${today.slice(0, 8)}01`, endDate: today };
}
