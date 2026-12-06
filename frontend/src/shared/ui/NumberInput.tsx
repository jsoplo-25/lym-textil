import { useState } from 'react';
import type { InputHTMLAttributes } from 'react';
import { formatDecimal } from '../lib/format';

export interface NumberInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type' | 'inputMode'> {
  /** Valor crudo sin separadores de miles, ej. "1200.5". El padre siempre recibe este formato. */
  value: string;
  onChange: (rawValue: string) => void;
  /** Máximo de decimales permitidos y mostrados al salir del campo. */
  decimals?: number;
}

/** Deja solo dígitos y un punto decimal, limitando la cantidad de decimales. */
const sanitize = (input: string, decimals: number): string => {
  const cleaned = input.replace(/[^\d.]/g, '');
  const [intPart, ...rest] = cleaned.split('.');
  if (rest.length === 0 || decimals === 0) return intPart;
  return `${intPart}.${rest.join('').slice(0, decimals)}`;
};

/**
 * Input numérico con formato de miles (1,200.50) al salir del campo.
 * Mientras se escribe muestra el valor crudo para no mover el cursor.
 */
export const NumberInput = ({
  value,
  onChange,
  decimals = 2,
  onFocus,
  onBlur,
  ...props
}: NumberInputProps) => {
  const [focused, setFocused] = useState(false);

  const display =
    focused || value === '' || !Number.isFinite(Number(value))
      ? value
      : formatDecimal(Number(value), decimals);

  return (
    <input
      {...props}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={display}
      onChange={(e) => onChange(sanitize(e.target.value, decimals))}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
    />
  );
};
