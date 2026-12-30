import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const ProviderApiUsageCreateInputSchema: z.ZodType<Prisma.ProviderApiUsageCreateInput> = z.object({
  providerId: z.string(),
  periodType: z.string(),
  periodKey: z.string(),
  requestCount: z.number().int().optional(),
  cachedCount: z.number().int().optional(),
  throttledCount: z.number().int().optional(),
  errorCount: z.number().int().optional(),
  quotaLimit: z.number().int().optional().nullable(),
  updatedAt: z.coerce.date().optional()
}).strict() as z.ZodType<Prisma.ProviderApiUsageCreateInput>;

export default ProviderApiUsageCreateInputSchema;
