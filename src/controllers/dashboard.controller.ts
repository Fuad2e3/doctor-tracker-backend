import { Request, Response } from 'express';
import * as dashboardService from '../services/dashboard.service';
import { asyncHandler } from '../utils/asyncHandler';

export const getAnalytics = asyncHandler(async (req: Request, res: Response) => {
  const range = (req.query.range as dashboardService.AnalyticsRange) || '30d';
  const data = await dashboardService.getDashboardAnalytics(range);
  res.status(200).json({
    success: true,
    data,
  });
});
