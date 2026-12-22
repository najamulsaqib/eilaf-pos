import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeftIcon, LockClosedIcon } from '@heroicons/react/24/outline';
import Button from '@components/ui/Button';
import PinInput, { PIN_LENGTH } from '@components/ui/PinInput';
import { useAuth } from '@contexts/AuthContext';
import { authApi } from '@services/db';
import AuthErrorBox from './AuthErrorBox';
import AuthLayout from './AuthLayout';
import CodeExchange from './CodeExchange';
import DeveloperContact from './DeveloperContact';
import { pinErrorMessage } from './pinErrors';
import { DEVELOPER_NAME } from '../../../shared/developer';

type View = 'pin' | 'reset';

export default function LockScreen() {
  const { t } = useTranslation();
  const { unlock, resetWithCode } = useAuth();

  const [view, setView] = useState<View>('pin');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [requestCode, setRequestCode] = useState<string | null>(null);
  const [resetAvailable, setResetAvailable] = useState(true);
  const [resetCode, setResetCode] = useState('');

  const submitPin = async (value: string) => {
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

  const openReset = async () => {
    setError(null);
    setResetCode('');
    setView('reset');
    try {
      const info = await authApi.resetInfo();
      setResetAvailable(info.available);
      setRequestCode(info.requestCode);
    } catch {
      setResetAvailable(false);
    }
  };

  const submitReset = async () => {
    if (busy || !resetCode.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const result = await resetWithCode(resetCode);
      if (!result.ok) {
        setError(
          result.reason === 'locked'
            ? pinErrorMessage(t, result)
            : t('auth.reset.invalid'),
        );
      }
    } catch {
      setError(t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  const backToPin = () => {
    setError(null);
    setPin('');
    setView('pin');
  };

  return (
    <AuthLayout
      icon={LockClosedIcon}
      subtitle={
        view === 'pin' ? t('auth.lock.subtitle') : t('auth.reset.subtitle')
      }
    >
      {view === 'pin' ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitPin(pin);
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
            onComplete={submitPin}
            autoFocus
            disabled={busy}
            error={!!error}
          />

          {error && <AuthErrorBox message={error} />}

          <Button
            type="submit"
            busy={busy}
            size="lg"
            className="w-full"
            disabled={pin.length !== PIN_LENGTH}
          >
            {t('auth.lock.submit')}
          </Button>

          <div className="text-center">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={openReset}
            >
              {t('auth.lock.forgot')}
            </Button>
          </div>
        </form>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitReset();
          }}
          className="space-y-5"
        >
          <DeveloperContact
            instructions={t('auth.reset.instructions', {
              name: DEVELOPER_NAME,
            })}
          />

          {resetAvailable && requestCode ? (
            <CodeExchange
              id="reset-code"
              requestLabel={t('auth.reset.requestCode')}
              requestCode={requestCode}
              responseLabel={t('auth.reset.resetCode')}
              submitLabel={t('auth.reset.submit')}
              value={resetCode}
              onChange={(v) => {
                setResetCode(v);
                if (error) setError(null);
              }}
              error={error}
              busy={busy}
            />
          ) : (
            <AuthErrorBox message={t('auth.reset.unavailable')} />
          )}

          <div className="text-center">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={ArrowLeftIcon}
              onClick={backToPin}
              disabled={busy}
            >
              {t('auth.reset.back')}
            </Button>
          </div>
        </form>
      )}
    </AuthLayout>
  );
}
