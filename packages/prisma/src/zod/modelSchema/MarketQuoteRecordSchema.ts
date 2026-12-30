import { z } from 'zod';

/////////////////////////////////////////
// MARKET QUOTE RECORD SCHEMA
/////////////////////////////////////////

export const MarketQuoteRecordSchema = z.object({
  id: z.number().int(),
  instrumentId: z.string(),
  symbol: z.string(),
  assetClass: z.string(),
  exchange: z.string(),
  price: z.number(),
  currency: z.string(),
  volume: z.number().nullable(),
  marketCap: z.number().nullable(),
  eventTimestamp: z.coerce.date().nullable(),
  retrievedAt: z.coerce.date(),
  provider: z.string(),
  dataSource: z.string(),
  classification: z.string(),
  validationStatus: z.string(),
  qualityScore: z.number().int(),
  issuesJson: z.string(),
})

export type MarketQuoteRecord = z.infer<typeof MarketQuoteRecordSchema>

export default MarketQuoteRecordSchema;
