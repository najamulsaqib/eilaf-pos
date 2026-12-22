import Button from '@components/ui/Button';
import TextField from '@components/ui/TextField';
import AuthErrorBox from './AuthErrorBox';

interface CodeExchangeProps {
  id: string;
  requestLabel: string;
  requestCode: string;
  responseLabel: string;
  submitLabel: string;
  value: string;
  onChange: (value: string) => void;
  error: string | null;
  busy: boolean;
}

/**
 * Shows the request code to read to Eilaf Labs and the field for the code
 * they read back. Render inside a <form>; the button submits it.
 */
export default function CodeExchange({
  id,
  requestLabel,
  requestCode,
  responseLabel,
  submitLabel,
  value,
  onChange,
  error,
  busy,
}: CodeExchangeProps) {
  return (
    <>
      <div className="text-center">
        <p className="text-xs font-medium text-ink-faint mb-1">{requestLabel}</p>
        <p
          className="text-2xl font-mono font-bold tracking-widest text-ink select-all"
          dir="ltr"
        >
          {requestCode}
        </p>
      </div>

      <TextField
        id={id}
        label={responseLabel}
        value={value}
        onChange={(e) => onChange(e.target.value.toUpperCase())}
        placeholder="XXXX-XXXX"
        autoComplete="off"
        maxLength={9}
        dir="ltr"
        className="font-mono tracking-widest text-center"
        autoFocus
      />

      {error && <AuthErrorBox message={error} />}

      <Button
        type="submit"
        busy={busy}
        size="lg"
        className="w-full"
        disabled={!value.trim()}
      >
        {submitLabel}
      </Button>
    </>
  );
}
