import { Directory, File, Paths } from 'expo-file-system';
import type { ProductImageSelection } from '@/data/product-image-selection';
import { resizeImageSelection } from '@/data/image-resize';

const IMAGE_EXTENSIONS = new Set(['.avif', '.gif', '.heic', '.jpeg', '.jpg', '.png', '.webp']);

export async function persistProductImage(
  image: ProductImageSelection | null,
): Promise<string | null> {
  if (!image) return null;

  const directory = new Directory(Paths.document, 'product-images');
  directory.create({ idempotent: true, intermediates: true });

  const prepared = await resizeImageSelection(image, 800);
  const source = new File(prepared.uri);
  const sourceExtension = source.extension.toLowerCase();
  const extension = prepared.mimeType === 'image/jpeg'
    ? '.jpg'
    : IMAGE_EXTENSIONS.has(sourceExtension) ? sourceExtension : '.jpg';
  const uniqueName = `product-${Date.now()}-${Math.random().toString(36).slice(2, 10)}${extension}`;
  const destination = new File(directory, uniqueName);

  await source.copy(destination);
  return destination.uri;
}

export async function deleteProductImage(uri: string | null): Promise<void> {
  if (!uri || uri.startsWith('data:')) return;

  const file = new File(uri);
  if (file.exists) file.delete();
}
