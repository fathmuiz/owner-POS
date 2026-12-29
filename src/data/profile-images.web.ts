import type { ProductImageSelection } from '@/data/product-image-selection';
import { resizeImageSelection } from '@/data/image-resize';

export async function persistProfileImage(
  image: ProductImageSelection | null,
): Promise<string | null> {
  if (!image) return null;

  const prepared = await resizeImageSelection(image, 512);
  if (!prepared.base64) throw new Error('PROFILE_IMAGE_NOT_SAVED');

  return `data:image/jpeg;base64,${prepared.base64}`;
}

export async function deleteProfileImage(_uri: string | null): Promise<void> {}
