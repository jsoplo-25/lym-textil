import React, { useState } from 'react';
import { Modal } from '../../../shared/ui/Modal';

interface PreviewListProps<T> {
  items: T[];
  /** Cuántos elementos se ven en el panel antes de ofrecer "Ver todos". */
  limit?: number;
  getKey: (item: T) => string;
  renderItem: (item: T) => React.ReactNode;
  /** Clase del contenedor de los elementos (ej. divide-y, grid). */
  className?: string;
  /** Clase del contenedor dentro del modal; por defecto la misma. */
  modalClassName?: string;
  /** Título del modal y texto del botón: "Ver todos los {noun}". */
  title: string;
  noun: string;
  modalIcon?: React.ReactNode;
}

/**
 * Evita saturar el dashboard: muestra los primeros `limit` elementos y, si hay más,
 * un botón que abre un modal con la lista completa (con scroll interno).
 */
export function PreviewList<T>({
  items,
  limit = 4,
  getKey,
  renderItem,
  className,
  modalClassName,
  title,
  noun,
  modalIcon,
}: PreviewListProps<T>) {
  const [open, setOpen] = useState(false);
  const hasMore = items.length > limit;

  return (
    <>
      <div className={className}>
        {items.slice(0, limit).map((item) => (
          <React.Fragment key={getKey(item)}>{renderItem(item)}</React.Fragment>
        ))}
      </div>

      {hasMore && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-3 w-full py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
        >
          Ver todos los {noun} ({items.length})
        </button>
      )}

      {hasMore && (
        <Modal
          isOpen={open}
          onClose={() => setOpen(false)}
          size="xl"
          title={title}
          subtitle={`${items.length} ${noun}`}
          icon={modalIcon}
        >
          <div className="max-h-[60vh] overflow-y-auto pr-1">
            <div className={modalClassName ?? className}>
              {items.map((item) => (
                <React.Fragment key={getKey(item)}>{renderItem(item)}</React.Fragment>
              ))}
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
