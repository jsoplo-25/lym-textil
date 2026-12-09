/**
 * Dígito verificador del RUC (módulo 11, el algoritmo de SUNAT). Detecta errores de tipeo
 * sin consultar ningún servicio; no prueba que el RUC exista.
 */
export const isValidRucChecksum = (ruc: string): boolean => {
  if (!/^\d{11}$/.test(ruc)) return false;
  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const sum = weights.reduce((acc, w, i) => acc + w * Number(ruc[i]), 0);
  const check = 11 - (sum % 11);
  const expected = check === 10 ? 0 : check === 11 ? 1 : check;
  return expected === Number(ruc[10]);
};
