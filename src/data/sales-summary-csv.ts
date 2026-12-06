import type { SalesReport, SalesReportFilter } from '@/data/transactions';

export type SalesSummaryCsvData = {
  report: SalesReport;
  filter: SalesReportFilter;
  averagePerDay: number;
};

function quoteCsv(value: string) {
  return `"${value.replace(/"/g, '""')}"`;
}

export function createSalesSummaryFilename(filter: SalesReportFilter) {
  const startDate = filter.startDate || 'semua-periode';
  const endDate = filter.endDate || 'semua-periode';
  return `Ringkasan-Penjualan-${startDate}-${endDate}.csv`;
}

export function buildSalesSummaryCsv({ report, filter, averagePerDay }: SalesSummaryCsvData) {
  const period = filter.startDate || filter.endDate
    ? `${filter.startDate || 'awal'} sampai ${filter.endDate || 'sekarang'}`
    : 'Semua periode';
  const lines = [
    quoteCsv('Ringkasan Penjualan GepukPOS'),
    `${quoteCsv('Periode')},${quoteCsv(period)}`,
    `${quoteCsv('Total penjualan')},${report.totalSales}`,
    `${quoteCsv('Jumlah transaksi')},${report.transactionCount}`,
    `${quoteCsv('Rata-rata per hari')},${Math.round(averagePerDay)}`,
    '',
    quoteCsv('Rincian per tanggal'),
    [quoteCsv('Tanggal'), quoteCsv('Transaksi'), quoteCsv('Penjualan')].join(','),
    ...report.dailySales.map((day) => [quoteCsv(day.dateKey), day.transactionCount, day.total].join(',')),
  ];

  return `\uFEFF${lines.join('\r\n')}`;
}
