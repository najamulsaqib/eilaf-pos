import { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { ComponentType, SVGProps } from 'react';

import logo from '../../../../assets/icon.png';

interface AuthLayoutProps {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  subtitle: string;
  children: ReactNode;
}

/** Full-screen card shell shared by the lock and registration screens. */
export default function AuthLayout({
  icon: Icon,
  subtitle,
  children,
}: AuthLayoutProps) {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-surface-raised flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-surface rounded-2xl shadow-sm border border-edge p-8">
          <div className="flex flex-col items-center mb-8">
            <img
              src={logo}
              alt={t('auth.appName')}
              className="w-40 h-40 object-cover"
            />
            <h1 className="text-2xl font-bold text-ink">{t('auth.appName')}</h1>
            <p className="mt-1 text-sm text-ink-faint flex items-center gap-1.5">
              <Icon className="w-4 h-4" />
              {subtitle}
            </p>
          </div>
          {children}
        </div>

        <p className="mt-6 text-center text-xs text-ink-ghost">
          {t('auth.footer', { year: new Date().getFullYear() })}
        </p>
      </div>
    </div>
  );
}
