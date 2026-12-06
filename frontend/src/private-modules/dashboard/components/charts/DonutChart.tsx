import React from 'react';
import Chart from 'react-apexcharts';
import type { ApexOptions } from 'apexcharts';
import { chartTheme, CHART_FONT, useIsDark } from './useIsDark';

export interface DonutSegment {
  label: string;
  value: number;
  /** Color en hex (ApexCharts no acepta variables CSS). */
  color: string;
}

interface DonutChartProps {
  segments: DonutSegment[];
  centerLabel: string;
  centerValue: string | number;
  size?: number;
}

export const DonutChart: React.FC<DonutChartProps> = ({ segments, centerLabel, centerValue, size = 240 }) => {
  const t = chartTheme(useIsDark());
  const total = segments.reduce((a, s) => a + s.value, 0);

  const options: ApexOptions = {
    chart: { type: 'donut', fontFamily: CHART_FONT, background: 'transparent', animations: { speed: 500 } },
    theme: { mode: t.mode },
    labels: segments.map((s) => s.label),
    colors: segments.map((s) => s.color),
    stroke: { width: 3, colors: [t.surface] },
    dataLabels: { enabled: false },
    legend: {
      position: 'bottom',
      fontSize: '12px',
      fontFamily: CHART_FONT,
      labels: { colors: t.text },
      markers: { size: 5, offsetX: -2 },
      itemMargin: { horizontal: 8, vertical: 3 },
    },
    tooltip: { y: { formatter: (v: number) => `${v} rollos` } },
    plotOptions: {
      pie: {
        donut: {
          size: '74%',
          labels: {
            show: true,
            name: { show: true, fontSize: '12px', color: t.text, offsetY: 18 },
            value: {
              show: true,
              fontSize: '30px',
              fontWeight: 600,
              color: t.strong,
              offsetY: -14,
              formatter: (v: string) => v,
            },
            total: {
              show: true,
              showAlways: true,
              label: centerLabel,
              color: t.text,
              fontSize: '12px',
              formatter: () => String(centerValue),
            },
          },
        },
      },
    },
  };

  return (
    <Chart
      type="donut"
      height={size}
      options={options}
      series={total > 0 ? segments.map((s) => s.value) : segments.map(() => 0)}
    />
  );
};
