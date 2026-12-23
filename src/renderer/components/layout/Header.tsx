import IconButton from '@components/ui/IconButton';
import { CalculatorIcon } from '@heroicons/react/24/outline';
import { useSettings } from '@hooks/useSettings';
import { useTranslation } from 'react-i18next';

type HeaderProps = {
  onOpenCalculator: () => void;
};

export default function Header({ onOpenCalculator }: HeaderProps) {
  const { t } = useTranslation();
  const { settings } = useSettings();

  return (
    <header className="p-4 h-auto flex items-center">
      {settings.business_name && (
        <h1 className="text-2xl text-ink uppercase tracking-wide font-extrabold">
          {settings.business_name}
        </h1>
      )}
      <IconButton
        icon={CalculatorIcon}
        size="lg"
        className="ms-auto"
        title={`${t('calculator.title')} (F9)`}
        onClick={onOpenCalculator}
      />
    </header>
  );
}
