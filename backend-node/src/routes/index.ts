import { Router } from 'express';
import authRoutes from './auth.routes';
import userRoutes from './user.routes';
import familyRoutes from './family.routes';
import familyLogRoutes from './family-log.routes';
import familyRelationRoutes from './family-relation.routes';
import familyAssetRoutes from './family-asset.routes';
import accountingRoutes from './accounting.routes';
import vehicleRoutes from './vehicle.routes';
import vehicleExpenseRoutes from './vehicle-expense.routes';
import vehicleLogRoutes from './vehicle-log.routes';
import budgetRoutes from './budget.routes';
import entityRoutes from './entity.routes';
import relationRoutes from './relation.routes';
import todoRoutes from './todo.routes';
import uploadRoutes from './upload.routes';
import notificationRoutes from './notification.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/user', userRoutes);
router.use('/family', familyRoutes);
router.use('/family/logs', familyLogRoutes);
router.use('/family/relations', familyRelationRoutes);
router.use('/family/assets', familyAssetRoutes);
router.use('/accounting', accountingRoutes);
router.use('/vehicles', vehicleRoutes);
router.use('/vehicles', vehicleExpenseRoutes);  // /vehicles/:id/expenses, /vehicles/:id/lifecycle, etc.
router.use('/vehicles', vehicleLogRoutes);      // /vehicles/:id/logs
router.use('/budgets', budgetRoutes);
router.use('/entities', entityRoutes);
router.use('/relations', relationRoutes);
router.use('/todos', todoRoutes);
router.use('/upload', uploadRoutes);
router.use('/notifications', notificationRoutes);

export default router;