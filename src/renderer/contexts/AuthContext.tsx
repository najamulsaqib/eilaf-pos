import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  ReactNode,
} from 'react';
import { activationApi, authApi, type PinResult } from '@services/db';

interface AuthContextValue {
  loading: boolean;
  /** Whether this device has been registered with Eilaf Labs. */
  activated: boolean;
  /** One-time device registration with a code from Eilaf Labs. */
  activate: (code: string) => Promise<PinResult>;
  /** Whether a local PIN has been configured. */
  pinEnabled: boolean;
  /** Whether the app is currently accessible (always true when no PIN is set). */
  unlocked: boolean;
  unlock: (pin: string) => Promise<PinResult>;
  lock: () => void;
  setPin: (currentPin: string | null, newPin: string) => Promise<PinResult>;
  removePin: (currentPin: string) => Promise<PinResult>;
  /** Developer reset: remove the PIN using a code from Eilaf Labs. */
  resetWithCode: (code: string) => Promise<PinResult>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [activated, setActivated] = useState(false);
  const [pinEnabled, setPinEnabled] = useState(false);
  const [unlocked, setUnlocked] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        // Fails closed: an unregistered or unreadable state shows the
        // registration screen.
        const activation = await activationApi.status();
        setActivated(activation.activated);
      } catch {
        setActivated(false);
      }
      try {
        const status = await authApi.status();
        setPinEnabled(status.pinEnabled);
        setUnlocked(!status.pinEnabled);
      } catch {
        // If status can't be read, fall back to open access rather than
        // locking the user out of their own local data.
        setUnlocked(true);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const activate = useCallback(async (code: string) => {
    const result = await activationApi.activate(code);
    if (result.ok) setActivated(true);
    return result;
  }, []);

  const unlock = useCallback(async (pin: string) => {
    const result = await authApi.verifyPin(pin);
    if (result.ok) setUnlocked(true);
    return result;
  }, []);

  const lock = useCallback(() => {
    if (pinEnabled) setUnlocked(false);
  }, [pinEnabled]);

  const setPin = useCallback(
    async (currentPin: string | null, newPin: string) => {
      const result = await authApi.setPin(currentPin, newPin);
      if (result.ok) setPinEnabled(true);
      return result;
    },
    [],
  );

  const removePin = useCallback(async (currentPin: string) => {
    const result = await authApi.removePin(currentPin);
    if (result.ok) {
      setPinEnabled(false);
      setUnlocked(true);
    }
    return result;
  }, []);

  const resetWithCode = useCallback(async (code: string) => {
    const result = await authApi.resetWithCode(code);
    if (result.ok) {
      setPinEnabled(false);
      setUnlocked(true);
    }
    return result;
  }, []);

  const value = useMemo(
    () => ({
      loading,
      activated,
      activate,
      pinEnabled,
      unlocked,
      unlock,
      lock,
      setPin,
      removePin,
      resetWithCode,
    }),
    [
      loading,
      activated,
      activate,
      pinEnabled,
      unlocked,
      unlock,
      lock,
      setPin,
      removePin,
      resetWithCode,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
