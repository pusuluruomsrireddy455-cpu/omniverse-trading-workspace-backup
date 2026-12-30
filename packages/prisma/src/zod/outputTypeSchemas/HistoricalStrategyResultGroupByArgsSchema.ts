import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { HistoricalStrategyResultWhereInputSchema } from '../inputTypeSchemas/HistoricalStrategyResultWhereInputSchema'
import { HistoricalStrategyResultOrderByWithAggregationInputSchema } from '../inputTypeSchemas/HistoricalStrategyResultOrderByWithAggregationInputSchema'
import { HistoricalStrategyResultScalarFieldEnumSchema } from '../inputTypeSchemas/HistoricalStrategyResultScalarFieldEnumSchema'
import { HistoricalStrategyResultScalarWhereWithAggregatesInputSchema } from '../inputTypeSchemas/HistoricalStrategyResultScalarWhereWithAggregatesInputSchema'

export const HistoricalStrategyResultGroupByArgsSchema: z.ZodType<Prisma.HistoricalStrategyResultGroupByArgs> = z.object({
  where: HistoricalStrategyResultWhereInputSchema.optional(),
  orderBy: z.union([ HistoricalStrategyResultOrderByWithAggregationInputSchema.array(),HistoricalStrategyResultOrderByWithAggregationInputSchema ]).optional(),
  by: HistoricalStrategyResultScalarFieldEnumSchema.array(),
  having: HistoricalStrategyResultScalarWhereWithAggregatesInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.HistoricalStrategyResultGroupByArgs>;

export default HistoricalStrategyResultGroupByArgsSchema;
