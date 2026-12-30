import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const HistoricalStrategyResultUncheckedCreateInputSchema: z.ZodType<Prisma.HistoricalStrategyResultUncheckedCreateInput> = z.object({
  id: z.number().int().optional(),
  runId: z.string(),
  strategyId: z.string(),
  symbol: z.string(),
  timeframe: z.string(),
  provider: z.string(),
  netReturnPct: z.number(),
  maxDrawdownPct: z.number(),
  sharpeRatio: z.number(),
  winRatePct: z.number(),
  tradeCount: z.number().int(),
  validationStatus: z.string(),
  metricsJson: z.string(),
  createdAt: z.coerce.date().optional()
}).strict() as z.ZodType<Prisma.HistoricalStrategyResultUncheckedCreateInput>;

export default HistoricalStrategyResultUncheckedCreateInputSchema;
