import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketProviderRecordWhereInputSchema } from '../inputTypeSchemas/MarketProviderRecordWhereInputSchema'
import { MarketProviderRecordOrderByWithAggregationInputSchema } from '../inputTypeSchemas/MarketProviderRecordOrderByWithAggregationInputSchema'
import { MarketProviderRecordScalarFieldEnumSchema } from '../inputTypeSchemas/MarketProviderRecordScalarFieldEnumSchema'
import { MarketProviderRecordScalarWhereWithAggregatesInputSchema } from '../inputTypeSchemas/MarketProviderRecordScalarWhereWithAggregatesInputSchema'

export const MarketProviderRecordGroupByArgsSchema: z.ZodType<Prisma.MarketProviderRecordGroupByArgs> = z.object({
  where: MarketProviderRecordWhereInputSchema.optional(),
  orderBy: z.union([ MarketProviderRecordOrderByWithAggregationInputSchema.array(),MarketProviderRecordOrderByWithAggregationInputSchema ]).optional(),
  by: MarketProviderRecordScalarFieldEnumSchema.array(),
  having: MarketProviderRecordScalarWhereWithAggregatesInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.MarketProviderRecordGroupByArgs>;

export default MarketProviderRecordGroupByArgsSchema;
