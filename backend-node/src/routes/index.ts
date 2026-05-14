import { Router } from 'express';
import authRoutes from './auth.routes';
import userRoutes from './user.routes';
import familyRoutes from './family.routes';
import accountingRoutes from './accounting.routes';
import vehicleRoutes from './vehicle.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/user', userRoutes);
router.use('/family', familyRoutes);
router.use('/accounting', accountingRoutes);
router.use('/vehicles', vehicleRoutes);

export default router;