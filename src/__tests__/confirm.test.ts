import { Alert, Platform, type AlertButton } from 'react-native';
import { confirmAction } from '@/lib/confirm';

const OPTIONS = { title: '¿Cerrar sesión?', confirmText: 'Cerrar sesión', cancelText: 'Cancelar' };

describe('confirmAction', () => {
  const realOS = Platform.OS;
  afterEach(() => {
    Platform.OS = realOS;
    jest.restoreAllMocks();
  });

  describe('on the web, where Alert does nothing', () => {
    beforeEach(() => {
      Platform.OS = 'web';
    });

    it.each([
      [true, true],
      [false, false],
    ])('uses the browser confirm dialog (answer %p → %p)', async (answer, expected) => {
      const confirm = jest.fn(() => answer);
      (globalThis as { confirm?: (msg: string) => boolean }).confirm = confirm;
      const alert = jest.spyOn(Alert, 'alert');

      await expect(confirmAction(OPTIONS)).resolves.toBe(expected);
      expect(confirm).toHaveBeenCalledWith('¿Cerrar sesión?');
      expect(alert).not.toHaveBeenCalled();
    });
  });

  describe('on iOS and Android', () => {
    const lastButtons = (spy: jest.SpyInstance) => spy.mock.calls.at(-1)![2] as AlertButton[];

    it('resolves true when the confirm button is pressed', async () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      const answer = confirmAction(OPTIONS);
      expect(alert).toHaveBeenCalledWith('¿Cerrar sesión?', undefined, expect.any(Array), expect.anything());
      lastButtons(alert).find((b) => b.text === 'Cerrar sesión')!.onPress!();
      await expect(answer).resolves.toBe(true);
    });

    it('resolves false when cancelled', async () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      const answer = confirmAction(OPTIONS);
      lastButtons(alert).find((b) => b.text === 'Cancelar')!.onPress!();
      await expect(answer).resolves.toBe(false);
    });

    it('resolves false when the dialog is dismissed without a choice (Android back)', async () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      const answer = confirmAction(OPTIONS);
      const options = alert.mock.calls.at(-1)![3] as { onDismiss?: () => void };
      options.onDismiss!();
      await expect(answer).resolves.toBe(false);
    });
  });
});
