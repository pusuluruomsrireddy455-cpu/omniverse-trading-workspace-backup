import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketProviderRecordUpdateInputSchema } from '../inputTypeSchemas/MarketProviderRecordUpdateInputSchema'
import { MarketProviderRecordUncheckedUpdateInputSchema } from '../inputTypeSchemas/MarketProviderRecordUncheckedUpdateInputSchema'
import { MarketProviderRecordWhereUniqueInputSchema } from '../inputTypeSchemas/MarketProviderRecordWhereUniqueInputSchema'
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

export const MarketProviderRecordUpdateArgsSchema: z.ZodType<Prisma.MarketProviderRecordUpdateArgs> = z.object({
  select: MarketProviderRecordSelectSchema.optional(),
  data: z.union([ MarketProviderRecordUpdateInputSchema,MarketProviderRecordUncheckedUpdateInputSchema ]),
  where: MarketProviderRecordWhereUniqueInputSchema,
}).strict() as z.ZodType<Prisma.MarketProviderRecordUpdateArgs>;

export default MarketProviderRecordUpdateArgsSchema;
