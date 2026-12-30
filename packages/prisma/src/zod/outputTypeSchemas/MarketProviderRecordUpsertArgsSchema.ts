import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketProviderRecordWhereUniqueInputSchema } from '../inputTypeSchemas/MarketProviderRecordWhereUniqueInputSchema'
import { MarketProviderRecordCreateInputSchema } from '../inputTypeSchemas/MarketProviderRecordCreateInputSchema'
import { MarketProviderRecordUncheckedCreateInputSchema } from '../inputTypeSchemas/MarketProviderRecordUncheckedCreateInputSchema'
import { MarketProviderRecordUpdateInputSchema } from '../inputTypeSchemas/MarketProviderRecordUpdateInputSchema'
import { MarketProviderRecordUncheckedUpdateInputSchema } from '../inputTypeSchemas/MarketProviderRecordUncheckedUpdateInputSchema'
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

export const MarketProviderRecordUpsertArgsSchema: z.ZodType<Prisma.MarketProviderRecordUpsertArgs> = z.object({
  select: MarketProviderRecordSelectSchema.optional(),
  where: MarketProviderRecordWhereUniqueInputSchema,
  create: z.union([ MarketProviderRecordCreateInputSchema,MarketProviderRecordUncheckedCreateInputSchema ]),
  update: z.union([ MarketProviderRecordUpdateInputSchema,MarketProviderRecordUncheckedUpdateInputSchema ]),
}).strict() as z.ZodType<Prisma.MarketProviderRecordUpsertArgs>;

export default MarketProviderRecordUpsertArgsSchema;
