import { z } from 'zod';

/////////////////////////////////////////
// MARKET SCAN RESULT RECORD SCHEMA
/////////////////////////////////////////

export const MarketScanResultRecordSchema = z.object({
  id: z.number().int(),
  scanId: z.string(),
  symbol: z.string(),
  assetClass: z.string(),
  exchange: z.string(),
  marketStatus: z.string(),
  price: z.number(),
  currency: z.string(),
  changePct: z.number().nullable(),
  volatilityPct: z.number().nullable(),
  volumeRatio: z.number().nullable(),
  trend: z.string().nullable(),
  unusualVolume: z.boolean(),
  provider: z.string(),
  classification: z.string(),
  scannedAt: z.coerce.date(),
})

export type MarketScanResultRecord = z.infer<typeof MarketScanResultRecordSchema>

export default MarketScanResultRecordSchema;
