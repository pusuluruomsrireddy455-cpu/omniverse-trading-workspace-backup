import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketScanResultRecordWhereInputSchema } from '../inputTypeSchemas/MarketScanResultRecordWhereInputSchema'
import { MarketScanResultRecordOrderByWithAggregationInputSchema } from '../inputTypeSchemas/MarketScanResultRecordOrderByWithAggregationInputSchema'
import { MarketScanResultRecordScalarFieldEnumSchema } from '../inputTypeSchemas/MarketScanResultRecordScalarFieldEnumSchema'
import { MarketScanResultRecordScalarWhereWithAggregatesInputSchema } from '../inputTypeSchemas/MarketScanResultRecordScalarWhereWithAggregatesInputSchema'

export const MarketScanResultRecordGroupByArgsSchema: z.ZodType<Prisma.MarketScanResultRecordGroupByArgs> = z.object({
  where: MarketScanResultRecordWhereInputSchema.optional(),
  orderBy: z.union([ MarketScanResultRecordOrderByWithAggregationInputSchema.array(),MarketScanResultRecordOrderByWithAggregationInputSchema ]).optional(),
  by: MarketScanResultRecordScalarFieldEnumSchema.array(),
  having: MarketScanResultRecordScalarWhereWithAggregatesInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.MarketScanResultRecordGroupByArgs>;

export default MarketScanResultRecordGroupByArgsSchema;
