import { z } from 'zod';

/////////////////////////////////////////
// HISTORICAL STRATEGY RESULT SCHEMA
/////////////////////////////////////////

export const HistoricalStrategyResultSchema = z.object({
  id: z.number().int(),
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
  createdAt: z.coerce.date(),
})

export type HistoricalStrategyResult = z.infer<typeof HistoricalStrategyResultSchema>

export default HistoricalStrategyResultSchema;
