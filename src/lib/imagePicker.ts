import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { MAX_UPLOAD_BYTES, UPLOAD_SETTINGS, base64Bytes, centeredCrop, type UploadKind } from './uploads';

export type ImageSourceChoice = 'library' | 'camera';

/** An image ready to show (`uri`) and to upload (`base64`, a JPEG). */
export type PickedImage = { uri: string; base64: string };

export type PickResult =
  | { status: 'picked'; image: PickedImage }
  | { status: 'canceled' }
  /** The user refused access to the photos or the camera. */
  | { status: 'denied' }
  /** The image could not be shrunk under the upload limit. */
  | { status: 'too-large' };

// Lower and lower JPEG quality until the image fits under the API's limit.
const QUALITIES = [0.7, 0.5, 0.35];

/**
 * Lets the user choose an image from the gallery or take a photo, then crops it to the
 * aspect of `kind` and shrinks it to a JPEG the API accepts (see UPLOAD_SETTINGS).
 */
export async function pickImage(source: ImageSourceChoice, kind: UploadKind): Promise<PickResult> {
  const { aspect, maxWidth } = UPLOAD_SETTINGS[kind];

  const permission =
    source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) return { status: 'denied' };

  // iOS can only crop to a square: other shapes are cropped afterwards, centred.
  const square = aspect[0] === aspect[1];
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: square || Platform.OS === 'android',
    aspect,
    quality: 1,
  };
  const result =
    source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets?.length) return { status: 'canceled' };

  const asset = result.assets[0];
  const context = ImageManipulator.manipulate(asset.uri);
  const crop = centeredCrop(asset.width, asset.height, aspect);
  if (crop.width !== asset.width || crop.height !== asset.height) context.crop(crop);
  if (crop.width > maxWidth) context.resize({ width: maxWidth });
  const rendered = await context.renderAsync();

  for (const compress of QUALITIES) {
    const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress, base64: true });
    if (saved.base64 && base64Bytes(saved.base64) <= MAX_UPLOAD_BYTES) {
      return { status: 'picked', image: { uri: saved.uri, base64: saved.base64 } };
    }
  }
  return { status: 'too-large' };
}
