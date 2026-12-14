import { clerkErrorMessage } from '@/lib/clerkErrors';

// Shape of the ClerkAPIResponseError that signUp/signIn return on a 4xx.
function apiError(code: string, longMessage = 'English message', meta: Record<string, unknown> = {}) {
  return {
    code: 'api_response_error',
    message: 'Unprocessable Entity',
    longMessage: 'Unprocessable Entity',
    errors: [{ code, message: longMessage, longMessage, meta }],
  };
}

describe('clerkErrorMessage', () => {
  it('says the minimum password length in Spanish, with the number Clerk asks for', () => {
    const err = apiError('form_password_length_too_short', 'Passwords must be 15 characters or more.');
    expect(clerkErrorMessage(err)).toBe('La contraseña debe tener al menos 15 caracteres.');
  });

  it('falls back to a length message without a number when Clerk gives none', () => {
    const err = apiError('form_password_length_too_short', 'Password is too short.');
    expect(clerkErrorMessage(err)).toBe('La contraseña es demasiado corta.');
  });

  it.each([
    ['form_password_pwned', 'Esta contraseña aparece en filtraciones de datos conocidas. Elige otra.'],
    ['form_identifier_exists', 'Ya existe una cuenta con este correo. Inicia sesión.'],
    ['form_identifier_not_found', 'No hay ninguna cuenta con este correo.'],
    ['form_password_incorrect', 'La contraseña no es correcta.'],
    ['form_code_incorrect', 'El código no es correcto.'],
    ['verification_expired', 'El código ha caducado. Pide uno nuevo.'],
    ['too_many_requests', 'Demasiados intentos. Espera un momento y vuelve a probar.'],
  ])('translates %s', (code, expected) => {
    expect(clerkErrorMessage(apiError(code))).toBe(expected);
  });

  it('tells which field has an invalid format', () => {
    const err = apiError('form_param_format_invalid', 'is invalid', { paramName: 'email_address' });
    expect(clerkErrorMessage(err)).toBe('El correo electrónico no es válido.');
  });

  it('reads the code of a plain ClerkError without an errors list', () => {
    expect(clerkErrorMessage({ code: 'form_code_incorrect', message: 'Incorrect code' })).toBe(
      'El código no es correcto.',
    );
  });

  it('never shows Clerk’s English text for an unknown code', () => {
    const err = apiError('some_new_code', 'Something in English');
    expect(clerkErrorMessage(err)).toBe('Ha ocurrido un error. Inténtalo de nuevo.');
    expect(clerkErrorMessage(err, 'Error al registrarse con Google')).toBe('Error al registrarse con Google');
  });

  it('handles values that are not Clerk errors', () => {
    expect(clerkErrorMessage(undefined)).toBe('Ha ocurrido un error. Inténtalo de nuevo.');
    expect(clerkErrorMessage(new Error('boom'))).toBe('Ha ocurrido un error. Inténtalo de nuevo.');
  });
});
