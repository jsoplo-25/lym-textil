import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, ChevronsUpDown } from 'lucide-react';
import { cn } from '../lib/utils';
import { Checkbox } from './Checkbox';
import { Skeleton } from './Skeleton';

/* ──────────────────────────────────────────────────────────────────────────
 * DataTable — único componente de tabla del sistema.
 *
 * Modelo visual: barra superior ("Mostrando [10 ▾] de N resultados"), encabezado
 * claro con iconos de orden, columna de selección, flechas para desplazarse
 * horizontalmente cuando hay scroll, filas separadas por líneas finas y paginación.
 * ────────────────────────────────────────────────────────────────────────── */

export type SortDirection = 'asc' | 'desc';
export interface SortState {
  key: string;
  direction: SortDirection;
}

type SortValue = string | number | boolean | Date | null | undefined;

export interface DataTableColumn<T> {
  /** Identificador único de la columna (también se usa como clave de orden). */
  key: string;
  /** Contenido del encabezado. */
  header: React.ReactNode;
  /** Render de la celda. */
  cell: (row: T, index: number) => React.ReactNode;
  align?: 'left' | 'center' | 'right';
  /** Habilita el orden por esta columna (muestra el icono de orden). */
  sortable?: boolean;
  /** Valor con el que se ordena en modo cliente. Si se omite, no se ordena en cliente
   *  (útil con `sort` + `onSortChange` controlados, p. ej. orden en servidor). */
  sortValue?: (row: T) => SortValue;
  /** Ancho fijo/mínimo (ej. "180px"). */
  width?: string;
  /** Permite que el contenido de la celda salte de línea (por defecto no se parte). */
  wrap?: boolean;
  /** Oculta la columna sin tener que filtrar el arreglo (ej. por permisos). */
  hidden?: boolean;
  /** Oculta la columna al imprimir. */
  hideOnPrint?: boolean;
  className?: string;
  headerClassName?: string;
  /** Skeleton personalizado para el estado de carga. */
  skeleton?: React.ReactNode;
  /** Evita que el clic en la celda dispare `onRowClick` (ej. columna de acciones). */
  stopRowClick?: boolean;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  data: T[];
  /** Clave única por fila. */
  rowKey: (row: T) => string;

  /** Muestra filas skeleton. */
  loading?: boolean;
  loadingRows?: number;

  /** Contenido para el estado vacío (se muestra bajo el encabezado). */
  emptyState?: React.ReactNode;

  /** Clic en una fila (la fila se muestra con cursor pointer). */
  onRowClick?: (row: T) => void;
  rowClassName?: (row: T) => string | undefined;

  /* Selección */
  selectable?: boolean;
  selectedKeys?: string[];
  onSelectionChange?: (keys: string[]) => void;

  /* Orden: no controlado (cliente) por defecto; pasar `sort` + `onSortChange` para controlarlo. */
  sort?: SortState | null;
  defaultSort?: SortState | null;
  onSortChange?: (sort: SortState | null) => void;

  /* Paginación en cliente */
  pagination?: boolean;
  pageSizeOptions?: number[];
  defaultPageSize?: number;

  /** Barra superior con "Mostrando N de X resultados". */
  showResultsBar?: boolean;
  /** Contenido a la izquierda de la barra superior (ej. buscador propio). */
  toolbar?: React.ReactNode;
  /** Etiqueta de "resultados" en singular/plural. */
  resultsLabel?: { singular: string; plural: string };

  /** Alto máximo del cuerpo; al superarlo hay scroll vertical con encabezado fijo. */
  maxBodyHeight?: string;
  /** Contenido fijo bajo el área scrolleable (ej. fila de totales). */
  footer?: React.ReactNode;
  /** Ancho mínimo de la tabla antes de activar el scroll horizontal. */
  minWidth?: string;
  className?: string;
}

const ALIGN: Record<NonNullable<DataTableColumn<unknown>['align']>, string> = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
};

const compareValues = (a: SortValue, b: SortValue): number => {
  const aEmpty = a === null || a === undefined || a === '';
  const bEmpty = b === null || b === undefined || b === '';
  if (aEmpty && bEmpty) return 0;
  if (aEmpty) return 1; // vacíos siempre al final
  if (bEmpty) return -1;
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  if (typeof a === 'boolean' && typeof b === 'boolean') return Number(a) - Number(b);
  return String(a).localeCompare(String(b), 'es', { numeric: true, sensitivity: 'base' });
};

const SELECT_COL_WIDTH = '3.5rem';
const SCROLL_STEP_RATIO = 0.7;

export function DataTable<T>({
  columns,
  data,
  rowKey,
  loading = false,
  loadingRows = 5,
  emptyState,
  onRowClick,
  rowClassName,
  selectable = false,
  selectedKeys,
  onSelectionChange,
  sort: sortProp,
  defaultSort = null,
  onSortChange,
  pagination = true,
  pageSizeOptions = [10, 25, 50],
  defaultPageSize,
  showResultsBar = true,
  toolbar,
  resultsLabel = { singular: 'resultado', plural: 'resultados' },
  maxBodyHeight,
  footer,
  minWidth = '1000px',
  className,
}: DataTableProps<T>) {
  const visibleColumns = useMemo(() => columns.filter((c) => !c.hidden), [columns]);

  /* ── Orden ── */
  const [internalSort, setInternalSort] = useState<SortState | null>(defaultSort);
  const isSortControlled = sortProp !== undefined;
  const sort = isSortControlled ? sortProp : internalSort;

  const handleSort = (col: DataTableColumn<T>) => {
    let next: SortState | null;
    if (!sort || sort.key !== col.key) next = { key: col.key, direction: 'asc' };
    else if (sort.direction === 'asc') next = { key: col.key, direction: 'desc' };
    else next = null;
    if (!isSortControlled) setInternalSort(next);
    onSortChange?.(next);
  };

  const sortedData = useMemo(() => {
    if (!sort) return data;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.sortValue) return data;
    const get = col.sortValue;
    const factor = sort.direction === 'asc' ? 1 : -1;
    return [...data].sort((a, b) => factor * compareValues(get(a), get(b)));
  }, [data, sort, columns]);

  /* ── Paginación ── */
  const [pageSize, setPageSize] = useState<number>(defaultPageSize ?? pageSizeOptions[0] ?? 10);
  const [page, setPage] = useState(1);
  const total = sortedData.length;
  const totalPages = pagination ? Math.max(1, Math.ceil(total / pageSize)) : 1;

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const pageRows = useMemo(
    () => (pagination ? sortedData.slice((page - 1) * pageSize, page * pageSize) : sortedData),
    [sortedData, pagination, page, pageSize]
  );

  /* ── Selección ── */
  const selectedSet = useMemo(() => new Set(selectedKeys ?? []), [selectedKeys]);
  const pageKeys = useMemo(() => pageRows.map(rowKey), [pageRows, rowKey]);
  const selectedOnPage = pageKeys.filter((k) => selectedSet.has(k)).length;
  const allSelected = pageKeys.length > 0 && selectedOnPage === pageKeys.length;
  const someSelected = selectedOnPage > 0 && !allSelected;

  const headerCheckboxRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (headerCheckboxRef.current) headerCheckboxRef.current.indeterminate = someSelected;
  }, [someSelected]);

  const toggleAll = () => {
    if (!onSelectionChange) return;
    const next = new Set(selectedSet);
    if (allSelected) pageKeys.forEach((k) => next.delete(k));
    else pageKeys.forEach((k) => next.add(k));
    onSelectionChange([...next]);
  };

  const toggleRow = (key: string) => {
    if (!onSelectionChange) return;
    const next = new Set(selectedSet);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    onSelectionChange([...next]);
  };

  /* ── Flechas de scroll horizontal ── */
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const update = () => {
      setCanScrollLeft(el.scrollLeft > 1);
      setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => {
      el.removeEventListener('scroll', update);
      ro.disconnect();
    };
  }, []);

  const scrollByDir = (dir: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * SCROLL_STEP_RATIO, behavior: 'smooth' });
  };

  const colSpan = visibleColumns.length + (selectable ? 1 : 0);
  const headBg = 'bg-slate-50 dark:bg-slate-800';
  const label = total === 1 ? resultsLabel.singular : resultsLabel.plural;
  const hasHScroll = canScrollLeft || canScrollRight;
  const showBar = showResultsBar || toolbar || hasHScroll;
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <div
      className={cn(
        'rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xl overflow-hidden',
        className
      )}
    >
      {/* Barra superior: toolbar + "Mostrando [10] de N resultados" */}
      {showBar && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-slate-100 dark:border-slate-800 print:hidden">
          <div className="min-w-0 flex-1">{toolbar}</div>
          {hasHScroll && (
            <div className="flex items-center gap-1.5 shrink-0" role="group" aria-label="Desplazamiento horizontal">
              {([-1, 1] as const).map((dir) => {
                const enabled = dir === -1 ? canScrollLeft : canScrollRight;
                const Icon = dir === -1 ? ChevronLeft : ChevronRight;
                return (
                  <button
                    key={dir}
                    type="button"
                    disabled={!enabled}
                    onClick={() => scrollByDir(dir)}
                    aria-label={dir === -1 ? 'Desplazar a la izquierda' : 'Desplazar a la derecha'}
                    className="w-8 h-8 rounded-lg flex items-center justify-center border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-35 transition-colors"
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}
            </div>
          )}
          {showResultsBar && (
            <div className="flex items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400 shrink-0">
              {pagination ? (
                <>
                  <span>Mostrando</span>
                  <div className="relative">
                    <select
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(Number(e.target.value));
                        setPage(1);
                      }}
                      aria-label="Filas por página"
                      className="appearance-none pl-3 pr-7 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary-500/30"
                    >
                      {pageSizeOptions.map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  <span>
                    de <b className="text-slate-800 dark:text-slate-100">{total}</b> {label}
                  </span>
                </>
              ) : (
                <span>
                  <b className="text-slate-800 dark:text-slate-100">{total}</b> {label}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Área scrolleable (horizontal siempre; vertical si hay maxBodyHeight) */}
      <div
        ref={scrollRef}
        className="overflow-x-auto"
        style={maxBodyHeight ? { maxHeight: maxBodyHeight, overflowY: 'auto' } : undefined}
      >
        <table
          className="w-full text-left border-separate border-spacing-0 text-xs"
          style={{ minWidth }}
        >
          <thead className="sticky top-0 z-10">
            <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {selectable && (
                <th
                  className={cn(
                    'py-4 pl-5 sm:pl-7 pr-2 border-b border-slate-100 dark:border-slate-800 print:hidden',
                    headBg
                  )}
                  style={{ width: SELECT_COL_WIDTH }}
                >
                  <Checkbox
                    ref={headerCheckboxRef}
                    checked={allSelected}
                    onChange={toggleAll}
                    disabled={pageKeys.length === 0}
                    aria-label="Seleccionar todas las filas"
                  />
                </th>
              )}
              {visibleColumns.map((col) => {
                const active = sort?.key === col.key;
                const SortIcon = !active ? ChevronsUpDown : sort?.direction === 'asc' ? ChevronUp : ChevronDown;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    aria-sort={
                      active ? (sort?.direction === 'asc' ? 'ascending' : 'descending') : undefined
                    }
                    style={col.width ? { width: col.width, minWidth: col.width } : undefined}
                    className={cn(
                      'py-4 px-5 sm:px-7 whitespace-nowrap border-b border-slate-100 dark:border-slate-800',
                      headBg,
                      ALIGN[col.align ?? 'left'],
                      col.hideOnPrint && 'print:hidden',
                      col.headerClassName
                    )}
                  >
                    {col.sortable ? (
                      <button
                        type="button"
                        onClick={() => handleSort(col)}
                        className={cn(
                          'inline-flex items-center gap-1.5 uppercase tracking-wider font-bold cursor-pointer transition-colors hover:text-slate-600 dark:hover:text-slate-200',
                          active && 'text-slate-700 dark:text-slate-100'
                        )}
                      >
                        <span>{col.header}</span>
                        <SortIcon className={cn('w-3 h-3 shrink-0', !active && 'opacity-60')} />
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="[&>tr:last-child>td]:border-b-0">
            {loading ? (
              Array.from({ length: loadingRows }).map((_, i) => (
                <tr key={`sk-${i}`}>
                  {selectable && (
                    <td className="py-5 pl-5 sm:pl-7 pr-2 border-b border-slate-100 dark:border-slate-800/60">
                      <Skeleton className="w-4 h-4 rounded-md" />
                    </td>
                  )}
                  {visibleColumns.map((col) => (
                    <td
                      key={col.key}
                      className={cn(
                        'py-5 px-5 sm:px-7 border-b border-slate-100 dark:border-slate-800/60',
                        col.hideOnPrint && 'print:hidden'
                      )}
                    >
                      {col.skeleton ?? (
                        <Skeleton
                          className={cn(
                            'h-3.5 w-24',
                            col.align === 'right' && 'ml-auto',
                            col.align === 'center' && 'mx-auto'
                          )}
                        />
                      )}
                    </td>
                  ))}
                </tr>
              ))
            ) : pageRows.length === 0 ? (
              <tr>
                <td colSpan={colSpan} className="py-12 px-6 text-center text-slate-400 font-medium">
                  {emptyState ?? 'No hay resultados para mostrar.'}
                </td>
              </tr>
            ) : (
              pageRows.map((row, index) => {
                const key = rowKey(row);
                const isSelected = selectedSet.has(key);
                return (
                  <tr
                    key={key}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={cn(
                      'group transition-colors',
                      onRowClick && 'cursor-pointer',
                      isSelected ? 'bg-primary-500/5' : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40',
                      rowClassName?.(row)
                    )}
                  >
                    {selectable && (
                      <td
                        onClick={(e) => e.stopPropagation()}
                        className="py-5 pl-5 sm:pl-7 pr-2 border-b border-slate-100 dark:border-slate-800/60 print:hidden"
                      >
                        <Checkbox
                          checked={isSelected}
                          onChange={() => toggleRow(key)}
                          aria-label="Seleccionar fila"
                        />
                      </td>
                    )}
                    {visibleColumns.map((col) => (
                      <td
                        key={col.key}
                        onClick={col.stopRowClick ? (e) => e.stopPropagation() : undefined}
                        className={cn(
                          'py-5 px-5 sm:px-7 whitespace-nowrap border-b border-slate-100 dark:border-slate-800/60 align-middle',
                          ALIGN[col.align ?? 'left'],
                          col.wrap && 'whitespace-normal',
                          col.hideOnPrint && 'print:hidden',
                          col.className
                        )}
                      >
                        {col.cell(row, (page - 1) * (pagination ? pageSize : 0) + index)}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {footer}

      {/* Paginación */}
      {pagination && !loading && total > 0 && totalPages > 1 && (
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 print:hidden">
          <span>
            {from}–{to} de {total}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              aria-label="Página anterior"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 font-bold text-slate-700 dark:text-slate-200">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              aria-label="Página siguiente"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Estado vacío estándar (icono + título + descripción + acción) para `emptyState`. */
export const TableEmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center space-y-3 py-4">
    {icon && (
      <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
        {icon}
      </div>
    )}
    <div className="space-y-1">
      <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">{title}</h3>
      {description && <p className="text-xs text-slate-400 max-w-sm mx-auto">{description}</p>}
    </div>
    {action}
  </div>
);
