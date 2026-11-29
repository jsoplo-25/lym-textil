import React from 'react';
import { StickyNote } from 'lucide-react';
import { Modal } from './Modal';

export interface NotesModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Texto de la nota/observación; si viene vacío se muestra un mensaje por defecto. */
  notes?: string | null;
  title?: string;
  /** Línea secundaria bajo el título (ej. código del lote o de la máquina). */
  subtitle?: React.ReactNode;
}

/** Modal de solo lectura para ver la nota/observación de un registro de tabla. */
export const NotesModal: React.FC<NotesModalProps> = ({
  isOpen,
  onClose,
  notes,
  title = 'Notas',
  subtitle,
}) => (
  <Modal
    isOpen={isOpen}
    onClose={onClose}
    size="md"
    title={title}
    subtitle={subtitle}
    icon={<StickyNote className="w-5 h-5" />}
    iconVariant="amber"
  >
    <div className="px-6 pb-6">
      {notes?.trim() ? (
        <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap break-words leading-relaxed bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 max-h-80 overflow-y-auto">
          {notes}
        </p>
      ) : (
        <p className="text-sm text-slate-400 italic text-center py-6">Sin notas registradas.</p>
      )}
    </div>
  </Modal>
);
