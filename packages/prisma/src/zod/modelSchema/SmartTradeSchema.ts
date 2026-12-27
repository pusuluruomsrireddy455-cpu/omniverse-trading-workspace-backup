import { z } from 'zod';

/////////////////////////////////////////
// SMART TRADE SCHEMA
/////////////////////////////////////////

export const SmartTradeSchema = z.object({
  id: z.number().int(),
  type: z.string(),
  entryType: z.string(),
  takeProfitType: z.string(),
  symbol: z.string(),
  ref: z.string().nullable(),
  exchangeAccountId: z.number().int(),
  botId: z.number().int().nullable(),
  ownerId: z.number().int(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
})

export type SmartTrade = z.infer<typeof SmartTradeSchema>

export default SmartTradeSchema;
