import crypto from 'crypto';
import { ipcMain } from 'electron';
import { getDb } from '../db/database';

/**
 * Local, offline-only app lock.
 *
 * The PIN is optional. When no PIN is configured the app is open.
 * The PIN is stored as a salted scrypt hash in `app_settings` under
 * keys prefixed with `auth_`, which are never exposed to the renderer.
 */

export const AUTH_KEY_PREFIX = 'auth_';
const PIN_HASH_KEY = 'auth_pin_hash';
const PIN_SALT_KEY = 'auth_pin_salt';
const PIN_PATTERN = /^\d{4}$/;

const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 30_000;

let failedAttempts = 0;
let lockedUntil = 0;

export type PinResult =
  | { ok: true }
  | { ok: false; reason: 'invalid' | 'format' | 'locked'; retryAfterMs?: number };

function getSetting(key: string): string | null {
  const row = getDb()
    .prepare('SELECT value FROM app_settings WHERE key = ?')
    .get(key) as { value: string } | undefined;
  return row?.value ? row.value : null;
}

function hashPin(pin: string, salt: string): string {
  return crypto.scryptSync(pin, salt, 32).toString('hex');
}

function isPinEnabled(): boolean {
  return getSetting(PIN_HASH_KEY) !== null;
}

function checkPin(pin: unknown): PinResult {
  const now = Date.now();
  if (now < lockedUntil) {
    return { ok: false, reason: 'locked', retryAfterMs: lockedUntil - now };
  }
  if (typeof pin !== 'string' || !PIN_PATTERN.test(pin)) {
    return { ok: false, reason: 'format' };
  }

  const hash = getSetting(PIN_HASH_KEY);
  const salt = getSetting(PIN_SALT_KEY);
  if (!hash || !salt) return { ok: true };

  const expected = Buffer.from(hash, 'hex');
  const actual = Buffer.from(hashPin(pin, salt), 'hex');
  if (
    expected.length === actual.length &&
    crypto.timingSafeEqual(expected, actual)
  ) {
    failedAttempts = 0;
    return { ok: true };
  }

  failedAttempts += 1;
  if (failedAttempts >= MAX_ATTEMPTS) {
    failedAttempts = 0;
    lockedUntil = now + LOCKOUT_MS;
    return { ok: false, reason: 'locked', retryAfterMs: LOCKOUT_MS };
  }
  return { ok: false, reason: 'invalid' };
}

function writePin(pin: string | null): void {
  const db = getDb();
  const upsert = db.prepare(
    `INSERT INTO app_settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
  );
  db.transaction(() => {
    if (pin === null) {
      db.prepare('DELETE FROM app_settings WHERE key IN (?, ?)').run(
        PIN_HASH_KEY,
        PIN_SALT_KEY,
      );
      return;
    }
    const salt = crypto.randomBytes(16).toString('hex');
    upsert.run(PIN_SALT_KEY, salt);
    upsert.run(PIN_HASH_KEY, hashPin(pin, salt));
  })();
}

export function registerAuthHandlers(): void {
  ipcMain.handle('auth:status', () => ({ pinEnabled: isPinEnabled() }));

  ipcMain.handle('auth:verify-pin', (_, pin: unknown) => checkPin(pin));

  // Set or change the PIN. When a PIN already exists, the current one is required.
  ipcMain.handle(
    'auth:set-pin',
    (_, currentPin: unknown, newPin: unknown): PinResult => {
      if (typeof newPin !== 'string' || !PIN_PATTERN.test(newPin)) {
        return { ok: false, reason: 'format' };
      }
      if (isPinEnabled()) {
        const check = checkPin(currentPin);
        if (!check.ok) return check;
      }
      writePin(newPin);
      return { ok: true };
    },
  );

  ipcMain.handle('auth:remove-pin', (_, currentPin: unknown): PinResult => {
    if (!isPinEnabled()) return { ok: true };
    const check = checkPin(currentPin);
    if (!check.ok) return check;
    writePin(null);
    return { ok: true };
  });
}
