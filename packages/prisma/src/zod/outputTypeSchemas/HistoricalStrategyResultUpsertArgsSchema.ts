import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { HistoricalStrategyResultWhereUniqueInputSchema } from '../inputTypeSchemas/HistoricalStrategyResultWhereUniqueInputSchema'
import { HistoricalStrategyResultCreateInputSchema } from '../inputTypeSchemas/HistoricalStrategyResultCreateInputSchema'
import { HistoricalStrategyResultUncheckedCreateInputSchema } from '../inputTypeSchemas/HistoricalStrategyResultUncheckedCreateInputSchema'
import { HistoricalStrategyResultUpdateInputSchema } from '../inputTypeSchemas/HistoricalStrategyResultUpdateInputSchema'
import { HistoricalStrategyResultUncheckedUpdateInputSchema } from '../inputTypeSchemas/HistoricalStrategyResultUncheckedUpdateInputSchema'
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

export const HistoricalStrategyResultUpsertArgsSchema: z.ZodType<Prisma.HistoricalStrategyResultUpsertArgs> = z.object({
  select: HistoricalStrategyResultSelectSchema.optional(),
  where: HistoricalStrategyResultWhereUniqueInputSchema,
  create: z.union([ HistoricalStrategyResultCreateInputSchema,HistoricalStrategyResultUncheckedCreateInputSchema ]),
  update: z.union([ HistoricalStrategyResultUpdateInputSchema,HistoricalStrategyResultUncheckedUpdateInputSchema ]),
}).strict() as z.ZodType<Prisma.HistoricalStrategyResultUpsertArgs>;

export default HistoricalStrategyResultUpsertArgsSchema;
