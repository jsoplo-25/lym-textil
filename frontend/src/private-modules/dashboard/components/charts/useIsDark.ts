import { useEffect, useState } from 'react';

/** Observa la clase `dark` del <html> para que ApexCharts siga el tema. */
export const useIsDark = (): boolean => {
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains('dark'));

  useEffect(() => {
    const root = document.documentElement;
    const observer = new MutationObserver(() => setIsDark(root.classList.contains('dark')));
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  return isDark;
};

export const chartTheme = (isDark: boolean) => ({
  text: isDark ? '#94a3b8' : '#64748b',
  strong: isDark ? '#f1f5f9' : '#0f172a',
  grid: isDark ? '#1e293b' : '#f1f5f9',
  track: isDark ? '#1e293b' : '#f1f5f9',
  surface: isDark ? '#0f172a' : '#ffffff',
  mode: (isDark ? 'dark' : 'light') as 'dark' | 'light',
});

export const CHART_FONT = 'Manrope, sans-serif';
