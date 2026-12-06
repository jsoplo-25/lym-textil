import React, { useEffect } from 'react';
import {
  History,
  X,
  Play,
  Scale,
  CheckCircle2,
  Package,
  Truck,
  Clock,
  User,
  FileText,
  BadgeCheck,
} from 'lucide-react';
import type { ProductionRoll, RollStatus, BatchStatusLog } from '../types/production.types';
import { formatLocalDate } from '../../../shared/lib/utils';
import { formatDecimal } from '../../../shared/lib/format';

interface RollStatusLogsModalProps {
  isOpen: boolean;
  onClose: () => void;
  roll: ProductionRoll | null;
  batchNumber?: string;
  logs?: BatchStatusLog[];
}

const pad = (n: number) => String(n).padStart(2, '0');

/** 07:05 PM — hora en 12 h con AM/PM. */
const to12h = (hours: number, minutes: number): string =>
  `${pad(hours % 12 || 12)}:${pad(minutes)} ${hours >= 12 ? 'PM' : 'AM'}`;

/** DD/MM/YYYY • hh:mm AM/PM, mismo formato en toda la bitácora. */
const formatDateTime = (dateVal?: string | Date | null): string => {
  if (!dateVal) return '-';
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return String(dateVal);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} • ${to12h(d.getHours(), d.getMinutes())}`;
};

/** hh:mm AM/PM a partir de una fecha. */
const formatTimeOnly = (dateVal?: string | Date | null): string => {
  if (!dateVal) return '-';
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return String(dateVal);
  return to12h(d.getHours(), d.getMinutes());
};

/** Convierte una hora guardada como "HH:mm" (24 h) a hh:mm AM/PM. */
const formatTimeString = (time?: string | null): string | undefined => {
  if (!time) return undefined;
  const m = time.match(/^(\d{1,2}):(\d{2})/);
  return m ? to12h(Number(m[1]), Number(m[2])) : time;
};

type Tone = 'info' | 'success' | 'warning' | 'neutral' | 'muted';

const CHIP_TONES: Record<Tone, string> = {
  info: 'bg-info-50 text-info-700 border-info-200 dark:bg-info-950/40 dark:text-info-300 dark:border-info-800/60',
  success: 'bg-success-50 text-success-700 border-success-200 dark:bg-success-950/40 dark:text-success-300 dark:border-success-800/60',
  warning: 'bg-warning-50 text-warning-700 border-warning-200 dark:bg-warning-950/40 dark:text-warning-300 dark:border-warning-800/60',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  muted: 'bg-transparent text-slate-400 border-dashed border-slate-300 dark:text-slate-500 dark:border-slate-700',
};

const MARKER_TONES: Record<Tone, string> = {
  info: 'bg-info-500 text-white',
  success: 'bg-success-500 text-white',
  warning: 'bg-warning-500 text-white',
  neutral: 'bg-slate-600 text-white',
  muted: 'bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-300',
};

const Chip: React.FC<{ tone: Tone; withClock?: boolean; children: React.ReactNode }> = ({
  tone,
  withClock,
  children,
}) => (
  <span
    className={`inline-flex items-center gap-1.5 whitespace-nowrap px-2.5 py-1 rounded-lg border text-[11px] font-semibold tabular-nums ${CHIP_TONES[tone]}`}
  >
    {withClock && <Clock className="w-3 h-3 shrink-0" />}
    {children}
  </span>
);

const Detail: React.FC<{ icon: React.ReactNode; label: string; children: React.ReactNode }> = ({
  icon,
  label,
  children,
}) => (
  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 min-w-0">
    <span className="text-slate-400 shrink-0">{icon}</span>
    <span className="truncate">
      {label}:{' '}
      <strong className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">{children}</strong>
    </span>
  </div>
);

interface TimelineStepProps {
  step: number;
  title: string;
  icon: React.ReactNode;
  markerTone: Tone;
  chip: React.ReactNode;
  cardClass?: string;
  isLast?: boolean;
  children: React.ReactNode;
}

const TimelineStep: React.FC<TimelineStepProps> = ({
  step,
  title,
  icon,
  markerTone,
  chip,
  cardClass = 'bg-slate-50 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800',
  isLast,
  children,
}) => (
  <div className="flex gap-4">
    {/* Marcador + línea conectora */}
    <div className="flex flex-col items-center shrink-0">
      <div
        className={`mt-[18px] w-7 h-7 rounded-full flex items-center justify-center shadow-xs ${MARKER_TONES[markerTone]}`}
      >
        {icon}
      </div>
      {!isLast && <div className="flex-1 w-0.5 bg-slate-200 dark:bg-slate-800 mt-1.5" />}
    </div>

    {/* Tarjeta */}
    <div className={`flex-1 min-w-0 ${isLast ? '' : 'pb-4'}`}>
      <div className={`p-4 rounded-2xl border ${cardClass}`}>
        <div className="flex items-center justify-between gap-x-3 gap-y-2 flex-wrap min-h-7">
          <h5 className="text-sm font-bold text-slate-900 dark:text-white">
            <span className="text-slate-400 font-semibold mr-1.5">{step}.</span>
            {title}
          </h5>
          {chip}
        </div>
        <div className="mt-3">{children}</div>
      </div>
    </div>
  </div>
);

const getStatusBadge = (status?: RollStatus) => {
  switch (status) {
    case 'REGISTERED':
      return {
        label: 'Registrado',
        bg: 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20',
        dot: 'bg-slate-500',
      };
    case 'IN_PREPARATION':
      return {
        label: 'En Preparación / Tejido',
        bg: 'bg-warning-500/10 text-warning-700 dark:text-warning-300 border-warning-500/20',
        dot: 'bg-warning-500',
      };
    case 'READY_FOR_APPROVAL':
      return {
        label: 'Por Aprobar (Visto Bueno)',
        bg: 'bg-warning-500/15 text-warning-800 dark:text-warning-200 border-warning-500/30',
        dot: 'bg-warning-500 animate-ping',
      };
    case 'READY_FOR_PICKUP':
      return {
        label: 'Listo para Recojo',
        bg: 'bg-success-500/10 text-success-700 dark:text-success-300 border-success-500/20',
        dot: 'bg-success-500',
      };
    case 'DELIVERED':
      return {
        label: 'Entregado',
        bg: 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20',
        dot: 'bg-slate-500',
      };
    default:
      return {
        label: status || 'Sin estado',
        bg: 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20',
        dot: 'bg-slate-400',
      };
  }
};

export const RollStatusLogsModal: React.FC<RollStatusLogsModalProps> = ({
  isOpen,
  onClose,
  roll,
  batchNumber,
  logs = [],
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !roll) return null;

  const currentBadge = getStatusBadge(roll.status);
  const isFinished = Boolean(roll.endDate && roll.weight && Number(roll.weight) > 0);
  const isApproved = roll.status === 'READY_FOR_PICKUP' || roll.status === 'DELIVERED';
  const isReady = roll.status === 'READY_FOR_PICKUP' || roll.status === 'DELIVERED';
  const isDelivered = roll.status === 'DELIVERED';

  // Filtrar logs específicos que mencionan este rollo
  const rollLogs = logs.filter(
    (l) =>
      l.notes &&
      (l.notes.includes(`Rollo #${roll.rollNumber}`) ||
        l.notes.includes(`Rollo N° ${roll.rollNumber}`) ||
        l.notes.includes(`rollo #${roll.rollNumber}`) ||
        l.notes.includes(`rollo N° ${roll.rollNumber}`) ||
        l.notes.includes(`(#${roll.rollNumber})`))
  );

  const approvalLog = rollLogs.find(
    (l) => l.notes?.toLowerCase().includes('aprobad') || l.status === 'READY_FOR_PICKUP'
  );
  const deliveryLog = rollLogs.find(
    (l) => l.notes?.toLowerCase().includes('entreg') || l.status === 'DELIVERED'
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="relative w-full max-w-2xl max-h-[90vh] flex flex-col rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl animate-in zoom-in-95 duration-150 overflow-hidden"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-4 bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-primary-500/15 border border-primary-500/30 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0">
              <History className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                  Bitácora del Rollo #{roll.rollNumber}
                </h3>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${currentBadge.bg}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${currentBadge.dot}`} />
                  {currentBadge.label}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {batchNumber ? `Lote N° ${batchNumber}` : 'Detalle de Producción'} • Trazabilidad y Horas de Estado
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                N° Rollo
              </span>
              <span className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
                #{roll.rollNumber}
              </span>
            </div>
            <div className="p-3.5 rounded-2xl bg-success-50/60 dark:bg-success-950/20 border border-success-200/70 dark:border-success-800/40">
              <span className="text-[10px] font-bold uppercase tracking-wider text-success-600 dark:text-success-400 block mb-1.5">
                Peso Balanza
              </span>
              <span className="text-base font-extrabold text-success-700 dark:text-success-300 tabular-nums">
                {roll.weight && Number(roll.weight) > 0 ? `${formatDecimal(roll.weight)} Kg` : 'Pendiente'}
              </span>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60 min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                Hilado Asignado
              </span>
              <span className="text-base font-bold text-slate-800 dark:text-slate-200 truncate block">
                {roll.yarnName || 'Hilado general'}
              </span>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                Hora Registro
              </span>
              <span className="text-base font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                {formatTimeOnly(roll.createdAt)}
              </span>
            </div>
          </div>

          {/* Timeline of Lifecycle */}
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-4 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              Línea de Tiempo del Rollo
            </h4>

            <div>
              {/* Etapa 1: Inicio de Producción */}
              <TimelineStep
                step={1}
                title="Inicio de Producción y Tejido"
                icon={<Play className="w-3 h-3 fill-current" />}
                markerTone="info"
                chip={
                  <Chip tone="info" withClock>
                    {formatLocalDate(roll.startDate)} • {formatTimeString(roll.startTime) || formatTimeOnly(roll.createdAt)}
                  </Chip>
                }
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Detail icon={<User className="w-3.5 h-3.5" />} label="Operario Tejedor">
                    {roll.startOperator || 'No asignado'}
                  </Detail>
                </div>
              </TimelineStep>

              {/* Etapa 2: Pesaje y Término */}
              <TimelineStep
                step={2}
                title="Pesaje en Balanza y Término"
                icon={<Scale className="w-3.5 h-3.5" />}
                markerTone={isFinished ? 'success' : 'muted'}
                cardClass={
                  isFinished
                    ? 'bg-success-50/50 dark:bg-success-950/20 border-success-200/80 dark:border-success-800/60'
                    : 'bg-slate-50/60 dark:bg-slate-800/20 border-dashed border-slate-200 dark:border-slate-800'
                }
                chip={
                  isFinished ? (
                    <Chip tone="success" withClock>
                      {formatLocalDate(roll.endDate)} • {formatTimeString(roll.endTime) || formatTimeOnly(roll.updatedAt)}
                    </Chip>
                  ) : (
                    <Chip tone="muted">Pendiente de pesaje</Chip>
                  )
                }
              >
                {isFinished ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Detail icon={<User className="w-3.5 h-3.5" />} label="Operario Término">
                      {roll.endOperator || 'No asignado'}
                    </Detail>
                    <Detail icon={<Scale className="w-3.5 h-3.5" />} label="Peso Registrado">
                      {formatDecimal(roll.weight)} Kg
                    </Detail>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    El rollo aún no ha completado el pesaje en balanza ni el registro de operario de término.
                  </p>
                )}
              </TimelineStep>

              {/* Etapa 3: Control de Calidad / Visto Bueno */}
              <TimelineStep
                step={3}
                title="Visto Bueno / Aprobación"
                icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                markerTone={isApproved ? 'success' : roll.status === 'READY_FOR_APPROVAL' ? 'warning' : 'muted'}
                chip={
                  isApproved ? (
                    <Chip tone="success" withClock>
                      {formatDateTime(approvalLog?.createdAt ?? roll.updatedAt)}
                    </Chip>
                  ) : roll.status === 'READY_FOR_APPROVAL' ? (
                    <Chip tone="warning" withClock>
                      En espera desde {formatTimeOnly(roll.updatedAt)}
                    </Chip>
                  ) : (
                    <Chip tone="muted">Pendiente</Chip>
                  )
                }
              >
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isApproved
                    ? `Aprobado formalmente${
                        approvalLog?.changedByUser
                          ? ` por ${approvalLog.changedByUser.firstName} ${approvalLog.changedByUser.lastName}`
                          : ' por Administración / Asistente'
                      }. El rollo está habilitado para recojo.`
                    : roll.status === 'READY_FOR_APPROVAL'
                    ? 'El pesaje fue completado y se encuentra en espera de visto bueno del Asistente o Administrador.'
                    : 'Requiere completar el pesaje en balanza antes de pasar a visto bueno.'}
                </p>
              </TimelineStep>

              {/* Etapa 4: Listo para Recojo */}
              <TimelineStep
                step={4}
                title="Listo para Recojo"
                icon={<Package className="w-3.5 h-3.5" />}
                markerTone={isReady ? 'info' : 'muted'}
                chip={
                  isReady ? (
                    <Chip tone="info" withClock>
                      {formatDateTime(approvalLog?.createdAt ?? roll.updatedAt)}
                    </Chip>
                  ) : (
                    <Chip tone="muted">No disponible</Chip>
                  )
                }
              >
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isReady
                    ? 'El rollo se encuentra embalado y rotulado en almacén listo para ser retirado por el cliente o transportista.'
                    : 'Estará disponible una vez cuente con aprobación final.'}
                </p>
              </TimelineStep>

              {/* Etapa 5: Entrega Final */}
              <TimelineStep
                step={5}
                title="Entrega / Despacho Final"
                icon={<Truck className="w-3.5 h-3.5" />}
                markerTone={isDelivered ? 'neutral' : 'muted'}
                isLast
                chip={
                  isDelivered ? (
                    <Chip tone="neutral" withClock>
                      {formatDateTime(deliveryLog?.createdAt ?? roll.updatedAt)}
                    </Chip>
                  ) : (
                    <Chip tone="muted">Pendiente de entrega</Chip>
                  )
                }
              >
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isDelivered
                    ? `Entregado al proveedor/cliente${
                        deliveryLog?.changedByUser
                          ? ` registrado por ${deliveryLog.changedByUser.firstName} ${deliveryLog.changedByUser.lastName}`
                          : ''
                      }.`
                    : 'Pendiente de entrega o despacho masivo por el tejedor o administración.'}
                </p>
              </TimelineStep>
            </div>
          </div>

          {/* Registro detallado de eventos y transiciones */}
          {rollLogs.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <BadgeCheck className="w-3.5 h-3.5 text-primary-500" />
                Historial de Eventos del Rollo (Horas y Usuarios)
              </h4>
              <div className="space-y-2">
                {rollLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 flex items-start justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-semibold text-slate-800 dark:text-slate-200">
                        {log.notes}
                      </p>
                      {log.changedByUser && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                          <User className="w-3 h-3" />
                          {log.changedByUser.firstName} {log.changedByUser.lastName}
                          {log.changedByUser.workerId ? ` (${log.changedByUser.workerId})` : ''}
                        </p>
                      )}
                    </div>
                    <Chip tone="neutral">{formatDateTime(log.createdAt)}</Chip>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Observaciones registradas */}
          {roll.observations && (
            <div className="p-4 rounded-2xl bg-warning-500/10 border border-warning-500/20 space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-warning-700 dark:text-warning-300 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                Observaciones Registradas
              </span>
              <p className="text-xs text-warning-900 dark:text-warning-200">
                {roll.observations}
              </p>
            </div>
          )}

          {/* Auditoría / Fechas del Sistema */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <div>
              Creado en sistema: <strong className="font-semibold tabular-nums text-slate-700 dark:text-slate-300">{formatDateTime(roll.createdAt)}</strong>
            </div>
            <div>
              Última actualización: <strong className="font-semibold tabular-nums text-slate-700 dark:text-slate-300">{formatDateTime(roll.updatedAt)}</strong>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 border-t border-slate-100 dark:border-slate-800 flex justify-end bg-slate-50/50 dark:bg-slate-900/50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
