import type { DashboardMetrics } from '../types/dashboard.types';

const STATUS_ORDER = [
  { key: 'registered', label: 'Registrados', color: '#94A3B8' },
  { key: 'inPreparation', label: 'En preparación', color: '#8DBDE6' },
  { key: 'readyForApproval', label: 'Por aprobar', color: '#EAB233' },
  { key: 'readyForPickup', label: 'Listos recojo', color: '#3B87CB' },
  { key: 'delivered', label: 'Entregados', color: '#214A70' },
] as const;

/** Datos derivados de las métricas para los gráficos (dona, embudo, barras). */
export const buildChartData = (data: DashboardMetrics | null) => {
  const rolls = data?.stats.rollsByStatus;
  const segments = STATUS_ORDER.map((st) => ({
    label: st.label,
    color: st.color,
    value: rolls?.[st.key] ?? 0,
  }));
  const total = segments.reduce((acc, seg) => acc + seg.value, 0);
  // Embudo acumulado: cuántos rollos llegaron al menos a cada etapa
  const funnel = segments.map((seg, i) => ({
    ...seg,
    value: segments.slice(i).reduce((acc, x) => acc + x.value, 0),
  }));
  const weightBars = (data?.recentRolls || [])
    .filter((r) => r.weight)
    .slice(0, 8)
    .reverse()
    .map((r) => ({ label: `#${r.rollNumber}`, value: Number(r.weight) }));

  return { segments, total, funnel, weightBars };
};
