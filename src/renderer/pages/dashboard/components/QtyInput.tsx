import { useState } from 'react';

type QtyInputProps = {
  id: string;
  value: string;
  allowsDecimal: boolean;
  onCommit: (value: string) => void;
  onRemove: () => void;
  onDone: () => void;
};

/** Keeps what is being typed (e.g. "0." of 0.5) until it is a usable quantity. */
export default function QtyInput({
  id,
  value,
  allowsDecimal,
  onCommit,
  onRemove,
  onDone,
}: QtyInputProps) {
  const [draft, setDraft] = useState<string | null>(null);

  const finish = () => {
    if (draft !== null && parseFloat(draft) === 0) onCommit(draft);
    setDraft(null);
  };

  return (
    <input
      id={id}
      type="number"
      min={allowsDecimal ? '0.01' : '1'}
      step={allowsDecimal ? '0.25' : '1'}
      value={draft ?? value}
      onChange={(e) => {
        const next = e.target.value;
        setDraft(next);
        const parsed = parseFloat(next);
        if ((allowsDecimal ? parsed : Math.round(parsed)) > 0) onCommit(next);
      }}
      onBlur={finish}
      onFocus={(e) => e.target.select()}
      onKeyDown={(e) => {
        const mod = e.ctrlKey || e.metaKey;
        if (mod && (e.key === 'Backspace' || e.key === 'Delete')) {
          e.preventDefault();
          onRemove();
          onDone();
        } else if (e.key === 'Enter' && !mod) {
          e.preventDefault();
          finish();
          onDone();
        }
      }}
      className="w-14 h-7 rounded-lg border border-edge bg-surface px-1 py-1 text-center text-sm font-bold text-ink focus:outline-none focus:ring-1 focus:ring-primary-400"
    />
  );
}
