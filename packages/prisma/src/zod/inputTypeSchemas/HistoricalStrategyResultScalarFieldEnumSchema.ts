import { z } from 'zod';

export const HistoricalStrategyResultScalarFieldEnumSchema = z.enum(['id','runId','strategyId','symbol','timeframe','provider','netReturnPct','maxDrawdownPct','sharpeRatio','winRatePct','tradeCount','validationStatus','metricsJson','createdAt']);

export default HistoricalStrategyResultScalarFieldEnumSchema;
