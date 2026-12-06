import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  PackageCheck,
  Factory,
  Truck,
  ArrowUpRight,
  Clock,
  Search,
  ExternalLink,
  Loader2,
  Building2,
  PieChart,
  Filter,
  Check,
  Cog,
} from 'lucide-react';
import type { DashboardMetrics } from '../types/dashboard.types';
import { DashboardStatCard } from './DashboardStatCard';
import { DashboardPanel } from './DashboardPanel';
import { ActiveBatchesList } from './ActiveBatchesList';
import { PreviewList } from './PreviewList';
import { buildChartData } from './dashboardChartData';
import { DonutChart } from './charts/DonutChart';
import { FunnelChart } from './charts/FunnelChart';
import { Badge } from '../../../shared/ui/Badge';
import { Skeleton } from '../../../shared/ui/Skeleton';
import { Modal } from '../../../shared/ui/Modal';

const BATCH_PREVIEW = 4;

interface AssistantDashboardViewProps {
  data: DashboardMetrics | null;
  isLoading: boolean;
  onApproveRoll?: (rollId: string, rollNumber: string) => Promise<void>;
  approvingRollId?: string | null;
}

const SHORTCUTS = [
  { to: '/production', label: 'Sábanas de producción', icon: <Factory className="w-4 h-4" /> },
  { to: '/suppliers', label: 'Clientes / Proveedores', icon: <Building2 className="w-4 h-4" /> },
  { to: '/machines', label: 'Maquinarias', icon: <Cog className="w-4 h-4" /> },
];

export const AssistantDashboardView: React.FC<AssistantDashboardViewProps> = ({
  data,
  isLoading,
  onApproveRoll,
  approvingRollId,
}) => {
  const navigate = useNavigate();
  const [searchTracking, setSearchTracking] = useState('');
  const [showAllBatches, setShowAllBatches] = useState(false);

  const stats = data?.stats;
  const pendingApprovals = data?.pendingApprovals || [];
  const readyForPickupRolls = data?.readyForPickupRolls || [];
  const activeBatches = data?.activeBatches || [];
  const { segments, total, funnel } = buildChartData(data);

  const handleSearchTracking = (e: React.FormEvent) => {
    e.preventDefault();
    const query = searchTracking.trim().toUpperCase();
    if (!query) return;

    const match = activeBatches.find(
      (b) => b.trackingCode.toUpperCase() === query || b.batchNumber.toUpperCase() === query
    );
    if (match) {
      navigate(`/production/${match.id}`);
    } else {
      navigate(`/production?q=${encodeURIComponent(query)}`);
    }
  };

  return (
    <div className="space-y-5">
      {/* 1. Buscador rápido + atajos */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center gap-4">
        <form onSubmit={handleSearchTracking} className="flex items-center gap-2 w-full lg:max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTracking}
              onChange={(e) => setSearchTracking(e.target.value)}
              placeholder="N° de lote o código de seguimiento"
              className="w-full h-11 pl-11 pr-4 bg-slate-50 dark:bg-slate-800/60 border border-transparent rounded-full text-xs font-semibold placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 uppercase font-mono"
            />
          </div>
          <button
            type="submit"
            className="h-11 px-5 rounded-full bg-primary-600 hover:bg-primary-500 text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
          >
            Buscar
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
          {SHORTCUTS.map((sc) => (
            <NavLink
              key={sc.to}
              to={sc.to}
              className="h-10 px-4 rounded-full bg-slate-50 dark:bg-slate-800/60 hover:bg-primary-500/10 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2 transition-colors"
            >
              <span className="text-slate-400">{sc.icon}</span>
              {sc.label}
            </NavLink>
          ))}
        </div>
      </div>

      {/* 2. KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <DashboardStatCard
          title="Rollos por Aprobar"
          highlight
          value={isLoading ? '-' : stats?.rollsByStatus.readyForApproval ?? 0}
          subtitle={
            (stats?.rollsByStatus.readyForApproval ?? 0) > 0
              ? 'Esperando tu visto bueno'
              : 'Todo aprobado y al día'
          }
          icon={<CheckCircle2 />}
          isLoading={isLoading}
        />
        <DashboardStatCard
          title="Listos para Recojo"
          value={isLoading ? '-' : stats?.rollsByStatus.readyForPickup ?? 0}
          subtitle="Aprobados para retiro del cliente"
          icon={<PackageCheck />}
          isLoading={isLoading}
        />
        <DashboardStatCard
          title="Lotes Activos"
          value={isLoading ? '-' : stats?.activeBatches ?? 0}
          badge={isLoading ? undefined : `${stats?.completedBatches ?? 0} concluidos`}
          subtitle="Órdenes en tejido o despacho"
          icon={<Factory />}
          isLoading={isLoading}
        />
        <DashboardStatCard
          title="Clientes / Proveedores"
          value={isLoading ? '-' : stats?.totalSuppliers ?? 0}
          subtitle="Registrados en el sistema"
          icon={<Building2 />}
          isLoading={isLoading}
        />
      </div>

      {/* 3. Gráficos */}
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
            <DonutChart segments={segments} centerValue={total} centerLabel="rollos" />
          )}
        </DashboardPanel>

        <DashboardPanel
          className="xl:col-span-3"
          title="Embudo de rollos"
          subtitle="Cuántos rollos avanzaron hasta cada etapa"
          icon={<Filter />}
        >
          {isLoading ? <Skeleton className="h-64 w-full rounded-2xl" /> : <FunnelChart stages={funnel} />}
        </DashboardPanel>
      </div>

      {/* 4. Mesa de aprobación + Listos para recojo */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
        <DashboardPanel
          className="xl:col-span-3"
          title="Mesa de Aprobación"
          subtitle="Rollos pesados por tejedores, pendientes de visto bueno"
          icon={<CheckCircle2 />}
          aside={
            <Badge variant={pendingApprovals.length > 0 ? 'warning' : 'success'} size="sm">
              {pendingApprovals.length} por aprobar
            </Badge>
          }
        >
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full rounded-2xl" />
              ))}
            </div>
          ) : pendingApprovals.length === 0 ? (
            <div className="py-10 text-center">
              <CheckCircle2 className="w-10 h-10 text-primary-500 mx-auto mb-2 opacity-80" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                No hay rollos pendientes de aprobación
              </p>
              <p className="text-xs text-slate-400 mt-1">Todo lo enviado por tejeduría ya fue aprobado.</p>
            </div>
          ) : (
            <PreviewList
              items={pendingApprovals}
              limit={4}
              getKey={(r) => r.rollId}
              className="divide-y divide-slate-100 dark:divide-slate-800"
              title="Mesa de Aprobación"
              noun="rollos por aprobar"
              modalIcon={<CheckCircle2 className="w-5 h-5" />}
              renderItem={(roll) => (
                <div className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                      <span className="font-mono">Rollo #{roll.rollNumber}</span>
                      <NavLink
                        to={`/production/${roll.batchId}`}
                        className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-primary-600 flex items-center gap-1"
                        title="Abrir sábana del lote"
                      >
                        {roll.batchNumber}
                        <ExternalLink className="w-3 h-3" />
                      </NavLink>
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {roll.supplierName}
                      {roll.machineName ? ` · ${roll.machineName}` : ''}
                      {roll.weight ? ` · ${roll.weight} kg` : ''}
                    </p>
                    <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                      <Clock className="w-3 h-3" />
                      {new Date(roll.createdAt).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>

                  {onApproveRoll && (
                    <button
                      type="button"
                      disabled={approvingRollId === roll.rollId}
                      onClick={() => onApproveRoll(roll.rollId, roll.rollNumber)}
                      className="h-9 px-4 rounded-full bg-primary-600 hover:bg-primary-500 text-white text-xs font-bold transition-colors shrink-0 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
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
              )}
            />
          )}
        </DashboardPanel>

        <DashboardPanel
          className="xl:col-span-2"
          title="Listos para Recojo"
          subtitle="Aprobados, esperando al cliente"
          icon={<PackageCheck />}
          aside={
            <Badge variant="success" size="sm">
              {readyForPickupRolls.length}
            </Badge>
          }
        >
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-2xl" />
              ))}
            </div>
          ) : readyForPickupRolls.length === 0 ? (
            <div className="py-8 text-center">
              <Truck className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-xs font-bold text-slate-600 dark:text-slate-300">No hay rollos en espera de recojo</p>
            </div>
          ) : (
            <PreviewList
              items={readyForPickupRolls}
              limit={5}
              getKey={(r) => r.rollId}
              className="divide-y divide-slate-100 dark:divide-slate-800"
              title="Listos para Recojo"
              noun="rollos listos"
              modalIcon={<PackageCheck className="w-5 h-5" />}
              renderItem={(roll) => (
                <div className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <span className="font-mono">#{roll.rollNumber}</span>
                      <span className="font-mono text-[11px] font-normal text-slate-400">{roll.batchNumber}</span>
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{roll.supplierName}</p>
                  </div>
                  <span className="font-semibold text-sm tabular-nums text-primary-600 dark:text-primary-400 shrink-0">
                    {roll.weight ? `${roll.weight} kg` : '-'}
                  </span>
                </div>
              )}
            />
          )}
        </DashboardPanel>
      </div>

      {/* 5. Lotes activos */}
      <DashboardPanel
        title="Avance de Lotes Activos"
        subtitle="Progreso de entregas por orden de trabajo"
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
          <p className="py-6 text-center text-xs text-slate-400">No hay lotes en curso en este momento.</p>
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

      <Modal
        isOpen={showAllBatches}
        onClose={() => setShowAllBatches(false)}
        size="xl"
        title="Lotes de Producción Activos"
        subtitle={`${activeBatches.length} órdenes en tejido o despacho`}
        icon={<ArrowUpRight className="w-5 h-5" />}
      >
        <div className="max-h-[60vh] overflow-y-auto pr-1">
          <ActiveBatchesList batches={activeBatches} onNavigate={() => setShowAllBatches(false)} />
        </div>
      </Modal>
    </div>
  );
};
