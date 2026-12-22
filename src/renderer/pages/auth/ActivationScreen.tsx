import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyIcon } from '@heroicons/react/24/outline';
import LoadingSpinner from '@components/common/LoadingSpinner';
import { useAuth } from '@contexts/AuthContext';
import { activationApi } from '@services/db';
import AuthErrorBox from './AuthErrorBox';
import AuthLayout from './AuthLayout';
import CodeExchange from './CodeExchange';
import DeveloperContact from './DeveloperContact';
import { pinErrorMessage } from './pinErrors';
import { DEVELOPER_NAME } from '../../../shared/developer';

/** First-run device registration with a code from Eilaf Labs. */
export default function ActivationScreen() {
  const { t } = useTranslation();
  const { activate } = useAuth();

  const [deviceCode, setDeviceCode] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    activationApi
      .status()
      .then((s) => setDeviceCode(s.deviceCode))
      .catch(() => setLoadFailed(true));
  }, []);

  const submit = async () => {
    if (busy || !code.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const result = await activate(code);
      if (!result.ok) {
        setError(
          result.reason === 'locked'
            ? pinErrorMessage(t, result)
            : t('auth.activate.invalid'),
        );
      }
    } catch {
      setError(t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  let body;
  if (loadFailed) {
    body = <AuthErrorBox message={t('common.error')} />;
  } else if (!deviceCode) {
    body = (
      <div className="flex justify-center py-4">
        <LoadingSpinner />
      </div>
    );
  } else {
    body = (
      <CodeExchange
        id="activation-code"
        requestLabel={t('auth.activate.deviceCode')}
        requestCode={deviceCode}
        responseLabel={t('auth.activate.code')}
        submitLabel={t('auth.activate.submit')}
        value={code}
        onChange={(v) => {
          setCode(v);
          if (error) setError(null);
        }}
        error={error}
        busy={busy}
      />
    );
  }

  return (
    <AuthLayout icon={KeyIcon} subtitle={t('auth.activate.subtitle')}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="space-y-5"
      >
        <DeveloperContact
          instructions={t('auth.activate.instructions', {
            name: DEVELOPER_NAME,
          })}
        />
        {body}
      </form>
    </AuthLayout>
  );
}
