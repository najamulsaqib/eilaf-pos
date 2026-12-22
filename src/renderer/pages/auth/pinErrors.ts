import type { TFunction } from 'i18next';
import type { PinResult } from '@services/db';

export function pinErrorMessage(
  t: TFunction,
  result: Extract<PinResult, { ok: false }>,
): string {
  if (result.reason === 'locked') {
    return t('auth.pin.locked', {
      seconds: Math.ceil((result.retryAfterMs ?? 0) / 1000),
    });
  }
  if (result.reason === 'format') return t('auth.pin.format');
  return t('auth.pin.invalid');
}
