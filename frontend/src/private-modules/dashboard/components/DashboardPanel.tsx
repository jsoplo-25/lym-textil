import React from 'react';
import { NavLink } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { cn } from '../../../shared/lib/utils';

interface DashboardPanelProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  /** Si se pasa, aparece el botón circular con flecha en la esquina. */
  to?: string;
  /** Contenido alineado a la derecha del encabezado (badges, tabs). */
  aside?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

/** Panel redondeado estilo "bento": ícono + título, flecha circular y cuerpo libre. */
export const DashboardPanel: React.FC<DashboardPanelProps> = ({
  title,
  subtitle,
  icon,
  to,
  aside,
  className,
  children,
}) => (
  <section
    className={cn(
      'min-w-0 rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-5 sm:p-6',
      className
    )}
  >
    <header className="flex items-start justify-between gap-3 mb-5">
      <div className="min-w-0">
        <h3 className="flex items-center gap-2.5 text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
          {icon && <span className="text-slate-700 dark:text-slate-200 shrink-0 [&>svg]:w-5 [&>svg]:h-5">{icon}</span>}
          <span className="truncate">{title}</span>
        </h3>
        {subtitle && <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {aside}
        {to && (
          <NavLink
            to={to}
            aria-label={`Ir a ${title}`}
            className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-primary-500 hover:text-white text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors"
          >
            <ArrowUpRight className="w-4 h-4" />
          </NavLink>
        )}
      </div>
    </header>
    {children}
  </section>
);
