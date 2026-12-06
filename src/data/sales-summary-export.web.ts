import { buildSalesSummaryCsv, createSalesSummaryFilename, type SalesSummaryCsvData } from '@/data/sales-summary-csv';

export async function exportSalesSummary(data: SalesSummaryCsvData) {
  const blob = new Blob([buildSalesSummaryCsv(data)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = createSalesSummaryFilename(data.filter);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
