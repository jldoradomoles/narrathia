import { expo } from '../../app.json';

type Plugin = string | (string | Record<string, unknown>)[];
const plugins = expo.plugins as Plugin[];
const optionsOf = (name: string) =>
  plugins.find((p): p is (string | Record<string, unknown>)[] => Array.isArray(p) && p[0] === name)?.[1];

describe('app.json', () => {
  it('does not request microphone access', () => {
    expect(optionsOf('expo-camera')).toMatchObject({
      microphonePermission: false,
      recordAudioAndroid: false,
    });
  });

  it('explains in Spanish why the camera is needed', () => {
    expect(optionsOf('expo-camera')).toMatchObject({
      cameraPermission: 'Narrathia usa la cámara para leer el código de barras de tus libros.',
    });
  });

  it('explains in Spanish why the image picker needs the photos and the camera, without the microphone', () => {
    expect(optionsOf('expo-image-picker')).toEqual({
      photosPermission: 'Narrathia usa tus fotos para que elijas una imagen, como tu foto de perfil.',
      cameraPermission: 'Narrathia usa la cámara para que hagas una foto, como tu foto de perfil.',
      microphonePermission: false,
    });
  });

  it('requires Android 10 (API 29) or later', () => {
    expect(optionsOf('expo-build-properties')).toMatchObject({
      android: { minSdkVersion: 29 },
    });
  });
});
