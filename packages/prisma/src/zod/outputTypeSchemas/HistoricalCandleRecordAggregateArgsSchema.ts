import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { HistoricalCandleRecordWhereInputSchema } from '../inputTypeSchemas/HistoricalCandleRecordWhereInputSchema'
import { HistoricalCandleRecordOrderByWithRelationInputSchema } from '../inputTypeSchemas/HistoricalCandleRecordOrderByWithRelationInputSchema'
import { HistoricalCandleRecordWhereUniqueInputSchema } from '../inputTypeSchemas/HistoricalCandleRecordWhereUniqueInputSchema'

export const HistoricalCandleRecordAggregateArgsSchema: z.ZodType<Prisma.HistoricalCandleRecordAggregateArgs> = z.object({
  where: HistoricalCandleRecordWhereInputSchema.optional(),
  orderBy: z.union([ HistoricalCandleRecordOrderByWithRelationInputSchema.array(),HistoricalCandleRecordOrderByWithRelationInputSchema ]).optional(),
  cursor: HistoricalCandleRecordWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.HistoricalCandleRecordAggregateArgs>;

export default HistoricalCandleRecordAggregateArgsSchema;
