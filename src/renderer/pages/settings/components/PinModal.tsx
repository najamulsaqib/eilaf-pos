import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import Button from '@components/ui/Button';
import Modal from '@components/ui/Modal';
import PinInput, { PIN_LENGTH } from '@components/ui/PinInput';
import { useAuth } from '@contexts/AuthContext';
import { pinErrorMessage } from '@pages/auth/pinErrors';

export type PinModalMode = 'set' | 'change' | 'remove';

interface PinModalProps {
  mode: PinModalMode | null;
  onClose: () => void;
}

export default function PinModal({ mode, onClose }: PinModalProps) {
  const { t } = useTranslation();
  const { setPin, removePin } = useAuth();

  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (mode) {
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setError(null);
    }
  }, [mode]);

  const needsCurrent = mode === 'change' || mode === 'remove';
  const needsNew = mode === 'set' || mode === 'change';

  const canSubmit =
    (!needsCurrent || currentPin.length === PIN_LENGTH) &&
    (!needsNew ||
      (newPin.length === PIN_LENGTH && confirmPin.length === PIN_LENGTH));

  const handleSubmit = async () => {
    if (!mode || !canSubmit) return;
    if (needsNew && newPin !== confirmPin) {
      setError(t('auth.pin.mismatch'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result =
        mode === 'remove'
          ? await removePin(currentPin)
          : await setPin(needsCurrent ? currentPin : null, newPin);
      if (!result.ok) {
        setError(pinErrorMessage(t, result));
        return;
      }
      const successKey = {
        set: 'settings.security.pinSet',
        change: 'settings.security.pinChanged',
        remove: 'settings.security.pinRemoved',
      } as const;
      toast.success(t(successKey[mode]));
      onClose();
    } catch {
      setError(t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  const titleKey = {
    set: 'settings.security.setPin',
    change: 'settings.security.changePin',
    remove: 'settings.security.removePin',
  } as const;

  return (
    <Modal
      isOpen={mode !== null}
      onClose={() => !busy && onClose()}
      title={mode ? t(titleKey[mode]) : ''}
      description={
        mode === 'remove'
          ? t('settings.security.removePinDesc')
          : t('settings.security.pinModalDesc')
      }
      size="sm"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {t('common.cancel')}
          </Button>
          <Button
            variant={mode === 'remove' ? 'danger' : 'primary'}
            onClick={handleSubmit}
            busy={busy}
            disabled={!canSubmit}
          >
            {mode ? t(titleKey[mode]) : ''}
          </Button>
        </div>
      }
    >
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit();
        }}
      >
        {needsCurrent && (
          <PinInput
            id="pin-current"
            label={t('settings.security.currentPin')}
            value={currentPin}
            onChange={setCurrentPin}
            autoFocus
            disabled={busy}
          />
        )}
        {needsNew && (
          <>
            <PinInput
              id="pin-new"
              label={t('settings.security.newPin')}
              value={newPin}
              onChange={setNewPin}
              autoFocus={!needsCurrent}
              disabled={busy}
            />
            <PinInput
              id="pin-confirm"
              label={t('settings.security.confirmPin')}
              value={confirmPin}
              onChange={setConfirmPin}
              disabled={busy}
            />
          </>
        )}
        {error && (
          <div className="rounded-lg bg-stat-red-icon-bg border border-stat-red-border px-4 py-3">
            <p className="text-sm text-stat-red-icon">{error}</p>
          </div>
        )}
        {/* Allows submitting with Enter */}
        <input type="submit" hidden />
      </form>
    </Modal>
  );
}
