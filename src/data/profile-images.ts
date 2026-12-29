import { Directory, File, Paths } from 'expo-file-system';
import type { ProductImageSelection } from '@/data/product-image-selection';
import { resizeImageSelection } from '@/data/image-resize';

const IMAGE_EXTENSIONS = new Set(['.avif', '.gif', '.heic', '.jpeg', '.jpg', '.png', '.webp']);
const PROFILE_IMAGE_DIRECTORY = 'profile-images';

export async function persistProfileImage(
  image: ProductImageSelection | null,
): Promise<string | null> {
  if (!image) return null;

  const directory = new Directory(Paths.document, PROFILE_IMAGE_DIRECTORY);
  directory.create({ idempotent: true, intermediates: true });

  const prepared = await resizeImageSelection(image, 512);
  const source = new File(prepared.uri);
  const sourceExtension = source.extension.toLowerCase();
  const extension = prepared.mimeType === 'image/jpeg'
    ? '.jpg'
    : IMAGE_EXTENSIONS.has(sourceExtension) ? sourceExtension : '.jpg';
  const uniqueName = `profile-${Date.now()}-${Math.random().toString(36).slice(2, 10)}${extension}`;
  const destination = new File(directory, uniqueName);

  await source.copy(destination);
  if (!destination.exists) throw new Error('PROFILE_IMAGE_NOT_SAVED');
  return destination.uri;
}

export async function deleteProfileImage(uri: string | null): Promise<void> {
  if (!uri || uri.startsWith('data:')) return;

  const directory = new Directory(Paths.document, PROFILE_IMAGE_DIRECTORY);
  const directoryUri = directory.uri.replace(/\/+$/, '');
  if (!uri.startsWith(`${directoryUri}/`)) return;

  const file = new File(uri);
  if (file.exists) file.delete();
}
