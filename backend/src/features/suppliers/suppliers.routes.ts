import { Router } from 'express';
import { SuppliersController } from './suppliers.controller';
import { authenticateJwt } from '../../middlewares/auth.middleware';
import { requirePermission } from '../../middlewares/role.middleware';

const router = Router();
const controller = new SuppliersController();

// Permisos operacionales para la gestión de proveedores o producción (para selectores y consulta)
router.get('/', authenticateJwt, requirePermission('suppliers:read', 'production:read'), controller.getSuppliers);
// Autocompletar datos desde SUNAT por RUC (debe ir antes de '/:id')
router.get('/lookup-ruc/:ruc', authenticateJwt, requirePermission('suppliers:create', 'suppliers:edit'), controller.lookupRuc);
router.get('/:id', authenticateJwt, requirePermission('suppliers:read', 'production:read'), controller.getSupplierById);
router.post('/', authenticateJwt, requirePermission('suppliers:create'), controller.createSupplier);
router.put('/:id', authenticateJwt, requirePermission('suppliers:edit'), controller.updateSupplier);
router.delete('/:id', authenticateJwt, requirePermission('suppliers:delete'), controller.deleteSupplier);

export default router;
