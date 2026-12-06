import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Layers,
  Factory,
  Cog,
  Users,
  ArrowUpRight,
  CheckCircle2,
  AlertTriangle,
  PieChart,
  BarChart3,
  Filter,
  ShieldCheck,
  Loader2,
  Check,
} from 'lucide-react';
import type { DashboardMetrics } from '../types/dashboard.types';
import { DashboardStatCard } from './DashboardStatCard';
import { DashboardPanel } from './DashboardPanel';
import { DonutChart } from './charts/DonutChart';
import { BarChart } from './charts/BarChart';
import { FunnelChart } from './charts/FunnelChart';
import { ActiveBatchesList } from './ActiveBatchesList';
import { Modal } from '../../../shared/ui/Modal';
import { Badge } from '../../../shared/ui/Badge';
import { Avatar } from '../../../shared/ui/Avatar';
import { Skeleton } from '../../../shared/ui/Skeleton';
import { getRoleDisplayName } from '../../../shared/lib/roles';
import { formatDecimal, formatInteger } from '../../../shared/lib/format';

const BATCH_PREVIEW = 4;

interface AdminDashboardViewProps {
  data: DashboardMetrics | null;
  isLoading: boolean;
  onApproveRoll?: (rollId: string, rollNumber: string) => Promise<void>;
  approvingRollId?: string | null;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  data,
  isLoading,
  onApproveRoll,
  approvingRollId,
}) => {
  const [showAllBatches, setShowAllBatches] = useState(false);
  const stats = data?.stats;
  const system = data?.system;
  const pendingApprovals = data?.pendingApprovals || [];
  const activeBatches = data?.activeBatches || [];

  const machineAvailability =
    stats && stats.machines.total > 0
      ? Math.round((stats.machines.operational / stats.machines.total) * 100)
      : 100;

  const rolls = stats?.rollsByStatus;
  const statusOrder = [
    { key: 'registered', label: 'Registrados', color: '#94A3B8' },
    { key: 'inPreparation', label: 'En preparación', color: '#8DBDE6' },
    { key: 'readyForApproval', label: 'Por aprobar', color: '#EAB233' },
    { key: 'readyForPickup', label: 'Listos recojo', color: '#3B87CB' },
    { key: 'delivered', label: 'Entregados', color: '#214A70' },
  ] as const;
  const donutSegments = statusOrder.map((st) => ({
    label: st.label,
    color: st.color,
    value: rolls?.[st.key] ?? 0,
  }));
  const rollsTotal = donutSegments.reduce((acc, seg) => acc + seg.value, 0);
  // Embudo acumulado: cuántos rollos llegaron al menos a cada etapa
  const funnelStages = donutSegments.map((seg, i) => ({
    ...seg,
    value: donutSegments.slice(i).reduce((acc, x) => acc + x.value, 0),
  }));
  const weightBars = (data?.recentRolls || [])
    .filter((r) => r.weight)
    .slice(0, 8)
    .reverse()
    .map((r) => ({ label: `#${r.rollNumber}`, value: Number(r.weight) }));
  const machinesTotal = stats?.machines.total ?? 0;
  const machineSegments = [
    { label: 'Operativas', value: stats?.machines.operational ?? 0, cls: 'bg-primary-500' },
    { label: 'Mantenimiento', value: stats?.machines.maintenance ?? 0, cls: 'bg-warning-400' },
    { label: 'Inactivas', value: stats?.machines.inactive ?? 0, cls: 'bg-error-500' },
  ];

  return (
    <div className="space-y-5">
      {/* 1. Alerta prioritaria si hay rollos por aprobar */}
      {pendingApprovals.length > 0 && (
        <div className="p-4 rounded-xl bg-warning-500/10 border border-warning-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-warning-500/20 text-warning-600 dark:text-warning-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <span>Rollos esperando visto bueno</span>
                <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-warning-500 text-white">
                  {pendingApprovals.length}
                </span>
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Hay rollos de tejido pesados que requieren aprobación para pasar a Listo para Recojo.
              </p>
            </div>
          </div>
          <NavLink
            to="/production"
            className="px-4 py-2 rounded-full bg-warning-600 hover:bg-warning-500 text-white text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-1.5 shrink-0"
          >
            <span>Ver en Producción</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </NavLink>
        </div>
      )}

      {/* 2. Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <DashboardStatCard
          title="Producción Total"
          highlight
          badge={isLoading ? undefined : `${formatInteger(stats?.totalRolls)} rollos`}
          value={isLoading ? '-' : `${formatDecimal(stats?.totalWeightKg, 0)} kg`}
          subtitle={isLoading ? undefined : 'Peso acumulado de rollos fabricados'}
          icon={<Layers className="w-6 h-6" />}
          isLoading={isLoading}
        />

        <DashboardStatCard
          title="Lotes en Proceso"
          value={isLoading ? '-' : formatInteger(stats?.activeBatches)}
          subtitle={isLoading ? undefined : `${stats?.completedBatches ?? 0} lotes completados`}
          icon={<Factory className="w-6 h-6" />}
          isLoading={isLoading}
        />

        <DashboardStatCard
          title="Disponibilidad Planta"
          badge={isLoading ? undefined : `${stats?.machines.total ?? 0} máq.`}
          value={isLoading ? '-' : `${machineAvailability}%`}
          subtitle={
            isLoading
              ? undefined
              : `${stats?.machines.operational ?? 0} operativas • ${stats?.machines.maintenance ?? 0} en mantenimiento`
          }
          icon={<Cog className="w-6 h-6" />}
          isLoading={isLoading}
        />

        <DashboardStatCard
          title="Usuarios del Sistema"
          value={isLoading ? '-' : formatInteger(system?.totalUsers)}
          subtitle={
            isLoading
              ? undefined
              : `${system?.totalRoles ?? 0} roles configurados (${system?.systemRoles ?? 0} nativos)`
          }
          icon={<Users className="w-6 h-6" />}
          isLoading={isLoading}
        />
      </div>

      {/* 3. Gráficos: rollos por estado + embudo */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
        <DashboardPanel
          className="xl:col-span-2"
          title="Rollos por estado"
          subtitle="Distribución actual de la producción"
          icon={<PieChart />}
        >
          {isLoading ? (
            <Skeleton className="h-64 w-full rounded-2xl" />
          ) : (
            <DonutChart segments={donutSegments} centerValue={rollsTotal} centerLabel="rollos" />
          )}
        </DashboardPanel>
        <DashboardPanel
          className="xl:col-span-3"
          title="Embudo de rollos"
          subtitle="Cuántos rollos avanzaron hasta cada etapa"
          icon={<Filter />}
        >
          {isLoading ? <Skeleton className="h-48 w-full rounded-2xl" /> : <FunnelChart stages={funnelStages} />}
        </DashboardPanel>
      </div>

      {/* 4. Peso reciente + Lotes activos */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
        <DashboardPanel
          className="xl:col-span-2"
          title="Peso por rollo reciente"
          subtitle="Últimos rollos pesados (kg)"
          icon={<BarChart3 />}
        >
          {isLoading ? <Skeleton className="h-48 w-full rounded-2xl" /> : <BarChart data={weightBars} />}
        </DashboardPanel>
        <DashboardPanel
          className="xl:col-span-3"
          title="Lotes de Producción Activos"
          subtitle="Órdenes actualmente en tejido o despacho"
          icon={<Factory />}
          to="/production"
        >
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full rounded-lg" />
              ))}
            </div>
          ) : activeBatches.length === 0 ? (
            <div className="py-8 text-center">
              <CheckCircle2 className="w-10 h-10 text-primary-500 mx-auto mb-2 opacity-60" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                No hay lotes en curso en este momento
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Todos los lotes registrados han sido concluidos o no hay órdenes activas.
              </p>
            </div>
          ) : (
            <>
              <ActiveBatchesList batches={activeBatches.slice(0, BATCH_PREVIEW)} />
              {activeBatches.length > BATCH_PREVIEW && (
                <button
                  type="button"
                  onClick={() => setShowAllBatches(true)}
                  className="mt-3 w-full py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                >
                  Ver los {activeBatches.length} lotes
                </button>
              )}
            </>
          )}
        </DashboardPanel>
      </div>

      {/* 5. Aprobaciones + Maquinarias */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
        <DashboardPanel
          className="xl:col-span-3"
          title="Aprobaciones Pendientes"
          subtitle="Rollos enviados por tejedores para visto bueno"
          icon={<CheckCircle2 />}
          aside={
            pendingApprovals.length > 0 ? (
              <Badge variant="warning" size="sm">
                {pendingApprovals.length} pendientes
              </Badge>
            ) : undefined
          }
        >
            {isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 2 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full rounded-lg" />
                ))}
              </div>
            ) : pendingApprovals.length === 0 ? (
              <div className="py-6 text-center">
                <CheckCircle2 className="w-8 h-8 text-primary-500 mx-auto mb-2 opacity-80" />
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Todo aprobado y al día
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  No hay rollos esperando visto bueno en este momento.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1">
                {pendingApprovals.map((roll) => (
                  <div
                    key={roll.rollId}
                    className="p-3 rounded-lg bg-warning-50/50 dark:bg-warning-950/20 border border-warning-200/60 dark:border-warning-900/40 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-xs font-semibold text-warning-700 dark:text-warning-300">
                          Rollo #{roll.rollNumber}
                        </span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {roll.batchNumber}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {roll.supplierName} • {roll.weight ? `${roll.weight} kg` : 'Sin peso'}
                      </p>
                    </div>

                    {onApproveRoll && (
                      <button
                        type="button"
                        disabled={approvingRollId === roll.rollId}
                        onClick={() => onApproveRoll(roll.rollId, roll.rollNumber)}
                        className="px-3 py-1.5 rounded-xl bg-primary-600 hover:bg-primary-500 text-white text-xs font-bold transition-all shadow-xs shrink-0 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        title="Aprobar rollo directamente"
                      >
                        {approvingRollId === roll.rollId ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5" />
                        )}
                        <span>Aprobar</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
        </DashboardPanel>

        <DashboardPanel
          className="xl:col-span-2"
          title="Maquinarias de Tejeduría"
          subtitle="Estado operativo de los telares en planta"
          icon={<Cog />}
          to="/machines"
        >
          <div className="flex h-3 rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800 gap-0.5">
            {machineSegments.map(
              (m) =>
                m.value > 0 && (
                  <div
                    key={m.label}
                    className={m.cls}
                    style={{ width: `${(m.value / Math.max(machinesTotal, 1)) * 100}%` }}
                    title={`${m.label}: ${m.value}`}
                  />
                )
            )}
          </div>
          <ul className="mt-5 space-y-3">
            {machineSegments.map((m) => (
              <li key={m.label} className="flex items-center gap-3 text-sm">
                <span className={`w-2.5 h-2.5 rounded-full ${m.cls}`} />
                <span className="text-slate-600 dark:text-slate-300">{m.label}</span>
                <span className="ml-auto font-semibold tabular-nums text-slate-900 dark:text-white">{m.value}</span>
              </li>
            ))}
          </ul>
        </DashboardPanel>
      </div>

      {/* 6. Usuarios y roles */}
      {system && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <DashboardPanel title="Usuarios por Rol" icon={<ShieldCheck />} to="/roles">
              <div className="space-y-3">
                {system.roleBreakdown.map((role) => {
                  const percentage =
                    system.totalUsers > 0
                      ? Math.round((role.count / system.totalUsers) * 100)
                      : 0;
                  return (
                    <div key={role.code}>
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        <span className="truncate min-w-0">{role.name}</span>
                        <span className="text-slate-400 shrink-0">
                          {role.count} usuario{role.count === 1 ? '' : 's'}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-primary-500 transition-all duration-300"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
          </DashboardPanel>

          <DashboardPanel title="Usuarios Recientes" to="/users">
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {system.recentUsers.map((user) => (
                  <div key={user.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                    <Avatar firstName={user.firstName} lastName={user.lastName} size="sm" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {user.firstName} {user.lastName}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {user.email}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 max-w-28 truncate dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {getRoleDisplayName(user.role)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
          </DashboardPanel>
        </div>
      )}

      <Modal
        isOpen={showAllBatches}
        onClose={() => setShowAllBatches(false)}
        size="xl"
        title="Lotes de Producción Activos"
        subtitle={`${activeBatches.length} órdenes en tejido o despacho`}
        icon={<Factory className="w-5 h-5" />}
      >
        <div className="max-h-[60vh] overflow-y-auto pr-1">
          <ActiveBatchesList batches={activeBatches} onNavigate={() => setShowAllBatches(false)} />
        </div>
      </Modal>
    </div>
  );
};
