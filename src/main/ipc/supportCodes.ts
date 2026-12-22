import crypto from 'crypto';

/**
 * Offline challenge/response codes issued by Eilaf Labs.
 *
 * The app shows an 8-character request code. The developer derives the
 * matching response with `scripts/support-code.js`, which uses the same
 * build-time secret. Used for device registration and PIN reset.
 *
 * Keep the derivation in sync with scripts/support-code.js.
 */

export const SUPPORT_SECRET = process.env.PIN_RESET_SECRET ?? '';

export type CodePurpose = 'activate' | 'pin-reset';

const BASE32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // Crockford, no I/L/O/U
export const CODE_LENGTH = 8;

export function toBase32(bytes: Buffer, length = CODE_LENGTH): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5 && out.length < length) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  return out;
}

export function normalizeCode(code: unknown): string {
  return typeof code === 'string'
    ? code.toUpperCase().replace(/[^0-9A-Z]/g, '')
    : '';
}

export function formatCode(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

export function deriveCode(purpose: CodePurpose, requestCode: string): string {
  const mac = crypto
    .createHmac('sha256', SUPPORT_SECRET)
    .update(`eilaf-${purpose}:${requestCode}`)
    .digest();
  return toBase32(mac.subarray(0, 5));
}

/** Constant-time check of a typed response against the expected code. */
export function codeMatches(
  purpose: CodePurpose,
  requestCode: string,
  given: unknown,
): boolean {
  const expected = Buffer.from(deriveCode(purpose, requestCode));
  const actual = Buffer.from(normalizeCode(given));
  return (
    expected.length === actual.length &&
    crypto.timingSafeEqual(expected, actual)
  );
}
