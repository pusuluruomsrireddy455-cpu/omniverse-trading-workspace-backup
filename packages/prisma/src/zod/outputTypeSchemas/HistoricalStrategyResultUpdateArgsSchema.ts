import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { HistoricalStrategyResultUpdateInputSchema } from '../inputTypeSchemas/HistoricalStrategyResultUpdateInputSchema'
import { HistoricalStrategyResultUncheckedUpdateInputSchema } from '../inputTypeSchemas/HistoricalStrategyResultUncheckedUpdateInputSchema'
import { HistoricalStrategyResultWhereUniqueInputSchema } from '../inputTypeSchemas/HistoricalStrategyResultWhereUniqueInputSchema'
// Select schema needs to be in file to prevent circular imports
//------------------------------------------------------

export const HistoricalStrategyResultSelectSchema: z.ZodType<Prisma.HistoricalStrategyResultSelect> = z.object({
  id: z.boolean().optional(),
  runId: z.boolean().optional(),
  strategyId: z.boolean().optional(),
  symbol: z.boolean().optional(),
  timeframe: z.boolean().optional(),
  provider: z.boolean().optional(),
  netReturnPct: z.boolean().optional(),
  maxDrawdownPct: z.boolean().optional(),
  sharpeRatio: z.boolean().optional(),
  winRatePct: z.boolean().optional(),
  tradeCount: z.boolean().optional(),
  validationStatus: z.boolean().optional(),
  metricsJson: z.boolean().optional(),
  createdAt: z.boolean().optional(),
}).strict()

export const HistoricalStrategyResultUpdateArgsSchema: z.ZodType<Prisma.HistoricalStrategyResultUpdateArgs> = z.object({
  select: HistoricalStrategyResultSelectSchema.optional(),
  data: z.union([ HistoricalStrategyResultUpdateInputSchema,HistoricalStrategyResultUncheckedUpdateInputSchema ]),
  where: HistoricalStrategyResultWhereUniqueInputSchema,
}).strict() as z.ZodType<Prisma.HistoricalStrategyResultUpdateArgs>;

export default HistoricalStrategyResultUpdateArgsSchema;
