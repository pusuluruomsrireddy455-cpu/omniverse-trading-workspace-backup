import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { HistoricalStrategyResultWhereInputSchema } from '../inputTypeSchemas/HistoricalStrategyResultWhereInputSchema'
import { HistoricalStrategyResultOrderByWithRelationInputSchema } from '../inputTypeSchemas/HistoricalStrategyResultOrderByWithRelationInputSchema'
import { HistoricalStrategyResultWhereUniqueInputSchema } from '../inputTypeSchemas/HistoricalStrategyResultWhereUniqueInputSchema'
import { HistoricalStrategyResultScalarFieldEnumSchema } from '../inputTypeSchemas/HistoricalStrategyResultScalarFieldEnumSchema'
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

export const HistoricalStrategyResultFindFirstOrThrowArgsSchema: z.ZodType<Prisma.HistoricalStrategyResultFindFirstOrThrowArgs> = z.object({
  select: HistoricalStrategyResultSelectSchema.optional(),
  where: HistoricalStrategyResultWhereInputSchema.optional(),
  orderBy: z.union([ HistoricalStrategyResultOrderByWithRelationInputSchema.array(),HistoricalStrategyResultOrderByWithRelationInputSchema ]).optional(),
  cursor: HistoricalStrategyResultWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
  distinct: z.union([ HistoricalStrategyResultScalarFieldEnumSchema,HistoricalStrategyResultScalarFieldEnumSchema.array() ]).optional(),
}).strict() as z.ZodType<Prisma.HistoricalStrategyResultFindFirstOrThrowArgs>;

export default HistoricalStrategyResultFindFirstOrThrowArgsSchema;
