import { z } from 'zod';
import type { Prisma } from '@prisma/client';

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

export default HistoricalStrategyResultSelectSchema;
