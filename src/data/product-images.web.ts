import type { ProductImageSelection } from '@/data/product-image-selection';

export async function persistProductImage(
  image: ProductImageSelection | null,
): Promise<string | null> {
  if (!image) return null;
  if (!image.base64) throw new Error('Data foto tidak tersedia. Pilih foto kembali.');

  return `data:image/jpeg;base64,${image.base64}`;
}

export async function deleteProductImage(_uri: string | null): Promise<void> {}
