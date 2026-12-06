import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { Scale, Lock, CalendarClock, User, FileText, CheckCircle2, ShieldCheck, AlertCircle } from 'lucide-react';
import type { RootState } from '../../../app/store';
import type { ProductionRoll, UpdateRollDTO, RollStatus } from '../types/production.types';
import { Modal } from '../../../shared/ui/Modal';
import { DatePicker } from '../../../shared/ui/DatePicker';
import { TimePicker } from '../../../shared/ui/TimePicker';
import { Select, type SelectOption } from '../../../shared/ui/Select';
import { productionService } from '../services/production.service';
import { formatLocalDate } from '../../../shared/lib/utils';
import { hasPermission } from '../../../shared/lib/roles';
import { formatDecimal } from '../../../shared/lib/format';

const FieldError: React.FC<{ message?: string }> = ({ message }) =>
  message ? (
    <p className="text-[11px] text-error-600 dark:text-error-400 font-medium flex items-start gap-1 mt-1.5">
      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-px" />
      <span>{message}</span>
    </p>
  ) : null;

interface FinishRollModalProps {
  isOpen: boolean;
  onClose: () => void;
  roll: ProductionRoll | null;
  onSave: (data: UpdateRollDTO, rollId: string) => Promise<void>;
  batchTotalFabricKg?: number | null;
  existingRolls?: ProductionRoll[];
}

export const FinishRollModal: React.FC<FinishRollModalProps> = ({
  isOpen,
  onClose,
  roll,
  onSave,
  batchTotalFabricKg,
  existingRolls = [],
}) => {
  const currentUser = useSelector((state: RootState) => state.session.user);
  const canApprove = hasPermission(currentUser, 'production:approve');

  const [endOperator, setEndOperator] = useState('');
  const [endDate, setEndDate] = useState('');
  const [endTime, setEndTime] = useState('');
  const [weight, setWeight] = useState('');
  const [observations, setObservations] = useState('');
  const [autoApprove, setAutoApprove] = useState(false);
  const [operatorOptions, setOperatorOptions] = useState<SelectOption[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const targetBatchKg =
    batchTotalFabricKg !== undefined && batchTotalFabricKg !== null && Number(batchTotalFabricKg) > 0
      ? Number(batchTotalFabricKg)
      : null;

  // Suma de peso de los demás rollos del lote (excluyendo este que se está pesando)
  const otherRollsWeight = (existingRolls || [])
    .filter((r) => r.id !== roll?.id)
    .reduce((sum, r) => sum + (Number(r.weight) || 0), 0);

  // Kilos máximos que se pueden ingresar en este rollo para no superar el 100% de la meta registrada
  const maxAllowedKg = targetBatchKg !== null ? Math.max(0, targetBatchKg - otherRollsWeight) : null;

  // Validación reactiva de sobrepeso mientras se digita
  const inputWeightNum = parseFloat(weight);
  const isOverBatchLimit =
    targetBatchKg !== null &&
    maxAllowedKg !== null &&
    !isNaN(inputWeightNum) &&
    inputWeightNum > maxAllowedKg + 0.001;

  // Cálculos de proyección
  const projectedTotalKg = otherRollsWeight + (isNaN(inputWeightNum) || inputWeightNum < 0 ? 0 : inputWeightNum);
  const remainingAfterInputKg = targetBatchKg !== null ? Math.max(0, targetBatchKg - projectedTotalKg) : null;
  const projectedPercent = targetBatchKg !== null && targetBatchKg > 0 ? (projectedTotalKg / targetBatchKg) * 100 : 0;

  useEffect(() => {
    if (isOpen) {
      productionService
        .getOperators()
        .then((operators) => {
          if (operators && operators.length > 0) {
            const opts: SelectOption[] = operators.map((op) => ({
              value: op.name,
              label: op.name,
            }));
            setOperatorOptions(opts);
          }
        })
        .catch((err) => {
          console.error('Error loading operators:', err);
        });
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && roll) {
      const hasExistingFinish =
        (roll.weight !== null && roll.weight !== undefined && roll.weight > 0) ||
        Boolean(roll.endOperator) ||
        Boolean(roll.endDate) ||
        Boolean(roll.endTime);

      if (hasExistingFinish) {
        // Al editar un término existente, cargar los datos registrados
        setEndOperator(roll.endOperator || '');
        setEndDate(roll.endDate ? roll.endDate.split('T')[0] : '');
        setEndTime(roll.endTime || '');
        setWeight(
          roll.weight !== null && roll.weight !== undefined && roll.weight > 0
            ? String(roll.weight)
            : ''
        );
        setObservations(roll.observations || '');
      } else {
        // Al agregar término por primera vez, todos los campos inician completamente vacíos
        setEndOperator('');
        setEndDate('');
        setEndTime('');
        setWeight('');
        setObservations('');
      }

      setAutoApprove(false);
      setError(null);
      setFieldErrors({});
    }
  }, [isOpen, roll]);

  if (!roll) return null;

  const clearFieldError = (key: string) => {
    if (!fieldErrors[key]) return;
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const errors: Record<string, string> = {};
    const parsedWeight = parseFloat(weight);
    if (!weight.trim() || isNaN(parsedWeight) || parsedWeight <= 0) {
      errors.weight = 'Ingresa el peso de balanza mayor a 0 Kg.';
    } else if (targetBatchKg !== null && maxAllowedKg !== null && parsedWeight > maxAllowedKg + 0.001) {
      errors.weight = `Supera la meta del lote (${formatDecimal(targetBatchKg)} Kg). Máximo permitido: ${formatDecimal(maxAllowedKg)} Kg.`;
    }

    if (!endOperator.trim()) {
      errors.endOperator = 'Selecciona el operario de término.';
    }

    if (!endDate.trim()) {
      errors.endDate = 'Ingresa la fecha de término.';
    }

    if (!endTime.trim()) {
      errors.endTime = 'Ingresa la hora de término.';
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setError('Por favor completa los campos obligatorios antes de finalizar.');
      return;
    }

    // Determinar nuevo estado del rollo:
    let nextStatus: RollStatus = 'READY_FOR_APPROVAL';
    if (canApprove && autoApprove) {
      nextStatus = 'READY_FOR_PICKUP';
    } else if (roll.status === 'READY_FOR_PICKUP' || roll.status === 'DELIVERED') {
      nextStatus = roll.status;
    }

    // Regla de validación estricta para pasar a "Listo para recojo":
    // Todos los campos de inicio y término son obligatorios (solo observaciones es opcional)
    if (nextStatus === 'READY_FOR_PICKUP') {
      const missingFields: string[] = [];
      if (!roll.rollNumber?.trim()) missingFields.push('N° de Rollo');
      if (!roll.startOperator?.trim() || roll.startOperator === 'No asignado') missingFields.push('Operario Inicio');
      if (!roll.startDate?.trim()) missingFields.push('Fecha Inicio');
      if (!roll.startTime?.trim()) missingFields.push('Hora Inicio');
      if (!endOperator.trim() || endOperator.trim() === 'No asignado') missingFields.push('Operario Término');
      if (!endDate.trim()) missingFields.push('Fecha Término');
      if (!endTime.trim()) missingFields.push('Hora Término');
      if (!weight.trim() || isNaN(parsedWeight) || parsedWeight <= 0) {
        missingFields.push('Peso de Balanza (Kg)');
      }

      if (missingFields.length > 0) {
        setError(`Para pasar a "Listo para recojo" debe completar todos los campos obligatorios: ${missingFields.join(', ')}.`);
        return;
      }
    }

    try {
      setIsLoading(true);
      const payload: UpdateRollDTO = {
        endOperator: endOperator.trim(),
        endDate: endDate.trim(),
        endTime: endTime.trim(),
        weight: parsedWeight,
        observations: observations.trim() || undefined,
        status: nextStatus,
      };

      await onSave(payload, roll.id);
      onClose();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Error al guardar la finalización del rollo.';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const isEditingFinish = roll.weight !== null && roll.weight !== undefined && roll.weight > 0;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditingFinish ? `Editar Peso y Término - Rollo N° ${roll.rollNumber}` : `Finalizar y Pesar Rollo N° ${roll.rollNumber}`}
      description={
        isEditingFinish
          ? 'Modifica los kilos de balanza y datos de término del rollo'
          : 'Registra el peso de balanza y datos de término para enviar el rollo a visto bueno.'
      }
      icon={<Scale className="w-6 h-6 text-success-500" />}
      size="lg"
    >
      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-error-50 dark:bg-error-950/30 border border-error-200 dark:border-error-800 text-xs font-semibold text-error-700 dark:text-error-400 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* 1. Inicio registrado (solo lectura) */}
        <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800">
          <span className="w-10 h-10 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-sm font-bold text-slate-600 dark:text-slate-200 shrink-0">
            {(roll.startOperator || '?').trim().charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-slate-400 flex items-center gap-1">
              <Lock className="w-3 h-3" /> Inicio registrado
            </p>
            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {roll.startOperator || 'Sin operario'}
            </p>
          </div>
          <div className="text-right shrink-0">
            <p className="flex items-center justify-end gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
              <CalendarClock className="w-3.5 h-3.5 text-slate-400" />
              {formatLocalDate(roll.startDate)}
              {roll.startTime ? ` · ${roll.startTime}` : ''}
            </p>
            <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-warning-100 dark:bg-warning-950/40 text-warning-800 dark:text-warning-300 text-[10px] font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-warning-500 animate-pulse" />
              Tejiendo
            </span>
          </div>
        </div>

        {/* 2. Datos de término */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <Select
              label="Operario término *"
              leftIcon={<User className="w-4 h-4 text-slate-400" />}
              options={operatorOptions}
              value={endOperator}
              onChange={(val) => {
                setEndOperator(val);
                clearFieldError('endOperator');
              }}
              placeholder="Seleccionar..."
            />
            <FieldError message={fieldErrors.endOperator} />
          </div>

          <div>
            <DatePicker
              label="Fecha término *"
              value={endDate}
              onChange={(val) => {
                setEndDate(val);
                clearFieldError('endDate');
              }}
              placeholder="Fecha..."
            />
            <FieldError message={fieldErrors.endDate} />
          </div>

          <div>
            <TimePicker
              label="Hora término *"
              value={endTime}
              onChange={(val) => {
                setEndTime(val);
                clearFieldError('endTime');
              }}
              placeholder="HH:MM"
            />
            <FieldError message={fieldErrors.endTime} />
          </div>
        </div>

        {/* 3. Peso de balanza + avance contra la meta del lote */}
        <div
          className={`p-4 rounded-2xl border transition-colors ${
            fieldErrors.weight || isOverBatchLimit
              ? 'bg-error-50/60 dark:bg-error-950/20 border-error-300 dark:border-error-800'
              : 'bg-success-50/50 dark:bg-success-950/20 border-success-200 dark:border-success-900/50'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <label htmlFor="finish-roll-weight" className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
              <Scale className="w-4 h-4 text-success-600 dark:text-success-400" />
              Peso de balanza *
            </label>
            {maxAllowedKg !== null && (
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                Máx. {formatDecimal(maxAllowedKg)} kg
              </span>
            )}
          </div>

          <div className="relative">
            <input
              id="finish-roll-weight"
              type="number"
              step="0.01"
              min="0.1"
              max={maxAllowedKg ?? undefined}
              value={weight}
              onChange={(e) => {
                setWeight(e.target.value);
                clearFieldError('weight');
              }}
              placeholder="0.00"
              className={`w-full pl-4 pr-14 py-3 bg-white dark:bg-slate-900 border rounded-xl text-2xl font-semibold tabular-nums placeholder-slate-300 dark:placeholder-slate-600 focus:outline-hidden focus:ring-4 transition-all ${
                fieldErrors.weight || isOverBatchLimit
                  ? 'border-error-400 text-error-700 dark:text-error-300 focus:ring-error-500/20 focus:border-error-500'
                  : 'border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-success-500/20 focus:border-success-500'
              }`}
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">kg</span>
          </div>

          {fieldErrors.weight ? (
            <FieldError message={fieldErrors.weight} />
          ) : isOverBatchLimit && maxAllowedKg !== null ? (
            <FieldError
              message={`Supera la meta del lote. Solo puedes ingresar hasta ${formatDecimal(maxAllowedKg)} kg para completar el 100%.`}
            />
          ) : (
            !targetBatchKg && (
              <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                Kilos netos exactos pesados en la balanza de planta.
              </p>
            )
          )}

          {targetBatchKg !== null && (
            <div className="mt-4">
              <div className="flex h-2 rounded-full overflow-hidden bg-slate-200/70 dark:bg-slate-800">
                <div
                  className="bg-primary-300 dark:bg-primary-700 transition-all duration-300"
                  style={{ width: `${Math.min((otherRollsWeight / targetBatchKg) * 100, 100)}%` }}
                />
                <div
                  className={`transition-all duration-300 ${isOverBatchLimit ? 'bg-error-500' : 'bg-success-500'}`}
                  style={{
                    width: `${Math.min(
                      (Math.max(projectedTotalKg - otherRollsWeight, 0) / targetBatchKg) * 100,
                      Math.max(100 - (otherRollsWeight / targetBatchKg) * 100, 0)
                    )}%`,
                  }}
                />
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-primary-300 dark:bg-primary-700" />
                  Otros rollos {formatDecimal(otherRollsWeight)} kg
                </span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {formatDecimal(projectedTotalKg)} / {formatDecimal(targetBatchKg)} kg · {formatDecimal(projectedPercent, 0)}%
                </span>
                <span>Faltan {formatDecimal(remainingAfterInputKg)} kg</span>
              </div>
            </div>
          )}
        </div>

        {/* 4. Observaciones */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-slate-400" />
            Observaciones (opcional)
          </label>
          <input
            type="text"
            value={observations}
            onChange={(e) => setObservations(e.target.value)}
            placeholder="Ej. Cambio de cono, falla de aguja…"
            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 shadow-xs transition-all"
          />
        </div>

        {/* 5. Opción exclusiva de Administrador / Asistente para Aprobación Inmediata */}
        {canApprove && (
          <div className="p-3 rounded-xl bg-primary-50/50 dark:bg-primary-950/20 border border-primary-200/60 dark:border-primary-800/40 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-primary-600 dark:text-primary-400 shrink-0" />
              <div>
                <span className="text-xs font-bold text-slate-900 dark:text-white block">
                  Aprobar directamente
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                  Pasa directo a "Listo para recojo" y avisa por WhatsApp
                </span>
              </div>
            </div>

            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={autoApprove}
                onChange={(e) => setAutoApprove(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-slate-200 peer-focus:outline-hidden rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-slate-600 peer-checked:bg-primary-600"></div>
            </label>
          </div>
        )}

        {/* Footer */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800/80">
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="px-4 py-2.5 rounded-full border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isLoading}
            className="px-5 py-2.5 rounded-full bg-success-600 hover:bg-success-500 active:bg-success-700 text-white text-xs font-bold shadow-md shadow-success-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {isLoading ? 'Guardando...' : canApprove && autoApprove ? 'Finalizar y aprobar' : 'Guardar'}
            </span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
