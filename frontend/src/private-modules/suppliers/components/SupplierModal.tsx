import React, { useState, useEffect } from 'react';
import { Truck, Save, Building2, Phone, Mail, MapPin, Layers, FileText, Activity, Loader2, AlertCircle, Search } from 'lucide-react';
import type { Supplier, CreateSupplierDTO, UpdateSupplierDTO, SupplierStatus } from '../types/suppliers.types';
import { suppliersService } from '../services/suppliers.service';
import { isValidRucChecksum } from '../lib/ruc';
import { Modal } from '../../../shared/ui/Modal';
import { Alert } from '../../../shared/ui/Alert';
import { Select, type SelectOption } from '../../../shared/ui/Select';

interface SupplierModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: CreateSupplierDTO | UpdateSupplierDTO, id?: string) => Promise<void>;
  editingSupplier?: Supplier | null;
  existingSuppliers?: Supplier[];
}

const STATUS_OPTIONS: SelectOption[] = [
  { value: 'ACTIVE', label: 'Activo / Operativo' },
  { value: 'INACTIVE', label: 'Inactivo / Suspendido' },
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RUC_PREFIXES = ['10', '15', '17', '20'];

/** Normaliza un celular peruano: quita separadores y prefijo +51. */
const normalizePhone = (raw: string): string => {
  const digits = raw.replace(/[\s\-().]/g, '');
  return digits.replace(/^\+?51(?=9\d{8}$)/, '');
};

export const SupplierModal: React.FC<SupplierModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingSupplier,
  existingSuppliers = [],
}) => {
  const [document, setDocument] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [yarnTypes, setYarnTypes] = useState('');
  const [status, setStatus] = useState<SupplierStatus>('ACTIVE');
  const [notes, setNotes] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [duplicateOf, setDuplicateOf] = useState<string | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);

  useEffect(() => {
    if (editingSupplier) {
      setDocument(editingSupplier.document || '');
      setName(editingSupplier.name || '');
      setPhone(editingSupplier.phone || '');
      setEmail(editingSupplier.email || '');
      setAddress(editingSupplier.address || '');
      setYarnTypes(
        Array.isArray(editingSupplier.yarnTypes)
          ? editingSupplier.yarnTypes.join(', ')
          : editingSupplier.yarnTypes || ''
      );
      setStatus(editingSupplier.status || 'ACTIVE');
      setNotes(editingSupplier.notes || '');
    } else {
      setDocument('');
      setName('');
      setPhone('');
      setEmail('');
      setAddress('');
      setYarnTypes('');
      setStatus('ACTIVE');
      setNotes('');
    }
    setError(null);
    setFieldErrors({});
    setDuplicateOf(null);
    setLookupError(null);
  }, [editingSupplier, isOpen]);

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    const cleanDoc = document.trim().toUpperCase();
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    // 1. RUC: exactamente 11 dígitos
    if (!cleanDoc) {
      errors.document = 'El RUC del proveedor es obligatorio.';
    } else if (!/^\d+$/.test(cleanDoc)) {
      errors.document = 'El RUC solo puede contener números.';
    } else if (cleanDoc.length !== 11) {
      errors.document = 'El RUC debe tener exactamente 11 dígitos.';
    } else if (!RUC_PREFIXES.includes(cleanDoc.slice(0, 2))) {
      errors.document = 'El RUC debe empezar con 10, 15, 17 o 20.';
    } else if (!isValidRucChecksum(cleanDoc)) {
      errors.document = 'El RUC no es válido: el dígito verificador no coincide. Revisa el número.';
    } else {
      const isDuplicateDoc = existingSuppliers.some(
        (s) => s.document.toUpperCase() === cleanDoc && s.id !== editingSupplier?.id
      );
      if (isDuplicateDoc) {
        errors.document = `Ya existe un proveedor registrado con el RUC "${cleanDoc}".`;
      }
    }

    // 2. Razón Social
    if (!cleanName) {
      errors.name = 'La Razón Social o nombre del proveedor es obligatorio.';
    } else if (cleanName.length < 3) {
      errors.name = 'El nombre del proveedor debe tener al menos 3 caracteres.';
    } else if (cleanName.length > 100) {
      errors.name = 'El nombre no puede superar los 100 caracteres.';
    } else {
      const isDuplicateName = existingSuppliers.some(
        (s) => s.name.trim().toLowerCase() === cleanName.toLowerCase() && s.id !== editingSupplier?.id
      );
      if (isDuplicateName) {
        errors.name = `Ya existe un proveedor registrado con el nombre "${cleanName}".`;
      }
    }

    // 3. Teléfono (opcional): celular peruano de 9 dígitos
    if (phone.trim()) {
      if (!/^\+?[\d\s\-().]+$/.test(phone.trim())) {
        errors.phone = 'El teléfono solo puede contener números, espacios y el prefijo +51.';
      } else if (!/^9\d{8}$/.test(normalizePhone(phone))) {
        errors.phone = 'Ingresa un celular válido de 9 dígitos que empiece con 9 (ej. 987 654 321).';
      }
    }

    // 4. Correo (opcional)
    if (cleanEmail) {
      if (cleanEmail.length > 100) {
        errors.email = 'El correo no puede superar los 100 caracteres.';
      } else if (!EMAIL_REGEX.test(cleanEmail)) {
        errors.email = 'El formato del correo electrónico es inválido.';
      }
    }

    // 5. Largos máximos de campos de texto libre
    if (address.trim().length > 200) errors.address = 'La dirección no puede superar los 200 caracteres.';
    if (yarnTypes.trim().length > 200) errors.yarnTypes = 'Los tipos de hilado no pueden superar los 200 caracteres.';
    if (notes.trim().length > 500) errors.notes = 'Las notas no pueden superar los 500 caracteres.';

    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      setError('Por favor verifica los campos resaltados antes de guardar.');
      return false;
    }

    return true;
  };

  const clearFieldError = (field: string) => {
    if (!fieldErrors[field]) return;
    setFieldErrors((prev) => {
      const copy = { ...prev };
      delete copy[field];
      return copy;
    });
  };

  const handleDocumentChange = (val: string) => {
    setDocument(val.replace(/\D/g, '').slice(0, 11));
    clearFieldError('document');
    // El resultado de una consulta anterior ya no corresponde a este RUC
    setDuplicateOf(null);
    setLookupError(null);
  };

  const canLookup =
    /^\d{11}$/.test(document) && RUC_PREFIXES.includes(document.slice(0, 2)) && isValidRucChecksum(document) && !isLookingUp;

  const handleLookupRuc = async () => {
    if (!canLookup) return;
    setIsLookingUp(true);
    setDuplicateOf(null);
    setLookupError(null);
    try {
      const data = await suppliersService.lookupRuc(document);
      // Razón social siempre; dirección solo si el usuario aún no escribió una
      setName(data.name);
      clearFieldError('name');
      if (data.address && !address.trim()) setAddress(data.address);
      // Un RUC ya registrado es un error: no se puede crear otro proveedor con el mismo RUC
      if (data.existingSupplier && data.existingSupplier.id !== editingSupplier?.id) {
        setDuplicateOf(data.existingSupplier.name);
      }
    } catch (err: unknown) {
      const apiError = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setLookupError(apiError || 'No se pudo consultar el RUC. Puedes completar los datos manualmente.');
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleNameChange = (val: string) => {
    setName(val);
    clearFieldError('name');
  };

  const handleEmailChange = (val: string) => {
    setEmail(val);
    clearFieldError('email');
  };

  const handlePhoneChange = (val: string) => {
    setPhone(val.replace(/[^\d\s\-+().]/g, '').slice(0, 20));
    clearFieldError('phone');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!validateForm()) {
      return;
    }

    try {
      setIsLoading(true);

      const payload: CreateSupplierDTO = {
        document: document.trim().toUpperCase(),
        name: name.trim(),
        phone: phone.trim() ? normalizePhone(phone) : undefined,
        email: email.trim() || undefined,
        address: address.trim() || undefined,
        yarnTypes: yarnTypes.trim() || undefined,
        status,
        notes: notes.trim() || undefined,
      };

      await onSave(payload, editingSupplier?.id);
      if (!editingSupplier) {
        setDocument('');
        setName('');
        setPhone('');
        setEmail('');
        setAddress('');
        setYarnTypes('');
        setStatus('ACTIVE');
        setNotes('');
      }
      onClose();
    } catch (err: unknown) {
      console.error('Error al guardar proveedor:', err);
      const apiError =
        (err as { response?: { data?: { error?: string; message?: string } } })?.response?.data?.error ||
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message;

      if (apiError && (apiError.toLowerCase().includes('documento') || apiError.toLowerCase().includes('ruc'))) {
        setFieldErrors((prev) => ({ ...prev, document: apiError }));
      } else if (apiError && (apiError.toLowerCase().includes('razón social') || apiError.toLowerCase().includes('nombre'))) {
        setFieldErrors((prev) => ({ ...prev, name: apiError }));
      } else if (apiError && apiError.toLowerCase().includes('correo')) {
        setFieldErrors((prev) => ({ ...prev, email: apiError }));
      }

      setError(apiError || 'Ocurrió un error al guardar los datos del proveedor.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingSupplier ? 'Editar Proveedor' : 'Nuevo Proveedor'}
      description={
        editingSupplier
          ? `Modifica los datos del proveedor [${editingSupplier.document} - ${editingSupplier.name}]`
          : 'Ingresa la información comercial y tipos de hilado que provee a la empresa'
      }
      icon={<Truck className="w-6 h-6 text-primary-500" />}
      size="lg"
      isLoading={isLoading}
      loadingMessage={editingSupplier ? 'Actualizando datos del proveedor...' : 'Creando nuevo proveedor...'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <Alert variant="error" title="Error de validación">
            {error}
          </Alert>
        )}

        {/* 1. Documento y Razón Social */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              RUC <span className="text-error-500">*</span>
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Building2 className="w-4 h-4" />
              </div>
              <input
                type="text"
                inputMode="numeric"
                maxLength={11}
                value={document}
                onChange={(e) => handleDocumentChange(e.target.value)}
                placeholder="Ej. 20601234567"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && canLookup) {
                    e.preventDefault();
                    handleLookupRuc();
                  }
                }}
                className={`w-full pl-10 pr-12 py-2.5 bg-slate-50 dark:bg-slate-900/60 border rounded-xl text-sm font-bold transition-all font-mono ${
                  fieldErrors.document
                    ? 'border-error-500 text-error-900 dark:text-error-200 focus:outline-none focus:ring-2 focus:ring-error-500/20 focus:border-error-500'
                    : 'border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500'
                }`}
              />
              <button
                type="button"
                onClick={handleLookupRuc}
                disabled={!canLookup}
                title={canLookup ? 'Buscar razón social y dirección por RUC' : 'Ingresa un RUC válido de 11 dígitos'}
                aria-label="Buscar RUC"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-primary-600 hover:bg-primary-500 text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isLookingUp ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              </button>
            </div>
            {fieldErrors.document ? (
              <p className="text-[11px] text-error-500 font-medium flex items-center gap-1 mt-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{fieldErrors.document}</span>
              </p>
            ) : (
              <p className="text-[11px] text-slate-400 mt-1">RUC de 11 dígitos, único por proveedor</p>
            )}

            {lookupError && (
              <p className="text-[11px] text-error-500 font-medium flex items-start gap-1 mt-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-px" />
                <span>{lookupError}</span>
              </p>
            )}

            {duplicateOf && (
              <p className="text-[11px] text-error-500 font-medium flex items-start gap-1 mt-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-px" />
                <span>Este RUC ya está registrado como «{duplicateOf}».</span>
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Razón Social / Nombre <span className="text-error-500">*</span>
            </label>
            <input
              type="text"
              maxLength={100}
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="Ej. INLOTEX S.A.C., SANDRO TEXTIL"
              className={`w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/60 border rounded-xl text-sm font-semibold transition-all ${
                fieldErrors.name
                  ? 'border-error-500 text-error-900 dark:text-error-200 focus:outline-none focus:ring-2 focus:ring-error-500/20 focus:border-error-500'
                  : 'border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500'
              }`}
            />
            {fieldErrors.name && (
              <p className="text-[11px] text-error-500 font-medium flex items-center gap-1 mt-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{fieldErrors.name}</span>
              </p>
            )}
          </div>
        </div>

        {/* 2. Contacto: Teléfono y Correo */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2 flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-slate-400" />
              Teléfono / WhatsApp
            </label>
            <input
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => handlePhoneChange(e.target.value)}
              placeholder="Ej. 987 654 321"
              className={`w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/60 border rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all font-mono ${
                fieldErrors.phone ? 'border-error-500 text-error-900 dark:text-error-200' : 'border-slate-200 dark:border-slate-800'
              }`}
            />
            {fieldErrors.phone && (
              <p className="text-[11px] text-error-500 font-medium flex items-center gap-1 mt-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{fieldErrors.phone}</span>
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-slate-400" />
              Correo Electrónico
            </label>
            <input
              type="email"
              maxLength={100}
              value={email}
              onChange={(e) => handleEmailChange(e.target.value)}
              placeholder="contacto@inlotex.com"
              className={`w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/60 border rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all ${
                fieldErrors.email ? 'border-error-500 text-error-900 dark:text-error-200' : 'border-slate-200 dark:border-slate-800'
              }`}
            />
            {fieldErrors.email && (
              <p className="text-[11px] text-error-500 font-medium flex items-center gap-1 mt-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{fieldErrors.email}</span>
              </p>
            )}
          </div>
        </div>

        {/* 3. Tipos de Hilado y Estado */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-slate-400" />
              Tipos de Hilado Suministrados
            </label>
            <input
              type="text"
              value={yarnTypes}
              maxLength={200}
              onChange={(e) => { setYarnTypes(e.target.value); clearFieldError('yarnTypes'); }}
              placeholder="Ej. Algodón 30/1, Poliéster, Lycra, Viscosa"
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
            />
          </div>

          <div>
            <Select
              label="Estado del Proveedor *"
              leftIcon={<Activity className="w-4 h-4 text-slate-400" />}
              options={STATUS_OPTIONS}
              value={status}
              onChange={(val) => setStatus(val as SupplierStatus)}
              placeholder="Selecciona estado..."
            />
          </div>
        </div>

        {/* 4. Dirección / Planta */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-slate-400" />
            Dirección / Planta / Almacén
          </label>
          <input
            type="text"
            value={address}
            maxLength={200}
            onChange={(e) => { setAddress(e.target.value); clearFieldError('address'); }}
            placeholder="Ej. Av. Nicolás de Ayllón 1234, Ate, Lima"
            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
          />
        </div>

        {/* 5. Notas Adicionales */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2 flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-slate-400" />
            Notas Comerciales / Especificaciones
          </label>
          <textarea
            rows={2}
            value={notes}
            maxLength={500}
            onChange={(e) => { setNotes(e.target.value); clearFieldError('notes'); }}
            placeholder="Ej. Cliente frecuente de servicio de tejeduría, despacho prioritario..."
            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all resize-none"
          />
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="px-5 py-3 rounded-full border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold text-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isLoading}
            className="px-5 py-3 rounded-full bg-primary-600 hover:bg-primary-500 text-white font-semibold text-sm shadow-lg shadow-primary-600/25 transition-all active:scale-95 disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
          >
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{isLoading ? (editingSupplier ? 'Actualizando...' : 'Creando...') : editingSupplier ? 'Guardar Cambios' : 'Crear Proveedor'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
