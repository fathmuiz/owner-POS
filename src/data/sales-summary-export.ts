import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { buildSalesSummaryCsv, createSalesSummaryFilename, type SalesSummaryCsvData } from '@/data/sales-summary-csv';

export async function exportSalesSummary(data: SalesSummaryCsvData) {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Fitur berbagi file tidak tersedia pada perangkat ini.');
  }

  const file = new File(Paths.cache, createSalesSummaryFilename(data.filter));
  file.create({ overwrite: true });
  await file.write(buildSalesSummaryCsv(data));

  if (!file.exists || file.size === 0) {
    throw new Error('File spreadsheet kosong setelah dibuat.');
  }

  await Sharing.shareAsync(file.uri, {
    dialogTitle: 'Ekspor ringkasan penjualan',
    mimeType: 'text/csv',
    UTI: 'public.comma-separated-values-text',
  });
}
