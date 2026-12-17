import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { pickImage } from '@/lib/imagePicker';
import { base64Bytes, centeredCrop } from '@/lib/uploads';

const mockSave = jest.fn();
const mockContext: { crop: jest.Mock; resize: jest.Mock; renderAsync: jest.Mock } = {
  crop: jest.fn(() => mockContext),
  resize: jest.fn(() => mockContext),
  renderAsync: jest.fn(async () => ({ saveAsync: mockSave })),
};
jest.mock('expo-image-manipulator', () => ({
  ImageManipulator: { manipulate: jest.fn(() => mockContext) },
  SaveFormat: { JPEG: 'jpeg' },
}));
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));

const picker = ImagePicker as jest.Mocked<typeof ImagePicker>;
const granted = { granted: true } as never;

const asset = (width: number, height: number) =>
  ({ canceled: false, assets: [{ uri: 'file:///photo.jpg', width, height }] }) as never;

/** Base64 of `bytes` bytes. */
const b64 = (bytes: number) => 'A'.repeat(Math.ceil((bytes * 4) / 3));

beforeEach(() => {
  jest.clearAllMocks();
  picker.requestMediaLibraryPermissionsAsync.mockResolvedValue(granted);
  picker.requestCameraPermissionsAsync.mockResolvedValue(granted);
  mockSave.mockResolvedValue({ uri: 'file:///small.jpg', base64: b64(50_000) });
});

describe('pickImage', () => {
  it('crops a photo to a square avatar, shrinks it to 512 px and saves a JPEG', async () => {
    picker.launchImageLibraryAsync.mockResolvedValue(asset(3000, 4000));
    const result = await pickImage('library', 'avatar');

    expect(result).toEqual({ status: 'picked', image: { uri: 'file:///small.jpg', base64: b64(50_000) } });
    expect(picker.launchImageLibraryAsync).toHaveBeenCalledWith(
      expect.objectContaining({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1] }),
    );
    expect(mockContext.crop).toHaveBeenCalledWith({ originX: 0, originY: 500, width: 3000, height: 3000 });
    expect(mockContext.resize).toHaveBeenCalledWith({ width: 512 });
    expect(mockSave).toHaveBeenCalledWith({ format: 'jpeg', compress: 0.7, base64: true });
  });

  it('uses the camera when asked', async () => {
    picker.launchCameraAsync.mockResolvedValue(asset(512, 512));
    await pickImage('camera', 'avatar');
    expect(picker.requestCameraPermissionsAsync).toHaveBeenCalled();
    expect(picker.launchCameraAsync).toHaveBeenCalled();
    expect(mockContext.crop).not.toHaveBeenCalled();
    expect(mockContext.resize).not.toHaveBeenCalled();
  });

  it('does not use the square-only iOS editor for book covers', async () => {
    const realOS = Platform.OS;
    Platform.OS = 'ios';
    try {
      picker.launchImageLibraryAsync.mockResolvedValue(asset(1000, 1000));
      await pickImage('library', 'book-cover');
      expect(picker.launchImageLibraryAsync).toHaveBeenCalledWith(expect.objectContaining({ allowsEditing: false }));
      expect(mockContext.crop).toHaveBeenCalledWith({ originX: 166, originY: 0, width: 667, height: 1000 });
    } finally {
      Platform.OS = realOS;
    }
  });

  it('answers denied without opening the picker when access is refused', async () => {
    picker.requestMediaLibraryPermissionsAsync.mockResolvedValue({ granted: false } as never);
    expect(await pickImage('library', 'avatar')).toEqual({ status: 'denied' });
    expect(picker.launchImageLibraryAsync).not.toHaveBeenCalled();
  });

  it('answers canceled when the user closes the picker', async () => {
    picker.launchImageLibraryAsync.mockResolvedValue({ canceled: true, assets: null } as never);
    expect(await pickImage('library', 'avatar')).toEqual({ status: 'canceled' });
  });

  it('lowers the quality until the image fits under 300 KB', async () => {
    picker.launchImageLibraryAsync.mockResolvedValue(asset(512, 512));
    mockSave
      .mockResolvedValueOnce({ uri: 'a', base64: b64(400_000) })
      .mockResolvedValueOnce({ uri: 'b', base64: b64(200_000) });
    const result = await pickImage('library', 'avatar');
    expect(result).toMatchObject({ status: 'picked', image: { uri: 'b' } });
    expect(mockSave.mock.calls.map(([o]) => o.compress)).toEqual([0.7, 0.5]);
  });

  it('gives up when the image never fits', async () => {
    picker.launchImageLibraryAsync.mockResolvedValue(asset(512, 512));
    mockSave.mockResolvedValue({ uri: 'a', base64: b64(400_000) });
    expect(await pickImage('library', 'avatar')).toEqual({ status: 'too-large' });
  });
});

describe('upload helpers', () => {
  it('counts the bytes of a base64 string', () => {
    expect(base64Bytes(Buffer.alloc(10).toString('base64'))).toBe(10);
    expect(base64Bytes(Buffer.alloc(11).toString('base64'))).toBe(11);
    expect(base64Bytes(Buffer.alloc(12).toString('base64'))).toBe(12);
  });

  it('crops the centre of an image to an aspect ratio', () => {
    expect(centeredCrop(400, 300, [1, 1])).toEqual({ originX: 50, originY: 0, width: 300, height: 300 });
    expect(centeredCrop(300, 400, [4, 3])).toEqual({ originX: 0, originY: 87, width: 300, height: 225 });
  });
});
