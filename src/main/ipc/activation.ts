import crypto from 'crypto';
import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { app, ipcMain } from 'electron';
import {
  CODE_LENGTH,
  SUPPORT_SECRET,
  codeMatches,
  formatCode,
  normalizeCode,
  toBase32,
} from './supportCodes';
import type { PinResult } from './auth';

/**
 * Offline device registration.
 *
 * Before first use the app shows a device code derived from this computer's
 * hardware ID. The shop reads it to Eilaf Labs, who replies with an
 * activation code from `scripts/support-code.js activate <code>`.
 *
 * The activation is stored in its own file in userData (not in the
 * database), so backups and restores never carry it to another machine.
 * On every start the stored code is re-checked against this machine, so a
 * file copied from another computer does not work.
 *
 * Builds without a secret (local development only — production builds
 * require one) skip registration.
 */

const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 30_000;
let failedAttempts = 0;
let lockedUntil = 0;

let cachedDeviceCode: string | null = null;

const activationPath = () =>
  path.join(app.getPath('userData'), 'activation.key');

function run(cmd: string, args: string[]): string {
  try {
    return execFileSync(cmd, args, {
      encoding: 'utf8',
      timeout: 5000,
      windowsHide: true,
    });
  } catch {
    return '';
  }
}

function readFile(file: string): string {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return '';
  }
}

/** Stable OS-level machine identifier; survives app reinstalls. */
function rawMachineId(): string {
  let id = '';
  if (process.platform === 'darwin') {
    const out = run('ioreg', ['-rd1', '-c', 'IOPlatformExpertDevice']);
    id = /"IOPlatformUUID"\s*=\s*"([^"]+)"/.exec(out)?.[1] ?? '';
  } else if (process.platform === 'win32') {
    const out = run('reg', [
      'query',
      'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Cryptography',
      '/v',
      'MachineGuid',
      '/reg:64',
    ]);
    id = /MachineGuid\s+REG_SZ\s+(\S+)/i.exec(out)?.[1] ?? '';
  } else {
    id =
      readFile('/etc/machine-id').trim() ||
      readFile('/var/lib/dbus/machine-id').trim();
  }
  if (id) return id;

  // Fallback: hardware-ish facts that rarely change.
  const macs = Object.values(os.networkInterfaces())
    .flat()
    .filter((n) => n && !n.internal && n.mac !== '00:00:00:00:00:00')
    .map((n) => n!.mac)
    .sort();
  return [os.hostname(), os.cpus()[0]?.model ?? '', macs[0] ?? ''].join('|');
}

function deviceCode(): string {
  if (!cachedDeviceCode) {
    const digest = crypto
      .createHash('sha256')
      .update(`eilaf-device:${rawMachineId().toLowerCase()}`)
      .digest();
    cachedDeviceCode = toBase32(digest.subarray(0, 5));
  }
  return cachedDeviceCode;
}

function isActivated(): boolean {
  if (!SUPPORT_SECRET) return true;
  return codeMatches('activate', deviceCode(), readFile(activationPath()));
}

function activate(code: unknown): PinResult {
  const now = Date.now();
  if (now < lockedUntil) {
    return { ok: false, reason: 'locked', retryAfterMs: lockedUntil - now };
  }
  if (isActivated()) return { ok: true };
  if (normalizeCode(code).length !== CODE_LENGTH) {
    return { ok: false, reason: 'format' };
  }
  if (codeMatches('activate', deviceCode(), code)) {
    failedAttempts = 0;
    fs.writeFileSync(activationPath(), normalizeCode(code), 'utf8');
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

export function registerActivationHandlers(): void {
  ipcMain.handle('activation:status', () => {
    const activated = isActivated();
    return {
      activated,
      deviceCode: activated ? null : formatCode(deviceCode()),
    };
  });

  ipcMain.handle('activation:activate', (_, code: unknown) => activate(code));
}
