import { Router } from 'express';
import * as dashboardController from '../controllers/dashboard.controller';
import { requireAuth } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { dashboardQuerySchema } from '../validators/dashboard.validator';

const router = Router();

router.use(requireAuth);

router.get(
  '/analytics',
  validate({ query: dashboardQuerySchema }),
  dashboardController.getAnalytics
);

export default router;
