import { useEffect, useRef } from 'react';

export const PIN_LENGTH = 4;

interface PinInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Fired once the PIN reaches full length. */
  onComplete?: (value: string) => void;
  autoFocus?: boolean;
  disabled?: boolean;
  error?: boolean;
  /** Hide the visible label (still available to screen readers). */
  hideLabel?: boolean;
}

/**
 * 4-digit PIN entry rendered as boxes. A single transparent numeric input
 * sits on top of the boxes so typing, paste and backspace all work natively.
 */
export default function PinInput({
  id,
  label,
  value,
  onChange,
  onComplete,
  autoFocus,
  disabled,
  error,
  hideLabel,
}: PinInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (autoFocus && !disabled) inputRef.current?.focus();
  }, [autoFocus, disabled]);

  const handleChange = (raw: string) => {
    const next = raw.replace(/\D/g, '').slice(0, PIN_LENGTH);
    onChange(next);
    if (next.length === PIN_LENGTH) onComplete?.(next);
  };

  return (
    <div className="space-y-2">
      <label
        htmlFor={id}
        className={
          hideLabel ? 'sr-only' : 'block text-sm font-medium text-ink-dim'
        }
      >
        {label}
      </label>
      <div className="relative flex justify-center gap-3" dir="ltr">
        {Array.from({ length: PIN_LENGTH }, (_, i) => {
          const filled = i < value.length;
          const active = i === value.length && !disabled;
          let border = 'border-edge-strong';
          if (error) border = 'border-stat-red-border';
          else if (active) border = 'border-primary-500 ring-2 ring-primary-500/20';
          return (
            <div
              key={i}
              className={`w-12 h-14 rounded-xl border-2 bg-surface flex items-center justify-center transition-colors ${border}`}
            >
              {filled && <span className="w-3 h-3 rounded-full bg-ink" />}
            </div>
          );
        })}
        <input
          ref={inputRef}
          id={id}
          type="password"
          inputMode="numeric"
          autoComplete="off"
          pattern="\d*"
          maxLength={PIN_LENGTH}
          value={value}
          disabled={disabled}
          onChange={(e) => handleChange(e.target.value)}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
        />
      </div>
    </div>
  );
}
