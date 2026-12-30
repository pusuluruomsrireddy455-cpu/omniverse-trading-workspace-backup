import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const MarketProviderRecordUncheckedCreateInputSchema: z.ZodType<Prisma.MarketProviderRecordUncheckedCreateInput> = z.object({
  providerId: z.string(),
  displayName: z.string(),
  tier: z.string().optional(),
  enabled: z.boolean().optional(),
  configured: z.boolean().optional(),
  minuteQuotaLimit: z.number().int().optional().nullable(),
  dailyQuotaLimit: z.number().int().optional().nullable(),
  monthlyQuotaLimit: z.number().int().optional().nullable(),
  priority: z.number().int().optional(),
  updatedAt: z.coerce.date().optional()
}).strict() as z.ZodType<Prisma.MarketProviderRecordUncheckedCreateInput>;

export default MarketProviderRecordUncheckedCreateInputSchema;
