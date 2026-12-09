export type SupplierStatus = 'ACTIVE' | 'INACTIVE';

export interface Supplier {
  id: string;
  document: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  yarnTypes?: string[] | string | null;
  status: SupplierStatus;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: {
    productionBatches: number;
  };
}

export interface SupplierStats {
  total: number;
  active: number;
  inactive: number;
}

export interface CreateSupplierDTO {
  document: string;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  yarnTypes?: string[] | string;
  status?: SupplierStatus;
  notes?: string;
}

export interface UpdateSupplierDTO {
  document?: string;
  name?: string;
  phone?: string;
  email?: string;
  address?: string;
  yarnTypes?: string[] | string;
  status?: SupplierStatus;
  notes?: string;
}

/** Datos de un RUC consultados en SUNAT (para autocompletar el formulario). */
export interface RucLookupData {
  ruc: string;
  name: string;
  address: string;
  status: string; // ACTIVO, BAJA DE OFICIO…
  condition: string; // HABIDO, NO HABIDO…
  isActive: boolean;
  isHabido: boolean;
  existingSupplier: { id: string; name: string } | null;
}
