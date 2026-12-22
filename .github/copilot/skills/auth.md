# Local Auth (Offline PIN Lock)

eilaf-pos has **no online sign-in**. The app works fully offline. Access control is an optional, local 4-digit PIN.

## Behaviour

- **No PIN configured** → the app opens directly, no lock screen.
- **PIN configured** → `LockScreen` is shown on launch and whenever the user locks the app (sidebar "Lock" or Settings → Preferences → Security → Lock now).
- Users set, change, or remove the PIN in **Settings → Preferences → Security**. Changing/removing requires the current PIN.
- After 5 wrong attempts, PIN entry is blocked for 30 seconds (enforced in the main process).

## Storage

- The PIN is never stored in plain text. `src/main/ipc/auth.ts` stores a salted `scrypt` hash in `app_settings` under `auth_pin_hash` / `auth_pin_salt`.
- All `auth_*` keys are filtered out of `settings:get-all` and cannot be written through `settings:set`, so the renderer never sees the hash.
- Because the PIN lives in the SQLite DB, restoring a backup also restores that backup's PIN state.

## Layers

| Layer    | File                                            | Responsibility                                         |
| -------- | ----------------------------------------------- | ------------------------------------------------------ |
| Main     | `src/main/ipc/auth.ts`                          | `auth:status`, `auth:verify-pin`, `auth:set-pin`, `auth:remove-pin` |
| Preload  | `src/main/preload.ts` → `window.electron.auth`  | IPC bridge                                             |
| Service  | `src/renderer/services/db.ts` → `authApi`       | Typed wrappers returning `PinResult`                   |
| Context  | `src/renderer/contexts/AuthContext.tsx`         | `pinEnabled`, `unlocked`, `unlock`, `lock`, `setPin`, `removePin` |
| UI       | `pages/auth/LockScreen.tsx`, `components/ui/PinInput.tsx`, `pages/settings/components/PinModal.tsx` | Lock screen, PIN entry, PIN management |

## Rules

- Never add network-based authentication or a hosted auth provider.
- Never send the PIN or its hash anywhere outside the main process.
- Gate the app on `unlocked` from `useAuth()`; show lock actions only when `pinEnabled` is true.
