import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { ProductImageSelection } from '@/data/product-image-selection';

// Foto dari kamera/galeri bisa beresolusi ribuan piksel dan berukuran
// beberapa MB. Di web foto disimpan sebagai base64 di database, jadi
// ukuran itu ikut terbawa setiap katalog dimuat. Kecilkan dulu ke ukuran
// yang masih jauh lebih besar dari tampilan kartu produk/profil.
export async function resizeImageSelection(
  image: ProductImageSelection,
  maxDimension: number,
): Promise<ProductImageSelection> {
  const longestSide = Math.max(image.width ?? 0, image.height ?? 0);
  if (longestSide > 0 && longestSide <= maxDimension) return image;

  const context = ImageManipulator.manipulate(image.uri);
  context.resize(
    (image.width ?? 0) >= (image.height ?? 0)
      ? { width: maxDimension }
      : { height: maxDimension },
  );

  const rendered = await context.renderAsync();
  try {
    const saved = await rendered.saveAsync({
      format: SaveFormat.JPEG,
      compress: 0.8,
      base64: process.env.EXPO_OS === 'web',
    });
    return {
      uri: saved.uri,
      base64: saved.base64,
      mimeType: 'image/jpeg',
      width: saved.width,
      height: saved.height,
    };
  } finally {
    rendered.release();
    context.release();
  }
}
