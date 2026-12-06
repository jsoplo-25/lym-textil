import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Factory,
  Layers,
  Clock,
  CheckCircle2,
  PackageCheck,
  ArrowRight,
  Cog,
  PieChart,
  BarChart3,
  Route,
} from 'lucide-react';
import type { DashboardMetrics } from '../types/dashboard.types';
import { DashboardStatCard } from './DashboardStatCard';
import { DashboardPanel } from './DashboardPanel';
import { PreviewList } from './PreviewList';
import { buildChartData } from './dashboardChartData';
import { DonutChart } from './charts/DonutChart';
import { BarChart } from './charts/BarChart';
import { Badge } from '../../../shared/ui/Badge';
import { Skeleton } from '../../../shared/ui/Skeleton';
import { formatDecimal, formatInteger } from '../../../shared/lib/format';

interface WeaverDashboardViewProps {
  data: DashboardMetrics | null;
  isLoading: boolean;
}

const getRollStatusBadge = (status?: string) => {
  switch (status) {
    case 'DELIVERED':
      return <Badge variant="success" size="sm">Entregado</Badge>;
    case 'READY_FOR_PICKUP':
      return <Badge variant="info" size="sm">Listo para recojo</Badge>;
    case 'READY_FOR_APPROVAL':
      return <Badge variant="warning" size="sm">Esperando visto bueno</Badge>;
    case 'IN_PREPARATION':
      return <Badge variant="neutral" size="sm">En preparación</Badge>;
    default:
      return <Badge variant="neutral" size="sm">Registrado</Badge>;
  }
};

const WORKFLOW = [
  { title: 'En preparación', text: 'Registras el rollo al iniciar el tejido.', color: 'bg-primary-300' },
  { title: 'Listo para aprobar', text: 'Al pesarlo, lo envías a visto bueno.', color: 'bg-warning-400' },
  { title: 'Listo para recojo', text: 'Administración aprueba y queda en almacén.', color: 'bg-primary-500' },
  { title: 'Entregado', text: 'Cuando se retira, lo marcas como entregado.', color: 'bg-primary-800' },
];

export const WeaverDashboardView: React.FC<WeaverDashboardViewProps> = ({ data, isLoading }) => {
  const stats = data?.stats;
  const activeBatches = data?.activeBatches || [];
  const recentRolls = data?.recentRolls || [];
  const { segments, total, weightBars } = buildChartData(data);

  return (
    <div className="space-y-5">
      {/* 1. KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <DashboardStatCard
          title="Lotes en Máquina"
          highlight
          value={isLoading ? '-' : stats?.activeBatches ?? 0}
          subtitle="Órdenes activas para registrar tejido"
          icon={<Factory />}
          isLoading={isLoading}
        />
        <DashboardStatCard
          title="Esperando Visto Bueno"
          value={isLoading ? '-' : stats?.rollsByStatus.readyForApproval ?? 0}
          subtitle="Rollos enviados a aprobación"
          icon={<Clock />}
          isLoading={isLoading}
        />
        <DashboardStatCard
          title="Rollos para Entregar"
          value={isLoading ? '-' : stats?.rollsByStatus.readyForPickup ?? 0}
          subtitle="Aprobados para entrega"
          icon={<PackageCheck />}
          isLoading={isLoading}
        />
        <DashboardStatCard
          title="Producción Acumulada"
          value={isLoading ? '-' : `${formatDecimal(stats?.totalWeightKg, 0)} kg`}
          badge={isLoading ? undefined : `${formatInteger(stats?.totalRolls)} rollos`}
          subtitle="Total registrado en planta"
          icon={<Layers />}
          isLoading={isLoading}
        />
      </div>

      {/* 2. Mis lotes (acción principal) + dona */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
        <DashboardPanel
          className="xl:col-span-3"
          title="Mis Lotes en Producción"
          subtitle="Abre la sábana para registrar nuevos rollos"
          icon={<Factory />}
          to="/production"
        >
          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-32 w-full rounded-2xl" />
              ))}
            </div>
          ) : activeBatches.length === 0 ? (
            <div className="py-8 text-center">
              <CheckCircle2 className="w-10 h-10 text-primary-500 mx-auto mb-2 opacity-80" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No hay lotes en curso</p>
              <p className="text-xs text-slate-400 mt-1">
                Cuando administración registre una orden de producción, aparecerá aquí.
              </p>
            </div>
          ) : (
            <PreviewList
              items={activeBatches}
              limit={4}
              getKey={(b) => b.id}
              className="grid grid-cols-1 sm:grid-cols-2 gap-3"
              title="Mis Lotes en Producción"
              noun="lotes"
              modalIcon={<Factory className="w-5 h-5" />}
              renderItem={(batch) => (
                <NavLink
                  key={batch.id}
                  to={`/production/${batch.id}`}
                  className="group p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 hover:bg-primary-500/5 border border-transparent hover:border-primary-500/30 transition-colors flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {batch.batchNumber}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {batch.supplierName || 'Cliente General'}
                      </p>
                    </div>
                    <span className="w-8 h-8 rounded-full bg-white dark:bg-slate-900 group-hover:bg-primary-500 group-hover:text-white text-slate-500 flex items-center justify-center shrink-0 transition-colors">
                      <ArrowRight className="w-4 h-4" />
                    </span>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1.5">
                      <span className="flex items-center gap-1 truncate">
                        <Cog className="w-3 h-3" />
                        {batch.machineName || 'Sin máquina'}
                      </span>
                      <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                        {batch.deliveredRolls}/{batch.totalRolls} · {batch.progressPercent}%
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary-500 transition-all duration-500"
                        style={{ width: `${batch.progressPercent}%` }}
                      />
                    </div>
                  </div>
                </NavLink>
              )}
            />
          )}
        </DashboardPanel>

        <DashboardPanel
          className="xl:col-span-2"
          title="Rollos por estado"
          subtitle="Dónde está cada rollo ahora"
          icon={<PieChart />}
        >
          {isLoading ? (
            <Skeleton className="h-64 w-full rounded-2xl" />
          ) : (
            <DonutChart segments={segments} centerValue={total} centerLabel="rollos" />
          )}
        </DashboardPanel>
      </div>

      {/* 3. Actividad reciente + peso */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
        <DashboardPanel
          className="xl:col-span-3"
          title="Últimos Rollos Registrados"
          subtitle="Actividad reciente de pesaje y avance en planta"
          icon={<Layers />}
        >
          {isLoading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-xl" />
              ))}
            </div>
          ) : recentRolls.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">Aún no hay rollos registrados en el sistema.</p>
          ) : (
            <PreviewList
              items={recentRolls}
              limit={5}
              getKey={(r) => r.id}
              className="divide-y divide-slate-100 dark:divide-slate-800"
              title="Últimos Rollos Registrados"
              noun="rollos"
              modalIcon={<Layers className="w-5 h-5" />}
              renderItem={(roll) => (
                <div className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <span className="font-mono">Rollo #{roll.rollNumber}</span>
                      <span className="font-mono text-[11px] font-normal text-slate-400">{roll.batchNumber}</span>
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {roll.supplierName} · {roll.weight ? `${roll.weight} kg` : 'Sin peso'}
                    </p>
                  </div>
                  <div className="shrink-0 text-right max-w-[45%]">{getRollStatusBadge(roll.status)}</div>
                </div>
              )}
            />
          )}
        </DashboardPanel>

        <DashboardPanel
          className="xl:col-span-2"
          title="Peso por rollo reciente"
          subtitle="Últimos rollos pesados (kg)"
          icon={<BarChart3 />}
        >
          {isLoading ? <Skeleton className="h-48 w-full rounded-2xl" /> : <BarChart data={weightBars} />}
        </DashboardPanel>
      </div>

      {/* 4. Flujo de trabajo + máquinas */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
        <DashboardPanel
          className="xl:col-span-3"
          title="Flujo de Trabajo del Tejedor"
          subtitle="Paso a paso del registro y entrega de cada rollo"
          icon={<Route />}
        >
          <ol className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {WORKFLOW.map((step, i) => (
              <li key={step.title} className="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
                <span
                  className={`w-7 h-7 rounded-full ${step.color} text-white flex items-center justify-center text-xs font-semibold shrink-0`}
                >
                  {i + 1}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{step.title}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </DashboardPanel>

        <DashboardPanel
          className="xl:col-span-2"
          title="Máquinas de Tejeduría"
          subtitle={`${stats?.machines.total ?? 0} máquinas en planta`}
          icon={<Cog />}
        >
          <div className="flex h-3 rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800 gap-0.5">
            {[
              { v: stats?.machines.operational ?? 0, cls: 'bg-primary-500' },
              { v: stats?.machines.maintenance ?? 0, cls: 'bg-warning-400' },
              { v: stats?.machines.inactive ?? 0, cls: 'bg-error-500' },
            ].map(
              (m, i) =>
                m.v > 0 && (
                  <div
                    key={i}
                    className={m.cls}
                    style={{ width: `${(m.v / Math.max(stats?.machines.total ?? 1, 1)) * 100}%` }}
                  />
                )
            )}
          </div>
          <ul className="mt-5 space-y-3">
            {[
              { label: 'Operativas', v: stats?.machines.operational ?? 0, cls: 'bg-primary-500' },
              { label: 'Mantenimiento', v: stats?.machines.maintenance ?? 0, cls: 'bg-warning-400' },
              { label: 'Inactivas', v: stats?.machines.inactive ?? 0, cls: 'bg-error-500' },
            ].map((m) => (
              <li key={m.label} className="flex items-center gap-3 text-sm">
                <span className={`w-2.5 h-2.5 rounded-full ${m.cls}`} />
                <span className="text-slate-600 dark:text-slate-300">{m.label}</span>
                <span className="ml-auto font-semibold tabular-nums text-slate-900 dark:text-white">{m.v}</span>
              </li>
            ))}
          </ul>
        </DashboardPanel>
      </div>
    </div>
  );
};
