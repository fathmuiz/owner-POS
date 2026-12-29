import type { ImagePickerAsset } from 'expo-image-picker';

export type ProductImageSelection = Pick<
  ImagePickerAsset,
  'uri' | 'base64' | 'mimeType' | 'width' | 'height'
>;
