# Local Auth (Device Registration + Offline PIN Lock)

eilaf-pos has **no online sign-in**. The app works fully offline. Each install is registered once with a code from Eilaf Labs, and access is protected by an optional, local 4-digit PIN.

## Device registration (first run)

Every install must be registered once before use, offline:

1. On first launch `ActivationScreen` shows a **device code** derived from the computer's hardware ID (macOS `IOPlatformUUID`, Windows `MachineGuid`, Linux `/etc/machine-id`), plus Eilaf Labs' contact.
2. The shop calls Eilaf Labs and reads the device code.
3. The developer runs `node scripts/support-code.js activate 7KQ2-MX9D` and reads back the **activation code**.
4. The shop enters it; it is saved to `activation.key` in userData and re-checked against this machine on every start.

- The activation code only matches that machine's device code, so it does not work on other computers, and a copied `activation.key` is rejected.
- Reinstalling on the same computer shows the same device code, so the same activation code works again.
- `activation.key` lives outside the database, so backups and restores never carry it.
- Builds without `PIN_RESET_SECRET` (local dev only) skip registration. Production builds require the secret.
- Wrong activation codes: 5 tries, then a 30-second wait.
- Main: `src/main/ipc/activation.ts` (`activation:status`, `activation:activate`). Context: `activated`, `activate`. `App.tsx` shows `ActivationScreen` before anything else.

## Behaviour

- **No PIN configured** → the app opens directly, no lock screen.
- **PIN configured** → `LockScreen` is shown on launch and whenever the user locks the app (sidebar "Lock" or Settings → Preferences → Security → Lock now).
- Users set, change, or remove the PIN in **Settings → Preferences → Security**. Changing/removing requires the current PIN.
- After 5 wrong attempts, PIN entry is blocked for 30 seconds (enforced in the main process). Reset-code attempts share the same limit.

## Forgotten PIN — offline developer reset

Works with no internet, using a challenge/response code:

1. The shop taps **Forgot PIN?** on the lock screen. It shows a random one-time **request code** (e.g. `7KQ2-MX9D`) and Eilaf Labs' contact.
2. The shop calls Eilaf Labs and reads the request code.
3. The developer runs `node scripts/support-code.js reset 7KQ2-MX9D` and reads back the **reset code**.
4. The shop enters it. The PIN is removed and the app opens.

- Reset code = first 40 bits of `HMAC-SHA256(PIN_RESET_SECRET, "eilaf-pin-reset:" + requestCode)`, Crockford base32. Activation codes use the prefix `"eilaf-activate:"`. The derivation exists in `src/main/ipc/supportCodes.ts` and `scripts/support-code.js` — keep them in sync.
- The request code is held in memory only and is single-use, so a reset code can't be reused or used on another device.
- `PIN_RESET_SECRET` is injected at build time into the main process (`.erb/configs/webpack.config.main.*.ts`). It must never be committed. Production builds fail if it is missing. CI reads it from the `PIN_RESET_SECRET` repository secret.
- Changing the secret invalidates activation and reset codes for apps built with the old one (registered devices would need registering again), so keep it stable and backed up.

## Storage

- The PIN is never stored in plain text. `src/main/ipc/auth.ts` stores a salted `scrypt` hash in `app_settings` under `auth_pin_hash` / `auth_pin_salt`.
- All `auth_*` keys are filtered out of `settings:get-all` and cannot be written through `settings:set`, so the renderer never sees the hash.
- Because the PIN lives in the SQLite DB, restoring a backup also restores that backup's PIN state.

## Layers

| Layer    | File                                            | Responsibility                                         |
| -------- | ----------------------------------------------- | ------------------------------------------------------ |
| Main     | `src/main/ipc/auth.ts`, `activation.ts`, `supportCodes.ts`                          | `auth:status`, `auth:verify-pin`, `auth:set-pin`, `auth:remove-pin`, `auth:reset-info`, `auth:reset-with-code` |
| Preload  | `src/main/preload.ts` → `window.electron.auth`  | IPC bridge                                             |
| Service  | `src/renderer/services/db.ts` → `authApi`       | Typed wrappers returning `PinResult`                   |
| Context  | `src/renderer/contexts/AuthContext.tsx`         | `pinEnabled`, `unlocked`, `unlock`, `lock`, `setPin`, `removePin`, `resetWithCode` |
| UI       | `pages/auth/ActivationScreen.tsx`, `pages/auth/LockScreen.tsx`, `components/ui/PinInput.tsx`, `pages/settings/components/PinModal.tsx` | Lock screen, PIN entry, PIN management |

## Rules

- Never add network-based authentication or a hosted auth provider.
- Never send the PIN or its hash anywhere outside the main process.
- Gate the app on `activated`, then `unlocked`, from `useAuth()`; show lock actions only when `pinEnabled` is true.
