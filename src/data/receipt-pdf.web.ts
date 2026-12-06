import type { SaleTransaction } from '@/data/transactions';

export { formatReceiptDate, formatRupiah } from '@/data/receipt-format';

export async function createReceiptPdf(_transaction: SaleTransaction): Promise<string> {
  throw new Error('Pembuatan dan berbagi PDF struk menggunakan file lokal hanya tersedia di aplikasi Android/iOS.');
}
