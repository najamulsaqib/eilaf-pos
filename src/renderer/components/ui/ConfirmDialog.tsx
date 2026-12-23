import { type ReactNode } from 'react';
import { ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import Button from '@components/ui/Button';
import Modal from '@components/ui/Modal';

type ConfirmDialogProps = {
  isOpen: boolean;
  title: string;
  message: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  confirmVariant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  busy?: boolean;
  /** Focus the confirm button on open, so Enter confirms */
  focusConfirm?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
};

export default function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  confirmVariant = 'primary',
  busy = false,
  focusConfirm = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onCancel}
      title={title}
      size="sm"
      footer={
        <div className="flex gap-3 justify-end">
          <Button
            variant="secondary"
            type="button"
            onClick={onCancel}
            disabled={Boolean(busy)}
            size="sm"
          >
            {cancelLabel}
          </Button>
          <Button
            variant={confirmVariant}
            type="button"
            busy={busy}
            onClick={onConfirm}
            size="sm"
            data-autofocus={focusConfirm || undefined}
            // a held-down Enter must not confirm by itself
            onKeyDown={(e) => e.repeat && e.preventDefault()}
          >
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <div className="flex items-start">
        <div className="shrink-0">
          <ExclamationTriangleIcon
            className="h-6 w-6 text-red-600"
            aria-hidden="true"
          />
        </div>
        <div className="ml-3 flex-1 mt-0.5 text-sm text-ink-faint">
          {message}
        </div>
      </div>
    </Modal>
  );
}
