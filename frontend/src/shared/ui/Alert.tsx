import React from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info } from 'lucide-react';
import { cn } from '../lib/utils';

export type AlertVariant = 'success' | 'error' | 'warning' | 'info';

interface AlertVariantConfig {
  container: string;
  icon: string;
  Icon: React.ElementType;
}

const VARIANTS: Record<AlertVariant, AlertVariantConfig> = {
  success: {
    container: 'bg-success-500/10 border-success-500/20 text-success-700 dark:text-success-300',
    icon: 'text-success-500',
    Icon: CheckCircle2,
  },
  error: {
    container: 'bg-error-500/10 border-error-500/20 text-error-700 dark:text-error-300',
    icon: 'text-error-500',
    Icon: AlertCircle,
  },
  warning: {
    container: 'bg-warning-500/10 border-warning-500/20 text-warning-700 dark:text-warning-300',
    icon: 'text-warning-500',
    Icon: AlertTriangle,
  },
  info: {
    container: 'bg-info-500/10 border-info-500/20 text-info-700 dark:text-info-300',
    icon: 'text-info-500',
    Icon: Info,
  },
};

export interface AlertProps {
  variant?: AlertVariant;
  /** 'md' (por defecto): banner de página, p-4/text-sm. 'sm': banner compacto para
   *  formularios y modales, p-3/text-xs. */
  size?: 'sm' | 'md';
  title?: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * Banner de alerta inline reutilizable — reemplaza las 4 variantes de banner rojo/verde
 * que estaban duplicadas a mano (LoginForm, UserModal, RoleModal, ProfilePage).
 */
export const Alert: React.FC<AlertProps> = ({ variant = 'info', size = 'md', title, children, className }) => {
  const { container, icon, Icon } = VARIANTS[variant];

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={cn(
        'rounded-2xl border font-semibold flex items-start gap-2.5 animate-fadeIn',
        size === 'sm' ? 'p-3 text-xs' : 'p-4 text-sm',
        container,
        className
      )}
    >
      <Icon className={cn(size === 'sm' ? 'w-4 h-4' : 'w-5 h-5', 'shrink-0 mt-0.5', icon)} />
      <div className="flex-1 min-w-0">
        {title && <p className="font-bold mb-0.5">{title}</p>}
        <span className="break-words">{children}</span>
      </div>
    </div>
  );
};

Alert.displayName = 'Alert';
