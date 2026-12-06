/**
 * Formato numérico único de la app (locale es-PE):
 * miles con coma y decimales con punto → 1,234,567.89
 */
const NUMBER_LOCALE = 'es-PE';

const formatters = new Map<number, Intl.NumberFormat>();

const getFormatter = (decimals: number): Intl.NumberFormat => {
  let fmt = formatters.get(decimals);
  if (!fmt) {
    fmt = new Intl.NumberFormat(NUMBER_LOCALE, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    formatters.set(decimals, fmt);
  }
  return fmt;
};

/** Número con separador de miles y `decimals` decimales fijos (por defecto 2). */
export const formatDecimal = (value: number | string | null | undefined, decimals = 2): string => {
  if (value === null || value === undefined || value === '') return getFormatter(decimals).format(0);
  const n = Number(value);
  return Number.isFinite(n) ? getFormatter(decimals).format(n) : '-';
};

/** Entero con separador de miles (conteos, cantidades). */
export const formatInteger = (value: number | string | null | undefined): string =>
  formatDecimal(value, 0);

/** Porcentaje con 1 decimal por defecto, sin el símbolo %. */
export const formatPercent = (value: number | string | null | undefined, decimals = 1): string =>
  formatDecimal(value, decimals);
