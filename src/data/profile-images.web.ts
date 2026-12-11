import type { ProductImageSelection } from '@/data/product-image-selection';

export async function persistProfileImage(
  image: ProductImageSelection | null,
): Promise<string | null> {
  if (!image) return null;
  if (!image.base64) throw new Error('PROFILE_IMAGE_NOT_SAVED');

  return `data:image/jpeg;base64,${image.base64}`;
}

export async function deleteProfileImage(_uri: string | null): Promise<void> {}
