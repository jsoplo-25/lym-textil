import React from 'react';
import Chart from 'react-apexcharts';
import type { ApexOptions } from 'apexcharts';
import { chartTheme, CHART_FONT, useIsDark } from './useIsDark';

export interface FunnelStage {
  label: string;
  value: number;
  color: string;
}

interface FunnelChartProps {
  stages: FunnelStage[];
  height?: number;
}

/** Embudo acumulado: cuántos rollos llegaron al menos hasta cada etapa. */
export const FunnelChart: React.FC<FunnelChartProps> = ({ stages, height = 260 }) => {
  const t = chartTheme(useIsDark());
  const total = stages[0]?.value ?? 0;

  const options: ApexOptions = {
    chart: { type: 'bar', toolbar: { show: false }, fontFamily: CHART_FONT, background: 'transparent' },
    theme: { mode: t.mode },
    plotOptions: { bar: { horizontal: true, isFunnel: true, distributed: true, borderRadius: 6, barHeight: '88%' } },
    colors: stages.map((s) => s.color),
    dataLabels: {
      enabled: true,
      formatter: (_v, opts) => {
        const st = stages[opts?.dataPointIndex ?? 0];
        const pct = total > 0 ? Math.round((st.value / total) * 100) : 0;
        return `${st.label}: ${st.value} (${pct}%)`;
      },
      dropShadow: { enabled: false },
      style: { fontSize: '12px', fontWeight: 600, colors: ['#ffffff'] },
    },
    xaxis: { categories: stages.map((s) => s.label) },
    legend: { show: false },
    grid: { show: false },
    tooltip: { y: { formatter: (v: number) => `${v} rollos` } },
  };

  return <Chart type="bar" height={height} options={options} series={[{ name: 'Rollos', data: stages.map((s) => s.value) }]} />;
};
