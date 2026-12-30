import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { HistoricalCandleRecordWhereInputSchema } from '../inputTypeSchemas/HistoricalCandleRecordWhereInputSchema'
import { HistoricalCandleRecordOrderByWithAggregationInputSchema } from '../inputTypeSchemas/HistoricalCandleRecordOrderByWithAggregationInputSchema'
import { HistoricalCandleRecordScalarFieldEnumSchema } from '../inputTypeSchemas/HistoricalCandleRecordScalarFieldEnumSchema'
import { HistoricalCandleRecordScalarWhereWithAggregatesInputSchema } from '../inputTypeSchemas/HistoricalCandleRecordScalarWhereWithAggregatesInputSchema'

export const HistoricalCandleRecordGroupByArgsSchema: z.ZodType<Prisma.HistoricalCandleRecordGroupByArgs> = z.object({
  where: HistoricalCandleRecordWhereInputSchema.optional(),
  orderBy: z.union([ HistoricalCandleRecordOrderByWithAggregationInputSchema.array(),HistoricalCandleRecordOrderByWithAggregationInputSchema ]).optional(),
  by: HistoricalCandleRecordScalarFieldEnumSchema.array(),
  having: HistoricalCandleRecordScalarWhereWithAggregatesInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.HistoricalCandleRecordGroupByArgs>;

export default HistoricalCandleRecordGroupByArgsSchema;
