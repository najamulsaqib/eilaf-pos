import Button from '@components/ui/Button';
import Modal from '@components/ui/Modal';
import { type KeyboardEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';

const KEYS = [
  ['C', '⌫', '/', '*'],
  ['7', '8', '9', '-'],
  ['4', '5', '6', '+'],
  ['1', '2', '3', '='],
  ['0', '00', '.'],
];

/** × and ÷ before + and −; null when the result is not a number. */
function evaluate(expression: string): number | null {
  const tokens =
    expression.replace(/[-+*/]+$/, '').match(/^-?[\d.]+|[\d.]+|[-+*/]/g) ?? [];
  const terms: number[] = [];
  let operator = '+';
  tokens.forEach((token) => {
    if ('+-*/'.includes(token)) {
      operator = token;
      return;
    }
    const n = Number(token);
    if (operator === '*') terms.push((terms.pop() ?? 0) * n);
    else if (operator === '/') terms.push((terms.pop() ?? 0) / n);
    else terms.push(operator === '-' ? -n : n);
  });
  const result = terms.reduce((sum, n) => sum + n, 0);
  return Number.isFinite(result) ? Number(result.toPrecision(12)) : null;
}

type CalculatorModalProps = {
  isOpen: boolean;
  onClose: () => void;
};

export default function CalculatorModal({
  isOpen,
  onClose,
}: CalculatorModalProps) {
  const { t } = useTranslation();
  const [expression, setExpression] = useState('');
  const result = evaluate(expression);

  const press = (key: string) => {
    setExpression((prev) => {
      if (key === 'C') return '';
      if (key === '⌫') return prev.slice(0, -1);
      if (key === '=') {
        const value = evaluate(prev);
        return prev && value !== null ? String(value) : prev;
      }
      if ('+-*/'.includes(key)) {
        if (!prev) return key === '-' ? key : prev;
        return prev.replace(/[-+*/]$/, '') + key;
      }
      const current = prev.split(/[-+*/]/).pop() ?? '';
      if (key === '.' && current.includes('.')) return prev;
      return prev + key;
    });
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const aliases: Record<string, string> = {
      Enter: '=',
      Backspace: '⌫',
      Delete: 'C',
      c: 'C',
    };
    const key = aliases[e.key] ?? e.key;
    if (!/^[\d.+\-*/=C⌫]$/.test(key)) return;
    e.preventDefault();
    press(key);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('calculator.title')}
      size="sm"
    >
      {/* takes the keyboard so the calculator can be typed into */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <div
        dir="ltr"
        role="application"
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        data-autofocus
        onKeyDown={handleKeyDown}
        className="space-y-3 focus:outline-none"
      >
        <div className="rounded-xl border border-edge bg-surface-muted px-4 py-3 text-right">
          <p className="min-h-5 break-all text-sm text-ink-faint">
            {expression}
          </p>
          <p className="break-all text-3xl font-bold text-ink">
            {expression ? (result ?? '—') : 0}
          </p>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {KEYS.flat().map((key) => (
            <Button
              key={key}
              variant={key === '=' ? 'primary' : 'secondary'}
              className={`py-3! text-lg! ${key === '.' ? 'col-span-2' : ''}`}
              onClick={() => press(key)}
            >
              {key === '*' ? '×' : key === '/' ? '÷' : key}
            </Button>
          ))}
        </div>
      </div>
    </Modal>
  );
}
