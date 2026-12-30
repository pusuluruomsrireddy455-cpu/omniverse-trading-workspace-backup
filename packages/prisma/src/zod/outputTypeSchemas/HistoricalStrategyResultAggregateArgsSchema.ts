import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { HistoricalStrategyResultWhereInputSchema } from '../inputTypeSchemas/HistoricalStrategyResultWhereInputSchema'
import { HistoricalStrategyResultOrderByWithRelationInputSchema } from '../inputTypeSchemas/HistoricalStrategyResultOrderByWithRelationInputSchema'
import { HistoricalStrategyResultWhereUniqueInputSchema } from '../inputTypeSchemas/HistoricalStrategyResultWhereUniqueInputSchema'

export const HistoricalStrategyResultAggregateArgsSchema: z.ZodType<Prisma.HistoricalStrategyResultAggregateArgs> = z.object({
  where: HistoricalStrategyResultWhereInputSchema.optional(),
  orderBy: z.union([ HistoricalStrategyResultOrderByWithRelationInputSchema.array(),HistoricalStrategyResultOrderByWithRelationInputSchema ]).optional(),
  cursor: HistoricalStrategyResultWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.HistoricalStrategyResultAggregateArgs>;

export default HistoricalStrategyResultAggregateArgsSchema;
