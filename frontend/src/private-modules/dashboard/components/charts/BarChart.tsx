import React from 'react';
import Chart from 'react-apexcharts';
import type { ApexOptions } from 'apexcharts';
import { chartTheme, CHART_FONT, useIsDark } from './useIsDark';
import { formatDecimal } from '../../../../shared/lib/format';

export interface BarDatum {
  label: string;
  value: number;
}

interface BarChartProps {
  data: BarDatum[];
  unit?: string;
  height?: number;
}

export const BarChart: React.FC<BarChartProps> = ({ data, unit = 'kg', height = 230 }) => {
  const t = chartTheme(useIsDark());

  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center text-xs text-slate-400" style={{ height }}>
        Sin datos para graficar
      </div>
    );
  }

  const peak = data.reduce((best, d, i) => (d.value > data[best].value ? i : best), 0);

  const options: ApexOptions = {
    chart: { type: 'bar', toolbar: { show: false }, fontFamily: CHART_FONT, background: 'transparent' },
    theme: { mode: t.mode },
    plotOptions: { bar: { borderRadius: 8, borderRadiusApplication: 'end', columnWidth: '45%', distributed: true } },
    colors: data.map((_, i) => (i === peak ? '#3B87CB' : isDarkSafe(t.mode))),
    dataLabels: { enabled: false },
    legend: { show: false },
    xaxis: {
      categories: data.map((d) => d.label),
      axisBorder: { show: false },
      axisTicks: { show: false },
      labels: { style: { colors: t.text, fontSize: '10px' } },
    },
    yaxis: { labels: { style: { colors: t.text, fontSize: '10px' }, formatter: (v: number) => String(Math.round(v)) } },
    grid: { borderColor: t.grid, strokeDashArray: 4, yaxis: { lines: { show: true } }, xaxis: { lines: { show: false } } },
    states: { hover: { filter: { type: 'none' } } },
    tooltip: { y: { formatter: (v: number) => `${formatDecimal(v, 0)} ${unit}` }, x: { show: true } },
  };

  return <Chart type="bar" height={height} options={options} series={[{ name: 'Peso', data: data.map((d) => d.value) }]} />;
};

const isDarkSafe = (mode: 'dark' | 'light') => (mode === 'dark' ? '#334155' : '#CBD5E1');
