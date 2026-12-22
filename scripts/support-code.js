#!/usr/bin/env node
/**
 * Eilaf Labs — offline support code generator (developer use only).
 *
 *   Register a new device (code shown on the registration screen):
 *     node scripts/support-code.js activate 7KQ2-MX9D
 *
 *   Reset a forgotten PIN (code shown under "Forgot PIN?"):
 *     node scripts/support-code.js reset 7KQ2-MX9D
 *
 * Read back the code it prints. Activation codes only work on the computer
 * that showed the device code. Reset codes work once, for that request only.
 *
 * Needs the same PIN_RESET_SECRET the app was built with, from the
 * environment or the project's .env file. Never share the secret.
 *
 * Keep the derivation in sync with src/main/ipc/supportCodes.ts.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const BASE32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const PURPOSES = { activate: 'activate', reset: 'pin-reset' };

function loadSecret() {
  if (process.env.PIN_RESET_SECRET) return process.env.PIN_RESET_SECRET;
  const envPath = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(envPath)) return '';
  const line = fs
    .readFileSync(envPath, 'utf8')
    .split(/\r?\n/)
    .find((l) => /^\s*PIN_RESET_SECRET\s*=/.test(l));
  if (!line) return '';
  return line
    .slice(line.indexOf('=') + 1)
    .trim()
    .replace(/^["']|["']$/g, '');
}

function toBase32(bytes, length) {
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

const kind = (process.argv[2] || '').toLowerCase();
const request = (process.argv[3] || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
if (!PURPOSES[kind] || request.length !== 8) {
  console.error('Usage: node scripts/support-code.js <activate|reset> <CODE>');
  console.error('Example: node scripts/support-code.js activate 7KQ2-MX9D');
  process.exit(1);
}

const secret = loadSecret();
if (!secret) {
  console.error('PIN_RESET_SECRET not found in the environment or .env');
  process.exit(1);
}

const mac = crypto
  .createHmac('sha256', secret)
  .update(`eilaf-${PURPOSES[kind]}:${request}`)
  .digest();
const code = toBase32(mac.subarray(0, 5), 8);
const label = kind === 'activate' ? 'Activation code' : 'Reset code';

console.log(`${label}: ${code.slice(0, 4)}-${code.slice(4)}`);
