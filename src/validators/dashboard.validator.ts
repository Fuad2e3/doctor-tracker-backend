import { z } from 'zod';

export const dashboardQuerySchema = z.object({
  range: z.enum(['7d', '30d', '90d', '1y', 'all']).optional().default('30d'),
});
