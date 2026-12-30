import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketProviderRecordCreateInputSchema } from '../inputTypeSchemas/MarketProviderRecordCreateInputSchema'
import { MarketProviderRecordUncheckedCreateInputSchema } from '../inputTypeSchemas/MarketProviderRecordUncheckedCreateInputSchema'
// Select schema needs to be in file to prevent circular imports
//------------------------------------------------------

export const MarketProviderRecordSelectSchema: z.ZodType<Prisma.MarketProviderRecordSelect> = z.object({
  providerId: z.boolean().optional(),
  displayName: z.boolean().optional(),
  tier: z.boolean().optional(),
  enabled: z.boolean().optional(),
  configured: z.boolean().optional(),
  minuteQuotaLimit: z.boolean().optional(),
  dailyQuotaLimit: z.boolean().optional(),
  monthlyQuotaLimit: z.boolean().optional(),
  priority: z.boolean().optional(),
  updatedAt: z.boolean().optional(),
}).strict()

export const MarketProviderRecordCreateArgsSchema: z.ZodType<Prisma.MarketProviderRecordCreateArgs> = z.object({
  select: MarketProviderRecordSelectSchema.optional(),
  data: z.union([ MarketProviderRecordCreateInputSchema,MarketProviderRecordUncheckedCreateInputSchema ]),
}).strict() as z.ZodType<Prisma.MarketProviderRecordCreateArgs>;

export default MarketProviderRecordCreateArgsSchema;
