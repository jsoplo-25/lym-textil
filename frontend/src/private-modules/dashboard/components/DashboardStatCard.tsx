import React from 'react';
import { Skeleton } from '../../../shared/ui/Skeleton';
import { cn } from '../../../shared/lib/utils';

export interface DashboardStatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  /** Pastilla junto al número (ej. "+12" o "92%"). */
  badge?: string;
  /** Resalta la tarjeta con el color primario (como la tarjeta principal de la referencia). */
  highlight?: boolean;
  isLoading?: boolean;
  onClick?: () => void;
}

/**
 * Tarjeta de métrica estilo "bento": esquinas amplias, ícono en círculo,
 * número grande con pastilla de contexto.
 */
export const DashboardStatCard: React.FC<DashboardStatCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  badge,
  highlight = false,
  isLoading = false,
  onClick,
}) => {
  return (
    <div
      onClick={onClick}
      className={cn(
        'min-w-0 rounded-3xl p-5 sm:p-6 flex flex-col justify-between border transition-colors',
        highlight
          ? 'bg-primary-600 border-primary-600 text-white'
          : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800',
        onClick && 'cursor-pointer hover:border-primary-300 dark:hover:border-primary-700'
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p
          className={cn(
            'text-sm font-medium truncate',
            highlight ? 'text-primary-100' : 'text-slate-500 dark:text-slate-400'
          )}
        >
          {title}
        </p>
        <span
          className={cn(
            'w-9 h-9 rounded-full flex items-center justify-center shrink-0 [&>svg]:w-4 [&>svg]:h-4',
            highlight ? 'bg-white/15 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
          )}
        >
          {icon}
        </span>
      </div>

      {isLoading ? (
        <Skeleton className="h-9 w-28 mt-4" />
      ) : (
        <div className="mt-4 flex items-end gap-2 min-w-0">
          <p
            className={cn(
              'text-3xl font-semibold tabular-nums tracking-tight whitespace-nowrap',
              highlight ? 'text-white' : 'text-slate-900 dark:text-white'
            )}
          >
            {value}
          </p>
          {badge && (
            <span
              className={cn(
                'mb-1 px-2 py-0.5 rounded-md text-[11px] font-semibold shrink-0',
                highlight ? 'bg-white/20 text-white' : 'bg-primary-500/10 text-primary-700 dark:text-primary-300'
              )}
            >
              {badge}
            </span>
          )}
        </div>
      )}

      {subtitle && (
        <p
          className={cn(
            'mt-1.5 text-xs truncate',
            highlight ? 'text-primary-100' : 'text-slate-500 dark:text-slate-400'
          )}
        >
          {subtitle}
        </p>
      )}
    </div>
  );
};
