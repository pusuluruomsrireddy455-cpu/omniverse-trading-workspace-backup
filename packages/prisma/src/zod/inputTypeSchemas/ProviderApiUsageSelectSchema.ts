import { z } from 'zod';
import type { Prisma } from '@prisma/client';

export const ProviderApiUsageSelectSchema: z.ZodType<Prisma.ProviderApiUsageSelect> = z.object({
  id: z.boolean().optional(),
  providerId: z.boolean().optional(),
  periodType: z.boolean().optional(),
  periodKey: z.boolean().optional(),
  requestCount: z.boolean().optional(),
  cachedCount: z.boolean().optional(),
  throttledCount: z.boolean().optional(),
  errorCount: z.boolean().optional(),
  quotaLimit: z.boolean().optional(),
  updatedAt: z.boolean().optional(),
}).strict()

export default ProviderApiUsageSelectSchema;
