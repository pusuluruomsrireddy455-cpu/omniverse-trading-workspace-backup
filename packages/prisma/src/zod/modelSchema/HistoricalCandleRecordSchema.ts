import { z } from 'zod';

/////////////////////////////////////////
// HISTORICAL CANDLE RECORD SCHEMA
/////////////////////////////////////////

export const HistoricalCandleRecordSchema = z.object({
  id: z.number().int(),
  instrumentId: z.string(),
  symbol: z.string(),
  timeframe: z.string(),
  timestamp: z.coerce.date(),
  open: z.number(),
  high: z.number(),
  low: z.number(),
  close: z.number(),
  volume: z.number(),
  currency: z.string(),
  provider: z.string(),
  classification: z.string(),
  retrievedAt: z.coerce.date(),
})

export type HistoricalCandleRecord = z.infer<typeof HistoricalCandleRecordSchema>

export default HistoricalCandleRecordSchema;
