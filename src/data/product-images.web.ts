import type { ProductImageSelection } from '@/data/product-image-selection';
import { resizeImageSelection } from '@/data/image-resize';

export async function persistProductImage(
  image: ProductImageSelection | null,
): Promise<string | null> {
  if (!image) return null;

  const prepared = await resizeImageSelection(image, 800);
  if (!prepared.base64) throw new Error('Data foto tidak tersedia. Pilih foto kembali.');

  return `data:image/jpeg;base64,${prepared.base64}`;
}

export async function deleteProductImage(_uri: string | null): Promise<void> {}
