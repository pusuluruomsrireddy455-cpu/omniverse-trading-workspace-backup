import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketProviderRecordWhereInputSchema } from '../inputTypeSchemas/MarketProviderRecordWhereInputSchema'
import { MarketProviderRecordOrderByWithRelationInputSchema } from '../inputTypeSchemas/MarketProviderRecordOrderByWithRelationInputSchema'
import { MarketProviderRecordWhereUniqueInputSchema } from '../inputTypeSchemas/MarketProviderRecordWhereUniqueInputSchema'
import { MarketProviderRecordScalarFieldEnumSchema } from '../inputTypeSchemas/MarketProviderRecordScalarFieldEnumSchema'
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

export const MarketProviderRecordFindFirstArgsSchema: z.ZodType<Prisma.MarketProviderRecordFindFirstArgs> = z.object({
  select: MarketProviderRecordSelectSchema.optional(),
  where: MarketProviderRecordWhereInputSchema.optional(),
  orderBy: z.union([ MarketProviderRecordOrderByWithRelationInputSchema.array(),MarketProviderRecordOrderByWithRelationInputSchema ]).optional(),
  cursor: MarketProviderRecordWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
  distinct: z.union([ MarketProviderRecordScalarFieldEnumSchema,MarketProviderRecordScalarFieldEnumSchema.array() ]).optional(),
}).strict() as z.ZodType<Prisma.MarketProviderRecordFindFirstArgs>;

export default MarketProviderRecordFindFirstArgsSchema;
