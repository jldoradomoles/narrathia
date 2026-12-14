// Spanish messages for the errors Clerk returns in the sign-up and sign-in flows.
// Clerk's own texts are in English and not stable, so we match on `code` instead.

const DEFAULT_MESSAGE = 'Ha ocurrido un error. Inténtalo de nuevo.';

const INVALID_FIELD: Record<string, string> = {
  email_address: 'El correo electrónico no es válido.',
  identifier: 'El correo electrónico no es válido.',
  password: 'La contraseña no es válida.',
  code: 'El código no es válido.',
};

const MESSAGES: Record<string, string> = {
  form_password_pwned: 'Esta contraseña aparece en filtraciones de datos conocidas. Elige otra.',
  form_password_not_strong_enough: 'La contraseña es demasiado débil. Prueba con una más larga o variada.',
  form_password_validation_failed: 'La contraseña no cumple los requisitos.',
  form_password_length_too_long: 'La contraseña es demasiado larga.',
  form_password_size_in_bytes_exceeded: 'La contraseña es demasiado larga.',
  form_password_incorrect: 'La contraseña no es correcta.',
  form_identifier_exists: 'Ya existe una cuenta con este correo. Inicia sesión.',
  form_identifier_not_found: 'No hay ninguna cuenta con este correo.',
  form_param_missing: 'Rellena todos los campos.',
  form_param_nil: 'Rellena todos los campos.',
  form_code_incorrect: 'El código no es correcto.',
  verification_expired: 'El código ha caducado. Pide uno nuevo.',
  verification_failed: 'Has superado el número de intentos. Pide un código nuevo.',
  too_many_requests: 'Demasiados intentos. Espera un momento y vuelve a probar.',
  user_locked: 'La cuenta está bloqueada temporalmente por demasiados intentos.',
  strategy_for_user_invalid: 'Esta cuenta usa otro método de acceso, como Google.',
  session_exists: 'Ya has iniciado sesión.',
  captcha_invalid: 'No hemos podido comprobar que no eres un robot. Inténtalo de nuevo.',
  captcha_missing_token: 'No hemos podido comprobar que no eres un robot. Inténtalo de nuevo.',
  captcha_unavailable: 'No hemos podido comprobar que no eres un robot. Inténtalo de nuevo.',
};

type ErrorDetail = { code?: string; message?: string; longMessage?: string; meta?: { paramName?: string } };

function firstDetail(err: unknown): ErrorDetail | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const list = (err as { errors?: unknown }).errors;
  if (Array.isArray(list) && list.length > 0 && list[0] && typeof list[0] === 'object') {
    return list[0] as ErrorDetail;
  }
  return err as ErrorDetail;
}

/**
 * Turns an error from Clerk (the `error` returned by `signUp`/`signIn`, an item of
 * `errors.global`, or what `startSSOFlow` throws) into a message in Spanish.
 * Unknown codes get `fallback`, never Clerk's English text.
 */
export function clerkErrorMessage(err: unknown, fallback = DEFAULT_MESSAGE): string {
  const detail = firstDetail(err);
  const code = detail?.code;
  if (!code) return fallback;

  if (code === 'form_password_length_too_short') {
    const min = `${detail.longMessage ?? ''} ${detail.message ?? ''}`.match(/\d+/)?.[0];
    return min ? `La contraseña debe tener al menos ${min} caracteres.` : 'La contraseña es demasiado corta.';
  }

  if (code === 'form_param_format_invalid') {
    return INVALID_FIELD[detail.meta?.paramName ?? ''] ?? 'Algún dato no tiene un formato válido.';
  }

  return MESSAGES[code] ?? fallback;
}
