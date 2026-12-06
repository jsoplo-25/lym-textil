import React from 'react';
import { NavLink } from 'react-router-dom';
import type { DashboardMetrics } from '../types/dashboard.types';

type Batch = DashboardMetrics['activeBatches'][number];

/** Fila compacta: lote, cliente y máquina a la izquierda; avance a la derecha. */
export const ActiveBatchesList: React.FC<{ batches: Batch[]; onNavigate?: () => void }> = ({
  batches,
  onNavigate,
}) => (
  <ul className="divide-y divide-slate-100 dark:divide-slate-800">
    {batches.map((b) => (
      <li key={b.id}>
        <NavLink
          to={`/production/${b.id}`}
          onClick={onNavigate}
          className="flex items-center gap-4 py-3 px-2 -mx-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
        >
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <span className="font-mono truncate">{b.batchNumber}</span>
              <span className="font-normal text-slate-500 dark:text-slate-400 truncate">
                · {b.supplierName || 'Cliente General'}
              </span>
            </p>
            <p className="text-xs text-slate-400 truncate">
              {b.machineName || 'Sin máquina'} · {b.deliveredRolls}/{b.totalRolls} rollos entregados
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0 w-28 sm:w-36">
            <div className="h-1.5 flex-1 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-primary-500 transition-all duration-500"
                style={{ width: `${b.progressPercent}%` }}
              />
            </div>
            <span className="w-9 text-right text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200">
              {b.progressPercent}%
            </span>
          </div>
        </NavLink>
      </li>
    ))}
  </ul>
);
