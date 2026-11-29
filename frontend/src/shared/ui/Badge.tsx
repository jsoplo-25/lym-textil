import React from 'react';
import { cn } from '../lib/utils';

/**
 * Variantes de Badge.
 *  - success / warning / error / info → colores de ESTADO (tokens del tema en index.css).
 *  - neutral → informativo sin carga de estado (gris).
 *  - primary → color de marca (rol destacado, etiqueta principal).
 */
export type BadgeVariant = 'success' | 'warning' | 'error' | 'info' | 'neutral' | 'primary';

/** Clases de tinte suave por variante; reutilizable para chips que no usan <Badge>. */
export const TONE_STYLES: Record<BadgeVariant, string> = {
  success:
    'bg-success-50 text-success-700 border-success-200 dark:bg-success-500/10 dark:text-success-400 dark:border-success-500/20',
  warning:
    'bg-warning-50 text-warning-700 border-warning-200 dark:bg-warning-500/10 dark:text-warning-400 dark:border-warning-500/20',
  error:
    'bg-error-50 text-error-700 border-error-200 dark:bg-error-500/10 dark:text-error-400 dark:border-error-500/20',
  info: 'bg-info-50 text-info-700 border-info-200 dark:bg-info-500/10 dark:text-info-400 dark:border-info-500/20',
  neutral:
    'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  primary:
    'bg-primary-50 text-primary-700 border-primary-200 dark:bg-primary-500/10 dark:text-primary-400 dark:border-primary-500/20',
};

const DOT_STYLES: Record<BadgeVariant, string> = {
  success: 'bg-success-500',
  warning: 'bg-warning-500',
  error: 'bg-error-500',
  info: 'bg-info-500',
  neutral: 'bg-slate-400',
  primary: 'bg-primary-500',
};

const SIZES = {
  sm: 'gap-1.5 px-2.5 py-1 text-xs',
  md: 'gap-2 px-3 py-1.5 text-sm',
} as const;

export interface BadgeProps {
  variant?: BadgeVariant;
  /** 'sm' (por defecto): chip estándar de tabla/card. 'md': indicador de estado
   *  más grande para encabezados de página (ej. estado principal de un detalle). */
  size?: keyof typeof SIZES;
  icon?: React.ReactNode;
  /** Punto de color antes del texto (alternativa liviana al icono). */
  dot?: boolean;
  children: React.ReactNode;
  className?: string;
}

/**
 * Chip de estado reutilizable (rol, estado de máquina/lote, activo/inactivo, etc).
 * Único componente de "badge" del sistema. Tinte suave + texto del mismo tono: el
 * color solo aparece cuando comunica un estado.
 */
export const Badge: React.FC<BadgeProps> = ({
  variant = 'neutral',
  size = 'sm',
  icon,
  dot = false,
  children,
  className,
}) => {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full font-semibold border whitespace-nowrap',
        SIZES[size],
        TONE_STYLES[variant],
        className
      )}
    >
      {dot && <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', DOT_STYLES[variant])} />}
      {icon}
      {children}
    </span>
  );
};

Badge.displayName = 'Badge';
