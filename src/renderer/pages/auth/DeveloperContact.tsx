import { PhoneIcon } from '@heroicons/react/24/outline';
import { DEVELOPER_NAME, DEVELOPER_PHONE } from '../../../shared/developer';

/** Instructions plus the Eilaf Labs name and phone number. */
export default function DeveloperContact({
  instructions,
}: {
  instructions: string;
}) {
  return (
    <div className="rounded-xl border border-edge bg-surface-muted p-4 space-y-3">
      <p className="text-sm text-ink-dim">{instructions}</p>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold text-ink">{DEVELOPER_NAME}</span>
        <span
          className="flex items-center gap-1.5 text-sm font-medium text-ink"
          dir="ltr"
        >
          <PhoneIcon className="w-4 h-4 text-ink-ghost" />
          {DEVELOPER_PHONE}
        </span>
      </div>
    </div>
  );
}
