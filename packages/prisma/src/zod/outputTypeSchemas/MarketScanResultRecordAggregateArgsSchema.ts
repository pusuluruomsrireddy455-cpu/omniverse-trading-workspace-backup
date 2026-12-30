import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketScanResultRecordWhereInputSchema } from '../inputTypeSchemas/MarketScanResultRecordWhereInputSchema'
import { MarketScanResultRecordOrderByWithRelationInputSchema } from '../inputTypeSchemas/MarketScanResultRecordOrderByWithRelationInputSchema'
import { MarketScanResultRecordWhereUniqueInputSchema } from '../inputTypeSchemas/MarketScanResultRecordWhereUniqueInputSchema'

export const MarketScanResultRecordAggregateArgsSchema: z.ZodType<Prisma.MarketScanResultRecordAggregateArgs> = z.object({
  where: MarketScanResultRecordWhereInputSchema.optional(),
  orderBy: z.union([ MarketScanResultRecordOrderByWithRelationInputSchema.array(),MarketScanResultRecordOrderByWithRelationInputSchema ]).optional(),
  cursor: MarketScanResultRecordWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.MarketScanResultRecordAggregateArgs>;

export default MarketScanResultRecordAggregateArgsSchema;
