import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  ReactNode,
} from 'react';
import { authApi, type PinResult } from '@services/db';

interface AuthContextValue {
  loading: boolean;
  /** Whether a local PIN has been configured. */
  pinEnabled: boolean;
  /** Whether the app is currently accessible (always true when no PIN is set). */
  unlocked: boolean;
  unlock: (pin: string) => Promise<PinResult>;
  lock: () => void;
  setPin: (currentPin: string | null, newPin: string) => Promise<PinResult>;
  removePin: (currentPin: string) => Promise<PinResult>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [pinEnabled, setPinEnabled] = useState(false);
  const [unlocked, setUnlocked] = useState(false);

  useEffect(() => {
    (async () => {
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

  const value = useMemo(
    () => ({ loading, pinEnabled, unlocked, unlock, lock, setPin, removePin }),
    [loading, pinEnabled, unlocked, unlock, lock, setPin, removePin],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
