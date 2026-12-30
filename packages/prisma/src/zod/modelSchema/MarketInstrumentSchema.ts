import { z } from 'zod';

/////////////////////////////////////////
// MARKET INSTRUMENT SCHEMA
/////////////////////////////////////////

export const MarketInstrumentSchema = z.object({
  instrumentId: z.string(),
  symbol: z.string(),
  displayName: z.string(),
  assetClass: z.string(),
  exchange: z.string(),
  currency: z.string(),
  baseCurrency: z.string(),
  providerSymbol: z.string(),
  tickSize: z.number(),
  minQty: z.number(),
  tradable: z.boolean(),
  timezone: z.string(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
})

export type MarketInstrument = z.infer<typeof MarketInstrumentSchema>

export default MarketInstrumentSchema;
