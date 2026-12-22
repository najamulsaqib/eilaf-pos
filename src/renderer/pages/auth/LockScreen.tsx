import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LockClosedIcon } from '@heroicons/react/24/outline';
import Button from '@components/ui/Button';
import PinInput, { PIN_LENGTH } from '@components/ui/PinInput';
import { useAuth } from '@contexts/AuthContext';
import { pinErrorMessage } from './pinErrors';

import logo from '../../../../assets/icon.png';

export default function LockScreen() {
  const { t } = useTranslation();
  const { unlock } = useAuth();

  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (value: string) => {
    if (busy || value.length !== PIN_LENGTH) return;
    setBusy(true);
    setError(null);
    try {
      const result = await unlock(value);
      if (!result.ok) {
        setError(pinErrorMessage(t, result));
        setPin('');
      }
    } catch {
      setError(t('common.error'));
      setPin('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-raised flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-surface rounded-2xl shadow-sm border border-edge p-8">
          <div className="flex flex-col items-center mb-8">
            <img
              src={logo}
              alt={t('auth.appName')}
              className="w-40 h-40 object-cover"
            />
            <h1 className="text-2xl font-bold text-ink">{t('auth.appName')}</h1>
            <p className="mt-1 text-sm text-ink-faint flex items-center gap-1.5">
              <LockClosedIcon className="w-4 h-4" />
              {t('auth.lock.subtitle')}
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit(pin);
            }}
            className="space-y-6"
          >
            <PinInput
              id="unlock-pin"
              label={t('auth.lock.label')}
              hideLabel
              value={pin}
              onChange={(v) => {
                setPin(v);
                if (error) setError(null);
              }}
              onComplete={submit}
              autoFocus
              disabled={busy}
              error={!!error}
            />

            {error && (
              <div className="rounded-lg bg-stat-red-icon-bg border border-stat-red-border px-4 py-3">
                <p className="text-sm text-stat-red-icon text-center">
                  {error}
                </p>
              </div>
            )}

            <Button
              type="submit"
              busy={busy}
              size="lg"
              className="w-full"
              disabled={pin.length !== PIN_LENGTH}
            >
              {t('auth.lock.submit')}
            </Button>
          </form>
        </div>

        <p className="mt-6 text-center text-xs text-ink-ghost">
          {t('auth.footer', { year: new Date().getFullYear() })}
        </p>
      </div>
    </div>
  );
}
