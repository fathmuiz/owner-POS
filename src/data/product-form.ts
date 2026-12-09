import type { ProductCategory } from '@/data/pos-products';

export const PRODUCT_CATEGORIES: readonly ProductCategory[] = ['Makanan', 'Minuman', 'Paket Portal'];

export type ProductFormFieldName = 'name' | 'category' | 'price' | 'costPrice' | 'stock';
export type ProductFormErrors = Partial<Record<ProductFormFieldName, string>>;

export type ProductFormValues = {
  name: string;
  category: ProductCategory | null;
  priceText: string;
  costPriceText: string;
  stockText: string;
};

export type ValidatedProductForm = {
  errors: ProductFormErrors;
  price: number | null;
  costPrice: number | null;
  stock: number;
};

export function formatAmountInput(value: string) {
  const digits = value.replace(/\D/g, '');
  if (!digits) return '';

  const amount = Number(digits);
  return Number.isSafeInteger(amount) ? amount.toLocaleString('id-ID') : digits;
}

export function parseAmount(value: string): number | null {
  const digits = value.replace(/\D/g, '');
  if (!digits) return null;

  const amount = Number(digits);
  return Number.isSafeInteger(amount) ? amount : null;
}

export function validateProductForm(values: ProductFormValues): ValidatedProductForm {
  const errors: ProductFormErrors = {};
  const price = parseAmount(values.priceText);
  const costPrice = values.costPriceText.trim() ? parseAmount(values.costPriceText) : 0;
  const stock = values.stockText.trim() ? Number(values.stockText) : 0;

  if (!values.name.trim()) errors.name = 'Nama produk wajib diisi.';
  if (!values.category) errors.category = 'Pilih kategori produk.';
  if (price === null || price <= 0) {
    errors.price = 'Masukkan harga penjualan lebih dari Rp0.';
  }
  if (costPrice === null || costPrice < 0) {
    errors.costPrice = 'Harga modal harus berupa nominal yang valid.';
  }
  if (!Number.isSafeInteger(stock) || stock < 0) {
    errors.stock = 'Stok harus berupa bilangan bulat nol atau lebih.';
  }

  return { errors, price, costPrice, stock };
}
